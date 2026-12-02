import { APIRequestContext, expect, Page, test } from '@playwright/test';

function newMetadata() {
  return { title: `Folio ${crypto.randomUUID()}`, author: 'E2E Author', isbn: '00-24680', publishedYear: 2024 };
}

function nav(page: Page) {
  return page.getByRole('navigation', { name: 'Main navigation' });
}

async function cleanUp(request: APIRequestContext, titles: string[]) {
  for (const title of titles) {
    const response = await request.get('/api/books', { params: { title } });
    if (!response.ok()) continue;
    const books: { id: number; title: string }[] = await response.json();
    for (const book of books.filter(book => book.title === title)) await request.delete(`/api/books/${book.id}`);
  }
}

test('creates, searches, reloads, edits, circulates and deletes a PostgreSQL book', async ({ page, request }) => {
  const metadata = newMetadata();
  const updatedTitle = `${metadata.title} edited`;
  const original = await request.get('/api/books');
  expect(original.ok()).toBe(true);
  const originalBooks: { available: boolean }[] = await original.json();
  const originalBorrowed = originalBooks.filter(book => !book.available).length;

  try {
    await page.goto('/');
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Library overview' })).toBeVisible();
    await page.getByRole('link', { name: 'Add book' }).click();
    await page.getByLabel('Title').fill(metadata.title);
    await page.getByLabel('Author').fill(metadata.author);
    await page.getByLabel('ISBN').fill(metadata.isbn);
    await page.getByLabel('Published year').fill(String(metadata.publishedYear));
    const created = page.waitForResponse(response => new URL(response.url()).pathname === '/api/books' && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Save book' }).click();
    const response = await created;
    expect(response.status()).toBe(201);
    expect(new URL(response.url()).origin).toBe(new URL(page.url()).origin);
    const { id } = await response.json();
    await expect(page).toHaveURL(new RegExp(`/books/${id}$`));
    await expect(page.getByRole('heading', { name: metadata.title })).toBeVisible();

    await nav(page).getByRole('link', { name: 'Books', exact: true }).click();
    await page.getByRole('searchbox', { name: 'Title' }).fill(metadata.title);
    await expect(page).toHaveURL(new RegExp(`title=${encodeURIComponent(metadata.title)}$`));
    await expect(page.getByRole('rowheader', { name: metadata.title })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('searchbox', { name: 'Title' })).toHaveValue(metadata.title);
    await page.getByRole('link', { name: metadata.title }).click();
    await page.getByRole('link', { name: 'Edit book' }).click();
    await expect(page.getByLabel('ISBN')).toHaveValue(metadata.isbn);
    await page.getByLabel('Title').fill(updatedTitle);
    await page.getByLabel('Published year').fill('2025');
    await page.getByRole('button', { name: 'Save book' }).click();
    await expect(page.getByRole('heading', { name: updatedTitle })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: updatedTitle })).toBeVisible();
    await expect(page.getByText('2025', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Borrow', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Return', exact: true })).toBeEnabled();
    await nav(page).getByRole('link', { name: 'Overview' }).click();
    const borrowed = page.getByRole('link', { name: `${originalBorrowed + 1} Borrowed` });
    await expect(borrowed).toBeVisible();
    await expect(page.getByRole('link', { name: `${originalBooks.length + 1} Total books` })).toBeVisible();
    await borrowed.click();
    await expect(page).toHaveURL(/status=borrowed/);
    await page.getByRole('searchbox', { name: 'Title' }).fill(updatedTitle);
    const row = page.getByRole('row').filter({ has: page.getByRole('link', { name: updatedTitle }) });
    await expect(row.getByText('Borrowed', { exact: true })).toBeVisible();
    await row.getByRole('button', { name: 'Return', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'No matching books' })).toBeVisible();
    await page.getByLabel('Availability').selectOption('available');
    await expect(row.getByText('Available', { exact: true })).toBeVisible();
    await row.getByRole('link', { name: updatedTitle }).click();

    await page.getByRole('button', { name: 'Delete book' }).click();
    const dialog = page.getByRole('dialog', { name: 'Delete book?' });
    await expect(dialog).toContainText(updatedTitle);
    await dialog.getByRole('button', { name: 'Delete book' }).click();
    await expect(page).toHaveURL(/\/books\?[^#]*status=available/);
    await expect(page.getByRole('heading', { name: 'No matching books' })).toBeVisible();
    const missing = await request.get(`/api/books/${id}`);
    expect(missing.status()).toBe(404);
    expect(missing.headers()['content-type']).toContain('application/problem+json');
  } finally {
    await cleanUp(request, [metadata.title, updatedTitle]);
  }
});

