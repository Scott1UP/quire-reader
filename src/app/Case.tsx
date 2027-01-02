// The device: a case you can make your own, the screen, and a roller under your thumb that turns pages.
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { caseVars, type CaseStyle } from './case.ts';
import { NOTCH, Stroke, TALL, wheel, WIDE } from './roller.ts';

/** Turns by `n` pages. `quick` is true while pages are going by fast. */
export type Turn = (n: number, quick: boolean) => void;
export interface Hands { turn: Turn; settle?: () => void }
export const Rolling = createContext<{ current: Hands[] }>({ current: [] });
/** Whatever is on screen says what the roller does to it. The newest has it, and they can go in any order: one list can outlast the next by a moment. */
export function useRoller(hands: Hands) {
  const now = useContext(Rolling), mine = useRef(hands); mine.current = hands;
  useEffect(() => { const all = now.current, me: Hands = { turn: (n, q) => mine.current.turn(n, q), settle: () => mine.current.settle?.() }; all.push(me); return () => { all.splice(all.indexOf(me), 1); }; }, [now]);
}

/** Pressing the roller. A screen can't feel force, so a press is a thumb that lands on the wheel itself, stays this still (px), and is down this long (ms) but not left resting there. */
const STILL = 8, SINK = 170, RESTING = 1100;
function Roller({ hands, kind, press }: { hands: { current: Hands[] }; kind: CaseStyle['roller']; press?: () => void }) {
  const pressed = useRef(press); pressed.current = press;
  const el = useRef<HTMLDivElement>(null), dark = useRef<SVGPathElement>(null), light = useRef<SVGPathElement>(null), turnedBy = useRef(0);
  const draw = useRef(() => {}); draw.current = () => { const [d, l] = wheel(kind, turnedBy.current); dark.current!.setAttribute('d', d); light.current!.setAttribute('d', l); };
  useLayoutEffect(() => draw.current(), [kind]);
  const still = useMemo(() => wheel(kind, 0), [kind]);
  useEffect(() => {
    const e = el.current!;
    let upright = false /* which way the wheel lies. Measured as a thumb lands, since a phone that has just been turned can be late to say */, held = -1, last = 0, first = 0, turned = false, frame = 0, rolledAt = -1e4, firstAcross = 0, wait = 0, stroke = new Stroke(0, 0);
    const roll = (d: number) => { if (!d) return; turnedBy.current += d; rolledAt = performance.now(); draw.current(); };
    const go = (n: number) => { if (!n) return; turned = true; for (let i = 0; i < Math.abs(n); i++) hands.current.at(-1)?.turn(-Math.sign(n), stroke.fast); navigator.vibrate?.(4); };
    const where = (p: PointerEvent) => (upright ? p.clientY : p.clientX);
    const across = (p: PointerEvent) => (upright ? p.clientX : p.clientY);
    const rise = () => { clearTimeout(wait); delete e.dataset.press; };
    const land = () => { e.dataset.press = 'down'; navigator.vibrate?.(12); wait = window.setTimeout(rise, RESTING - SINK); };
    const sink = (p: PointerEvent, turning: boolean) => {
      const b = e.querySelector('.well')!.getBoundingClientRect(), on = p.clientX > b.left - 4 && p.clientX < b.right + 4 && p.clientY > b.top - 8 && p.clientY < b.bottom + 8;
      if (turning || !on || !pressed.current) return; // catching a turning wheel is not a press
      if (p.pointerType === 'mouse') land(); else { e.dataset.press = 'going'; wait = window.setTimeout(land, SINK); }
    };
    const stop = () => { cancelAnimationFrame(frame); frame = 0; };
    const down = (p: PointerEvent) => { if (p.button || (held >= 0 && !p.isPrimary && e.hasPointerCapture(held))) { rise(); return; } rise(); /* a new first finger means the last one has lifted, whether or not the phone said so. So does one that the wheel no longer has. */ upright = e.offsetHeight > e.offsetWidth; sink(p, frame !== 0 || performance.now() - rolledAt < 300); firstAcross = across(p); stop(); held = p.pointerId; e.setPointerCapture(held); last = first = where(p); turned = false; stroke = new Stroke(first, p.timeStamp); };
    const move = (p: PointerEvent) => { if (p.pointerId !== held) return; const x = where(p), d = x - last; if (Math.max(Math.abs(x - first), Math.abs(across(p) - firstAcross)) > STILL) rise(); last = x; roll(d); go(stroke.move(x, p.timeStamp)); };
    const up = (p: PointerEvent) => {
      if (p.pointerId !== held) return; held = -1;
      const home = e.dataset.press === 'down' && p.type === 'pointerup'; rise(); if (home) { pressed.current?.(); return; }
      // it is a firm wheel: let go, and it drops into the nearest step and stays there
      go(stroke.end(last)); let left = Math.round(turnedBy.current / NOTCH) * NOTCH - turnedBy.current;
      const drop = () => { const d = Math.abs(left) < .6 ? left : left * .45; left -= d; roll(d); if (left) { frame = requestAnimationFrame(drop); return; } frame = 0; if (turned) hands.current.at(-1)?.settle?.(); };
      drop();
    };
    // Some browsers go back a page when a finger moves sideways, whatever `touch-action` says. Once it has moved can be too late to stop them, so the wheel has the finger from the start.
    const claim = (t: TouchEvent) => { if (t.cancelable) t.preventDefault(); };
    const key = (k: KeyboardEvent) => { if (k.key === 'Enter' && !k.repeat && pressed.current) { k.preventDefault(); pressed.current(); } };
    e.addEventListener('touchstart', claim, { passive: false }); e.addEventListener('keydown', key); e.addEventListener('pointerdown', down); e.addEventListener('pointermove', move); e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
    return () => { stop(); rise(); e.removeEventListener('touchstart', claim); e.removeEventListener('keydown', key); e.removeEventListener('pointerdown', down); e.removeEventListener('pointermove', move); e.removeEventListener('pointerup', up); e.removeEventListener('pointercancel', up); };
  }, [hands]);
  return <div ref={el} className="roller" data-kind={kind} role="group" aria-label={`Page roller. Use the arrow keys to turn pages${press ? ', and Enter to go to your library' : ''}.`} tabIndex={0}>
    <svg viewBox={`-6 -6 ${WIDE + 12} ${TALL + 12}`} aria-hidden="true">
      <defs>
        <clipPath id="wheel"><rect width={WIDE} height={TALL} rx="1.5" /></clipPath>
        <linearGradient id="round"><stop offset="0" stopOpacity=".72" /><stop offset=".1" stopOpacity=".4" /><stop offset=".3" stopOpacity=".06" /><stop offset=".5" stopOpacity="0" /><stop offset=".7" stopOpacity=".06" /><stop offset=".9" stopOpacity=".4" /><stop offset="1" stopOpacity=".72" /></linearGradient>
        <linearGradient id="sunk" x2="0" y2="1"><stop offset="0" stopOpacity=".5" /><stop offset=".22" stopOpacity="0" /><stop offset=".86" stopOpacity="0" /><stop offset="1" stopOpacity=".22" /></linearGradient>
      </defs>
      <rect className="rim" x="-2.5" y="-1.75" width={WIDE + 5} height={TALL + 5} rx="4" /><rect className="well" x="-2.5" y="-2.5" width={WIDE + 5} height={TALL + 5} rx="4" />
      <g className="drum" clipPath="url(#wheel)"><rect className="grip" width={WIDE} height={TALL} /><path className="dark" ref={dark} d={still[0]} /><path className="light" ref={light} d={still[1]} /><rect width={WIDE} height={TALL} fill="url(#round)" /><rect width={WIDE} height={TALL} fill="url(#sunk)" /><rect className="shade" width={WIDE} height={TALL} /></g>
    </svg>
  </div>;
}

