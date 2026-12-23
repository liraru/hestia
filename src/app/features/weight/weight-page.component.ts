import { Component, inject } from '@angular/core';
import { formatDate } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../core/auth.service';
import { ConfirmService } from '../../core/confirm.service';
import { NotifyService } from '../../core/notify.service';
import { WeightService } from '../../core/weight.service';
import { WeightRecord } from '../../core/models';
import { GoalCardComponent } from './goal-card.component';
import { ImcLevelsCardComponent } from './imc-levels-card.component';
import { WeightChartComponent } from './weight-chart.component';
import { WeightTableComponent } from './weight-table.component';
import { RecordDialogComponent, RecordDialogData } from './record-dialog.component';

@Component({
  selector: 'app-weight-page',
  imports: [
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    GoalCardComponent,
    ImcLevelsCardComponent,
    WeightChartComponent,
    WeightTableComponent,
  ],
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        gap: 1rem;
      }
    `,
  ],
  template: `
    <div class="dash-head">
      <h1>Control de peso</h1>
      <button mat-flat-button type="button" class="only-desktop" (click)="openRecord(null)">
        <mat-icon>add</mat-icon>
        Añadir registro
      </button>
    </div>

    <app-weight-chart [records]="weights.records()" [target]="auth.profile()?.target ?? null" />

    <div class="stats-grid">
      <app-imc-levels-card
        [records]="weights.records()"
        [height]="auth.profile()?.height ?? null"
      />
      <app-goal-card [records]="weights.records()" [target]="auth.profile()?.target ?? null" />
    </div>

    <mat-card>
      <mat-card-header>
        <mat-card-title>Últimos registros</mat-card-title>
      </mat-card-header>
      <mat-card-content>
        <app-weight-table
          [records]="weights.records()"
          [target]="auth.profile()?.target ?? null"
          (edit)="openRecord($event)"
          (remove)="askDelete($event)"
        />
      </mat-card-content>
    </mat-card>

    <button mat-fab type="button" class="fab" aria-label="Añadir registro" (click)="openRecord(null)">
      <mat-icon>add</mat-icon>
    </button>
  `,
})
export class WeightPageComponent {
  protected readonly auth = inject(AuthService);
  protected readonly weights = inject(WeightService);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmService);
  private readonly notify = inject(NotifyService);

  protected openRecord(record: WeightRecord | null): void {
    const mobile = typeof matchMedia === 'function' && matchMedia('(max-width: 640px)').matches;
    this.dialog.open<RecordDialogComponent, RecordDialogData>(RecordDialogComponent, {
      data: { record, mobile },
      disableClose: true,
      ...(mobile
        ? {
            width: '100vw',
            maxWidth: '100vw',
            height: '100dvh',
            maxHeight: '100dvh',
            panelClass: 'record-dialog-fs',
          }
        : { width: '30rem', maxWidth: '95vw' }),
    });
  }

  protected async askDelete(r: WeightRecord): Promise<void> {
    const result = await this.confirm.ask({
      title: 'Eliminar registro',
      message: `¿Eliminar el registro del ${formatDate(r.date, 'dd/MM/yyyy', 'es')}?\nEsta acción no se puede deshacer.`,
      confirmLabel: 'Eliminar',
      cancelLabel: 'Cancelar',
      danger: true,
    });
    if (result !== 'confirm') return;

    try {
      await this.weights.remove(r.record_id);
      this.notify.success('Registro eliminado');
    } catch {
      this.notify.error('No se pudo eliminar el registro');
    }
  }
}
