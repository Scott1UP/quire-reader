// The case you make for your reader, and how it turns into CSS.
import { contrast } from './light.ts';

export const PATTERNS = ['plain', 'cloth', 'stripes', 'check', 'dots', 'leaves', 'scallops', 'picture'] as const, ROLLERS = ['milled', 'ribbed', 'dotted', 'diamond'] as const, PLACES = ['left', 'middle', 'right'] as const;
export type Pattern = typeof PATTERNS[number];
export interface CaseStyle { color: string; pattern: Pattern; accent: string; roller: typeof ROLLERS[number]; grip: string; place: typeof PLACES[number]; edge: number; corner: number; name: string }
export const CASE: CaseStyle = { color: '#0b4a37', pattern: 'plain', accent: '#f7b7d2', roller: 'milled', grip: '#f7b7d2', place: 'middle', edge: 12, corner: 26, name: '' };
/** Named for the cloth on old bindings. Any other color can be mixed too. */
export const CLOTHS: [string, string][] = [['Bottle', '#0b4a37'], ['Fern', '#4f8a4c'], ['Sea', '#23727e'], ['Sky', '#9cc4e4'], ['Navy', '#1f2f66'], ['Violet', '#6a4c9c'], ['Plum', '#5b1f4d'], ['Rose', '#f7b7d2'], ['Cherry', '#b81d3c'], ['Butter', '#f1d466'], ['Chalk', '#e4e7e4'], ['Soot', '#222625']];
export const EDGE = [4, 28], CORNER = [0, 39], NAME = 12;

const one = <T,>(of: readonly T[], v: unknown, or: T) => (of.includes(v as T) ? v as T : or);
const hex = (v: unknown, or: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : or), within = (v: unknown, [a, b]: number[], or: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : or);
/** What the rollers of earlier versions are closest to now. */
const WAS: Record<string, unknown> = { beaded: 'dotted', banded: 'ribbed' };
/** Whatever was kept, made safe to use. */
export const readCase = (c: Partial<Record<keyof CaseStyle, unknown>> = {}): CaseStyle => ({
  color: hex(c.color, CASE.color), accent: hex(c.accent, CASE.accent), grip: hex(c.grip, CASE.grip), pattern: one(PATTERNS, c.pattern, CASE.pattern), roller: one(ROLLERS, WAS[String(c.roller)] ?? c.roller, CASE.roller), place: one(PLACES, c.place, CASE.place),
  edge: within(c.edge, EDGE, CASE.edge), corner: within(c.corner, CORNER, CASE.corner), name: typeof c.name === 'string' ? c.name.slice(0, NAME) : '',
});

const LEAF = ['...#......', '..###.....', '.##.##.#..', '.#.#.###..', '.##.#.##..', '..####.#..', '.....##...', '......#...', '.....#....', '..........'];
const dots = (rows: string[], size = 1) => rows.map((r, y) => [...r].map((c, x) => (c === '#' ? `M${x * size} ${y * size}h${size}v${size}h-${size}z` : '')).join('')).join('');
const tile = (w: number, h: number, body: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`)}") center`;
/** The pattern as a background image that repeats. A tile sits in the middle of the case, and each is the same on both sides of its own middle, so the two edges match. */
export function patternOf(p: Pattern, color: string, accent: string, picture = ''): string {
  if (p === 'picture') return picture ? `url("${picture}") center / cover` : 'none';
  if (p === 'cloth') return tile(6, 6, '<path d="M0 0h3v3H0zM3 3h3v3H3z" fill="#fff" fill-opacity=".09"/><path d="M0 2.5h3M3 5.5h3M2.5 0v3M5.5 3v3" stroke="#000" stroke-opacity=".17"/>');
  if (p === 'stripes') return tile(16, 16, `<path d="M5 0h6v16H5z" fill="${accent}"/>`);
  if (p === 'check') return tile(16, 16, `<path d="M4 4h8v8H4zM0 0h4v4H0zM12 0h4v4h-4zM0 12h4v4H0zM12 12h4v4h-4z" fill="${accent}"/>`);
  if (p === 'dots') return tile(18, 18, `<g fill="${accent}"><circle cx="9" cy="9" r="2.6"/>${[[0, 0], [18, 0], [0, 18], [18, 18]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6"/>`).join('')}</g>`);
  if (p === 'leaves') return tile(40, 40, `<g fill="${accent}"><path d="${dots(LEAF, 2)}"/><path transform="translate(40 20) scale(-1 1)" d="${dots(LEAF, 2)}"/></g>`);
  if (p === 'scallops') { // rows of fans, each laid over the row above
    const fan = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="14" fill="${color}"/>${[12.6, 8.4, 4.2].map((r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}`;
    return tile(28, 14, `<g fill="none" stroke="${accent}" stroke-width="1.8">${fan(0, 0) + fan(28, 0) + fan(14, 7) + fan(0, 14) + fan(28, 14) + fan(14, 21) + fan(0, 28) + fan(28, 28)}</g>`);
  }
  return 'none';
}
/** How wide each letter of the stamp's typeface is, from space to ~, in hundredths of its size. */
const WIDTHS = [26, 23, 28, 63, 40, 65, 58, 14, 21, 21, 37, 42, 14, 37, 14, 37, 33, 19, 33, 28, 37, 28, 30, 37, 33, 30, 14, 14, 30, 40, 30, 37, 70, 65, 65, 56, 56, 56, 65, 60, 65, 53, 53, 70, 58, 70, 60, 63, 58, 67, 63, 53, 65, 60, 58, 70, 65, 60, 58, 23, 37, 23, 37, 42, 14, 42, 42, 33, 37, 35, 28, 42, 42, 23, 23, 42, 23, 60, 42, 42, 44, 42, 30, 37, 28, 42, 44, 63, 40, 47, 42, 23, 14, 23, 37];
/** How long a stamp is, in ems, so its size can be worked out before the typeface is here. */
export const longOf = (name: string) => [...name.normalize('NFD').replace(/\p{M}/gu, '')].reduce((n, c) => n + (WIDTHS[c.codePointAt(0)! - 32] ?? 130), 0) / 100;
export const caseVars = (c: CaseStyle, picture = ''): Record<string, string> => ({
  '--case': c.color, '--pattern': patternOf(c.pattern, c.color, c.accent, picture), '--grip': c.grip, '--edge': `${c.edge}px`, '--corner': `${c.corner}px`,
  '--long': String(longOf(c.name) || 1),
  '--stamp': contrast(c.color, '#ffffff') > 3.4 ? '#ffffffe0' : '#000000c4', // whichever can be read
});

const any = <T,>(of: readonly T[]) => of[Math.floor(Math.random() * of.length)];
/** Another case, keeping the name on it. The colors always stand apart from each other. */
export function shuffle(was: CaseStyle): CaseStyle {
  const color = any(CLOTHS.filter(([, c]) => c !== was.color))[1], apart = CLOTHS.map(([, c]) => c).filter((c) => contrast(c, color) > 2.4), accent = any(apart);
  return { ...was, color, accent, grip: Math.random() < .6 ? accent : any(apart), pattern: any(PATTERNS.filter((p) => p !== 'picture' && p !== was.pattern)), roller: any(ROLLERS), edge: 8 + Math.floor(Math.random() * 15), corner: any([4, 14, 26, 36]) };
}
