import type { SessionMap } from '../map-check/session-core';

export type HudMode = 'campaign' | 'map' | 'rest';

// What the strip shows: the campaign step, the map being run, or the session summary (hideout and endgame towns).
export function hudMode(areaId: string | null | undefined, campaignFinished: boolean): HudMode {
  const id = (areaId ?? '').toLowerCase();
  if (id.startsWith('map') && !id.includes('hideout')) return 'map';
  return /^[gp]\d/.test(id) && !campaignFinished ? 'campaign' : 'rest';
}

// openAt = start of the map being run: it counts as a map, but its unfinished time stays out of the average.
export function stripSession(maps: readonly SessionMap[], openAt: number | null): { maps: number; avgSecs: number } {
  const done = maps.filter((m) => m.at !== openAt);
  const total = done.reduce((a, m) => a + m.secs, 0);
  return { maps: done.length + (openAt === null ? 0 : 1), avgSecs: done.length ? Math.round(total / done.length) : 0 };
}
