// How the reader looks, worked out ahead of time, so the page can show it before the app has loaded.
import { caseVars } from './case.ts';
import { screenColors } from './light.ts';
import { wheel } from './roller.ts';
import type { Settings } from './store.ts';

export const isBlack = (s: Settings, night: boolean) => s.page === 'black' || (s.page === 'auto' && night);
export const colorsOf = (s: Settings, night: boolean) => screenColors({ light: s.light, warmth: s.warmth, black: isBlack(s, night), room: night ? 'night' : 'day' });
export const shellOf = (s: Settings) => ({ vars: caseVars(s.case), pattern: s.case.pattern, place: s.case.place, name: s.case.name, ridges: wheel(s.case.roller, 0), day: colorsOf(s, false), night: colorsOf(s, true) });
