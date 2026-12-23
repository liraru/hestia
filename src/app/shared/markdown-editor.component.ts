import { Component, ElementRef, input, signal, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MarkdownPipe } from './markdown.pipe';

@Component({
  selector: 'app-markdown-editor',
  imports: [ReactiveFormsModule, MatButtonModule, MatIconModule, MarkdownPipe],
  styles: [
    `
      :host {
        display: block;
      }
      .tools {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
      }
      textarea,
      .preview {
        box-sizing: border-box;
        width: 100%;
        min-height: 10rem;
        padding: 0.75rem;
        font: inherit;
        color: var(--text);
        background: var(--surface);
        border: 1px solid var(--mat-sys-outline-variant);
        border-radius: 12px;
      }
    `,
  ],
  template: `
    <div class="tools">
      <strong>{{ label() }}</strong>
      <span class="spacer"></span>
      @if (!preview()) {
        @for (t of tools; track t.icon) {
          <button mat-icon-button type="button" [attr.aria-label]="t.label" (click)="apply(t.mark)">
            <mat-icon>{{ t.icon }}</mat-icon>
          </button>
        }
      }
      <button mat-button type="button" (click)="preview.set(!preview())">
        {{ preview() ? 'Editar' : 'Vista previa' }}
      </button>
    </div>
    @if (preview()) {
      <div class="preview" [innerHTML]="control().value | markdown"></div>
    } @else {
      <textarea #area [formControl]="control()" [attr.aria-label]="label()"></textarea>
    }
  `,
})
export class MarkdownEditorComponent {
  readonly control = input.required<FormControl<string>>();
  readonly label = input.required<string>();

  protected readonly preview = signal(false);
  protected readonly tools = [
    { icon: 'format_bold', label: 'Negrita', mark: '**' },
    { icon: 'format_italic', label: 'Cursiva', mark: '_' },
    { icon: 'title', label: 'Título', mark: '## ' },
    { icon: 'format_list_bulleted', label: 'Lista', mark: '- ' },
    { icon: 'format_list_numbered', label: 'Lista numerada', mark: '1. ' },
  ];
  private readonly area = viewChild<ElementRef<HTMLTextAreaElement>>('area');

  protected apply(mark: string): void {
    const el = this.area()!.nativeElement;
    const { selectionStart: from, selectionEnd: to, value } = el;
    const wraps = !mark.endsWith(' ');
    const selected = value.slice(from, to);
    const prefix = !wraps && from > 0 && value[from - 1] !== '\n' ? '\n' : '';
    const text = prefix + mark + selected + (wraps ? mark : '');
    this.control().setValue(value.slice(0, from) + text + value.slice(to));
    this.control().markAsDirty();
    const cursor = from + prefix.length + mark.length + selected.length;
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(cursor, cursor);
    });
  }
}
