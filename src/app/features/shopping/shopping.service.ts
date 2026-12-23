import { Injectable, inject } from '@angular/core';
import { CatalogService, Row } from '../../core/catalog.service';
import { SupabaseService } from '../../core/supabase.service';

export interface ShoppingItem {
  id: number;
  name: string;
  quantity: number | null;
  unit_id: number | null;
  note: string | null;
  bought: boolean;
  categoryIds: number[];
}

export interface CategoryGroup {
  type: Row;
  categories: Row[];
}

@Injectable({ providedIn: 'root' })
export class ShoppingService {
  private readonly sb = inject(SupabaseService).client;
  private readonly catalog = inject(CatalogService);

  async items(): Promise<ShoppingItem[]> {
    const { data, error } = await this.sb
      .from('shopping_items')
      .select('id, name, quantity, unit_id, note, bought, shopping_item_categories(category_id)')
      .order('bought')
      .order('id', { ascending: false });
    if (error) throw error;
    return (data ?? []).map(({ shopping_item_categories, ...item }) => ({
      ...item,
      categoryIds: shopping_item_categories.map((c) => c.category_id),
    })) as ShoppingItem[];
  }

  async lookups(): Promise<{ groups: CategoryGroup[]; units: Row[] }> {
    const [types, categories, units] = await Promise.all([
      this.catalog.list('category_types'),
      this.catalog.list('categories'),
      this.catalog.list('units'),
    ]);
    const groups = types
      .filter((t) => t['section'] === 'shopping')
      .map((type) => ({ type, categories: categories.filter((c) => c['type_id'] === type.id) }))
      .filter((g) => g.categories.length);
    return { groups, units };
  }

  /** Alta rápida: la base de datos evita duplicados. */
  async add(name: string, categoryIds: number[]): Promise<number> {
    const { data, error } = await this.sb.rpc('add_shopping_item', {
      p_name: name,
      p_category_ids: categoryIds,
    });
    if (error) throw error;
    return data as number;
  }

  async save(item: ShoppingItem): Promise<void> {
    const { error } = await this.sb.rpc('save_shopping_item', {
      p_id: item.id,
      p_name: item.name,
      p_quantity: item.quantity,
      p_unit_id: item.unit_id,
      p_note: item.note,
      p_category_ids: item.categoryIds,
    });
    if (error) throw error;
  }

  async setBought(id: number, bought: boolean): Promise<void> {
    const { error } = await this.sb.from('shopping_items').update({ bought }).eq('id', id);
    if (error) throw error;
  }

  async remove(ids: number[]): Promise<void> {
    const { error } = await this.sb.from('shopping_items').delete().in('id', ids);
    if (error) throw error;
  }

  /** Avisa de cambios hechos en cualquier dispositivo. Devuelve la función para dejar de escuchar. */
  watch(onChange: () => void): () => void {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const notify = () => {
      clearTimeout(timer);
      timer = setTimeout(onChange, 250);
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') notify();
    };

    const channel = this.sb.channel(`shopping-${Date.now()}`);
    for (const table of ['shopping_items', 'shopping_item_categories']) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, notify);
    }
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') notify(); // también al reconectar
    });
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
      void this.sb.removeChannel(channel);
    };
  }
}
