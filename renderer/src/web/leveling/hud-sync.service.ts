import { Injectable, Injector, effect, inject } from '@angular/core';
import { bridge } from '../background/bridge';
import { ConfigService } from '../background/config.service';
import { DataService } from '../background/data.service';
import { GuideEngine } from './guide-engine.service';
import { I18n } from '../i18n/i18n';
import { LevelService } from './level.service';
import { LogWatcherService } from '../background/log-watcher.service';
import { TimerService } from './timer.service';
import { ToolsService } from '../tools/tools.service';
import { RewardsService } from './rewards.service';
import { guideStyleOf, visibleOptionals } from './guide-style';
import { MapTrackerService } from '../map-check/map-tracker.service';
import { SessionTrackerService } from '../map-check/session-tracker.service';
import { areaKind, formatDuration, playedSecs } from '../map-check/session-core';
import { hudMode, stripSession, type HudMode } from './hud-strip';
import type { HudSnapshot } from '../background/models';

const NO_STEP = { actLabel: '', stepTitle: '', dest: '', stepKind: 'quest' as const, optional: '', bonuses: [] };

// The main window owns the state; this publishes a snapshot to the HUD and runs its commands.
@Injectable({ providedIn: 'root' })
export class HudSyncService {
  private guide = inject(GuideEngine);
  private timer = inject(TimerService);
  private tools = inject(ToolsService);
  private level = inject(LevelService);
  private data = inject(DataService);
  private cfg = inject(ConfigService);
  private i18n = inject(I18n);
  private rewards = inject(RewardsService);
  private log = inject(LogWatcherService);
  private maps = inject(MapTrackerService);
  private sessions = inject(SessionTrackerService);
  private injector = inject(Injector);
  private alert: HudSnapshot['alert'] = null;

  init(): void {
    effect(() => bridge.hud.sendState(this.snapshot()), { injector: this.injector });
    bridge.hud.onRequestState(() => bridge.hud.sendState(this.snapshot()));
    bridge.hud.onCommand((cmd) => {
      if (cmd.type === 'next') this.guide.next();
      else if (cmd.type === 'prev') this.guide.prev();
      else if (cmd.type === 'pause') this.timer.togglePause();
    });
  }

  snapshot(): HudSnapshot {
    const cfg = this.cfg.config();
    const here = this.log.areaId();
    const mode = hudMode(here, this.guide.finished(), this.sessions.currentMaps().length);
    const level = { char: this.level.charLevel(), area: this.level.areaLevel(), diff: this.level.diffLabel(), state: this.level.state() };
    const diff = this.level.diff() ?? 0;
    // 15 or more below is the level of another character: the log only tells the current one on a level-up.
    if (mode !== 'rest' && diff < 0 && diff > -15 && (level.state === 'warn' || level.state === 'danger')) this.alert = { key: `${here}|${level.char}`, diff: level.diff };
    // Kept in town and hideout, so coming back through the portal does not warn again.
    else if (level.area !== null && areaKind(here ?? '') !== 'hideout') this.alert = null;
    return {
      mode,
      ...(mode === 'campaign' ? this.campaign(here) : { ...NO_STEP, areaName: this.placeName(here), session: this.session(mode) }),
      timer: { enabled: cfg.timer.enabled && cfg.hud.showTimers, total: this.timer.totalLabel(), state: this.timer.status() },
      level,
      alert: this.alert,
      alarms: this.tools.hudAlarms().filter((a) => a.ringing).map((a) => a.label),
      opacity: cfg.hud.opacity,
      x: cfg.hud.x,
      top: cfg.hud.y < 50,
    };
  }

  private campaign(here: string | null) {
    const step = this.guide.current();
    // Entered the area of an optional of the step (e.g. Mud Burrow): it becomes the objective until leaving it.
    const shown = visibleOptionals(step, guideStyleOf(this.cfg.config().guide.style));
    const focus = here ? shown.find((o) => typeof o !== 'string' && o.area === here) : undefined;
    const bonuses = step ? this.rewards.bonusesOf(step).filter((b) => !focus || b.area === here) : [];
    const area = focus && here ? here : step?.area;
    const stepTitle = focus ? this.rewards.optional(focus).text : step ? this.data.localize(step.title) : '';
    const dest = !focus && step?.target ? this.data.areaName(step.target) : '';
    return {
      actLabel: step ? this.i18n.actLabel(step.act) : '',
      areaName: area ? this.data.areaName(area) : '',
      stepTitle,
      dest: stepTitle.includes(dest) ? '' : dest,
      stepKind: focus ? ('optional' as const) : (step?.kind ?? ('quest' as const)),
      optional: !focus && step && shown.length ? shown.map((o) => this.rewards.optionalOf(step, o).text).join(' + ') : '',
      bonuses: bonuses.map((b) => ({ title: b.title, where: this.rewards.bonusPlace(b, this.data.areaName(area)), items: this.rewards.questItems(b) })),
    };
  }

  private placeName(here: string | null): string {
    if (!here) return '';
    if (areaKind(here) === 'hideout') return this.i18n.t('hud.hideout');
    const known = this.maps.listed(here)?.name;
    if (known) return this.data.gameName(known, 'areas');
    // Areas missing from the app's lists: the name the game itself writes, never the internal id.
    return this.data.area(here) ? this.data.areaName(here) : this.log.sceneName() || (this.maps.mapOf(here)?.name ?? '');
  }

  // The session signal changes every second of play, which also moves the map clock.
  private session(mode: HudMode): HudSnapshot['session'] {
    const s = this.sessions.current();
    if (!s) return undefined;
    const run = this.maps.liveRun();
    const sum = stripSession(this.sessions.currentMaps(), run?.at ?? null);
    return {
      played: formatDuration(playedSecs(s)),
      mapTime: mode === 'map' && run ? formatDuration(run.secs) : '',
      avg: sum.avgSecs ? formatDuration(sum.avgSecs) : '',
      maps: sum.maps,
      deaths: s.deaths,
    };
  }
}
