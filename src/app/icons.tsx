// The pictures on the controls: Pixelarticons, and a few drawn to match.
import { Check } from 'pixelarticons/react/Check.js';
import { ChevronDown } from 'pixelarticons/react/ChevronDown.js';
import { ChevronLeft } from 'pixelarticons/react/ChevronLeft.js';
import { ChevronRight } from 'pixelarticons/react/ChevronRight.js';
import { Close } from 'pixelarticons/react/Close.js';
import { Plus } from 'pixelarticons/react/Plus.js';
import { EDIT_CASE, SEARCH, SUN } from './glyphs.ts';

const drawn = (d: string) => () => <svg className="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={d} /></svg>;
const ICONS = { check: Check, down: ChevronDown, left: ChevronLeft, right: ChevronRight, close: Close, plus: Plus, search: drawn(SEARCH), sun: drawn(SUN) };
export const Icon = ({ name }: { name: keyof typeof ICONS }) => { const I = ICONS[name]; return <I className="icon" aria-hidden="true" />; };
/** Three lines of text, `gap` apart, on the same grid as the other icons. */
export const Lines = ({ gap }: { gap: number }) => <svg className="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={[11 - gap, 11, 11 + gap].map((y) => `M4 ${y}h16v2H4z`).join('')} /></svg>;

export const EditCase = drawn(EDIT_CASE);
