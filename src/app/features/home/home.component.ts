import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { CatalogService } from '../../core/catalog.service';
import { NotifyService } from '../../core/notify.service';
import { WeightService } from '../../core/weight.service';
import { PLACEHOLDER, imageFallback } from '../../shared/image-fallback';
import { Recipe, RecipesService } from '../recipes/recipes.service';
import { ShoppingItem, ShoppingService } from '../shopping/shopping.service';

@Component({
  selector: 'app-home',
  imports: [RouterLink, MatButtonModule, MatIconModule],
  styles: [
    `
      .grid {
        display: grid;
        gap: 1rem;
        align-items: start;
      }
      @media (min-width: 640px) {
        .grid {
          grid-template-columns: 1fr 1fr;
        }
      }
      h2 {
        margin: 0 0 0.5rem;
        font-size: 1.1rem;
      }
      h2 a {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        color: var(--gold);
        text-decoration: none;
      }
      .big {
        font-size: 2rem;
        margin: 0;
      }
      svg {
        width: 100%;
        height: 48px;
        stroke: var(--gold);
        fill: none;
      }
      .thumbs {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 0.5rem;
        margin-bottom: 0.75rem;
      }
      .thumbs a {
        color: var(--text);
        font-size: 0.85rem;
        text-decoration: none;
        overflow-wrap: anywhere;
      }
      img {
        width: 100%;
        aspect-ratio: 1;
        object-fit: cover;
        border-radius: 12px;
      }
    `,
  ],
  template: `
    <h1>Hola, {{ auth.profile()?.name }}</h1>
    <div class="grid">
      <section class="card">
        <h2><a routerLink="/peso"><mat-icon>monitor_weight</mat-icon>Peso</a></h2>
        @if (weight(); as w) {
          <p class="big">{{ w.current }} kg</p>
          @if (w.diff !== null) {
            <p>{{ w.diff > 0 ? '+' : '' }}{{ w.diff }} kg desde el registro anterior</p>
          }
          <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
            <polyline [attr.points]="w.points" stroke-width="2" vector-effect="non-scaling-stroke" />
          </svg>
          @if (w.left !== null) {
            <p>{{ w.left === 0 ? '¡Objetivo alcanzado!' : 'Faltan ' + w.left + ' kg para el objetivo' }}</p>
          }
        } @else {
          <p>Aún no hay registros.</p>
        }
      </section>

      <section class="card">
        <h2>
          <a routerLink="/compra">
            <mat-icon>shopping_cart</mat-icon>Compra · {{ pending().length }} pendientes
          </a>
        </h2>
        @for (item of pending().slice(0, 5); track item.id) {
          <p>{{ item.name }}</p>
        } @empty {
          <p>Nada pendiente.</p>
        }
        <a mat-stroked-button routerLink="/compra"><mat-icon>add</mat-icon>Añadir</a>
      </section>

      <section class="card">
        <h2>
          <a routerLink="/recetas">
            <mat-icon>menu_book</mat-icon>Recetas · {{ recipes().length }}
          </a>
        </h2>
        <div class="thumbs">
          @for (r of recipes().slice(0, 3); track r.id) {
            <a [routerLink]="['/recetas', r.id]">
              <img [src]="r.image_url || placeholder" alt="" (error)="fallback($event)" />
              {{ r.title }}
            </a>
          }
        </div>
        <a mat-stroked-button routerLink="/recetas/nueva"><mat-icon>add</mat-icon>Nueva</a>
      </section>

      <section class="card">
        <h2><a routerLink="/maestros"><mat-icon>tune</mat-icon>Maestros</a></h2>
        <p>{{ counts() }}</p>
      </section>
    </div>
  `,
})
export class HomeComponent {
  protected readonly auth = inject(AuthService);
  private readonly weights = inject(WeightService);
  private readonly shopping = inject(ShoppingService);
  private readonly recipeService = inject(RecipesService);
  private readonly catalog = inject(CatalogService);
  private readonly notify = inject(NotifyService);

  protected readonly placeholder = PLACEHOLDER;
  protected readonly fallback = imageFallback;
  protected readonly pending = signal<ShoppingItem[]>([]);
  protected readonly recipes = signal<Recipe[]>([]);
  protected readonly counts = signal('');

  protected readonly weight = computed(() => {
    const records = this.weights.records(); // de más reciente a más antiguo
    if (!records.length) return null;
    const round = (v: number) => Math.round(v * 10) / 10;
    const current = records[0].weight;
    const target = this.auth.profile()?.target ?? null;
    const last = records.slice(0, 20).reverse().map((r) => r.weight);
    const min = Math.min(...last);
    const span = Math.max(...last) - min || 1;
    const step = 100 / Math.max(last.length - 1, 1);
    return {
      current,
      diff: records[1] ? round(current - records[1].weight) : null,
      // el objetivo se entiende alcanzado al llegar desde el primer registro
      left:
        target === null
          ? null
          : (records[records.length - 1].weight >= target ? current <= target : current >= target)
            ? 0
            : round(Math.abs(current - target)),
      points: last.map((w, i) => `${i * step},${38 - ((w - min) / span) * 36}`).join(' '),
    };
  });

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const [items, recipes, types, categories] = await Promise.all([
        this.shopping.items(),
        this.recipeService.list(),
        this.catalog.list('category_types'),
        this.catalog.list('categories'),
      ]);
      this.pending.set(items.filter((i) => !i.bought));
      this.recipes.set(recipes);
      this.counts.set(`${types.length} tipos · ${categories.length} categorías`);
    } catch {
      this.notify.error('No se pudo cargar el inicio');
    }
  }
}