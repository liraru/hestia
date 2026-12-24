import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { NotifyService } from '../../core/notify.service';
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
    </div>
  `,
})
export class HomeComponent {
  protected readonly auth = inject(AuthService);
  private readonly shopping = inject(ShoppingService);
  private readonly recipeService = inject(RecipesService);
  private readonly notify = inject(NotifyService);

  protected readonly placeholder = PLACEHOLDER;
  protected readonly fallback = imageFallback;
  protected readonly pending = signal<ShoppingItem[]>([]);
  protected readonly recipes = signal<Recipe[]>([]);

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const [items, recipes] = await Promise.all([
        this.shopping.items(),
        this.recipeService.list(),
      ]);
      this.pending.set(items.filter((i) => !i.bought));
      this.recipes.set(recipes);
    } catch {
      this.notify.error('No se pudo cargar el inicio');
    }
  }
}