import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-gauge',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="flex flex-col items-center">
      <div class="relative w-48 h-28 overflow-hidden">
        <!-- SVG Gauge -->
        <svg viewBox="0 0 100 50" class="w-full h-full">
          <!-- Background Track -->
          <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke="#f1f5f9" stroke-width="8" stroke-linecap="round" />
          
          <!-- Colored Segments (Red, Orange, Yellow, Green) -->
          <!-- Red: 0-25% (2.5 to 22.5 units in X for 40 radius) -->
          <path d="M 10 50 A 40 40 0 0 1 21.7 21.7" fill="none" stroke="#ef4444" stroke-width="8" />
          <!-- Orange: 25-50% -->
          <path d="M 21.7 21.7 A 40 40 0 0 1 50 10" fill="none" stroke="#f97316" stroke-width="8" />
          <!-- Yellow/Light Green: 50-75% -->
          <path d="M 50 10 A 40 40 0 0 1 78.3 21.7" fill="none" stroke="#eab308" stroke-width="8" />
          <!-- Green: 75-100% -->
          <path d="M 78.3 21.7 A 40 40 0 0 1 90 50" fill="none" stroke="#22c55e" stroke-width="8" />

          <!-- Needle -->
          <g [style.transform]="'rotate(' + needleRotation + 'deg)'" style="transform-origin: 50px 50px; transition: transform 1.5s cubic-bezier(0.34, 1.56, 0.64, 1);">
            <line x1="50" y1="50" x2="50" y2="15" stroke="#1e293b" stroke-width="2" stroke-linecap="round" />
            <circle cx="50" cy="50" r="4" fill="#1e293b" />
          </g>
        </svg>
      </div>
      <div class="text-[11px] text-slate-400 uppercase font-black tracking-[2px] mt-4">{{ label }}</div>
      <div class="text-2xl font-black text-slate-800 mt-1">{{ prefix }}{{ value | number:'1.0-0' }}</div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
    }
  `]
})
export class GaugeComponent {
  @Input() value: number = 0;
  @Input() max: number = 1000000;
  @Input() label: string = '';
  @Input() prefix: string = 'Rs. ';

  get needleRotation(): number {
    // Rotation range should be -90 to 90 degrees
    const percentage = Math.min(Math.max(this.value / this.max, 0), 1);
    return (percentage * 180) - 90;
  }
}
