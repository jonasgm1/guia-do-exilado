import { ChangeDetectionStrategy, Component, OnDestroy, inject, signal } from '@angular/core';
import { bridge } from '../background/bridge';
import { I18n, TPipe } from '../i18n/i18n';
import type { HudSnapshot } from '../background/models';
import { IconComponent } from '../ui/icon.component';
import { GuideTextComponent } from '../ui/guide-text.component';
import { HudBonusComponent } from './hud-bonus.component';
import { hudKindIcon, hudTitleParts } from './hud-text';

// Display only: no buttons, every click goes to the game. Stateless: shows the main window's snapshot.
@Component({
  selector: 'app-hud',
  imports: [TPipe, IconComponent, GuideTextComponent, HudBonusComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hud.component.html',
  styleUrl: './hud.component.scss',
  host: { '[class.top]': 'snap()?.top', '[style.--x]': 'snap()?.x ?? 50' },
})
export class HudComponent implements OnDestroy {
  protected i18n = inject(I18n);
  protected readonly snap = signal<HudSnapshot | null>(null);
  private readonly unsub = bridge.hud.onState((s) => this.snap.set(s));

  constructor() {
    document.body.classList.add('hud-mode');
    bridge.hud.ready();
  }

  ngOnDestroy(): void {
    this.unsub();
  }

  protected readonly titleParts = hudTitleParts;
  protected readonly kindIcon = hudKindIcon;
}
