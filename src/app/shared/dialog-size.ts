import { MatDialogConfig } from '@angular/material/dialog';

/** Pantalla completa en móvil, centrado en escritorio. */
export function dialogSize(): MatDialogConfig {
  const mobile = typeof matchMedia === 'function' && matchMedia('(max-width: 640px)').matches;
  return mobile
    ? {
        width: '100vw',
        maxWidth: '100vw',
        height: '100dvh',
        maxHeight: '100dvh',
        panelClass: 'record-dialog-fs',
      }
    : { width: '30rem', maxWidth: '95vw' };
}
