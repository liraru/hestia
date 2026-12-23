import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Row, unitsFor } from '../../core/catalog.service';
import { NotifyService } from '../../core/notify.service';
import { CategoryGroup, ShoppingItem, ShoppingService } from './shopping.service';

export interface ShoppingDialogData {
  item: ShoppingItem;
  groups: CategoryGroup[];
  units: Row[];
}

@Component({
  selector: 'app-shopping-item-dialog',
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
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 1rem;
        padding-top: 0.5rem;
      }
      .full {
        grid-column: 1 / -1;
      }
    `,
  ],
  template: `
    <h2 mat-dialog-title>Editar artículo</h2>
    <mat-dialog-content>
      <form id="item-form" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <mat-form-field class="full">
          <mat-label>Nombre</mat-label>
          <input matInput formControlName="name" maxlength="80" />
          <mat-error>Campo obligatorio.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Cantidad</mat-label>
          <input matInput type="number" inputmode="decimal" formControlName="quantity" />
          <mat-error>Debe ser mayor que 0.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Unidad</mat-label>
          <mat-select formControlName="unit_id">
            <mat-option [value]="null">Sin unidad</mat-option>
            @for (unit of units; track unit.id) {
              <mat-option [value]="unit.id">{{ unit['name'] }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        @for (group of data.groups; track group.type.id) {
          <mat-form-field class="full">
            <mat-label>{{ group.type['name'] }}</mat-label>
            <mat-select
              multiple
              [value]="selectedIn(group)"
              (selectionChange)="choose(group, $event.value)"
            >
              @for (category of group.categories; track category.id) {
                <mat-option [value]="category.id">{{ category['name'] }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        }
        <mat-form-field class="full">
          <mat-label>Nota</mat-label>
          <textarea matInput formControlName="note" rows="2" maxlength="200"></textarea>
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Cancelar</button>
      <button mat-flat-button type="submit" form="item-form" [disabled]="saving()">Guardar</button>
    </mat-dialog-actions>
  `,
})
export class ShoppingItemDialogComponent {
  protected readonly data = inject<ShoppingDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<ShoppingItemDialogComponent>>(MatDialogRef);
  private readonly shopping = inject(ShoppingService);
  private readonly notify = inject(NotifyService);

  protected readonly units = unitsFor(this.data.units, 'shopping', this.data.item.unit_id);
  protected readonly saving = signal(false);
  private categoryIds = [...this.data.item.categoryIds];

  protected readonly form = inject(FormBuilder).group({
    name: [this.data.item.name, [Validators.required, Validators.pattern(/.*\S.*/)]],
    quantity: [this.data.item.quantity, Validators.min(0.01)],
    unit_id: [this.data.item.unit_id],
    note: [this.data.item.note],
  });

  protected selectedIn(group: CategoryGroup): number[] {
    return group.categories.map((c) => c.id).filter((id) => this.categoryIds.includes(id));
  }

  protected choose(group: CategoryGroup, chosen: number[]): void {
    const inGroup = new Set(group.categories.map((c) => c.id));
    this.categoryIds = [...this.categoryIds.filter((id) => !inGroup.has(id)), ...chosen];
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    try {
      await this.shopping.save({
        ...this.data.item,
        name: v.name!.trim(),
        quantity: v.quantity,
        unit_id: v.unit_id,
        note: v.note?.trim() || null,
        categoryIds: this.categoryIds,
      });
      this.ref.close(true);
    } catch {
      this.notify.error('No se pudo guardar (¿ya existe ese nombre?)');
    } finally {
      this.saving.set(false);
    }
  }
}