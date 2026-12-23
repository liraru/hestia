/** Secciones de la app: el menú y el inicio se generan a partir de esta lista. */
export interface Section {
  path: string;
  label: string;
  icon: string;
}

export const SECTIONS: readonly Section[] = [
  { path: '/peso', label: 'Peso', icon: 'monitor_weight' },
  { path: '/compra', label: 'Compra', icon: 'shopping_cart' },
  { path: '/recetas', label: 'Recetas', icon: 'menu_book' },
  { path: '/maestros', label: 'Maestros', icon: 'tune' },
];
