import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Row } from '../../core/catalog.service';
import { ConfirmService } from '../../core/confirm.service';
import { NotifyService } from '../../core/notify.service';
import { dialogSize } from '../../shared/dialog-size';
import { ShoppingDialogData, ShoppingItemDialogComponent } from './shopping-item-dialog.component';
import { CategoryGroup, ShoppingItem, ShoppingService } from './shopping.service';

@Component({
  selector: 'app-shopping-page',
  imports: [MatButtonModule, MatCheckboxModule, MatIconModule],
  host: { '(document:keydown.escape)': 'cancelSelection()' },
  styleUrl: './shopping-page.component.scss',
  template: `
    <div class="dash-head">
      <h1>Lista de la compra</h1>
      @if (!selecting()) {
        <button mat-button type="button" (click)="selecting.set(true)">Seleccionar</button>
      }
    </div>

    <form class="quick" (submit)="add($event, input)">
      <input
        #input
        type="text"
        placeholder="Añadir artículo"
        aria-label="Nuevo artículo"
        maxlength="80"
        enterkeyhint="send"
        autocomplete="off"
      />
      <button mat-fab type="submit" aria-label="Añadir" (pointerdown)="$event.preventDefault()">
        <mat-icon>add</mat-icon>
      </button>
    </form>

    <div class="chips" role="group" aria-label="Filtrar">
      <button type="button" [attr.aria-pressed]="filter() === null" (click)="setFilter(null)">
        Todas
      </button>
      @for (group of groups(); track group.type.id) {
        @for (c of group.categories; track c.id) {
          <button type="button" [attr.aria-pressed]="filter() === c.id" (click)="setFilter(c.id)">
            {{ c['name'] }}
          </button>
        }
      }
    </div>

    <ul>
      @for (item of visible(); track item.id) {
        <li
          [id]="'item-' + item.id"
          [class.bought]="item.bought"
          [class.selected]="selected().has(item.id)"
          [class.highlight]="highlight() === item.id"
          [class.selecting]="selecting()"
        >
          <mat-checkbox
            [checked]="selected().has(item.id)"
            [aria-label]="'Seleccionar ' + item.name"
            (change)="toggleSelected(item.id)"
          />
          <button
            type="button"
            class="main"
            [attr.aria-pressed]="selecting() ? selected().has(item.id) : item.bought"
            (click)="onClick($event, item)"
            (pointerdown)="pressStart($event, item.id)"
            (pointermove)="pressMove($event)"
            (pointerup)="pressEnd()"
            (pointercancel)="pressEnd()"
            (pointerleave)="pressEnd()"
            (contextmenu)="$event.preventDefault()"
          >
            <span>{{ item.name }} <small>{{ amount(item) }}</small></span>
            <small>{{ detail(item) }}</small>
          </button>
          @if (!selecting()) {
            <button mat-icon-button type="button" aria-label="Editar" (click)="edit(item)">
              <mat-icon>edit</mat-icon>
            </button>
            <button mat-icon-button type="button" aria-label="Borrar" (click)="remove([item.id])">
              <mat-icon>delete</mat-icon>
            </button>
          }
        </li>
      } @empty {
        <li class="empty">No hay nada en la lista.</li>
      }
    </ul>

    @if (selecting()) {
      <div class="bar" role="toolbar" aria-label="Selección">
        <strong>{{ selected().size }}</strong>
        <button mat-button type="button" (click)="selectAll()">Todo</button>
        <button mat-button type="button" (click)="cancelSelection()">Cancelar</button>
        <button
          mat-flat-button
          type="button"
          [disabled]="!selected().size"
          (click)="remove([...selected()])"
        >
          Borrar
        </button>
      </div>
    } @else if (boughtIds().length) {
      <button mat-stroked-button type="button" (click)="remove(boughtIds())">
        Vaciar comprados ({{ boughtIds().length }})
      </button>
    }
  `,
})
export class ShoppingPageComponent {
  private readonly shopping = inject(ShoppingService);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmService);
  private readonly notify = inject(NotifyService);

  private readonly items = signal<ShoppingItem[]>([]);
  private readonly units = signal<Row[]>([]);
  protected readonly groups = signal<CategoryGroup[]>([]);
  protected readonly filter = signal<number | null>(null);
  protected readonly selecting = signal(false);
  protected readonly selected = signal<ReadonlySet<number>>(new Set());
  protected readonly highlight = signal<number | null>(null);

  protected readonly visible = computed(() => {
    const filter = this.filter();
    return this.items()
      .filter((i) => filter === null || i.categoryIds.includes(filter))
      .sort((a, b) => Number(a.bought) - Number(b.bought) || b.id - a.id);
  });
  protected readonly boughtIds = computed(() =>
    this.visible()
      .filter((i) => i.bought)
      .map((i) => i.id),
  );

  private timer: ReturnType<typeof setTimeout> | undefined;
  private start = { x: 0, y: 0 };
  private longPressed = false;
  private anchor: number | null = null;
  private loads = 0;

  constructor() {
    void this.loadLookups();
    void this.load();
    const stop = this.shopping.watch(() => void this.load());
    inject(DestroyRef).onDestroy(() => {
      stop();
      this.pressEnd();
    });
  }

  protected async add(event: Event, input: HTMLInputElement): Promise<void> {
    event.preventDefault();
    const name = input.value.trim();
    if (!name) return;
    const pending = this.items().find(
      (i) => !i.bought && i.name.toLowerCase() === name.toLowerCase(),
    );
    const filter = this.filter();
    input.value = '';
    input.focus();
    try {
      const id = await this.shopping.add(name, filter === null ? [] : [filter]);
      await this.load();
      if (pending) this.flash(id);
    } catch {
      input.value ||= name;
      this.notify.error('No se pudo añadir');
    }
  }

  protected setFilter(id: number | null): void {
    this.filter.set(id);
    this.cancelSelection();
  }

  protected amount(item: ShoppingItem): string {
    const unit = this.units().find((u) => u.id === item.unit_id)?.['name'] ?? '';
    return `${item.quantity ?? ''} ${unit}`.trim();
  }

  protected detail(item: ShoppingItem): string {
    const names = this.groups()
      .flatMap((g) => g.categories)
      .filter((c) => item.categoryIds.includes(c.id))
      .map((c) => c['name']);
    return [names.join(', '), item.note].filter(Boolean).join(' · ');
  }

  protected onClick(event: MouseEvent, item: ShoppingItem): void {
    if (this.longPressed) {
      this.longPressed = false;
      return;
    }
    if (event.shiftKey && this.anchor !== null) {
      this.selectRange(item.id);
    } else if (this.selecting() || event.ctrlKey || event.metaKey) {
      this.toggleSelected(item.id);
    } else {
      void this.toggleBought(item);
    }
  }

  protected pressStart(event: PointerEvent, id: number): void {
    this.pressEnd();
    this.longPressed = false;
    if (event.pointerType === 'mouse') return;
    this.start = { x: event.clientX, y: event.clientY };
    this.timer = setTimeout(() => {
      this.longPressed = true;
      if (!this.selected().has(id)) this.toggleSelected(id);
    }, 500);
  }

  protected pressMove(event: PointerEvent): void {
    const moved = Math.hypot(event.clientX - this.start.x, event.clientY - this.start.y);
    if (moved > 10) this.pressEnd();
  }

  protected pressEnd(): void {
    clearTimeout(this.timer);
  }

  protected toggleSelected(id: number): void {
    const next = new Set(this.selected());
    if (!next.delete(id)) next.add(id);
    this.anchor = id;
    this.selected.set(next);
    this.selecting.set(true);
  }

  protected selectAll(): void {
    this.selected.set(new Set(this.visible().map((i) => i.id)));
  }

  protected cancelSelection(): void {
    this.selecting.set(false);
    this.selected.set(new Set());
    this.anchor = null;
  }

  protected edit(item: ShoppingItem): void {
    this.dialog
      .open<ShoppingItemDialogComponent, ShoppingDialogData, boolean>(ShoppingItemDialogComponent, {
        ...dialogSize(),
        data: { item, groups: this.groups(), units: this.units() },
      })
      .afterClosed()
      .subscribe((saved) => {
        if (saved) void this.load();
      });
  }

  protected async remove(ids: number[]): Promise<void> {
    const result = await this.confirm.ask({
      title: 'Eliminar',
      message: ids.length === 1 ? '¿Eliminar el artículo?' : `¿Eliminar ${ids.length} artículos?`,
      confirmLabel: 'Eliminar',
      cancelLabel: 'Cancelar',
      danger: true,
    });
    if (result !== 'confirm') return;
    try {
      await this.shopping.remove(ids);
      this.cancelSelection();
      await this.load();
    } catch {
      this.notify.error('No se pudo eliminar');
    }
  }

  private selectRange(id: number): void {
    const ids = this.visible().map((i) => i.id);
    const [from, to] = [ids.indexOf(this.anchor!), ids.indexOf(id)].sort((a, b) => a - b);
    if (from < 0) return;
    this.selected.set(new Set([...this.selected(), ...ids.slice(from, to + 1)]));
    this.selecting.set(true);
  }

  private async toggleBought(item: ShoppingItem): Promise<void> {
    const bought = !item.bought;
    this.items.update((all) => all.map((i) => (i.id === item.id ? { ...i, bought } : i)));
    try {
      await this.shopping.setBought(item.id, bought);
    } catch {
      this.notify.error('No se pudo actualizar');
      await this.load();
    }
  }

  private flash(id: number): void {
    this.highlight.set(id);
    document.getElementById(`item-${id}`)?.scrollIntoView({ block: 'center' });
    setTimeout(() => this.highlight.set(null), 1500);
  }

  private async load(): Promise<void> {
    const load = ++this.loads;
    try {
      const items = await this.shopping.items();
      if (load !== this.loads) return;
      this.items.set(items);
      const alive = new Set(items.map((i) => i.id));
      this.selected.update((s) => new Set([...s].filter((id) => alive.has(id))));
    } catch {
      this.notify.error('No se pudo cargar la lista');
    }
  }

  private async loadLookups(): Promise<void> {
    try {
      const { groups, units } = await this.shopping.lookups();
      this.groups.set(groups);
      this.units.set(units);
    } catch {
      this.notify.error('No se pudieron cargar las categorías');
    }
  }
}
