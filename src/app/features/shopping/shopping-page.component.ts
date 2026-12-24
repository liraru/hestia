import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatSelectModule } from '@angular/material/select';
import { Row } from '../../core/catalog.service';
import { ConfirmService } from '../../core/confirm.service';
import { NotifyService } from '../../core/notify.service';
import { dialogSize } from '../../shared/dialog-size';
import { ShoppingDialogData, ShoppingItemDialogComponent } from './shopping-item-dialog.component';
import { CategoryGroup, ShoppingItem, ShoppingService } from './shopping.service';

const DEFAULT_CATEGORY = 'super';

/** Orden alfabético en español: ignora tildes y mayúsculas y ordena bien los números. */
const collator = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

/** Sin tildes ni mayúsculas, para comparar nombres. */
const plain = (value: unknown) =>
  String(value)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase();

@Component({
  selector: 'app-shopping-page',
  imports: [
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
    MatSelectModule,
  ],
  host: { '(document:keydown.escape)': 'cancelSelection()' },
  styleUrl: './shopping-page.component.scss',
  template: `
    <div class="dash-head">
      <h1>Lista de la compra</h1>
      @if (!selecting()) {
        <button mat-button type="button" (click)="selecting.set(true)">Seleccionar</button>
      }
    </div>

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

    @for (block of blocks(); track block.key) {
      <section class="block" [class.done]="block.key === 'bought'">
        @if (block.key === 'bought') {
          <h2>
            <button
              type="button"
              class="toggle"
              [attr.aria-expanded]="showBought()"
              (click)="showBought.set(!showBought())"
            >
              <span>Comprado ({{ block.items.length }})</span>
              <mat-icon>{{ showBought() ? 'expand_less' : 'expand_more' }}</mat-icon>
            </button>
          </h2>
        } @else {
          <h2>Pendiente de comprar ({{ block.items.length }})</h2>
        }

        @if (block.key === 'pending' || showBought()) {
          <ul>
            @for (item of block.items; track item.id) {
              <li
                [id]="'item-' + item.id"
                [class.selecting]="selecting()"
                [class.selected]="selected().has(item.id)"
                [class.highlight]="highlight() === item.id"
              >
                @if (selecting()) {
                  <mat-icon class="mark" aria-hidden="true">
                    {{ selected().has(item.id) ? 'check_circle' : 'radio_button_unchecked' }}
                  </mat-icon>
                } @else {
                  <mat-checkbox
                    [checked]="item.bought"
                    [aria-label]="'Comprado: ' + item.name"
                    (change)="toggleBought(item)"
                  />
                }
                <button
                  type="button"
                  class="main"
                  [attr.aria-pressed]="selecting() ? selected().has(item.id) : null"
                  (click)="onClick($event, item)"
                  (pointerdown)="pressStart($event, item.id)"
                  (pointermove)="pressMove($event)"
                  (pointerup)="pressEnd()"
                  (pointercancel)="pressEnd()"
                  (pointerleave)="pressEnd()"
                  (contextmenu)="onContextMenu($event, item.id)"
                >
                  <span class="title">
                    <span class="name">{{ item.name }}</span>
                    <small class="amount">{{ amount(item) }}</small>
                  </span>
                  <small class="detail">{{ detail(item) }}</small>
                </button>
                @if (!selecting()) {
                  <!-- Escritorio: botones a la vista -->
                  <span class="wide-actions">
                    <button mat-icon-button type="button" aria-label="Editar" (click)="edit(item)">
                      <mat-icon>edit</mat-icon>
                    </button>
                    <button
                      mat-icon-button
                      type="button"
                      aria-label="Eliminar"
                      (click)="remove([item.id])"
                    >
                      <mat-icon>delete</mat-icon>
                    </button>
                  </span>
                  <!-- Móvil: menú contextual -->
                  <span class="compact-actions">
                    <button
                      mat-icon-button
                      type="button"
                      [attr.aria-label]="'Opciones de ' + item.name"
                      [matMenuTriggerFor]="itemMenu"
                      [matMenuTriggerData]="{ item: item }"
                    >
                      <mat-icon>more_vert</mat-icon>
                    </button>
                  </span>
                }
              </li>
            } @empty {
              <li class="empty">Nada pendiente.</li>
            }
          </ul>
          @if (block.key === 'bought' && !selecting()) {
            <button mat-stroked-button type="button" (click)="remove(boughtIds())">
              <mat-icon>delete_sweep</mat-icon>
              Vaciar comprados
            </button>
          }
        }
      </section>
    }

    <mat-menu #itemMenu="matMenu" xPosition="before">
      <ng-template matMenuContent let-item="item">
        <button mat-menu-item type="button" (click)="edit(item)">
          <mat-icon>edit</mat-icon>
          <span>Editar</span>
        </button>
        <button mat-menu-item type="button" (click)="remove([item.id])">
          <mat-icon>delete</mat-icon>
          <span>Eliminar</span>
        </button>
      </ng-template>
    </mat-menu>

    <div class="dock" [style.bottom.px]="keyboard()">
      @if (selecting()) {
        <div class="row" role="toolbar" aria-label="Selección">
          <strong>{{ selected().size }} seleccionados</strong>
          <span class="spacer"></span>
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
      } @else {
        <form class="row" (submit)="add($event, input)">
          <mat-form-field class="new-name">
            <input
              matInput
              #input
              type="text"
              placeholder="Añadir artículo"
              aria-label="Nuevo artículo"
              maxlength="80"
              enterkeyhint="send"
              autocomplete="off"
            />
          </mat-form-field>
          <mat-form-field class="new-category">
            <mat-select
              aria-label="Categoría"
              [value]="newCategory()"
              (selectionChange)="newCategory.set($event.value)"
            >
              <mat-option [value]="null">Sin categoría</mat-option>
              @for (group of groups(); track group.type.id) {
                <mat-optgroup [label]="$any(group.type['name'])">
                  @for (c of group.categories; track c.id) {
                    <mat-option [value]="c.id">{{ c['name'] }}</mat-option>
                  }
                </mat-optgroup>
              }
            </mat-select>
          </mat-form-field>
          <button mat-icon-button type="submit" aria-label="Añadir" (pointerdown)="$event.preventDefault()">
            <mat-icon>add</mat-icon>
          </button>
        </form>
      }
    </div>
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
  protected readonly newCategory = signal<number | null>(null);
  protected readonly showBought = signal(false);
  protected readonly selecting = signal(false);
  protected readonly selected = signal<ReadonlySet<number>>(new Set());
  protected readonly highlight = signal<number | null>(null);
  /** Píxeles que tapa el teclado en pantalla. */
  protected readonly keyboard = signal(0);

  private readonly visible = computed(() => {
    const filter = this.filter();
    return this.items()
      .filter((i) => filter === null || i.categoryIds.includes(filter))
      .sort((a, b) => collator.compare(a.name, b.name) || a.id - b.id);
  });
  protected readonly blocks = computed(() => {
    const pending = this.visible().filter((i) => !i.bought);
    const bought = this.visible().filter((i) => i.bought);
    return [
      { key: 'pending', items: pending },
      ...(bought.length ? [{ key: 'bought', items: bought }] : []),
    ];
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
    const unfollow = this.followKeyboard();
    inject(DestroyRef).onDestroy(() => {
      stop();
      unfollow();
      this.pressEnd();
    });
  }

  /**
   * En iOS el teclado no encoge la página y taparía la barra fija: se sube lo que ocupa.
   * Donde sí la encoge (ver `interactive-widget` en index.html) el resultado es 0.
   */
  private followKeyboard(): () => void {
    const viewport = window.visualViewport;
    if (!viewport) return () => {};
    const update = () => {
      // Con zoom de pellizco no se mueve nada
      const covered = window.innerHeight - viewport.height - viewport.offsetTop;
      this.keyboard.set(viewport.scale > 1.01 ? 0 : Math.max(0, Math.round(covered)));
    };
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }

  protected async add(event: Event, input: HTMLInputElement): Promise<void> {
    event.preventDefault();
    const name = input.value.trim();
    if (!name || this.selecting()) return;
    const pending = this.items().find(
      (i) => !i.bought && i.name.toLowerCase() === name.toLowerCase(),
    );
    const category = this.newCategory();
    input.value = '';
    input.focus();
    try {
      const id = await this.shopping.add(name, category === null ? [] : [category]);
      await this.load();
      if (pending) this.flash(id);
    } catch {
      input.value ||= name;
      this.notify.error('No se pudo añadir');
    }
  }

  protected setFilter(id: number | null): void {
    this.filter.set(id);
    // Así lo que se añade queda visible con el filtro activo
    this.newCategory.set(id ?? this.defaultCategory());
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

  /** En macOS, Ctrl + clic no lanza `click`, sino el menú contextual. */
  protected onContextMenu(event: MouseEvent, id: number): void {
    event.preventDefault();
    if (event.ctrlKey) this.toggleSelected(id);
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

  private toggleSelected(id: number): void {
    const next = new Set(this.selected());
    if (!next.delete(id)) next.add(id);
    this.anchor = id;
    this.selected.set(next);
    this.selecting.set(true);
  }

  protected selectAll(): void {
    this.selected.set(new Set(this.shownIds()));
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

  protected async toggleBought(item: ShoppingItem): Promise<void> {
    if (this.selecting()) return;
    const bought = !item.bought;
    this.items.update((all) => all.map((i) => (i.id === item.id ? { ...i, bought } : i)));
    try {
      await this.shopping.setBought(item.id, bought);
    } catch {
      this.notify.error('No se pudo actualizar');
      await this.load();
    }
  }

  /** Artículos a la vista, en el orden en que aparecen. */
  private shownIds(): number[] {
    return this.blocks()
      .filter((b) => b.key === 'pending' || this.showBought())
      .flatMap((b) => b.items.map((i) => i.id));
  }

  private selectRange(id: number): void {
    const ids = this.shownIds();
    const [from, to] = [ids.indexOf(this.anchor!), ids.indexOf(id)].sort((a, b) => a - b);
    if (from < 0) return;
    this.selected.set(new Set([...this.selected(), ...ids.slice(from, to + 1)]));
    this.selecting.set(true);
  }

  private defaultCategory(): number | null {
    const categories = this.groups().flatMap((g) => g.categories);
    return categories.find((c) => plain(c['name']) === DEFAULT_CATEGORY)?.id ?? null;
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
      this.newCategory.set(this.filter() ?? this.defaultCategory());
    } catch {
      this.notify.error('No se pudieron cargar las categorías');
    }
  }
}