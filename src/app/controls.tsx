// The controls. Base UI decides how they behave.
import { Slider } from '@base-ui/react/slider';
import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import type { ReactNode } from 'react';
import { snap } from './snap.ts';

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
