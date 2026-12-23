import { Component, inject, signal } from '@angular/core';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { NotifyService } from '../../core/notify.service';
import { MarkdownEditorComponent } from '../../shared/markdown-editor.component';
import { Ingredient, RecipeLookups, RecipesService } from './recipes.service';

@Component({
  selector: 'app-recipe-form',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MarkdownEditorComponent,
  ],
  styles: [
    `
      form {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.75rem;
      }
      .full {
        grid-column: 1 / -1;
      }
      .ingredient {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
        align-items: center;
        gap: 0.5rem;
        margin-bottom: 1rem;
      }
      .ingredient .name {
        grid-column: 1 / -1;
        grid-row: 1;
      }
      .actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.5rem;
      }
    `,
  ],
  template: `
    <h1>{{ id ? 'Editar receta' : 'Nueva receta' }}</h1>

    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <mat-form-field class="full">
        <mat-label>Título</mat-label>
        <input matInput formControlName="title" maxlength="120" />
        <mat-error>Campo obligatorio.</mat-error>
      </mat-form-field>
      <mat-form-field class="full">
        <mat-label>URL de la imagen</mat-label>
        <input matInput type="url" formControlName="image_url" />
        <mat-error>Debe empezar por http:// o https://</mat-error>
      </mat-form-field>
      <mat-form-field class="full">
        <mat-label>Dificultad</mat-label>
        <mat-select formControlName="difficulty_id">
          <mat-option [value]="null">Sin indicar</mat-option>
          @for (d of lookups()?.difficulties; track d.id) {
            <mat-option [value]="d.id">{{ d['name'] }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <mat-form-field>
        <mat-label>Raciones</mat-label>
        <input matInput type="number" inputmode="numeric" formControlName="servings" />
      </mat-form-field>
      <mat-form-field>
        <mat-label>Minutos</mat-label>
        <input matInput type="number" inputmode="numeric" formControlName="minutes" />
      </mat-form-field>

      @for (group of lookups()?.groups; track group.type.id) {
        <mat-form-field class="full">
          <mat-label>{{ group.type['name'] }}</mat-label>
          <mat-select
            multiple
            [value]="selectedIn(group.categories)"
            (selectionChange)="choose(group.categories, $event.value)"
          >
            @for (c of group.categories; track c.id) {
              <mat-option [value]="c.id">{{ c['name'] }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      }

      <div class="full" formArrayName="ingredients">
        <h2>Ingredientes</h2>
        @for (row of ingredients.controls; track row; let i = $index) {
          <div class="ingredient" [formGroupName]="i">
            <mat-form-field class="name">
              <mat-label>Ingrediente</mat-label>
              <input matInput formControlName="name" maxlength="80" />
              <mat-error>Campo obligatorio.</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Cantidad</mat-label>
              <input matInput type="number" inputmode="decimal" formControlName="quantity" />
              <mat-error>Mayor que 0.</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Unidad</mat-label>
              <mat-select formControlName="unit_id">
                <mat-option [value]="null">—</mat-option>
                @for (u of lookups()?.units; track u.id) {
                  <mat-option [value]="u.id">{{ u['name'] }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
            <button
              mat-icon-button
              type="button"
              aria-label="Quitar ingrediente"
              (click)="ingredients.removeAt(i)"
            >
              <mat-icon>close</mat-icon>
            </button>
          </div>
        }
        <button mat-stroked-button type="button" (click)="addIngredient()">
          <mat-icon>add</mat-icon>Ingrediente
        </button>
      </div>

      <app-markdown-editor class="full" label="Elaboración" [control]="form.controls.steps" />
      <app-markdown-editor class="full" label="Notas" [control]="form.controls.notes" />

      <div class="full actions">
        <a mat-button [routerLink]="id ? ['/recetas', id] : ['/recetas']">Cancelar</a>
        <button mat-flat-button type="submit" [disabled]="saving() || !loaded()">Guardar</button>
      </div>
    </form>
  `,
})
export class RecipeFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(RecipesService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotifyService);
  protected readonly id =
    Number(inject(ActivatedRoute).snapshot.paramMap.get('id')) || null;

  protected readonly lookups = signal<RecipeLookups | null>(null);
  protected readonly loaded = signal(false);
  protected readonly saving = signal(false);
  private categoryIds: number[] = [];

  protected readonly form = this.fb.group({
    title: this.fb.nonNullable.control('', [Validators.required, Validators.pattern(/.*\S.*/)]),
    image_url: this.fb.control<string | null>(null, Validators.pattern(/^https?:\/\/\S+$/i)),
    difficulty_id: this.fb.control<number | null>(null),
    servings: this.fb.control<number | null>(null, [Validators.min(1), Validators.pattern(/^\d+$/)]),
    minutes: this.fb.control<number | null>(null, [Validators.min(1), Validators.pattern(/^\d+$/)]),
    steps: this.fb.nonNullable.control(''),
    notes: this.fb.nonNullable.control(''),
    ingredients: this.fb.array<ReturnType<RecipeFormComponent['ingredientGroup']>>([]),
  });

  protected get ingredients(): FormArray<ReturnType<RecipeFormComponent['ingredientGroup']>> {
    return this.form.controls.ingredients;
  }

  constructor() {
    void this.load();
  }

  protected addIngredient(value?: Ingredient): void {
    this.ingredients.push(this.ingredientGroup(value));
  }

  protected selectedIn(categories: { id: number }[]): number[] {
    return categories.map((c) => c.id).filter((id) => this.categoryIds.includes(id));
  }

  protected choose(categories: { id: number }[], chosen: number[]): void {
    const inGroup = new Set(categories.map((c) => c.id));
    this.categoryIds = [...this.categoryIds.filter((id) => !inGroup.has(id)), ...chosen];
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.notify.error('Revisa los campos marcados');
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    try {
      const id = await this.service.save({
        ...v,
        id: this.id,
        title: v.title.trim(),
        image_url: v.image_url || null,
        ingredients: v.ingredients as Ingredient[],
        categoryIds: this.categoryIds,
      });
      await this.router.navigate(['/recetas', id]);
    } catch {
      this.notify.error('No se pudo guardar la receta');
    } finally {
      this.saving.set(false);
    }
  }

  private ingredientGroup(value?: Ingredient) {
    return this.fb.group({
      name: this.fb.nonNullable.control(value?.name ?? '', [
        Validators.required,
        Validators.pattern(/.*\S.*/),
      ]),
      quantity: this.fb.control<number | null>(value?.quantity ?? null, Validators.min(0.01)),
      unit_id: this.fb.control<number | null>(value?.unit_id ?? null),
    });
  }

  private async load(): Promise<void> {
    try {
      this.lookups.set(await this.service.lookups());
      if (this.id) {
        const { ingredients, categoryIds, ...recipe } = await this.service.get(this.id);
        this.categoryIds = categoryIds;
        this.form.patchValue(recipe);
        for (const i of ingredients) this.addIngredient(i);
      } else {
        this.addIngredient();
      }
      this.loaded.set(true);
    } catch {
      this.notify.error('No se pudo cargar el formulario');
    }
  }
}
