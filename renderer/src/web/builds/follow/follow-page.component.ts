import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, output, signal } from '@angular/core';
import { bridge } from '../../background/bridge';
import { DataService } from '../../background/data.service';
import { I18n, TPipe } from '../../i18n/i18n';
import { IconComponent } from '../../ui/icon.component';
import { FollowDollComponent } from './follow-doll.component';
import { FollowGemsComponent } from './follow-gems.component';
import { FollowHowDialogComponent } from './follow-how-dialog.component';
import { FollowHowtoComponent } from './follow-howto.component';
import { FollowImportComponent } from './follow-import.component';
import { FollowImportStore } from './follow-import.store';
import { FollowNotesComponent } from './follow-notes.component';
import { FollowStagesComponent } from './follow-stages.component';
import { FollowSwapDialogComponent } from './follow-swap-dialog.component';
import { previousStage } from './follow-stage';
import { FollowTreeComponent } from './follow-tree.component';
import { SavedBuildsComponent } from './saved-builds.component';
import { FollowService } from './follow.service';

const NINJA_CHARACTER = /^https:\/\/poe\.ninja\/poe2\/profile\/[^/]+\/[^/]+\/character\/[^/]+$/;

type Popup = 'how' | 'change' | null;

@Component({
  selector: 'app-follow-page',
  imports: [TPipe, IconComponent, FollowStagesComponent, FollowGemsComponent, FollowDollComponent, FollowTreeComponent, FollowNotesComponent, FollowImportComponent, SavedBuildsComponent, FollowHowtoComponent, FollowHowDialogComponent, FollowSwapDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './follow-page.component.html',
  styleUrl: './follow-page.component.scss',
})
export class FollowPageComponent {
  protected readonly follow = inject(FollowService);
  protected readonly store = inject(FollowImportStore);
  private readonly data = inject(DataService);
  private readonly i18n = inject(I18n);
  readonly openLibrary = output<void>();

  protected readonly confirmStop = signal(false);
  protected readonly build = this.follow.build;
  private readonly buildId = computed(() => this.build()?.id);
  // "How it works" or "Change build" pop-up; a new build closes it.
  protected readonly popup = linkedSignal<string | undefined, Popup>({ source: () => this.buildId(), computation: () => null });
  // The side button of the open pop-up gets focus back on close.
  protected opener: HTMLElement | null = null;

  // Shared with Alt+B and Alt+T: the level's stage, or the one picked here or with Q/E on the card.
  protected readonly selected = computed(() => Math.max(0, this.follow.viewed()));
  protected readonly stage = computed(() => this.build()?.stages[this.selected()] ?? null);
  protected readonly prev = computed(() => previousStage(this.build()?.stages ?? [], this.selected()));
  protected readonly stageTitle = computed(() => this.stage()?.title.trim() || this.i18n.t('follow.stage.n', { n: this.selected() + 1 }));
  // Every gem name of the build (skills and supports, all stages): kept in English inside translated notes.
  protected readonly gemNames = computed(() => [...new Set((this.build()?.stages ?? []).flatMap((st) => st.groups.flatMap((g) => g.gems.map((gem) => gem.name.trim()))).filter(Boolean))]);
  protected readonly hasGems = computed(() => !!this.stage()?.groups.some((g) => g.gems.length));
  protected readonly hasTree = computed(() => !!this.stage()?.tree?.nodes.length);
  protected readonly isEmptyStage = computed(() => {
    const s = this.stage();
    return !!s && !this.hasGems() && !s.items.length && !this.hasTree() && !s.notes.trim();
  });

  protected readonly classLine = computed(() => {
    const b = this.build();
    if (!b) return '';
    return [b.className, b.ascendancy]
      .filter(Boolean)
      .map((c) => this.data.gameName(c, 'classes'))
      .join(' · ');
  });

  // Same rule as canRefresh in main/src/follow/import-input.cjs: only a poe.ninja character link changes over time.
  protected readonly canRefresh = computed(() => {
    const src = this.build()?.source;
    return src?.kind === 'ninja' && NINJA_CHARACTER.test(src.url);
  });

  protected readonly imported = computed(() => {
    const b = this.build();
    if (!b) return '';
    const date = new Date(b.importedAt).toLocaleDateString(this.i18n.locale(), { day: '2-digit', month: '2-digit' });
    return this.i18n.t('follow.head.imported', { src: this.i18n.t('follow.src.' + b.source.kind), date });
  });

  protected pick(i: number): void {
    this.follow.viewed.set(i);
  }

  protected setSkip(e: { id: string; skipped: boolean }): void {
    void this.follow.setStageSkip(e.id, e.skipped);
  }

  protected setLevel(e: { id: string; level: number | null }): void {
    void this.follow.setStageLevel(e.id, e.level);
  }

  protected open(p: Exclude<Popup, null>, ev: Event): void {
    this.opener = ev.currentTarget as HTMLElement;
    this.popup.set(p);
  }

  // From "How it works" to "Change build": Esc then focuses the Change build button.
  protected toChange(btn: HTMLElement): void {
    this.opener = btn;
    this.popup.set('change');
  }

  protected library(): void {
    this.popup.set(null);
    this.openLibrary.emit();
  }

  // Game planner and loot filter (the bar under the header).
  protected readonly sending = signal(false);
  protected readonly filtering = signal(false);
  protected readonly filterAdded = signal(0);
  protected readonly gameMsg = signal<{ text: string; err: boolean } | null>(null);

  constructor() {
    void bridge.lootfilter.status().then((s) => {
      if (!('error' in s)) this.filterAdded.set(s.buildRules ?? 0);
    });
  }

  protected async sendPlanner(): Promise<void> {
    this.sending.set(true);
    try {
      const res = await bridge.follow.exportPlanner();
      if (!res.ok) return this.gameMsg.set({ text: this.i18n.t('follow.err.' + res.code), err: true });
      const r = res.data;
      if ('error' in r) return this.gameMsg.set({ text: this.i18n.t('follow.planner.err.' + r.error), err: true });
      const gaps = r.missing.passives + r.missing.gems.length;
      const key =
        r.source === 'mobalytics'
          ? 'follow.planner.doneMobalytics'
          : !r.pob2
            ? 'follow.planner.donePob'
            : gaps
              ? 'follow.planner.doneGaps'
              : 'follow.planner.done';
      let text = this.i18n.t(key, { n: r.written, gaps });
      if (r.conflicts) text += ' ' + this.i18n.t('follow.planner.conflicts', { n: r.conflicts });
      this.gameMsg.set({ text, err: r.written === 0 });
    } finally {
      this.sending.set(false);
    }
  }

  protected async filterRules(on: boolean): Promise<void> {
    this.filtering.set(true);
    try {
      const res = await bridge.lootfilter.buildRules(on);
      if ('error' in res) return this.gameMsg.set({ text: this.i18n.t('lf.err.' + res.error), err: true });
      this.filterAdded.set(on ? res.added : 0);
      const text = !on ? this.i18n.t('follow.filter.removed') : res.added ? this.i18n.t('follow.filter.done', { n: res.added }) : this.i18n.t('follow.filter.none');
      this.gameMsg.set({ text, err: false });
    } finally {
      this.filtering.set(false);
    }
  }

  protected async stop(): Promise<void> {
    if (!this.confirmStop()) {
      this.confirmStop.set(true);
      return;
    }
    this.confirmStop.set(false);
    await this.follow.stop();
  }
}
