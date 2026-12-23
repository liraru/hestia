import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { NotifyService } from '../../core/notify.service';
import { ImportedRecipe, importPrompt, parseRecipe } from './recipe-import';
import type { RecipeLookups } from './recipes.service';

@Component({
  selector: 'app-recipe-import-dialog',
  imports: [MatDialogModule, MatButtonModule, MatIconModule],
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-height: 0;
      }
      textarea {
        width: 100%;
        min-height: 12rem;
        padding: 0.75rem;
        font: inherit;
        color: var(--text);
        background: var(--bg);
        border: 1px solid var(--mat-sys-outline-variant);
        border-radius: 12px;
      }
      .error {
        color: var(--negative);
      }
    `,
  ],
  template: `
    <h2 mat-dialog-title>Importar receta</h2>
    <mat-dialog-content>
      <p>1. Copia el formato y dáselo a una IA junto con tu receta.</p>
      <button mat-stroked-button type="button" (click)="copy()">
        <mat-icon>content_copy</mat-icon>
        Copiar formato
      </button>
      @if (manual()) {
        <p>Cópialo desde aquí:</p>
        <textarea readonly aria-label="Formato para la IA" [value]="prompt"></textarea>
      }
      <p>2. Pega aquí la respuesta de la IA.</p>
      <textarea #source aria-label="Respuesta de la IA" (input)="error.set('')"></textarea>
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Cancelar</button>
      <button mat-flat-button type="button" (click)="submit(source.value)">Importar</button>
    </mat-dialog-actions>
  `,
})
export class RecipeImportDialogComponent {
  private readonly lookups = inject<RecipeLookups>(MAT_DIALOG_DATA);
  private readonly ref =
    inject<MatDialogRef<RecipeImportDialogComponent, ImportedRecipe>>(MatDialogRef);
  private readonly notify = inject(NotifyService);

  protected readonly prompt = importPrompt(this.lookups);
  protected readonly manual = signal(false);
  protected readonly error = signal('');

  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.prompt);
      this.notify.success('Formato copiado');
    } catch {
      this.manual.set(true);
    }
  }

  protected submit(source: string): void {
    try {
      this.ref.close(parseRecipe(source, this.lookups));
    } catch (e) {
      this.error.set((e as Error).message);
    }
  }
}