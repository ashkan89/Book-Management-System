import { provideHttpClient } from '@angular/common/http';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { AppShell } from './app/shell/app-shell';
import { routes } from './app/routes';

bootstrapApplication(AppShell, {
  providers: [provideHttpClient(), provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }))],
}).catch((error: unknown) => console.error(error));
