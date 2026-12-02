import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';

@Component({
  imports: [MatDialogModule],
  template: `
    <h2 mat-dialog-title id="delete-book-title">Delete book?</h2>
    <mat-dialog-content id="delete-book-description">
      <p>“{{ title }}” will be permanently removed from the catalog.</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button class="button secondary" type="button" [mat-dialog-close]="false">Cancel</button>
      <button class="button danger" type="button" [mat-dialog-close]="true">Delete book</button>
    </mat-dialog-actions>
  `,
})
export class DeleteBookDialog {
  protected readonly title = inject<string>(MAT_DIALOG_DATA);
}
