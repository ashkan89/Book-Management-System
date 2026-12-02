import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Feedback } from '../shell/feedback';
import { Book } from './books-api';
import { Catalog } from './catalog';

describe('Catalog circulation', () => {
  it('disables the pending action, explains a 409, and rereads availability before returning', () => {
    const queryParamMap = convertToParamMap({});
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
      { provide: ActivatedRoute, useValue: { queryParamMap: of(queryParamMap), snapshot: { queryParamMap } } },
    ] });
    const fixture = TestBed.createComponent(Catalog);
    const http = TestBed.inject(HttpTestingController);
    const feedback = TestBed.inject(Feedback);
    const book: Book = { id: 42, title: 'The Library', author: 'Jane Doe', isbn: '01-02', publishedYear: 2026, available: true };
    const action = () => (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('tbody button')!;
    http.expectOne('/api/books').flush([book]);
    fixture.detectChanges();
    expect(action().textContent?.trim()).toBe('Borrow');
    action().click();
    fixture.detectChanges();
    expect(action().disabled).toBe(true);
    const conflict = http.expectOne({ url: '/api/books/42/borrow', method: 'POST' });
    expect(conflict.request.body).toBeNull();
    conflict.flush({ detail: 'Book 42 is already borrowed.' }, { status: 409, statusText: 'Conflict' });
    expect(feedback.message()?.text).toBe('Book 42 is already borrowed.');
    http.expectOne({ url: '/api/books', method: 'GET' }).flush([{ ...book, available: false }]);
    fixture.detectChanges();
    expect(action().textContent?.trim()).toBe('Return');
    action().click();
    http.expectOne({ url: '/api/books/42/return', method: 'POST' }).flush(book);
    http.expectOne({ url: '/api/books', method: 'GET' }).flush([book]);
    fixture.detectChanges();
    expect(action().textContent?.trim()).toBe('Borrow');
    feedback.clear();
    http.verify();
  });
});
