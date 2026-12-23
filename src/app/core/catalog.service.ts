import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';

export interface Row {
  id: number;
  [column: string]: unknown;
}

export interface Usage {
  table: string;
  column: string;
  /** Nombre en plural de lo que usa el elemento. */
  label: string;
}

export type SectionKey = 'shopping' | 'recipes';

/** Unidades de una sección. `keepId` conserva la ya elegida aunque haya cambiado de sección. */
export function unitsFor(units: Row[], section: SectionKey, keepId?: number | null): Row[] {
  return units.filter((u) => {
    const sections = u['sections'] as SectionKey[] | undefined;
    return !sections || sections.includes(section) || u.id === keepId;
  });
}

/** Datos de los maestros (tipos, categorías, unidades y dificultades). */
@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly sb = inject(SupabaseService).client;

  async list(table: string, orderBy: string[] = ['name']): Promise<Row[]> {
    let query = this.sb.from(table).select('*');
    for (const column of orderBy) query = query.order(column);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []) as Row[];
  }

  async save(table: string, values: Record<string, unknown>, id?: number): Promise<void> {
    const { error } = id
      ? await this.sb.from(table).update(values).eq('id', id)
      : await this.sb.from(table).insert(values);
    if (error) throw error;
  }

  async remove(table: string, id: number): Promise<void> {
    const { error } = await this.sb.from(table).delete().eq('id', id);
    if (error) throw error;
  }

  /** Devuelve textos del tipo «3 recetas» por cada sitio donde se usa. */
  async usage(usages: Usage[], id: number): Promise<string[]> {
    const counts = await Promise.all(
      usages.map(async (u) => {
        const { count, error } = await this.sb
          .from(u.table)
          .select('*', { count: 'exact', head: true })
          .eq(u.column, id);
        if (error) throw error;
        return count ? `${count} ${u.label}` : '';
      }),
    );
    return counts.filter(Boolean);
  }
}