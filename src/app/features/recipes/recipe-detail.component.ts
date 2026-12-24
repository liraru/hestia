import { Component, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule, MatMenuTrigger } from '@angular/material/menu';
import { ConfirmService } from '../../core/confirm.service';
import { NotifyService } from '../../core/notify.service';
import { PLACEHOLDER, imageFallback } from '../../shared/image-fallback';
import { MarkdownPipe } from '../../shared/markdown.pipe';
import { Ingredient, Recipe, RecipeLookups, RecipesService } from './recipes.service';

/** Mismo corte que el resto de estilos móviles. */
const MOBILE = '(max-width: 640px)';

@Component({
  selector: 'app-recipe-detail',
  imports: [RouterLink, MatButtonModule, MatIconModule, MatMenuModule, MarkdownPipe],
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        gap: 1rem;
        /* Nunca se parten palabras con guiones; solo salta lo que no cabe en una línea entera */
        -webkit-hyphens: none;
        hyphens: none;
        word-break: normal;
        overflow-wrap: break-word;
      }
      h1,
      li > span {
        min-width: 0;
      }
      img {
        width: 100%;
        max-height: 20rem;
        object-fit: cover;
        border-radius: var(--radius-card);
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      li {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
        min-height: 40px;
        --mat-icon-button-state-layer-size: 40px;
      }
      li + li {
        border-top: 1px solid var(--mat-sys-outline-variant);
      }
      /* Punto de anclaje del menú de la pulsación larga */
      .anchor {
        position: absolute;
        left: 1rem;
        bottom: 0;
      }

      /* Elaboración y notas: HTML generado desde Markdown, de ahí ::ng-deep */
      .prose {
        text-align: justify;
        line-height: 1.5;
      }
      .prose ::ng-deep :is(p, ul, ol) {
        margin: 0 0 1rem;
      }
      .prose ::ng-deep :is(ul, ol) {
        padding-left: 1.5rem;
      }
      .prose ::ng-deep li + li {
        margin-top: 0.75rem;
      }
      /* Sublistas y párrafos dentro de un punto */
      .prose ::ng-deep li > :is(p, ul, ol) {
        margin: 0.7rem 0 0;
      }
      .prose ::ng-deep li > p:first-child {
        margin-top: 0;
      }
      .prose ::ng-deep > :last-child {
        margin-bottom: 0;
      }

      @media (max-width: 640px) {
        li {
          min-height: 32px;
          padding: 0.25rem 0;
          user-select: none;
          -webkit-user-select: none;
          -webkit-touch-callout: none;
        }
        /* Oculto a la vista y sin ocupar sitio, pero disponible para lectores de pantalla */
        li > button {
          position: absolute;
          width: 1px;
          height: 1px;
          padding: 0;
          overflow: hidden;
          clip-path: inset(50%);
        }
        .prose {
          font-size: 0.9rem;
        }
      }
    `,
  ],
  template: `
    @if (recipe(); as r) {
      <div class="dash-head">
        <h1>{{ r.title }}</h1>
        <div>
          <a mat-icon-button routerLink="editar" aria-label="Editar"><mat-icon>edit</mat-icon></a>
          <button mat-icon-button type="button" aria-label="Eliminar" (click)="remove(r)">
            <mat-icon>delete</mat-icon>
          </button>
        </div>
      </div>
      <img [src]="r.image_url || placeholder" alt="" (error)="fallback($event)" />
      <p>{{ meta(r) }}</p>

      <section class="card">
        <h2>Ingredientes</h2>
        <ul>
          @for (i of r.ingredients; track $index) {
            <li
              (pointerdown)="pressStart($event, trigger)"
              (pointermove)="pressMove($event)"
              (pointerup)="pressEnd()"
              (pointercancel)="pressEnd()"
              (pointerleave)="pressEnd()"
              (contextmenu)="onContextMenu($event, trigger)"
            >
              <span>{{ line(i) }}</span>
              <span
                class="anchor"
                aria-hidden="true"
                #trigger="matMenuTrigger"
                [matMenuTriggerFor]="ingredientMenu"
                [matMenuTriggerData]="{ ingredient: i }"
              ></span>
              <button
                mat-icon-button
                type="button"
                [attr.aria-label]="'Añadir ' + i.name + ' a la compra'"
                (click)="addToShopping(i)"
              >
                <mat-icon>add_shopping_cart</mat-icon>
              </button>
            </li>
          }
        </ul>
      </section>

      <mat-menu #ingredientMenu="matMenu">
        <ng-template matMenuContent let-ingredient="ingredient">
          <button mat-menu-item type="button" (click)="addToShopping(ingredient)">
            <mat-icon>add_shopping_cart</mat-icon>
            <span>Añadir a la lista de la compra</span>
          </button>
        </ng-template>
      </mat-menu>

      <section class="card">
        <h2>Elaboración</h2>
        <div class="prose" [innerHTML]="r.steps | markdown"></div>
      </section>
      @if (r.notes) {
        <section class="card">
          <h2>Notas</h2>
          <div class="prose" [innerHTML]="r.notes | markdown"></div>
        </section>
      }
    }
  `,
})
export class RecipeDetailComponent {
  private readonly service = inject(RecipesService);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmService);
  private readonly notify = inject(NotifyService);
  private readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  protected readonly placeholder = PLACEHOLDER;
  protected readonly fallback = imageFallback;
  protected readonly recipe = signal<Recipe | null>(null);
  private readonly lookups = signal<RecipeLookups | null>(null);

  private timer: ReturnType<typeof setTimeout> | undefined;
  private start = { x: 0, y: 0 };

  constructor() {
    void Promise.all([this.service.get(this.id), this.service.lookups()])
      .then(([recipe, lookups]) => {
        this.lookups.set(lookups);
        this.recipe.set(recipe);
      })
      .catch(() => this.notify.error('No se pudo cargar la receta'));
    inject(DestroyRef).onDestroy(() => this.pressEnd());
  }

  /** Cantidad, medida y nombre en minúsculas. */
  protected line(i: Ingredient): string {
    const unit = this.lookups()?.units.find((u) => u.id === i.unit_id)?.['name'];
    return [i.quantity, unit, i.name]
      .filter((part) => part != null)
      .join(' ')
      .toLowerCase();
  }

  protected meta(r: Recipe): string {
    const l = this.lookups();
    return [
      l?.difficulties.find((d) => d.id === r.difficulty_id)?.['name'],
      r.servings && `${r.servings} raciones`,
      r.minutes && `${r.minutes} min`,
      ...(l?.groups ?? [])
        .flatMap((g) => g.categories)
        .filter((c) => r.categoryIds.includes(c.id))
        .map((c) => c['name']),
    ]
      .filter(Boolean)
      .join(' · ');
  }

  protected pressStart(event: PointerEvent, trigger: MatMenuTrigger): void {
    this.pressEnd();
    if (!window.matchMedia(MOBILE).matches || event.button !== 0) return;
    this.start = { x: event.clientX, y: event.clientY };
    this.timer = setTimeout(() => trigger.openMenu(), 500);
  }

  /** Si el dedo se desplaza, se está haciendo scroll y no una pulsación larga. */
  protected pressMove(event: PointerEvent): void {
    const moved = Math.hypot(event.clientX - this.start.x, event.clientY - this.start.y);
    if (moved > 10) this.pressEnd();
  }

  protected pressEnd(): void {
    clearTimeout(this.timer);
  }

  /** En Android la pulsación larga también lanza el menú contextual del navegador. */
  protected onContextMenu(event: Event, trigger: MatMenuTrigger): void {
    if (!window.matchMedia(MOBILE).matches) return;
    event.preventDefault();
    this.pressEnd();
    trigger.openMenu();
  }

  protected async addToShopping(i: Ingredient): Promise<void> {
    try {
      await this.service.addToShopping(i);
      this.notify.success(`${i.name} en la lista de la compra`);
    } catch {
      this.notify.error('No se pudo añadir');
    }
  }

  protected async remove(r: Recipe): Promise<void> {
    const result = await this.confirm.ask({
      title: 'Eliminar receta',
      message: `¿Eliminar «${r.title}»?`,
      confirmLabel: 'Eliminar',
      cancelLabel: 'Cancelar',
      danger: true,
    });
    if (result !== 'confirm') return;
    try {
      await this.service.remove(this.id);
      await this.router.navigate(['/recetas']);
    } catch {
      this.notify.error('No se pudo eliminar');
    }
  }
}
