import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { BookEditor } from './book-editor';

const metadata = { title: 'Invisible Cities', author: 'Italo Calvino', isbn: '00-12345', publishedYear: 1972 };

describe('BookEditor', () => {
  let http: HttpTestingController;

  function render(id?: string): ComponentFixture<BookEditor> {
    const paramMap = convertToParamMap(id ? { id } : {});
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
      { provide: ActivatedRoute, useValue: { paramMap: of(paramMap), snapshot: { paramMap } } },
    ] });
    http = TestBed.inject(HttpTestingController);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(BookEditor);
    fixture.detectChanges();
    return fixture;
  }

  function fill(fixture: ComponentFixture<BookEditor>, field: string, value: string): void {
    const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(`input#${field}`)!;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function submit(fixture: ComponentFixture<BookEditor>): void {
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    fixture.detectChanges();
  }

  afterEach(() => http.verify());

  it('reports required fields, whitespace-only input and a fractional year before sending', () => {
    const fixture = render();
    fill(fixture, 'title', '   ');
    fill(fixture, 'publishedYear', '2.5');
    submit(fixture);
    expect(fixture.nativeElement.textContent).toContain('Title is required.');
    expect(fixture.nativeElement.textContent).toContain('Author is required.');
    expect(fixture.nativeElement.textContent).toContain('ISBN is required.');
    expect(fixture.nativeElement.textContent).toContain('Enter a whole number');
    http.expectNone('/api/books');
  });

  it('creates a book with normalized metadata and navigates to the persisted record', () => {
    const fixture = render();
    for (const [field, value] of Object.entries(metadata)) {
      fill(fixture, field, typeof value === 'string' ? ` ${value} ` : String(value));
    }
    submit(fixture);
    const request = http.expectOne({ url: '/api/books', method: 'POST' });
    expect(request.request.body).toEqual(metadata);
    request.flush({ ...metadata, id: 42, available: true }, { status: 201, statusText: 'Created' });
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['/books', 42], { queryParamsHandling: 'preserve' });
  });

  it('replaces all metadata and retains inputs and inline field errors after a bad response', () => {
    const fixture = render('42');
    http.expectOne({ url: '/api/books/42', method: 'GET' }).flush({ ...metadata, id: 42, available: false });
    fixture.detectChanges();
    fill(fixture, 'title', '  Le città invisibili  ');
    submit(fixture);
    const request = http.expectOne({ url: '/api/books/42', method: 'PUT' });
    expect(request.request.body).toEqual({ ...metadata, title: 'Le città invisibili' });
    request.flush({ detail: 'Check the metadata.', errors: [{ field: 'title', message: 'Use another title.' }] },
      { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input#title')!;
    expect(input.value).toBe('  Le città invisibili  ');
    expect(input.getAttribute('aria-describedby')).toBe('title-error');
    expect(fixture.nativeElement.textContent).toContain('Use another title.');
  });
});
