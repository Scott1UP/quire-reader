import type { ReactNode } from 'react';
import { Choice, Notched } from './controls.tsx';
import { Lines } from './icons.tsx';
import { notched } from './snap.ts';
import { SIZE, type Settings } from './store.ts';

const Row = ({ name, children }: { name: string; children: ReactNode }) => <div className="row"><span className="word" aria-hidden="true">{name}</span>{children}</div>;
const LIGHT = [0, 24], SIZES = notched(SIZE, 5), LIGHTS = notched(LIGHT, 5);

/** Text and light. Everything changes behind it as you touch it. */
export function Look({ settings: s, change, reading = true }: { settings: Settings; change: (s: Partial<Settings>) => void; reading?: boolean }) {
  const light = (name: string, key: 'light' | 'warmth') => <Row name={name}><Notched name={name} value={s[key]} range={LIGHT} notches={LIGHTS} step={.5} say={(v) => `${Math.round(v / 24 * 100)}%`} set={(v) => change({ [key]: v })} /></Row>;
  return (
    <div className="look">
      {reading && <div>
        <Row name="Size"><Notched name="Text size" value={s.size} range={SIZE} notches={SIZES} step={.5} say={(v) => `${v} pixels`} set={(size) => change({ size })} /></Row>
        <Row name="Typeface"><Choice name="Typeface" now={s.face} of={[['serif', <span className="word serif">Serif</span>], ['sans', 'Sans']]} set={(face) => change({ face })} /></Row>
        <Row name="Spacing"><Choice name="Spacing" now={s.spacing} of={[[0, <Lines gap={4} />, 'Tight'], [1, <Lines gap={6} />, 'Medium'], [2, <Lines gap={8} />, 'Loose']]} set={(spacing) => change({ spacing })} /></Row>
      </div>}
      <div>
      {light('Light', 'light')}
      {light('Warmth', 'warmth')}
      <Row name="Page"><Choice name="Page" now={s.page} of={[['auto', 'Auto'], ['paper', 'White'], ['black', 'Black']]} set={(page) => change({ page })} /></Row>
      <Row name="Flash"><Choice name="Flash" now={s.refresh} of={[['every', 'Always'], ['six', 'Rarely'], ['never', 'Never']]} set={(refresh) => change({ refresh })} /></Row>
      </div>
    </div>
  );
}