/** How closely the case is looked at while it is made: all of it, or nearer to the part that is changing. */
export type Near = 'whole' | 'pattern' | 'roller' | 'stamp';
const NEARER = 1.35; // for the stamp, next to a roller that fills the width
/** `away` holds the device at arm's length, to look at the case itself. `home` is where pressing the roller leads, if anywhere. */
export function Case({ look, picture, away, near = 'whole', home, screen, children }: { look: CaseStyle; picture: string; away: boolean; near?: Near; home?: () => void; screen: React.RefObject<HTMLDivElement | null>; children: ReactNode }) {
  const hands = useRef<Hands[]>([]), device = useRef<HTMLDivElement>(null), held = useRef(!away); held.current = !away;
  useEffect(() => {
    const key = (k: KeyboardEvent) => {
      if (!held.current || k.defaultPrevented || k.metaKey || k.ctrlKey || k.altKey) return;
      const on = k.target as HTMLElement; if (on.matches('input, textarea, [role="option"], [role="listbox"], [role="combobox"]') || (k.key === ' ' && on.matches('button, a, label'))) return;
      const n = ['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(k.key) ? 1 : ['ArrowLeft', 'ArrowUp', 'PageUp'].includes(k.key) ? -1 : 0;
      if (n) { k.preventDefault(); hands.current.at(-1)?.turn(k.key === ' ' && k.shiftKey ? -1 : n, k.repeat); }
    };
    const lift = (k: KeyboardEvent) => { if (/^(Arrow|Page)/.test(k.key)) hands.current.at(-1)?.settle?.(); };
    // a mouse wheel is a roller too
    let sum = 0, idle = 0;
    const wheel = (w: WheelEvent) => { if ((w.target as Element).closest('.genres')) return; w.preventDefault(); if (!held.current) return; sum += w.deltaMode ? w.deltaY * 30 : Math.abs(w.deltaY) > Math.abs(w.deltaX) ? w.deltaY : w.deltaX; if (Math.abs(sum) >= 80) { hands.current.at(-1)?.turn(Math.sign(sum), false); sum = 0; } clearTimeout(idle); idle = window.setTimeout(() => { sum = 0; }, 200); };
    const d = device.current!; addEventListener('keydown', key); addEventListener('keyup', lift); d.addEventListener('wheel', wheel, { passive: false });
    return () => { removeEventListener('keydown', key); removeEventListener('keyup', lift); d.removeEventListener('wheel', wheel); clearTimeout(idle); };
  }, []);
  // Held away, it takes the room the bench leaves. For a closer look it comes nearer, resting on the end that has the roller, and the rest goes out of sight.
  useLayoutEffect(() => {
    if (!away) return;
    const fit = () => {
      const d = device.current!, w = d.offsetWidth, h = d.offsetHeight, s = getComputedStyle(d), notch = (side: string) => parseFloat(side) || 0, sideways = matchMedia('(orientation: landscape) and (max-height: 500px)').matches;
      const right = innerWidth * .52 - 12, foot = innerHeight - (innerHeight <= 620 ? 318 : 368) - 18, top = 12 + notch(s.scrollMarginTop), left = 12 + notch(s.scrollMarginLeft), past = look.place === 'left' ? -1 : 1; // the stamp is at the other end from the roller
      const whole = sideways ? .48 : Math.max(.3, Math.min(.62, (foot - top) / h)), full = sideways ? (innerHeight - 24) / h : Math.min(1, (innerWidth - 24) / w), k = near === 'stamp' ? full * NEARER : whole + (full - whole) * { whole: 0, pattern: .5, roller: 1 }[near];
      const over = near === 'stamp' ? past * (full * (NEARER - 1) * (sideways ? h : w)) / 2 : 0; // along the end with the roller, towards the stamp
      const set = (name: string, v: number, unit = 'px') => d.style.setProperty(name, `${Math.round(v * 1e4) / 1e4}${unit}`);
      set('--away', k, ''); set('--across', sideways ? Math.min(left, right - w * k) : over); set('--down', sideways ? over : Math.min(innerWidth < 600 ? top : 24, foot - h * k));
    };
    fit(); addEventListener('resize', fit); return () => removeEventListener('resize', fit);
  }, [away, near, look.place]);
  return (
    <main className="device" data-away={away || undefined} data-pattern={look.pattern} style={caseVars(look, picture) as React.CSSProperties} ref={device}>
      <div className="screen" ref={screen} inert={away}><Rolling.Provider value={hands}>{children}</Rolling.Provider><div className="grain" aria-hidden="true" /></div>
      <div className="chin" data-place={look.place} inert={away}><Roller hands={hands} kind={look.roller} press={home} />{look.name && <span className="stamp">{look.name}</span>}</div>
    </main>
  );
}
