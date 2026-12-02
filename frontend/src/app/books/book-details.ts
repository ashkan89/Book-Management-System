import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, filter, finalize, map, of, startWith, Subject, switchMap } from 'rxjs';
import { Feedback } from '../shell/feedback';
import { Icon } from '../shell/icon';
import { Book, BooksApi, Circulation, circulationAction, problemDetail, ReadState, statusOf } from './books-api';
import { BookStatus } from './book-status';
import { DeleteBookDialog } from './delete-book-dialog';

@Component({
  imports: [RouterLink, Icon, BookStatus],
  template: `
    <section class="page detail-page">
      <div class="breadcrumbs"><a routerLink="/books" queryParamsHandling="preserve">Books</a><folio-icon name="chevron" /> <span>Book details</span></div>
      @let current = state();
      @if (current.kind === 'ready') {
        @let book = current.value;
        <div class="panel detail-panel">
          <div class="detail-header">
            <span class="book-tile detail-tile"><folio-icon name="book" /></span>
            <div><h1>{{ book.title }}</h1><p>{{ book.author }}</p></div>
            <folio-status [available]="book.available" />
          </div>
          <dl class="book-metadata"><div><dt>ISBN</dt><dd>{{ book.isbn }}</dd></div><div><dt>Published year</dt><dd>{{ book.publishedYear }}</dd></div></dl>
          <div class="detail-actions">
            <button type="button" class="button primary" [disabled]="pending() !== null" (click)="circulate(book)">
              <folio-icon [name]="book.available ? 'borrow' : 'return'" />
              {{ pending() === 'borrow' || pending() === 'return' ? 'Updating…' : book.available ? 'Borrow' : 'Return' }}
            </button>
            <a class="button secondary" [routerLink]="['/books', book.id, 'edit']" queryParamsHandling="preserve"><folio-icon name="edit" /> Edit book</a>
            <button type="button" class="button danger-outline" [disabled]="pending() !== null" (click)="confirmDelete(book)">
              <folio-icon name="delete" /> {{ pending() === 'delete' ? 'Deleting…' : 'Delete book' }}
            </button>
          </div>
        </div>
      } @else if (current.kind === 'loading') {
        <h1>Book details</h1><div class="panel state" role="status">Loading book…</div>
      } @else if (current.kind === 'missing') {
        <h1>Book not found</h1><div class="panel state"><p>This book is no longer in the catalog.</p><a class="button secondary" routerLink="/books" queryParamsHandling="preserve">Back to catalog</a></div>
      } @else {
        <h1>Book details</h1><div class="panel state"><p role="alert">{{ current.message }}</p><button type="button" class="button secondary" (click)="retry()">Try again</button></div>
      }
    </section>
  `,
})
export class BookDetails {
  private readonly api = inject(BooksApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly feedback = inject(Feedback);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reload = new Subject<boolean>();
  protected readonly state = signal<ReadState<Book>>({ kind: 'loading' });
  protected readonly pending = signal<Circulation | 'delete' | null>(null);

  constructor() {
    this.route.paramMap.pipe(
      map(params => params.get('id') ?? ''),
      switchMap(id => this.reload.pipe(startWith(false), switchMap(refresh => {
        if (!refresh) this.state.set({ kind: 'loading' });
        return this.api.get(id).pipe(
          map((value): ReadState<Book> => ({ kind: 'ready', value })),
          catchError((error: unknown) => {
            const status = statusOf(error);
            return of<ReadState<Book>>(status === 404 || status === 400 ? { kind: 'missing' }
              : { kind: 'error', message: problemDetail(error, 'Could not load this book.') });
          }),
        );
      }))),
      takeUntilDestroyed(),
    ).subscribe(state => this.state.set(state));
  }

  protected retry(): void {
    this.reload.next(false);
  }

  protected circulate(book: Book): void {
    if (this.pending()) return;
    const routeId = this.route.snapshot.paramMap.get('id');
    const action = circulationAction(book);
    this.pending.set(action);
    this.api.circulate(book.id, action).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.pending.set(null)),
    ).subscribe({
      next: updated => {
        if (this.route.snapshot.paramMap.get('id') === routeId) this.state.set({ kind: 'ready', value: updated });
        this.feedback.show(`“${updated.title}” ${updated.available ? 'returned' : 'borrowed'}.`);
      },
      error: (error: unknown) => this.mutationFailed(error, `Could not ${action} this book.`, routeId),
    });
  }

  protected confirmDelete(book: Book): void {
    if (this.pending() || this.dialog.getDialogById('delete-book')) return;
    const routeId = this.route.snapshot.paramMap.get('id');
    this.dialog.open<DeleteBookDialog, string, boolean>(DeleteBookDialog, {
      id: 'delete-book', data: book.title, width: '440px', maxWidth: 'calc(100vw - 32px)',
      ariaLabelledBy: 'delete-book-title', ariaDescribedBy: 'delete-book-description',
      autoFocus: 'first-tabbable', restoreFocus: true,
    }).afterClosed().pipe(
      filter(confirmed => confirmed === true && this.route.snapshot.paramMap.get('id') === routeId),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(() => this.deleteBook(book, routeId));
  }

  private deleteBook(book: Book, routeId: string | null): void {
    this.pending.set('delete');
    this.api.delete(book.id).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.pending.set(null))).subscribe({
      next: () => {
        this.feedback.show(`“${book.title}” deleted.`);
        if (this.route.snapshot.paramMap.get('id') === routeId) {
          void this.router.navigate(['/books'], { queryParamsHandling: 'preserve' });
        }
      },
      error: (error: unknown) => this.mutationFailed(error, 'Could not delete this book.', routeId),
    });
  }

  private mutationFailed(error: unknown, fallback: string, routeId: string | null): void {
    const status = statusOf(error);
    this.feedback.show(problemDetail(error, status === 404 ? 'This book no longer exists.' : fallback), true);
    if ((status === 404 || status === 409) && this.route.snapshot.paramMap.get('id') === routeId) this.reload.next(true);
  }
}
