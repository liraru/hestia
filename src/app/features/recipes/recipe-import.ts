import { Row, unitsFor } from '../../core/catalog.service';
import type { Ingredient, RecipeLookups } from './recipes.service';

export interface ImportedRecipe {
  title: string;
  image_url: string | null;
  difficulty_id: number | null;
  servings: number | null;
  minutes: number | null;
  steps: string;
  notes: string;
  ingredients: Ingredient[];
  categoryIds: number[];
  /** Datos que no encajaban y conviene revisar. */
  warnings: string[];
}

const plain = (value: unknown) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase();

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

const names = (rows: Row[]) => rows.map((r) => `"${r['name']}"`).join(', ') || '(ninguna)';

/** Acepta 2, "2", "0,5" y "1/2". */
function positive(value: unknown): number | null {
  const raw = String(value ?? '')
    .trim()
    .replace(',', '.');
  const fraction = /^(\d+)\s*\/\s*(\d+)$/.exec(raw);
  const n = fraction ? Number(fraction[1]) / Number(fraction[2]) : Number(raw);
  const rounded = Math.round(n * 100) / 100;
  return Number.isFinite(rounded) && rounded > 0 && rounded < 1_000_000 ? rounded : null;
}

function integer(value: unknown): number | null {
  const n = positive(value);
  return n === null ? null : Math.max(1, Math.round(n));
}

/** Instrucciones que se copian y se le dan a una IA junto con la receta. */
export function importPrompt(lookups: RecipeLookups): string {
  const categories = lookups.groups.flatMap((g) => g.categories);
  return `Convierte la receta que te doy al final en un único objeto JSON con esta forma:

{
  "title": "Nombre de la receta",
  "image_url": null,
  "difficulty": null,
  "servings": 4,
  "minutes": 30,
  "categories": [],
  "ingredients": [{ "name": "Harina", "quantity": 200, "unit": "g" }],
  "steps": "1. Primer paso\\n2. Segundo paso",
  "notes": ""
}

Reglas:
- Responde solo con el JSON, sin explicaciones.
- Escribe en español.
- "difficulty": una de ${names(lookups.difficulties)}, o null.
- "categories": solo valores de esta lista: ${names(categories)}.
- "unit": una de ${names(unitsFor(lookups.units, 'recipes'))}, o null. Si la medida es otra, pon unit null e inclúyela en "name".
- "quantity": número, o null si no se indica.
- "image_url": solo una URL real que empiece por http, o null. No la inventes.
- "steps" y "notes": texto en Markdown.

Receta:
`;
}

export function parseRecipe(source: string, lookups: RecipeLookups): ImportedRecipe {
  // La IA puede envolver el JSON en un bloque de código o añadir texto
  const json = source.slice(source.indexOf('{'), source.lastIndexOf('}') + 1);
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('El texto no tiene un JSON válido. Pega la respuesta completa de la IA.');
  }

  const title = text(data['title']).slice(0, 120);
  if (!title) throw new Error('Falta el título de la receta.');

  const warnings: string[] = [];
  const find = (rows: Row[], value: unknown) => rows.find((r) => plain(r['name']) === plain(value));

  const difficulty = find(lookups.difficulties, data['difficulty']);
  if (data['difficulty'] && !difficulty) {
    warnings.push(`Dificultad no reconocida: ${data['difficulty']}`);
  }

  const categories = lookups.groups.flatMap((g) => g.categories);
  const categoryIds: number[] = [];
  for (const value of Array.isArray(data['categories']) ? data['categories'] : []) {
    const found = find(categories, value);
    if (found) categoryIds.push(found.id);
    else warnings.push(`Categoría no reconocida: ${value}`);
  }

  const units = unitsFor(lookups.units, 'recipes');
  const ingredients: Ingredient[] = [];
  for (const item of Array.isArray(data['ingredients']) ? data['ingredients'] : []) {
    let name = text(item?.name);
    if (!name) continue;
    const unit = find(units, item.unit);
    if (item.unit && !unit) {
      name = `${name} (${item.unit})`;
      warnings.push(`Unidad no reconocida, añadida al nombre: ${name}`);
    }
    ingredients.push({
      name: name.slice(0, 80),
      quantity: positive(item.quantity),
      unit_id: unit?.id ?? null,
    });
  }

  const url = text(data['image_url']);
  return {
    title,
    image_url: /^https?:\/\/\S+$/i.test(url) ? url : null,
    difficulty_id: difficulty?.id ?? null,
    servings: integer(data['servings']),
    minutes: integer(data['minutes']),
    steps: text(data['steps']),
    notes: text(data['notes']),
    ingredients,
    categoryIds: [...new Set(categoryIds)],
    warnings,
  };
}