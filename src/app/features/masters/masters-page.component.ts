import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { CatalogService, Row } from '../../core/catalog.service';
import { ConfirmService } from '../../core/confirm.service';
import { NotifyService } from '../../core/notify.service';
import { dialogSize } from '../../shared/dialog-size';
import { MasterDialogComponent, MasterDialogData } from './master-dialog.component';
import { Field, MASTERS, Master, Option, SECTION_OPTIONS } from './masters.config';

@Component({
  selector: 'app-masters-page',
  imports: [MatButtonModule, MatIconModule, MatTableModule],
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        gap: 1rem;
      }
      .tabs {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
      }
      .tabs button {
        min-height: 44px;
      }
      .tabs .active {
        color: var(--gold);
        background: var(--surface);
      }
      .card {
        padding: 0.25rem 0.5rem;
        overflow-x: auto;
      }
      table {
        width: 100%;
        background: transparent;
      }
      th,
      td {
        padding-inline: 0.5rem !important;
        overflow-wrap: anywhere;
      }
      .actions {
        text-align: right;
        white-space: nowrap;
        width: 1%;
      }
    `,
  ],
  template: `
    <div class="dash-head">
      <h1>Maestros</h1>
      <button mat-flat-button type="button" (click)="open(null)">
        <mat-icon>add</mat-icon>
        Añadir
      </button>
    </div>

    <div class="tabs" role="group" aria-label="Maestro">
      @for (m of masters; track m.table) {
        <button
          mat-button
          type="button"
          [class.active]="m === master()"
          [attr.aria-pressed]="m === master()"
          (click)="select(m)"
        >
          {{ m.label }}
        </button>
      }
    </div>

    <div class="card">
      <table mat-table [dataSource]="rows()">
        @for (field of master().fields; track field.key) {
          <ng-container [matColumnDef]="field.key">
            <th mat-header-cell *matHeaderCellDef>{{ field.label }}</th>
            <td mat-cell *matCellDef="let row">{{ display(row, field) }}</td>
          </ng-container>
        }
        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef class="actions"></th>
          <td mat-cell *matCellDef="let row" class="actions">
            <button mat-icon-button type="button" aria-label="Editar" (click)="open(row)">
              <mat-icon>edit</mat-icon>
            </button>
            <button
              mat-icon-button
              type="button"
              [attr.aria-label]="row['is_system'] ? 'Protegido' : 'Eliminar'"
              [disabled]="row['is_system']"
              (click)="remove(row)"
            >
              <mat-icon>{{ row['is_system'] ? 'lock' : 'delete' }}</mat-icon>
            </button>
          </td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="columns()"></tr>
        <tr mat-row *matRowDef="let row; columns: columns()"></tr>
      </table>
      @if (!rows().length) {
        <p>No hay elementos.</p>
      }
    </div>
  `,
})
export class MastersPageComponent {
  private readonly catalog = inject(CatalogService);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmService);
  private readonly notify = inject(NotifyService);

  protected readonly masters = MASTERS;
  protected readonly master = signal<Master>(MASTERS[0]);
  protected readonly rows = signal<Row[]>([]);
  protected readonly columns = computed(() => [
    ...this.master().fields.map((f) => f.key),
    'actions',
  ]);
  private types: Option[] = [];

  constructor() {
    void this.load();
  }

  protected select(master: Master): void {
    if (master === this.master()) return;
    this.rows.set([]);
    this.master.set(master);
    void this.load();
  }

  protected display(row: Row, field: Field): unknown {
    const value = row[field.key];
    const options = field.options ?? this.types;
    const label = (v: unknown) => options.find((o) => o.value === v)?.label ?? '';
    if (field.type === 'multiselect') {
      return Array.isArray(value) ? value.map(label).join(', ') : '';
    }
    return field.type === 'select' ? label(value) : value;
  }

  protected open(row: Row | null): void {
    // El desplegable de tipos se rellena con lo que hay en la base de datos
    const current = this.master();
    const master: Master = {
      ...current,
      fields: current.fields.map((f) => (f.key === 'type_id' ? { ...f, options: this.types } : f)),
    };
    this.dialog
      .open<MasterDialogComponent, MasterDialogData, boolean>(MasterDialogComponent, {
        ...dialogSize(),
        data: { master, row },
      })
      .afterClosed()
      .subscribe((saved) => {
        if (saved) void this.load();
      });
  }

  protected async remove(row: Row): Promise<void> {
    const master = this.master();
    try {
      const used = await this.catalog.usage(master.usages, row.id);
      if (used.length) {
        this.notify.error(`No se puede eliminar: lo usan ${used.join(' y ')}`);
        return;
      }
      const result = await this.confirm.ask({
        title: 'Eliminar',
        message: `¿Eliminar «${row['name']}»?`,
        confirmLabel: 'Eliminar',
        cancelLabel: 'Cancelar',
        danger: true,
      });
      if (result !== 'confirm') return;
      await this.catalog.remove(master.table, row.id);
      this.notify.success('Eliminado');
      await this.load();
    } catch {
      this.notify.error('No se pudo eliminar');
    }
  }

  private async load(): Promise<void> {
    const master = this.master();
    try {
      const [types, rows] = await Promise.all([
        this.catalog.list('category_types', ['section', 'name']),
        this.catalog.list(master.table, master.orderBy),
      ]);
      if (master !== this.master()) return; // se ha cambiado de maestro mientras cargaba
      this.types = types.map((t) => {
        const section = SECTION_OPTIONS.find((s) => s.value === t['section'])?.label;
        return { value: t.id, label: `${t['name']} · ${section}` };
      });
      this.rows.set(rows);
    } catch {
      this.notify.error('No se pudieron cargar los datos');
    }
  }
}