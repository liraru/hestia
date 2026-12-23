import { Injectable, inject } from '@angular/core';
import { CatalogService, Row } from '../../core/catalog.service';
import { SupabaseService } from '../../core/supabase.service';

export interface Ingredient {
  quantity: number | null;
  unit_id: number | null;
  name: string;
}

export interface Recipe {
  id: number | null;
  title: string;
  image_url: string | null;
  difficulty_id: number | null;
  servings: number | null;
  minutes: number | null;
  steps: string;
  notes: string;
  ingredients: Ingredient[];
  categoryIds: number[];
}

export interface RecipeLookups {
  groups: { type: Row; categories: Row[] }[];
  units: Row[];
  difficulties: Row[];
}

const SELECT =
  'id, title, image_url, difficulty_id, servings, minutes, steps, notes, ' +
  'recipe_ingredients(position, quantity, unit_id, name), recipe_categories(category_id)';

function toRecipe(row: any): Recipe {
  const { recipe_ingredients, recipe_categories, ...recipe } = row;
  return {
    ...recipe,
    ingredients: [...recipe_ingredients].sort((a, b) => a.position - b.position),
    categoryIds: recipe_categories.map((c: { category_id: number }) => c.category_id),
  };
}

@Injectable({ providedIn: 'root' })
export class RecipesService {
  private readonly sb = inject(SupabaseService).client;
  private readonly catalog = inject(CatalogService);

  async list(): Promise<Recipe[]> {
    const { data, error } = await this.sb
      .from('recipes')
      .select(SELECT)
      .order('id', { ascending: false });
    if (error) throw error;
    return (data ?? []).map(toRecipe);
  }

  async get(id: number): Promise<Recipe> {
    const { data, error } = await this.sb.from('recipes').select(SELECT).eq('id', id).single();
    if (error) throw error;
    return toRecipe(data);
  }

  async save(recipe: Recipe): Promise<number> {
    const { id, ingredients, categoryIds, ...fields } = recipe;
    const { data, error } = await this.sb.rpc('save_recipe', {
      p_id: id,
      p_recipe: fields,
      p_ingredients: ingredients,
      p_category_ids: categoryIds,
    });
    if (error) throw error;
    return data as number;
  }

  async remove(id: number): Promise<void> {
    const { error } = await this.sb.from('recipes').delete().eq('id', id);
    if (error) throw error;
  }

  async addToShopping(ingredient: Ingredient): Promise<void> {
    const { error } = await this.sb.rpc('add_shopping_item', {
      p_name: ingredient.name,
      p_quantity: ingredient.quantity,
      p_unit_id: ingredient.unit_id,
    });
    if (error) throw error;
  }

  async lookups(): Promise<RecipeLookups> {
    const [types, categories, units, difficulties] = await Promise.all([
      this.catalog.list('category_types'),
      this.catalog.list('categories'),
      this.catalog.list('units'),
      this.catalog.list('difficulties', ['sort_order', 'name']),
    ]);
    const groups = types
      .filter((t) => t['section'] === 'recipes')
      .map((type) => ({ type, categories: categories.filter((c) => c['type_id'] === type.id) }))
      .filter((g) => g.categories.length);
    return { groups, units, difficulties };
  }
}
