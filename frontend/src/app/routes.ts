import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  { path: 'dashboard', title: 'Overview | Folio', loadComponent: () => import('./overview/overview').then(m => m.Overview) },
  { path: 'books', title: 'Books | Folio', loadComponent: () => import('./books/catalog').then(m => m.Catalog) },
  { path: 'books/new', title: 'Add book | Folio', loadComponent: () => import('./books/book-editor').then(m => m.BookEditor) },
  { path: 'books/:id/edit', title: 'Edit book | Folio', loadComponent: () => import('./books/book-editor').then(m => m.BookEditor) },
  { path: 'books/:id', title: 'Book details | Folio', loadComponent: () => import('./books/book-details').then(m => m.BookDetails) },
  { path: '**', title: 'Page not found | Folio', loadComponent: () => import('./shell/not-found').then(m => m.NotFound) },
];
