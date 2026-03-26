import { Directive, ElementRef, Input, Output, EventEmitter, HostListener, OnInit } from '@angular/core';

/**
 * POS-Style Keyboard Navigation Directive
 * 
 * Usage: Add appNavField="1" appNavField="2" etc. on inputs in order.
 * 
 *   ENTER / ArrowDown  → next field
 *   ArrowUp            → previous field
 *   ArrowRight         → next field (when cursor is at end)
 *   ArrowLeft          → previous field (when cursor is at start)
 *   Last field ENTER   → emits (navSubmit) event
 * 
 * Example:
 *   <input appNavField="1" navGroup="items">
 *   <input appNavField="2" navGroup="items">
 *   <input appNavField="3" navGroup="items" navLast (navSubmit)="addItem()">
 */
@Directive({
  selector: '[appNavField]',
  standalone: true
})
export class NavFieldDirective implements OnInit {

  /** Numeric order of this field (1,2,3...) */
  @Input('appNavField') order: string | number = 0;

  /** Group name — fields with the same group navigate together */
  @Input() navGroup: string = 'default';

  /** Mark as last field — ENTER triggers navSubmit instead of moving forward */
  @Input() navLast: boolean = false;

  /** Fires when ENTER is pressed on the last field (navLast=true) */
  @Output() navSubmit = new EventEmitter<void>();

  private get numOrder(): number {
    return Number(this.order) || 0;
  }

  constructor(private el: ElementRef<HTMLElement>) { }

  ngOnInit() {
    // Stamp data attributes for sibling discovery
    this.el.nativeElement.setAttribute('data-nav-order', String(this.numOrder));
    this.el.nativeElement.setAttribute('data-nav-group', this.navGroup);
  }

  @HostListener('keydown', ['$event'])
  onKeyDown(e: KeyboardEvent) {
    const key = e.key;

    // ENTER or ArrowDown → next field
    if (key === 'Enter' || key === 'ArrowDown') {
      e.preventDefault();

      if (this.navLast && key === 'Enter') {
        this.navSubmit.emit();
        return;
      }

      this.focusSibling(1);
      return;
    }

    // ArrowUp → previous field
    if (key === 'ArrowUp') {
      e.preventDefault();
      this.focusSibling(-1);
      return;
    }

    // ArrowRight → next field (only when cursor at end of value)
    if (key === 'ArrowRight') {
      const input = this.el.nativeElement as HTMLInputElement;
      if (input.selectionStart != null && input.selectionStart >= (input.value || '').length) {
        e.preventDefault();
        this.focusSibling(1);
      }
      return;
    }

    // ArrowLeft → previous field (only when cursor at start)
    if (key === 'ArrowLeft') {
      const input = this.el.nativeElement as HTMLInputElement;
      if (input.selectionStart != null && input.selectionStart === 0 && input.selectionEnd === 0) {
        e.preventDefault();
        this.focusSibling(-1);
      }
      return;
    }
  }

  /**
   * Find and focus the next (+1) or previous (-1) sibling field
   */
  private focusSibling(direction: 1 | -1) {
    // Find the closest ion-content or body as root scope
    const root = this.el.nativeElement.closest('ion-content') || document.body;

    // Get all fields in the same nav group
    const allFields = Array.from(
      root.querySelectorAll<HTMLElement>(`[data-nav-group="${this.navGroup}"]`)
    );

    // Sort by nav-order
    allFields.sort((a, b) => {
      const orderA = Number(a.getAttribute('data-nav-order') || 0);
      const orderB = Number(b.getAttribute('data-nav-order') || 0);
      return orderA - orderB;
    });

    // Find current index
    const currentIndex = allFields.indexOf(this.el.nativeElement);
    const targetIndex = currentIndex + direction;

    if (targetIndex >= 0 && targetIndex < allFields.length) {
      const target = allFields[targetIndex];
      // Skip readonly / disabled fields
      if ((target as HTMLInputElement).readOnly || (target as HTMLInputElement).disabled) {
        // Find next non-readonly
        this.focusNextAvailable(allFields, targetIndex, direction);
      } else {
        this.doFocus(target);
      }
    }
  }

  private focusNextAvailable(fields: HTMLElement[], startIndex: number, direction: 1 | -1) {
    let idx = startIndex;
    while (idx >= 0 && idx < fields.length) {
      const field = fields[idx] as HTMLInputElement;
      if (!field.readOnly && !field.disabled) {
        this.doFocus(field);
        return;
      }
      idx += direction;
    }
  }

  private doFocus(el: HTMLElement) {
    setTimeout(() => {
      if ((el as any).setFocus) {
        (el as any).setFocus(); // Ionic component
      } else {
        el.focus();
      }
      // Select all text for fast overwrite
      if (el instanceof HTMLInputElement && (el.type === 'text' || el.type === 'number')) {
        el.select();
      }
    }, 40);
  }
}
