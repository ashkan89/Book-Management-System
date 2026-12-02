import { Component, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, finalize, map, of, startWith, Subject, switchMap } from 'rxjs';
import { Feedback } from '../shell/feedback';
import { Icon } from '../shell/icon';
import { Book, BookMetadata, BooksApi, fieldProblems, problemDetail, ReadState, statusOf } from './books-api';

const TEXT_FIELDS = [
  { key: 'title', label: 'Title', limit: 255 },
  { key: 'author', label: 'Author', limit: 255 },
  { key: 'isbn', label: 'ISBN', limit: 32 },
] as const;

function textValidator(max: number): ValidatorFn {
  return control => {
    const value = String(control.value ?? '').trim();
    if (!value) return { required: true };
    if (value.length > max) return { maxlength: { requiredLength: max } };
    return value.includes('\0') ? { invalidCharacter: true } : null;
  };
}

const yearValidator: ValidatorFn = control => {
  const year = control.value;
  if (year === null) return { required: true };
  return Number.isInteger(year) && year > 0 && year <= 2_147_483_647 ? null : { invalidYear: true };
};

const EMPTY_FORM = { title: '', author: '', isbn: '', publishedYear: null };

@Component({
  imports: [ReactiveFormsModule, RouterLink, Icon],
  templateUrl: './book-editor.html',
})
export class BookEditor {
  private readonly api = inject(BooksApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly feedback = inject(Feedback);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly reload = new Subject<void>();
  protected readonly id = signal(this.route.snapshot.paramMap.get('id'));
  protected readonly state = signal<ReadState<Book | null>>({ kind: 'loading' });
  protected readonly saving = signal(false);
  protected readonly stale = signal(false);
  protected readonly error = signal('');
  private readonly serverErrors = signal<Partial<Record<keyof BookMetadata, string>>>({});
  protected readonly fields = TEXT_FIELDS;
  protected readonly form = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [textValidator(255)] }),
    author: new FormControl('', { nonNullable: true, validators: [textValidator(255)] }),
    isbn: new FormControl('', { nonNullable: true, validators: [textValidator(32)] }),
    publishedYear: new FormControl<number | null>(null, { validators: [yearValidator] }),
  });

  constructor() {
    this.route.paramMap.pipe(
      map(params => params.get('id')),
      switchMap(id => {
        this.id.set(id);
        this.stale.set(false);
        this.error.set('');
        this.serverErrors.set({});
        this.form.reset(EMPTY_FORM);
        if (id === null) return of<ReadState<Book | null>>({ kind: 'ready', value: null });
        return this.reload.pipe(startWith(undefined), switchMap(() => {
          this.state.set({ kind: 'loading' });
          return this.api.get(id).pipe(
            map((value): ReadState<Book | null> => ({ kind: 'ready', value })),
            catchError((error: unknown) => {
              const status = statusOf(error);
              return of<ReadState<Book | null>>(status === 404 || status === 400 ? { kind: 'missing' }
                : { kind: 'error', message: problemDetail(error, 'Could not load the book for editing.') });
            }),
          );
        }));
      }),
      takeUntilDestroyed(),
    ).subscribe(state => {
      if (state.kind === 'ready' && state.value) this.form.reset(state.value);
      this.state.set(state);
    });
  }

  protected retry(): void {
    this.reload.next();
  }

  protected change(field: keyof BookMetadata): void {
    this.serverErrors.update(errors => ({ ...errors, [field]: undefined }));
  }

  protected fieldError(field: keyof BookMetadata, label: string): string {
    const control = this.form.controls[field];
    const serverError = this.serverErrors()[field];
    if (serverError) return serverError;
    if (!control.touched) return '';
    if (control.hasError('required')) return `${label} is required.`;
    if (control.hasError('invalidYear')) return 'Enter a whole number from 1 to 2,147,483,647.';
    if (control.hasError('maxlength')) return `Use ${control.getError('maxlength').requiredLength} characters or fewer.`;
    if (control.hasError('invalidCharacter')) return 'Remove the null character.';
    return '';
  }

  protected save(): void {
    if (this.saving() || this.stale()) return;
    this.error.set('');
    this.serverErrors.set({});
    const { title, author, isbn, publishedYear } = this.form.getRawValue();
    if (this.form.invalid || publishedYear === null) {
      this.form.markAllAsTouched();
      this.host.nativeElement.querySelector<HTMLInputElement>('input.ng-invalid')?.focus();
      return;
    }
    const metadata = { title: title.trim(), author: author.trim(), isbn: isbn.trim(), publishedYear };
    const id = this.id();
    const request = id === null ? this.api.create(metadata) : this.api.update(id, metadata);
    this.saving.set(true);
    request.pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.saving.set(false))).subscribe({
      next: book => {
        this.feedback.show(id === null ? `“${book.title}” added.` : `“${book.title}” updated.`);
        if (this.id() === id) void this.router.navigate(['/books', book.id], { queryParamsHandling: 'preserve' });
      },
      error: (error: unknown) => {
        if (this.id() !== id) return;
        const missing = statusOf(error) === 404;
        this.stale.set(missing);
        this.serverErrors.set(fieldProblems(error));
        this.error.set(problemDetail(error, missing ? 'This book no longer exists. Your inputs are still here.' : 'Could not save this book. Try again.'));
      },
    });
  }
}
