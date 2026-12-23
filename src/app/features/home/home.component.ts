import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../core/auth.service';
import { SECTIONS } from '../../core/navigation';

@Component({
  selector: 'app-home',
  imports: [RouterLink, MatIconModule],
  styles: [
    `
      .grid {
        display: grid;
        gap: 1rem;
      }
      @media (min-width: 640px) {
        .grid {
          grid-template-columns: 1fr 1fr;
        }
      }
      a {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        min-height: 44px;
        color: var(--text);
        text-decoration: none;
      }
      mat-icon {
        color: var(--gold);
      }
    `,
  ],
  template: `
    <h1>Hola, {{ auth.profile()?.name }}</h1>
    <nav class="grid">
      @for (s of sections; track s.path) {
        <a class="card" [routerLink]="s.path">
          <mat-icon>{{ s.icon }}</mat-icon>
          {{ s.label }}
        </a>
      }
    </nav>
  `,
})
export class HomeComponent {
  protected readonly auth = inject(AuthService);
  protected readonly sections = SECTIONS;
}
