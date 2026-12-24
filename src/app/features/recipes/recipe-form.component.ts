import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Row, unitsFor } from '../../core/catalog.service';
import { NotifyService } from '../../core/notify.service';
import { fmtNum } from '../../core/number-format';
import { dialogSize } from '../../shared/dialog-size';
import { MarkdownEditorComponent } from '../../shared/markdown-editor.component';
import { ImportedRecipe } from './recipe-import';
import { RecipeImportDialogComponent } from './recipe-import-dialog.component';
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
      .dash-head {
        margin-bottom: 1rem;
      }
      .draft {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.5rem;
        margin-bottom: 0.5rem; /* misma separación que entre campos */
      }
      .name {
        grid-column: 1 / -1;
      }
      /* Escritorio: ingrediente 1/2, cantidad 1/4 y medida 1/4 */
      @media (min-width: 641px) {
        .draft {
          grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr);
        }
        .name {
          grid-column: auto;
        }
      }
      .list {
        list-style: none;
        margin: 1rem 0 0;
        padding: 0 0.5rem;
        background: var(--surface);
        border-radius: 14px;
      }
      .list li {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 3.5rem 5rem 80px;
        align-items: center;
        gap: 0.5rem;
        min-height: 40px;
        padding-left: 0.25rem;
        font-size: 0.9rem;
        overflow-wrap: anywhere;
      }
      .list li + li {
        border-top: 1px solid var(--mat-sys-outline-variant);
      }
      .list .head {
        min-height: 36px;
        font-size: 0.8rem;
        color: var(--text-2);
      }
      .list li.editing {
        color: var(--gold);
      }
      .item-actions {
        display: flex;
        --mat-icon-button-state-layer-size: 40px;
      }
      @media (min-width: 641px) {
        .list li {
          grid-template-columns: minmax(0, 1fr) 5rem 7rem 80px;
          font-size: 1rem;
        }
      }
      .warnings {
        margin: 0 0 1rem;
        padding-left: 2rem;
      }
      .actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.5rem;
      }
    `,
  ],
  template: `
    <div class="dash-head">
      <h1>{{ id ? 'Editar receta' : 'Nueva receta' }}</h1>
      @if (!id) {
        <button mat-stroked-button type="button" [disabled]="!loaded()" (click)="openImport()">
          <mat-icon>file_upload</mat-icon>
          Importar
        </button>
      }
    </div>

    @if (warnings().length) {
      <ul class="card warnings" role="status">
        @for (w of warnings(); track $index) {
          <li>{{ w }}</li>
        }
      </ul>
    }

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

      <div class="full">
        <h2>Ingredientes</h2>
        <div class="draft" [formGroup]="draft">
          <mat-form-field class="name">
            <mat-label>Ingrediente</mat-label>
            <input
              matInput
              formControlName="name"
              maxlength="80"
              (keydown.enter)="onEnter($event)"
            />
            <mat-error>Campo obligatorio.</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Cantidad</mat-label>
            <input
              matInput
              type="number"
              inputmode="decimal"
              formControlName="quantity"
              (keydown.enter)="onEnter($event)"
            />
            <mat-error>Mayor que 0.</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Medida</mat-label>
            <mat-select formControlName="unit_id">
              <mat-option [value]="null">—</mat-option>
              @for (u of units(); track u.id) {
                <mat-option [value]="u.id">{{ u['name'] }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        </div>
        <button mat-stroked-button type="button" (click)="commit()">
          <mat-icon>{{ editing() === null ? 'add' : 'check' }}</mat-icon>
          {{ editing() === null ? 'Añadir ingrediente' : 'Guardar cambios' }}
        </button>
        @if (editing() !== null) {
          <button mat-button type="button" (click)="resetDraft()">Cancelar edición</button>
        }

        @if (ingredients().length) {
          <ul class="list">
            <li class="head" aria-hidden="true">
              <span>Nombre</span><span>Cantidad</span><span>Medida</span><span></span>
            </li>
            @for (i of ingredients(); track $index) {
              <li [class.editing]="editing() === $index">
                <span>{{ i.name }}</span>
                <span>{{ quantity(i) }}</span>
                <span>{{ unitName(i) }}</span>
                <span class="item-actions">
                  <button
                    mat-icon-button
                    type="button"
                    [attr.aria-label]="'Editar ' + i.name"
                    (click)="editIngredient($index)"
                  >
                    <mat-icon>edit</mat-icon>
                  </button>
                  <button
                    mat-icon-button
                    type="button"
                    [attr.aria-label]="'Eliminar ' + i.name"
                    (click)="removeIngredient($index)"
                  >
                    <mat-icon>delete</mat-icon>
                  </button>
                </span>
              </li>
            }
          </ul>
        }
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
  private readonly dialog = inject(MatDialog);
  protected readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id')) || null;

  protected readonly lookups = signal<RecipeLookups | null>(null);
  protected readonly loaded = signal(false);
  protected readonly saving = signal(false);
  protected readonly ingredients = signal<Ingredient[]>([]);
  /** Posición del ingrediente que se está editando; null si es uno nuevo. */
  protected readonly editing = signal<number | null>(null);
  protected readonly warnings = signal<string[]>([]);
  private readonly categoryIds = signal<number[]>([]);

  protected readonly form = this.fb.group({
    title: this.fb.nonNullable.control('', [Validators.required, Validators.pattern(/.*\S.*/)]),
    image_url: this.fb.control<string | null>(null, Validators.pattern(/^https?:\/\/\S+$/i)),
    difficulty_id: this.fb.control<number | null>(null),
    servings: this.fb.control<number | null>(null, [Validators.min(1), Validators.pattern(/^\d+$/)]),
    minutes: this.fb.control<number | null>(null, [Validators.min(1), Validators.pattern(/^\d+$/)]),
    steps: this.fb.nonNullable.control(''),
    notes: this.fb.nonNullable.control(''),
  });

  protected readonly draft = this.fb.group({
    name: this.fb.nonNullable.control('', [Validators.required, Validators.pattern(/.*\S.*/)]),
    quantity: this.fb.control<number | null>(null, Validators.min(0.01)),
    unit_id: this.fb.control<number | null>(null),
  });

  constructor() {
    void this.load();
  }

  protected units(): Row[] {
    return unitsFor(this.lookups()?.units ?? [], 'recipes', this.draft.controls.unit_id.value);
  }

  protected unitName(i: Ingredient): unknown {
    return this.lookups()?.units.find((u) => u.id === i.unit_id)?.['name'] ?? '—';
  }

  protected quantity(i: Ingredient): string {
    return i.quantity === null ? '—' : fmtNum(i.quantity, 0, 2);
  }

  protected onEnter(event: Event): void {
    event.preventDefault(); // que Intro no guarde la receta entera
    this.commit();
  }

  /** Pasa el ingrediente del formulario a la lista. */
  protected commit(): boolean {
    if (this.draft.invalid) {
      this.draft.markAllAsTouched();
      return false;
    }
    const v = this.draft.getRawValue();
    const item: Ingredient = { ...v, name: v.name.trim() };
    const index = this.editing();
    this.ingredients.update((all) =>
      index === null ? [...all, item] : all.map((old, i) => (i === index ? item : old)),
    );
    this.resetDraft();
    return true;
  }

  protected editIngredient(index: number): void {
    this.editing.set(index);
    this.draft.reset(this.ingredients()[index]);
  }

  protected removeIngredient(index: number): void {
    this.ingredients.update((all) => all.filter((_, i) => i !== index));
    const editing = this.editing();
    if (editing === index) this.resetDraft();
    else if (editing !== null && editing > index) this.editing.set(editing - 1);
  }

  protected resetDraft(): void {
    this.editing.set(null);
    this.draft.reset();
  }

  protected selectedIn(categories: { id: number }[]): number[] {
    return categories.map((c) => c.id).filter((id) => this.categoryIds().includes(id));
  }

  protected choose(categories: { id: number }[], chosen: number[]): void {
    const inGroup = new Set(categories.map((c) => c.id));
    this.categoryIds.update((all) => [...all.filter((id) => !inGroup.has(id)), ...chosen]);
  }

  protected openImport(): void {
    this.dialog
      .open<RecipeImportDialogComponent, RecipeLookups, ImportedRecipe>(
        RecipeImportDialogComponent,
        { ...dialogSize(), data: this.lookups()! },
      )
      .afterClosed()
      .subscribe((recipe) => {
        if (!recipe) return;
        const { ingredients, categoryIds, warnings, ...fields } = recipe;
        this.form.patchValue(fields);
        this.categoryIds.set(categoryIds);
        this.ingredients.set(ingredients);
        this.warnings.set(warnings);
        this.resetDraft();
        this.notify.success('Receta importada. Revísala y guarda.');
      });
  }

  protected async save(): Promise<void> {
    // Un ingrediente escrito pero sin añadir no se pierde
    const d = this.draft.getRawValue();
    if ((d.name || d.quantity !== null || d.unit_id !== null) && !this.commit()) {
      this.notify.error('Revisa el ingrediente sin añadir');
      return;
    }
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
        ingredients: this.ingredients(),
        categoryIds: this.categoryIds(),
      });
      await this.router.navigate(['/recetas', id]);
    } catch {
      this.notify.error('No se pudo guardar la receta');
    } finally {
      this.saving.set(false);
    }
  }

  private async load(): Promise<void> {
    try {
      this.lookups.set(await this.service.lookups());
      if (this.id) {
        const { ingredients, categoryIds, ...recipe } = await this.service.get(this.id);
        this.categoryIds.set(categoryIds);
        this.ingredients.set(
          ingredients.map(({ name, quantity, unit_id }) => ({ name, quantity, unit_id })),
        );
        this.form.patchValue(recipe);
      }
      this.loaded.set(true);
    } catch {
      this.notify.error('No se pudo cargar el formulario');
    }
  }
}