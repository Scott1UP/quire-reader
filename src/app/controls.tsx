// The controls: Base UI for how they behave, Pixelarticons for the pictures on them.
import { Slider } from '@base-ui/react/slider';
import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import type { ReactNode } from 'react';
import { Check } from 'pixelarticons/react/Check.js';
import { ChevronDown } from 'pixelarticons/react/ChevronDown.js';
import { ChevronLeft } from 'pixelarticons/react/ChevronLeft.js';
import { ChevronRight } from 'pixelarticons/react/ChevronRight.js';
import { Close } from 'pixelarticons/react/Close.js';
import { Plus } from 'pixelarticons/react/Plus.js';
import { Search } from 'pixelarticons/react/Search.js';
import { Sun } from 'pixelarticons/react/Sun.js';
import { snap } from './snap.ts';

const ICONS = { check: Check, down: ChevronDown, left: ChevronLeft, right: ChevronRight, close: Close, plus: Plus, search: Search, sun: Sun };
export const Icon = ({ name }: { name: keyof typeof ICONS }) => { const I = ICONS[name]; return <I className="icon" aria-hidden="true" />; };
/** Three lines of text, `gap` apart, on the same grid as the other icons. */
export const Lines = ({ gap }: { gap: number }) => <svg className="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={[11 - gap, 11, 11 + gap].map((y) => `M4 ${y}h16v2H4z`).join('')} /></svg>;

/** The reader with a pencil over it, made from the library's own shapes. */
export const EditCase = () => <svg className="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 2h6v2h-6zM15 2h2v2h-2zM13 4h2v2h-2zM17 4h2v2h-2zM11 6h2v2h-2zM19 6h2v2h-2zM9 8h2v2h-2zM17 8h2v2h-2zM9 10h4v2h-4zM15 10h2v2h-2zM9 12h6v2h-6zM4 4h2v16h-2zM16 14h2v6h-2zM8 16h6v2h-6zM6 20h10v2h-10z" /></svg>;

/** One choice out of a few, side by side. */
export function Choice<T extends string | number>({ name, now, of, set, className = 'pick' }: { name: string; now: T; of: readonly (readonly [T, ReactNode, string?])[]; set: (v: T) => void; className?: string }) {
  return <ToggleGroup className={className} aria-label={name} value={[String(now)]} onValueChange={([v]) => { const to = of.find(([x]) => String(x) === v); if (to) set(to[0]); }}>{of.map(([v, text, label]) => <Toggle key={v} value={String(v)} aria-label={label}>{typeof text === 'string' ? <span className="word">{text}</span> : text}</Toggle>)}</ToggleGroup>;
}

/** A slider with notches to aim for. A finger is drawn to a notch but can stop anywhere between; the arrow keys go step by step. */
export function Notched({ name, value, range, notches, step = 1, low, high, say, set }: { name: string; value: number; range: readonly number[]; notches: readonly number[]; step?: number; low?: ReactNode; high?: ReactNode; say?: (v: number) => string; set: (v: number) => void }) {
  const [min, max] = range;
  const move = (v: number, why: string) => {
    const to = why === 'drag' || why === 'track-press' ? snap(v, notches, range, step) : v; if (to === value) return;
    if (why === 'drag' && notches.includes(to)) navigator.vibrate?.(4);
    set(to);
  };
  return (
    <Slider.Root className="notched" value={value} min={min} max={max} step={step} largeStep={notches[1] - notches[0]} onValueChange={(v, d) => move(v, d.reason)}>
      {low && <i aria-hidden="true">{low}</i>}
      <Slider.Control className="rail"><Slider.Track className="track">
        {notches.map((n) => <span key={n} className="notch" data-on={n <= value || undefined} style={{ left: `${(n - min) / (max - min) * 100}%` }} />)}
        <Slider.Indicator className="fill" />
        <Slider.Thumb className="thumb" aria-label={name} getAriaValueText={say && ((_, v) => say(v))} />
      </Slider.Track></Slider.Control>
      {high && <i aria-hidden="true">{high}</i>}
    </Slider.Root>
  );
}