test('supports the narrow layout, keyboard dialog and direct edit, and retries a failed read', async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const metadata = newMetadata();
  await page.route('**/api/books', async route => {
    await route.fulfill({ status: 503, contentType: 'application/problem+json', body: '{"status":503}' });
  }, { times: 1 });
  await page.goto('/books');
  await expect(page.getByRole('alert')).toHaveText('Could not load the catalog.');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Your catalog is empty' })).toBeVisible();
  const created = await request.post('/api/books', { data: metadata });
  expect(created.status()).toBe(201);
  const { id } = await created.json();

  try {
    await page.goto(`/books/${id}/edit`);
    await expect(page.getByRole('heading', { name: 'Edit book' })).toBeVisible();
    await expect(page.getByLabel('Title')).toHaveValue(metadata.title);
    await page.getByRole('link', { name: 'Cancel' }).click();
    await expect(page.getByRole('heading', { name: metadata.title })).toBeVisible();
    const remove = page.getByRole('button', { name: 'Delete book' });
    await remove.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(dialog.getByRole('button', { name: 'Delete book' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(remove).toBeFocused();

    await nav(page).getByRole('link', { name: 'Books', exact: true }).click();
    await expect(page.getByRole('table')).toBeHidden();
    await expect(page.getByLabel('Sort by')).toBeVisible();
    await expect(page.getByRole('link', { name: metadata.title })).toBeVisible();
    await page.getByRole('button', { name: 'Borrow', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Return', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    await page.goto('/books/9223372036854775807');
    await expect(page.getByRole('heading', { name: 'Book not found' })).toBeVisible();
    await page.goto('/missing-page');
    await expect(page.getByRole('link', { name: 'Back to overview' })).toBeVisible();
    const unknownApi = await request.get('/api/unknown-endpoint', { headers: { accept: 'application/problem+json' } });
    expect(unknownApi.status()).toBe(404);
    expect(unknownApi.headers()['content-type']).toContain('application/problem+json');
  } finally {
    await cleanUp(request, [metadata.title]);
  }
});

test('clamps the page when a circulation action removes its last matching result', async ({ page, request }) => {
  const metadata = newMetadata();
  const prefix = `${metadata.title} 100%_ & `;
  const titles = Array.from({ length: 9 }, (_, index) => `${prefix}${index + 1}`);
  try {
    for (const title of titles) {
      const created = await request.post('/api/books', { data: { ...metadata, title } });
      expect(created.status()).toBe(201);
    }
    const query = new URLSearchParams({ title: prefix.trim(), status: 'available', sort: 'title', page: '2' });
    await page.goto(`/books?${query.toString().replaceAll('+', '%20')}`);
    await expect(page.getByText('Page 2 of 2')).toBeVisible();
    const finalRow = page.getByRole('row').filter({ has: page.getByRole('link', { name: titles[8] }) });
    await finalRow.getByRole('button', { name: 'Borrow', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Showing 1–8 of 8 books' })).toBeVisible();
    await expect(page).not.toHaveURL(/(?:[?&])page=/);
    const filters = new URL(page.url()).searchParams;
    expect(filters.get('title')).toBe(prefix.trim());
    expect(filters.get('status')).toBe('available');
    expect(filters.get('sort')).toBe('title');
  } finally {
    await cleanUp(request, titles);
  }
});
