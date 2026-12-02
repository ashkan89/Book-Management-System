import { Component, DOCUMENT, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Icon } from './icon';
import { Feedback } from './feedback';

@Component({
  selector: 'folio-app',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, Icon],
  template: `
    <a href="#main-content" class="skip-link">Skip to content</a>
    <div class="app-frame">
      <aside class="sidebar">
        <a class="brand" routerLink="/dashboard" aria-label="Folio overview">
          <span class="brand-mark"><folio-icon name="logo" /></span>
          <span>Folio<span class="brand-caption">LIBRARY WORKSPACE</span></span>
        </a>
        <nav aria-label="Main navigation">
          <a routerLink="/dashboard" routerLinkActive="active" ariaCurrentWhenActive="page"><folio-icon name="overview" /> Overview</a>
          <a routerLink="/books" routerLinkActive="active" ariaCurrentWhenActive="page"><folio-icon name="books" /> Books</a>
        </nav>
      </aside>
      <div class="workspace">
        <header class="topbar"><span>Library management</span></header>
        <main id="main-content" tabindex="-1"><router-outlet /></main>
      </div>
    </div>
    <div class="toast-region" role="status" aria-live="polite" aria-atomic="true">
      @if (feedback.message(); as message) {
        <div class="toast" [class.toast-warning]="message.warning">
          <folio-icon [name]="message.warning ? 'info' : 'check'" />
          <span>{{ message.text }}</span>
          <button type="button" class="icon-button" aria-label="Dismiss notification" (click)="feedback.clear()"><folio-icon name="close" /></button>
        </div>
      }
    </div>
  `,
})
export class AppShell {
  protected readonly feedback = inject(Feedback);

  constructor() {
    const document = inject(DOCUMENT);
    let previousPath: string | undefined;
    inject(Router).events.pipe(filter(event => event instanceof NavigationEnd), takeUntilDestroyed()).subscribe(event => {
      const path = event.urlAfterRedirects.split(/[?#]/)[0];
      if (previousPath !== undefined && path !== previousPath) {
        document.getElementById('main-content')?.focus({ preventScroll: true });
      }
      previousPath = path;
    });
  }
}
