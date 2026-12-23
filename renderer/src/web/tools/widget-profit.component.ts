import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TPipe } from '../i18n/i18n';
import type { WidgetKind } from '../background/models';
import { IconComponent } from '../ui/icon.component';
import { WidgetBase } from './widget-base';

// Mini HUD of the profit session: only shows what the main window sends (no reading of the game or the screen).
@Component({
  selector: 'app-widget-profit',
  imports: [TPipe, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (snap()?.profit; as p) {
      <div class="cap" [class.neg]="p.neg" [title]="'widget.drag' | t" (mouseenter)="enter('profit', $event)" (mouseleave)="leave()">
        <span class="ring"><app-icon name="coins" [size]="19" [stroke]="1.9" /></span>
        <span class="info"><strong class="time">{{ p.perHour }}</strong><span class="sub">{{ 'profits.perHour' | t }}</span></span>
        <span class="info"><strong class="time">{{ p.profit }}</strong><span class="sub">{{ p.name || ('profits.profit' | t) }}</span></span>
        <span class="info"><strong class="next">{{ p.time }}</strong><span class="sub">{{ 'profits.time' | t }}</span></span>
        <span class="info"><strong class="next">{{ p.maps }}</strong><span class="sub">{{ 'profits.maps' | t }}</span></span>
        <span class="info"><strong class="next">{{ p.mapsHour }}</strong><span class="sub">{{ 'profits.mapsHour' | t }}</span></span>
        @if (openId()) {
          <span class="acts"><button class="x" (click)="cmd({ type: 'profit-close' })" [title]="'widget.close' | t">×</button></span>
        }
      </div>
    }
  `,
  styleUrl: './capsule.scss',
})
export class WidgetProfitComponent extends WidgetBase {
  protected readonly kind: WidgetKind = 'profit';
}
