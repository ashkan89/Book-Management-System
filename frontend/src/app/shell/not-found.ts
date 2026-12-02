import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  template: `
    <section class="page"><h1>Page not found</h1>
      <div class="panel state"><p>This page is unavailable.</p><a routerLink="/dashboard" class="button primary">Back to overview</a></div>
    </section>
  `,
})
export class NotFound {}
