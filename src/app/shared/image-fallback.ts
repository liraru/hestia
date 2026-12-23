export const PLACEHOLDER = 'recipe-placeholder.svg';

export function imageFallback(event: Event): void {
  const img = event.target as HTMLImageElement;
  img.onerror = null;
  img.src = PLACEHOLDER;
}
