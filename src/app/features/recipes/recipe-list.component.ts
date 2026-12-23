import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { NotifyService } from '../../core/notify.service';
import { PLACEHOLDER, imageFallback } from '../../shared/image-fallback';
import { Recipe, RecipeLookups, RecipesService } from './recipes.service';

@Component({
  selector: 'app-recipe-list',
  imports: [
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
  ],
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
      }
      .filters,
      .grid {
        display: grid;
        gap: 0.75rem;
      }
      @media (min-width: 640px) {
        .filters {
          grid-template-columns: repeat(3, 1fr);
        }
        .grid {
          grid-template-columns: repeat(3, 1fr);
        }
      }
      .grid a {
        display: block;
        overflow: hidden;
        color: var(--text);
        background: var(--surface);
        border-radius: var(--radius-card);
        text-decoration: none;
      }
      img {
        display: block;
        width: 100%;
        aspect-ratio: 5 / 3;
        object-fit: cover;
      }
      strong {
        display: block;
        padding: 0.75rem 1rem;
      }
    `,
  ],
  template: `
    <div class="dash-head">
      <h1>Recetario</h1>
      <a mat-flat-button routerLink="nueva"><mat-icon>add</mat-icon>Nueva</a>
    </div>

    <div class="filters">
      <mat-form-field>
        <mat-label>Buscar receta o ingrediente</mat-label>
        <input matInput type="search" (input)="search.set($any($event.target).value)" />
      </mat-form-field>
      <mat-form-field>
        <mat-label>Categoría</mat-label>
        <mat-select [value]="category()" (selectionChange)="category.set($event.value)">
          <mat-option [value]="null">Todas</mat-option>
          @for (group of lookups()?.groups; track group.type.id) {
            <mat-optgroup [label]="$any(group.type['name'])">
              @for (c of group.categories; track c.id) {
                <mat-option [value]="c.id">{{ c['name'] }}</mat-option>
              }
            </mat-optgroup>
          }
        </mat-select>
      </mat-form-field>
      <mat-form-field>
        <mat-label>Dificultad</mat-label>
        <mat-select [value]="difficulty()" (selectionChange)="difficulty.set($event.value)">
          <mat-option [value]="null">Todas</mat-option>
          @for (d of lookups()?.difficulties; track d.id) {
            <mat-option [value]="d.id">{{ d['name'] }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
    </div>

    <div class="grid">
      @for (r of visible(); track r.id) {
        <a [routerLink]="[r.id]">
          <img [src]="r.image_url || placeholder" alt="" loading="lazy" (error)="fallback($event)" />
          <strong>{{ r.title }}</strong>
        </a>
      } @empty {
        <p>No hay recetas.</p>
      }
    </div>
  `,
})
export class RecipeListComponent {
  private readonly service = inject(RecipesService);
  private readonly notify = inject(NotifyService);

  protected readonly placeholder = PLACEHOLDER;
  protected readonly fallback = imageFallback;
  protected readonly recipes = signal<Recipe[]>([]);
  protected readonly lookups = signal<RecipeLookups | null>(null);
  protected readonly search = signal('');
  protected readonly category = signal<number | null>(null);
  protected readonly difficulty = signal<number | null>(null);

  protected readonly visible = computed(() => {
    const text = this.search().trim().toLowerCase();
    const category = this.category();
    const difficulty = this.difficulty();
    return this.recipes().filter(
      (r) =>
        (category === null || r.categoryIds.includes(category)) &&
        (difficulty === null || r.difficulty_id === difficulty) &&
        [r.title, ...r.ingredients.map((i) => i.name)].some((t) => t.toLowerCase().includes(text)),
    );
  });

  constructor() {
    void Promise.all([this.service.list(), this.service.lookups()])
      .then(([recipes, lookups]) => {
        this.recipes.set(recipes);
        this.lookups.set(lookups);
      })
      .catch(() => this.notify.error('No se pudieron cargar las recetas'));
  }
}
