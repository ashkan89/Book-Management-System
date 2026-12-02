import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

export interface BookMetadata {
  title: string;
  author: string;
  isbn: string;
  publishedYear: number;
}

export interface Book extends BookMetadata {
  id: number;
  available: boolean;
}

export interface BookSearch {
  title: string;
  author: string;
}

export type Availability = 'all' | 'available' | 'borrowed';
export type Circulation = 'borrow' | 'return';

@Injectable({ providedIn: 'root' })
export class BooksApi {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/books';

  list(search?: BookSearch) {
    let params = new HttpParams();
    if (search?.title) params = params.set('title', search.title);
    if (search?.author) params = params.set('author', search.author);
    return this.http.get<Book[]>(this.base, { params });
  }

  get(id: string | number) {
    return this.http.get<Book>(this.bookUrl(id));
  }

  create(metadata: BookMetadata) {
    return this.http.post<Book>(this.base, metadata);
  }

  update(id: string | number, metadata: BookMetadata) {
    return this.http.put<Book>(this.bookUrl(id), metadata);
  }

  delete(id: string | number) {
    return this.http.delete<void>(this.bookUrl(id));
  }

  circulate(id: string | number, action: Circulation) {
    return this.http.post<Book>(`${this.bookUrl(id)}/${action}`, null);
  }

  private bookUrl(id: string | number): string {
    return `${this.base}/${encodeURIComponent(id)}`;
  }
}

export type ReadState<T> = { kind: 'loading' } | { kind: 'ready'; value: T } | { kind: 'missing' } | { kind: 'error'; message: string };

export function statusOf(error: unknown): number | undefined {
  return error instanceof HttpErrorResponse ? error.status : undefined;
}

export function problemDetail(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'Could not reach the library service. Check your connection and try again.';
    if ((error.status === 400 || error.status === 409) && typeof error.error?.detail === 'string') {
      return error.error.detail;
    }
  }
  return fallback;
}

export function fieldProblems(error: unknown): Partial<Record<keyof BookMetadata, string>> {
  const result: Partial<Record<keyof BookMetadata, string>> = {};
  if (!(error instanceof HttpErrorResponse) || error.status !== 400 || !Array.isArray(error.error?.errors)) return result;
  for (const field of ['title', 'author', 'isbn', 'publishedYear'] as const) {
    const violation = error.error.errors.find((item: { field?: string } | null) => item?.field === field);
    if (typeof violation?.message === 'string') result[field] = violation.message;
  }
  return result;
}

export function circulationAction(book: Book): Circulation {
  return book.available ? 'borrow' : 'return';
}
