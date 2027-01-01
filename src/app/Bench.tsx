// Where you make the case. The reader is held away from you, and this lies beside it.
import { Button } from '@base-ui/react/button';
import { Input } from '@base-ui/react/input';
import { Tabs } from '@base-ui/react/tabs';
import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { CLOTHS, CORNER, EDGE, NAME, patternOf, PATTERNS, PLACES, ROLLERS, shuffle, type CaseStyle } from './case.ts';
import type { Near } from './Case.tsx';
import { Choice, Notched } from './controls.tsx';
import { Icon } from './icons.tsx';
import { notched } from './snap.ts';

const TABS = ['Color', 'Pattern', 'Roller', 'Shape', 'Stamp'] as const, NEAR: Record<typeof TABS[number], Near> = { Color: 'whole', Pattern: 'pattern', Roller: 'roller', Shape: 'whole', Stamp: 'stamp' };
const big = (s: string) => s[0].toUpperCase() + s.slice(1), each = <T extends string>(of: readonly T[]) => of.map((v) => [v, big(v)] as const);

function Colors({ name, now, set, row }: { name: string; now: string; set: (c: string) => void; row?: boolean }) {
  const mixed = !CLOTHS.some(([, c]) => c === now);
  return (
    <ToggleGroup className="cloths" data-row={row} aria-label={name} value={[now]} onValueChange={([c]) => c && set(c)}>
      {CLOTHS.map(([n, c]) => <Toggle key={c} value={c} style={{ background: c }} aria-label={n} title={n} />)}
      <label className="mix" data-on={mixed || undefined} style={mixed ? { background: now } : undefined}><input type="color" value={now} aria-label={`Mix your own: ${name}`} onChange={(e) => set(e.target.value)} />{!mixed && <Icon name="plus" />}</label>
    </ToggleGroup>
  );
}
const Part = ({ name, children }: { name: string; children: ReactNode }) => <div className="part"><h3>{name}</h3>{children}</div>;

export function Bench({ style: s, picture, note, open, change, look, pickPicture, done }: { style: CaseStyle; picture: string; note: string; open: boolean; change: (c: Partial<CaseStyle>) => void; /** Asks for a closer look at a part. */ look: (n: Near) => void; pickPicture: (f: File) => void; done: () => void }) {
  const [tab, setTab] = useState<typeof TABS[number]>('Color'), file = useId(), top = useRef<HTMLHeadingElement>(null), leave = useRef(done); leave.current = done;
  // the button that led here is out of reach now, so focus comes along, and goes back after
  useEffect(() => { if (!open) return; top.current?.focus({ preventScroll: true }); const k = (e: KeyboardEvent) => { if (e.key === 'Escape') leave.current(); }; addEventListener('keydown', k); return () => { removeEventListener('keydown', k); setTimeout(() => document.querySelector<HTMLElement>('#to-case, .leaf:not([inert]) [data-go="case"][tabindex="0"]')?.focus({ preventScroll: true })); }; }, [open]);
  useEffect(() => { look(NEAR[tab]); return () => look('whole'); }, [tab, look]);
  const slider = (name: string, key: 'edge' | 'corner', range: number[], low: string, high: string) => <Part name={name}><Notched name={name} value={s[key]} range={range} notches={notched(range, 4)} low={low} high={high} set={(v) => change({ [key]: v })} /></Part>;
  return (
    <section className="bench" aria-label="Your case" data-open={open || undefined} inert={!open}>
      <header className="bar"><h2 ref={top} tabIndex={-1}>Your case</h2><Button onClick={() => change(shuffle(s))}><span className="word">Shuffle</span></Button><Button className="solid" onClick={done}><span className="word">Done</span></Button></header>
      <Tabs.Root className="whole" value={tab} onValueChange={setTab}>
      <Tabs.List className="kinds" aria-label="Parts of the case" activateOnFocus>{TABS.map((t) => <Tabs.Tab key={t} value={t}>{t}</Tabs.Tab>)}</Tabs.List>
      <Tabs.Panel className="parts" value={tab}>
        {tab === 'Color' && <Colors name="Case color" now={s.color} set={(color) => change({ color })} />}
        {tab === 'Pattern' && <>
          <ToggleGroup className="patterns" aria-label="Pattern" value={[s.pattern]} onValueChange={([v]) => { const pattern = PATTERNS.find((x) => x === v); if (pattern) change({ pattern }); }}>{PATTERNS.map((p) => p === 'picture'
            ? <label key={p} className="swatch" data-on={s.pattern === p || undefined}><input type="file" accept="image/*" id={file} onChange={(e) => { const f = e.target.files?.[0]; if (f) pickPicture(f); e.target.value = ''; }} /><i style={picture ? { background: `url("${picture}") center / cover` } : undefined}>{!picture && <Icon name="plus" />}</i>Your photo</label>
            : <Toggle key={p} value={p} className="swatch"><i style={{ background: patternOf(p, s.color, s.accent), backgroundColor: s.color }} />{big(p)}</Toggle>)}</ToggleGroup>
          {!['plain', 'cloth', 'picture'].includes(s.pattern) && <Part name="Pattern color"><Colors row name="Pattern color" now={s.accent} set={(accent) => change({ accent })} /></Part>}
        </>}
        {tab === 'Roller' && <><Choice className="choose" name="Texture" of={each(ROLLERS)} now={s.roller} set={(roller) => change({ roller })} /><Choice className="choose" name="Where it sits" of={each(PLACES)} now={s.place} set={(place) => change({ place })} /><Colors name="Roller color" now={s.grip} set={(grip) => change({ grip })} /></>}
        {tab === 'Shape' && <>{slider('Edge', 'edge', EDGE, 'Thin', 'Wide')}{slider('Corners', 'corner', CORNER, 'Square', 'Round')}</>}
        {tab === 'Stamp' && <label className="part"><h3>A few letters for your case</h3><Input type="text" value={s.name} maxLength={NAME} placeholder="Anything you like" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="done" onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} onValueChange={(name) => change({ name })} /></label>}
        {note && <p role="status">{note}</p>}
      </Tabs.Panel>
      </Tabs.Root>
    </section>
  );
}
