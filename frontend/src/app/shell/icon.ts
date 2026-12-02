import { Component, input } from '@angular/core';

export type IconName = 'logo' | 'overview' | 'books' | 'book' | 'check' | 'borrow' | 'plus' | 'search'
  | 'chevron' | 'edit' | 'delete' | 'return' | 'sort' | 'close' | 'info';

@Component({
  selector: 'folio-icon',
  template: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      @switch (name()) {
        @case ('logo') { <path d="M12 7c-2-2-5-2.8-9-2v13c4-.8 7 0 9 2 2-2 5-2.8 9-2V5c-4-.8-7 0-9 2v13M6.5 8.5c1.5 0 2.6.3 3.5.8m-3.5 3c1.5 0 2.6.3 3.5.8m7.5-4.6c-1.5 0-2.6.3-3.5.8"/> }
        @case ('overview') { <rect x="3.5" y="3.5" width="7" height="7" rx="1.4"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.4"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.4"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.4"/> }
        @case ('books') { <path d="M4 4h4v15H4zm6 0h4v15h-4zm6 2 3.5-1 4 13.4-3.5 1zM4 15h10" transform="translate(-1 0)"/> }
        @case ('book') { <path d="M6 19V5.7C6 4.8 6.8 4 7.7 4H18v16H7.5a1.5 1.5 0 1 1 0-3H18M9 8h6m-6 3h4"/> }
        @case ('check') { <circle cx="12" cy="12" r="8.5"/><path d="m8.5 12 2.2 2.2 4.8-4.8"/> }
        @case ('borrow') { <circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v4.8l3 1.7"/> }
        @case ('plus') { <path d="M12 5v14M5 12h14"/> }
        @case ('search') { <circle cx="10.8" cy="10.8" r="5.8"/><path d="m15.2 15.2 4 4"/> }
        @case ('chevron') { <path d="m9 18 6-6-6-6"/> }
        @case ('edit') { <path d="m14.8 5.2 4 4M4.5 19.5l.7-4.8L16.6 3.3a1.3 1.3 0 0 1 1.8 0l2.3 2.3a1.3 1.3 0 0 1 0 1.8L9.3 18.8z"/> }
        @case ('delete') { <path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 3v7m4-7v7"/> }
        @case ('return') { <path d="M9 6 4 11l5 5m-5-5h11a4 4 0 1 1 0 8h-2"/> }
        @case ('sort') { <path d="M8 5v14m-3-11 3-3 3 3m5 11V5m-3 11 3 3 3-3"/> }
        @case ('close') { <path d="m6 6 12 12M18 6 6 18"/> }
        @case ('info') { <circle cx="12" cy="12" r="8.5"/><path d="M12 11v5m0-8h.01"/> }
      }
    </svg>
  `,
  styles: `:host { display:inline-flex; width:1.25em; height:1.25em; flex:none; vertical-align:middle } svg { width:100%; height:100% }`,
})
export class Icon {
  readonly name = input.required<IconName>();
}
