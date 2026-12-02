import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BooksApi } from './books-api';

describe('BooksApi', () => {
  let api: BooksApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(BooksApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends title and author as separate literal query parameters', () => {
    api.list({ title: 'C++ & 100%_', author: 'María = O’Connor?' }).subscribe();
    const request = http.expectOne(candidate => candidate.url === '/api/books');
    const url = new URL(request.request.urlWithParams, 'http://localhost');
    expect([...url.searchParams]).toEqual([['title', 'C++ & 100%_'], ['author', 'María = O’Connor?']]);
    expect(request.request.method).toBe('GET');
    request.flush([]);
  });
});
