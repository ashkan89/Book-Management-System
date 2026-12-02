import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Feedback {
  readonly message = signal<{ text: string; warning: boolean } | null>(null);
  private timer?: ReturnType<typeof setTimeout>;

  show(text: string, warning = false): void {
    this.clear();
    this.message.set({ text, warning });
    this.timer = setTimeout(() => this.message.set(null), 7500);
  }

  clear(): void {
    clearTimeout(this.timer);
    this.message.set(null);
  }
}
