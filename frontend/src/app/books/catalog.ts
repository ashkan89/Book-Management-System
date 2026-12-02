import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, finalize, map, merge, of, Subject, switchMap } from 'rxjs';
import { Feedback } from '../shell/feedback';
import { Icon } from '../shell/icon';
import { Availability, Book, BookSearch, BooksApi, circulationAction, problemDetail, ReadState, statusOf } from './books-api';
import { BookStatus } from './book-status';

type SortKey = 'id' | 'title' | 'author' | 'isbn' | 'publishedYear' | 'available';
type Direction = 'asc' | 'desc';
interface CatalogQuery extends BookSearch {
  status: Availability;
  sort: SortKey;
  direction: Direction;
  page: number;
}

const PAGE_SIZE = 8;
const COLUMNS = [
  { key: 'title', label: 'Title' },
  { key: 'author', label: 'Author' },
  { key: 'isbn', label: 'ISBN' },
  { key: 'publishedYear', label: 'Year' },
  { key: 'available', label: 'Availability' },
] as const;
const DEFAULT_QUERY: CatalogQuery = { title: '', author: '', status: 'all', sort: 'id', direction: 'asc', page: 1 };
const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

function readQuery(params: ParamMap): CatalogQuery {
  const status = params.get('status');
  const sort = params.get('sort');
  const page = Number(params.get('page'));
  return {
    title: params.get('title')?.trim() ?? '',
    author: params.get('author')?.trim() ?? '',
    status: status === 'available' || status === 'borrowed' ? status : 'all',
    sort: COLUMNS.find(column => column.key === sort)?.key ?? 'id',
    direction: params.get('direction') === 'desc' ? 'desc' : 'asc',
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}

function orderedBooks(books: Book[], query: CatalogQuery): Book[] {
  return books.filter(book => query.status === 'all' || book.available === (query.status === 'available'))
    .sort((left, right) => {
      const a = left[query.sort];
      const b = right[query.sort];
      const result = typeof a === 'string' && typeof b === 'string' ? collator.compare(a, b) : Number(a) - Number(b);
      return (query.direction === 'asc' ? result : -result) || left.id - right.id;
    });
}

@Component({
  imports: [ReactiveFormsModule, RouterLink, NgTemplateOutlet, Icon, BookStatus],
  templateUrl: './catalog.html',
})
export class Catalog {
  private readonly api = inject(BooksApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly feedback = inject(Feedback);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reload = new Subject<void>();
  protected readonly columns = COLUMNS;
  protected readonly actionFor = circulationAction;
  protected readonly query = signal(readQuery(this.route.snapshot.queryParamMap));
  protected readonly search = new FormGroup({
    title: new FormControl(this.query().title, { nonNullable: true }),
    author: new FormControl(this.query().author, { nonNullable: true }),
  });
  protected readonly state = signal<ReadState<Book[]>>({ kind: 'loading' });
  protected readonly pending = signal<ReadonlySet<number>>(new Set());
  protected readonly hasFilters = computed(() => {
    const { title, author, status } = this.query();
    return Boolean(title || author || status !== 'all');
  });
  private readonly ordered = computed(() => {
    const state = this.state();
    return state.kind === 'ready' ? orderedBooks(state.value, this.query()) : [];
  });
  protected readonly count = computed(() => this.ordered().length);
  protected readonly lastPage = computed(() => Math.max(1, Math.ceil(this.count() / PAGE_SIZE)));
  protected readonly page = computed(() => Math.min(this.query().page, this.lastPage()));
  protected readonly from = computed(() => (this.page() - 1) * PAGE_SIZE);
  protected readonly to = computed(() => Math.min(this.from() + PAGE_SIZE, this.count()));
  protected readonly visibleBooks = computed(() => this.ordered().slice(this.from(), this.to()));

  constructor() {
    const changes = this.route.queryParamMap.pipe(map(readQuery));
    changes.pipe(takeUntilDestroyed()).subscribe(query => {
      const previous = this.query();
      if (query.title !== previous.title || query.author !== previous.author) {
        this.search.setValue({ title: query.title, author: query.author }, { emitEvent: false });
      }
      this.query.set(query);
      if (this.state().kind === 'ready' && query.title === previous.title && query.author === previous.author) {
        this.clampPage();
      }
    });

    this.search.valueChanges.pipe(debounceTime(250), takeUntilDestroyed()).subscribe(() => this.applySearch());

    const searches = changes.pipe(
      distinctUntilChanged((a, b) => a.title === b.title && a.author === b.author),
      map(query => ({ query, refresh: false })),
    );
    merge(searches, this.reload.pipe(map(() => ({ query: this.query(), refresh: true })))).pipe(
      switchMap(({ query, refresh }) => {
        if (!refresh || this.state().kind !== 'ready') this.state.set({ kind: 'loading' });
        return this.api.list(query).pipe(
          map((value): ReadState<Book[]> => ({ kind: 'ready', value })),
          catchError((error: unknown) => of<ReadState<Book[]>>({ kind: 'error', message: problemDetail(error, 'Could not load the catalog.') })),
        );
      }),
      takeUntilDestroyed(),
    ).subscribe(state => {
      this.state.set(state);
      if (state.kind === 'ready') this.clampPage();
    });
  }

  protected applySearch(): void {
    const text = this.typedSearch();
    const query = this.query();
    if (text.title !== query.title || text.author !== query.author) this.navigate({ ...text, page: 1 }, true);
  }

  protected setStatus(status: string): void {
    const selection = status === 'available' || status === 'borrowed' ? status : 'all';
    this.navigate({ ...this.typedSearch(), status: selection, page: 1 });
  }

  protected reset(): void {
    this.search.reset({ title: '', author: '' });
    this.navigate(DEFAULT_QUERY);
  }

  protected sortBy(sort: SortKey): void {
    const query = this.query();
    const direction = query.sort === sort && query.direction === 'asc' ? 'desc' : 'asc';
    this.navigate({ ...this.typedSearch(), sort, direction, page: 1 });
  }

  protected mobileSort(value: string): void {
    const [key, direction] = value.split(':');
    const sort = COLUMNS.find(column => column.key === key)?.key ?? 'id';
    this.navigate({ ...this.typedSearch(), sort, direction: direction === 'desc' ? 'desc' : 'asc', page: 1 });
  }

  protected goToPage(page: number): void {
    this.navigate({ page });
  }

  protected retry(): void {
    this.reload.next();
  }

  protected circulate(book: Book): void {
    if (this.pending().has(book.id)) return;
    const action = circulationAction(book);
    this.pending.update(ids => new Set(ids).add(book.id));
    this.api.circulate(book.id, action).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.finishAction(book.id)),
    ).subscribe({
      next: updated => {
        const state = this.state();
        if (state.kind === 'ready') this.state.set({ kind: 'ready', value: state.value.map(item => item.id === updated.id ? updated : item) });
        this.feedback.show(`“${updated.title}” ${updated.available ? 'returned' : 'borrowed'}.`);
        this.reload.next();
      },
      error: (error: unknown) => {
        const status = statusOf(error);
        const fallback = status === 404 ? 'This book no longer exists.' : `Could not ${action} this book.`;
        this.feedback.show(problemDetail(error, fallback), true);
        if (status === 404 || status === 409) this.reload.next();
      },
    });
  }

  private finishAction(id: number): void {
    this.pending.update(ids => {
      const remaining = new Set(ids);
      remaining.delete(id);
      return remaining;
    });
  }

  private typedSearch(): BookSearch {
    const { title, author } = this.search.getRawValue();
    return { title: title.trim(), author: author.trim() };
  }

  private clampPage(): void {
    if (this.query().page !== this.page()) this.navigate({ page: this.page() }, true);
  }

  private navigate(patch: Partial<CatalogQuery>, replaceUrl = false): void {
    const { title, author, status, sort, direction, page } = { ...this.query(), ...patch };
    void this.router.navigate(['/books'], {
      replaceUrl,
      queryParams: {
        title: title || null, author: author || null, status: status === 'all' ? null : status,
        sort: sort === 'id' ? null : sort, direction: direction === 'asc' ? null : direction, page: page === 1 ? null : page,
      },
    });
  }
}
