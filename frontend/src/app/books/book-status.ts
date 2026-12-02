import { Component, input } from '@angular/core';

@Component({
  selector: 'folio-status',
  template: `<span class="status" [class.status-borrowed]="!available()"><span aria-hidden="true"></span>{{ available() ? 'Available' : 'Borrowed' }}</span>`,
})
export class BookStatus {
  readonly available = input.required<boolean>();
}
