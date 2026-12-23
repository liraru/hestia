import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { CatalogService, Row } from '../../core/catalog.service';
import { NotifyService } from '../../core/notify.service';
import { Master } from './masters.config';

export interface MasterDialogData {
  master: Master;
  row: Row | null;
}

@Component({
  selector: 'app-master-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
  ],
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-height: 0;
      }
      form {
        display: grid;
        gap: 1rem;
        padding-top: 0.5rem;
      }
    `,
  ],
  template: `
    <h2 mat-dialog-title>{{ data.row ? 'Editar' : 'Añadir' }} · {{ data.master.label }}</h2>
    <mat-dialog-content>
      <form id="master-form" [formGroup]="form" (ngSubmit)="save()" novalidate>
        @for (field of data.master.fields; track field.key) {
          <mat-form-field>
            <mat-label>{{ field.label }}</mat-label>
            @if (field.type === 'select' || field.type === 'multiselect') {
              <mat-select
                [formControlName]="field.key"
                [multiple]="field.type === 'multiselect'"
              >
                @for (option of field.options; track option.value) {
                  <mat-option [value]="option.value">{{ option.label }}</mat-option>
                }
              </mat-select>
            } @else {
              <input matInput [type]="field.type" [formControlName]="field.key" maxlength="60" />
            }
            <mat-error>Campo obligatorio.</mat-error>
          </mat-form-field>
        }
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Cancelar</button>
      <button mat-flat-button type="submit" form="master-form" [disabled]="saving()">
        Guardar
      </button>
    </mat-dialog-actions>
  `,
})
export class MasterDialogComponent {
  protected readonly data = inject<MasterDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<MasterDialogComponent>>(MatDialogRef);
  private readonly catalog = inject(CatalogService);
  private readonly notify = inject(NotifyService);

  protected readonly saving = signal(false);

  protected readonly form = new FormGroup(
    Object.fromEntries(
      this.data.master.fields.map((field) => {
        const empty =
          field.type === 'number'
            ? 0
            : field.type === 'multiselect'
              ? (field.options ?? []).map((o) => o.value)
              : null;
        const control = new FormControl<unknown>(
          {
            value: this.data.row?.[field.key] ?? empty,
            disabled: !!this.data.row && !!field.fixed,
          },
          Validators.required,
        );
        return [field.key, control];
      }),
    ),
  );

  protected async save(): Promise<void> {
    // form.value excluye los campos fijos (deshabilitados)
    const values: Record<string, unknown> = { ...this.form.value };
    const name = values['name'];
    if (typeof name === 'string') {
      values['name'] = name.trim();
      if (!name.trim()) this.form.get('name')?.setValue(null);
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    try {
      await this.catalog.save(this.data.master.table, values, this.data.row?.id);
      this.notify.success('Guardado');
      this.ref.close(true);
    } catch (error) {
      const duplicated = (error as { code?: string }).code === '23505';
      this.notify.error(duplicated ? 'Ya existe con ese nombre' : 'No se pudo guardar');
    } finally {
      this.saving.set(false);
    }
  }
}