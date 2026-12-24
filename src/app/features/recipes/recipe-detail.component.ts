import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { ConfirmService } from '../../core/confirm.service';
import { NotifyService } from '../../core/notify.service';
import { PLACEHOLDER, imageFallback } from '../../shared/image-fallback';
import { MarkdownPipe } from '../../shared/markdown.pipe';
import { Ingredient, Recipe, RecipeLookups, RecipesService } from './recipes.service';

@Component({
  selector: 'app-recipe-detail',
  imports: [RouterLink, MatButtonModule, MatIconModule, MarkdownPipe],
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        gap: 1rem;
        overflow-wrap: anywhere;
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

      /* Elaboración y notas: HTML generado desde Markdown, de ahí ::ng-deep */
      .prose {
        text-align: justify;
        hyphens: auto;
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
        margin: 0.5rem 0 0;
      }
      .prose ::ng-deep li > p:first-child {
        margin-top: 0;
      }
      .prose ::ng-deep > :last-child {
        margin-bottom: 0;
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
            <li>
              <span>{{ line(i) }}</span>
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

  constructor() {
    void Promise.all([this.service.get(this.id), this.service.lookups()])
      .then(([recipe, lookups]) => {
        this.lookups.set(lookups);
        this.recipe.set(recipe);
      })
      .catch(() => this.notify.error('No se pudo cargar la receta'));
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