import { Pipe, PipeTransform } from '@angular/core';
import { marked } from 'marked';

/** El HTML resultante se usa con [innerHTML], que Angular sanea. */
@Pipe({ name: 'markdown' })
export class MarkdownPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return marked.parse(value ?? '', { async: false, gfm: true, breaks: true });
  }
}
