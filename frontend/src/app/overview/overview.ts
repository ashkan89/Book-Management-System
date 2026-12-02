import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of, startWith, Subject, switchMap } from 'rxjs';
import { Availability, Book, BooksApi, problemDetail, ReadState } from '../books/books-api';
import { BookStatus } from '../books/book-status';
import { Icon, IconName } from '../shell/icon';

@Component({
  imports: [RouterLink, Icon, BookStatus],
  template: `
    <section class="page overview-page" aria-labelledby="overview-title">
      <div class="hero">
        <div class="hero-content">
          <h1 id="overview-title">Library overview</h1>
          <p>See what’s on the shelf and what’s on loan.</p>
          <a class="button hero-button" routerLink="/books/new"><folio-icon name="plus" /> Add book</a>
        </div>
        <div class="hero-art" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></div>
      </div>

      @let current = state();
      <section aria-labelledby="collection-heading" [attr.aria-busy]="current.kind === 'loading'">
        <div class="section-head"><h2 id="collection-heading">Collection summary</h2></div>
        @if (current.kind === 'ready') {
          <div class="summary-grid">
            @for (card of cards(); track card.status) {
              <a class="summary-card" routerLink="/books" [queryParams]="card.status === 'all' ? {} : { status: card.status }">
                <div class="summary-top"><span class="summary-icon" [class]="card.status"><folio-icon [name]="card.icon" /></span><folio-icon class="summary-chevron" name="chevron" /></div>
                <span class="summary-value">{{ card.count }}</span><span class="summary-label">{{ card.label }}</span>
              </a>
            }
          </div>
          <section class="panel overview-catalog" aria-labelledby="recent-heading">
            <div class="panel-head"><h2 id="recent-heading">Recently added</h2><a class="text-link" routerLink="/books">View catalog</a></div>
            @if (recent().length) {
              <ul class="recent-list">
                @for (book of recent(); track book.id) {
                  <li><a class="recent-book" [routerLink]="['/books', book.id]">
                    <span class="book-tile"><folio-icon name="book" /></span>
                    <span class="recent-copy"><strong>{{ book.title }}</strong><span>{{ book.author }}</span></span>
                    <folio-status [available]="book.available" />
                  </a></li>
                }
              </ul>
            } @else {
              <div class="state compact"><span class="book-tile"><folio-icon name="book" /></span><p>Your catalog is empty. Add a book to get started.</p></div>
            }
          </section>
        } @else if (current.kind === 'loading') {
          <div class="panel state" role="status">Loading collection…</div>
        } @else if (current.kind === 'error') {
          <div class="panel state"><p role="alert">{{ current.message }}</p><button type="button" class="button secondary" (click)="retry()">Try again</button></div>
        }
      </section>
    </section>
  `,
})
export class Overview {
  private readonly api = inject(BooksApi);
  private readonly reload = new Subject<void>();
  protected readonly state = signal<ReadState<Book[]>>({ kind: 'loading' });
  private readonly books = computed(() => {
    const state = this.state();
    return state.kind === 'ready' ? state.value : [];
  });
  protected readonly recent = computed(() => this.books().slice(-4).reverse());
  protected readonly cards = computed((): { status: Availability; label: string; icon: IconName; count: number }[] => {
    const books = this.books();
    const available = books.filter(book => book.available).length;
    return [
      { status: 'all', label: 'Total books', icon: 'books', count: books.length },
      { status: 'available', label: 'Available', icon: 'check', count: available },
      { status: 'borrowed', label: 'Borrowed', icon: 'borrow', count: books.length - available },
    ];
  });

  constructor() {
    this.reload.pipe(
      startWith(undefined),
      switchMap(() => this.api.list().pipe(
        map((value): ReadState<Book[]> => ({ kind: 'ready', value })),
        catchError((error: unknown) => of<ReadState<Book[]>>({ kind: 'error', message: problemDetail(error, 'Could not load the collection.') })),
        startWith<ReadState<Book[]>>({ kind: 'loading' }),
      )),
      takeUntilDestroyed(),
    ).subscribe(state => this.state.set(state));
  }

  protected retry(): void {
    this.reload.next();
  }
}
