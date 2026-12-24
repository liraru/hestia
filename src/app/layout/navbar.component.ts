import { Component, TemplateRef, inject, viewChild } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatToolbarModule } from '@angular/material/toolbar';
import { AuthService } from '../core/auth.service';
import { InstallService } from '../core/install.service';
import { SECTIONS } from '../core/navigation';
import { UserDialogComponent } from './user-dialog.component';

@Component({
  selector: 'app-navbar',
  imports: [
    RouterLink,
    RouterLinkActive,
    MatToolbarModule,
    MatButtonModule,
    MatDividerModule,
    MatIconModule,
    MatMenuModule,
    MatDialogModule,
  ],
  styles: [
    `
      .brand img {
        width: auto;
        height: 44px;
        border-radius: 0;
      }
      .active {
        color: var(--gold);
      }
      .links {
        display: flex;
        gap: clamp(0.25rem, 3vw, 2.5rem);
        margin-right: clamp(0.25rem, 2vw, 1.5rem);
      }
      .links a {
        padding: 0.75rem 0.5rem;
        color: var(--text-2);
        font-size: 0.85rem;
        font-weight: 600;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        text-decoration: none;
      }
      .links a:hover {
        color: var(--text);
      }
      .links a.active {
        color: var(--gold);
      }
      @media (min-width: 641px) {
        .topbar {
          border-bottom: 0;
          background: var(--bg);
        }
        mat-toolbar {
          height: 72px;
          max-width: 1100px;
          margin: 0 auto;
          border-bottom: 1px solid rgba(232, 201, 143, 0.25);
        }
      }
    `,
  ],
  template: `
    @if (auth.user()) {
      <header class="topbar">
        <mat-toolbar>
          <a routerLink="/" class="brand" aria-label="Inicio">
            <img src="icons/hestia-logo.svg" alt="Hestia" />
          </a>

          <span class="spacer"></span>

          <nav class="only-desktop links">
            @for (s of sections; track s.path) {
              <a [routerLink]="s.path" routerLinkActive="active">{{ s.label }}</a>
            }
          </nav>

          <button
            mat-icon-button
            class="only-desktop"
            type="button"
            [matMenuTriggerFor]="account"
            aria-label="Cuenta"
          >
            <mat-icon>account_circle</mat-icon>
          </button>

          <div class="only-mobile">
            <button mat-icon-button type="button" [matMenuTriggerFor]="mobile" aria-label="Menú">
              <mat-icon>menu</mat-icon>
            </button>
          </div>
        </mat-toolbar>
      </header>

      <mat-menu #mobile="matMenu" xPosition="before">
        @for (s of sections; track s.path) {
          <a mat-menu-item [routerLink]="s.path" routerLinkActive="active">
            <mat-icon>{{ s.icon }}</mat-icon>
            <span>{{ s.label }}</span>
          </a>
        }
        <mat-divider />
        <button mat-menu-item type="button" (click)="openUser()">
          <mat-icon>account_circle</mat-icon>
          <span>Mi cuenta</span>
        </button>
        @if (install.available()) {
          <button mat-menu-item type="button" (click)="onInstall()">
            <mat-icon>download</mat-icon>
            <span>Instalar app</span>
          </button>
        }
        <button mat-menu-item type="button" (click)="auth.signOut()">
          <mat-icon>logout</mat-icon>
          <span>Cerrar sesión</span>
        </button>
      </mat-menu>

      <mat-menu #account="matMenu" xPosition="before">
        <button mat-menu-item type="button" (click)="openUser()">
          <mat-icon>account_circle</mat-icon>
          <span>Mi cuenta</span>
        </button>
        @if (install.available()) {
          <button mat-menu-item type="button" (click)="onInstall()">
            <mat-icon>download</mat-icon>
            <span>Instalar app</span>
          </button>
        }
        <button mat-menu-item type="button" (click)="auth.signOut()">
          <mat-icon>logout</mat-icon>
          <span>Cerrar sesión</span>
        </button>
      </mat-menu>
    }

    <ng-template #iosHelp>
      <h2 mat-dialog-title>Instalar en iPhone / iPad</h2>
      <mat-dialog-content>
        <ol>
          <li>Abre esta web en <strong>Safari</strong>.</li>
          <li>Pulsa el botón <strong>Compartir</strong>.</li>
          <li>Elige <strong>Añadir a pantalla de inicio</strong>.</li>
        </ol>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Entendido</button>
      </mat-dialog-actions>
    </ng-template>
  `,
})
export class NavbarComponent {
  protected readonly auth = inject(AuthService);
  protected readonly install = inject(InstallService);
  protected readonly sections = SECTIONS;
  private readonly dialog = inject(MatDialog);
  private readonly iosHelp = viewChild.required<TemplateRef<unknown>>('iosHelp');

  protected async onInstall(): Promise<void> {
    if ((await this.install.prompt()) === 'ios') {
      this.dialog.open(this.iosHelp(), { width: '90vw', maxWidth: '24rem' });
    }
  }

  protected openUser(): void {
    const mobile = typeof matchMedia === 'function' && matchMedia('(max-width: 640px)').matches;
    this.dialog.open(UserDialogComponent, {
      ...(mobile
        ? {
            width: '100vw',
            maxWidth: '100vw',
            height: '100dvh',
            maxHeight: '100dvh',
            panelClass: 'record-dialog-fs',
          }
        : { width: '30rem', maxWidth: '95vw' }),
    });
  }
}