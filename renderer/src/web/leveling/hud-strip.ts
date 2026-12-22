import type { SessionMap } from '../map-check/session-core';

export type HudMode = 'campaign' | 'map' | 'rest';

// What the strip shows: the campaign step, the map being run, or the session summary (endgame towns and hideout).
// maps = maps run in this session: with none, a hideout, league area or trial is a stop in the middle of the campaign.
export function hudMode(areaId: string | null | undefined, campaignFinished: boolean, maps = 0): HudMode {
  const id = (areaId ?? '').toLowerCase();
  if (id.startsWith('map') && !id.includes('hideout')) return 'map';
  return !!id && !campaignFinished && (/^[gp]\d/.test(id) || !maps) ? 'campaign' : 'rest';
}

// openAt = start of the map being run: it counts as a map, but its unfinished time stays out of the average.
export function stripSession(maps: readonly SessionMap[], openAt: number | null): { maps: number; avgSecs: number } {
  const done = maps.filter((m) => m.at !== openAt);
  const total = done.reduce((a, m) => a + m.secs, 0);
  return { maps: done.length + (openAt === null ? 0 : 1), avgSecs: done.length ? Math.round(total / done.length) : 0 };
}
