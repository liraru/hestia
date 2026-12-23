import { Usage } from '../../core/catalog.service';

export interface Option {
  value: string | number;
  label: string;
}

export interface Field {
  key: string;
  label: string;
  type: 'text' | 'number' | 'select' | 'multiselect';
  options?: Option[];
  /** No se puede cambiar una vez creado el elemento. */
  fixed?: boolean;
}

export interface Master {
  table: string;
  label: string;
  orderBy: string[];
  fields: Field[];
  usages: Usage[];
}

export const SECTION_OPTIONS: Option[] = [
  { value: 'shopping', label: 'Compra' },
  { value: 'recipes', label: 'Recetario' },
];

const NAME: Field = { key: 'name', label: 'Nombre', type: 'text' };

export const MASTERS: Master[] = [
  {
    table: 'categories',
    label: 'Categorías',
    orderBy: ['type_id', 'name'],
    fields: [NAME, { key: 'type_id', label: 'Tipo', type: 'select', fixed: true }],
    usages: [
      { table: 'shopping_item_categories', column: 'category_id', label: 'artículos' },
      { table: 'recipe_categories', column: 'category_id', label: 'recetas' },
    ],
  },
  {
    table: 'category_types',
    label: 'Tipos',
    orderBy: ['section', 'name'],
    fields: [
      NAME,
      { key: 'section', label: 'Sección', type: 'select', options: SECTION_OPTIONS, fixed: true },
    ],
    usages: [{ table: 'categories', column: 'type_id', label: 'categorías' }],
  },
  {
    table: 'units',
    label: 'Unidades',
    orderBy: ['name'],
    fields: [
      NAME,
      { key: 'sections', label: 'Se usa en', type: 'multiselect', options: SECTION_OPTIONS },
    ],
    usages: [
      { table: 'shopping_items', column: 'unit_id', label: 'artículos' },
      { table: 'recipe_ingredients', column: 'unit_id', label: 'ingredientes' },
    ],
  },
  {
    table: 'difficulties',
    label: 'Dificultad',
    orderBy: ['sort_order', 'name'],
    fields: [NAME, { key: 'sort_order', label: 'Orden', type: 'number' }],
    usages: [{ table: 'recipes', column: 'difficulty_id', label: 'recetas' }],
  },
];