// The pictures on the controls: Pixelarticons, and a few drawn to match.
import { Check } from 'pixelarticons/react/Check.js';
import { ChevronDown } from 'pixelarticons/react/ChevronDown.js';
import { ChevronLeft } from 'pixelarticons/react/ChevronLeft.js';
import { ChevronRight } from 'pixelarticons/react/ChevronRight.js';
import { Close } from 'pixelarticons/react/Close.js';
import { Plus } from 'pixelarticons/react/Plus.js';
import { Search } from 'pixelarticons/react/Search.js';
import { Sun } from 'pixelarticons/react/Sun.js';

const ICONS = { check: Check, down: ChevronDown, left: ChevronLeft, right: ChevronRight, close: Close, plus: Plus, search: Search, sun: Sun };
export const Icon = ({ name }: { name: keyof typeof ICONS }) => { const I = ICONS[name]; return <I className="icon" aria-hidden="true" />; };
/** Three lines of text, `gap` apart, on the same grid as the other icons. */
export const Lines = ({ gap }: { gap: number }) => <svg className="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={[11 - gap, 11, 11 + gap].map((y) => `M4 ${y}h16v2H4z`).join('')} /></svg>;

/** The reader with a pencil over it, made from the library's own shapes. */
export const EditCase = () => <svg className="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 2h6v2h-6zM15 2h2v2h-2zM13 4h2v2h-2zM17 4h2v2h-2zM11 6h2v2h-2zM19 6h2v2h-2zM9 8h2v2h-2zM17 8h2v2h-2zM9 10h4v2h-4zM15 10h2v2h-2zM9 12h6v2h-6zM4 4h2v16h-2zM16 14h2v6h-2zM8 16h6v2h-6zM6 20h10v2h-10z" /></svg>;
