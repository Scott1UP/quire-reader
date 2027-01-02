// The right edge of a paragraph, kept calm: every line break is chosen together, and lines are loosened or tightened by less than you can see.
// It is never justified, and the words are never changed. The rules are Good Rag's, https://goodrag.design.

/** Words as they lie on one long line. `gaps` and `chars` count the spaces and letters before each. `weak` is how bad it is to end a line on it. */
export interface Row { left: number[]; right: number[]; gaps: number[]; chars: number[]; weak: number[] }
/** A line, from one word up to another. `give` is its share of the spacing allowed: 1 is as loose as it gets, and `TIGHT` as tight. */
export interface Line { from: number; to: number; give: number; end: number }

const NEVER = /^(a|an|the|this|these|those|every|each|no|mr\.|mrs\.|ms\.|dr\.|st\.|messrs\.)$/, RARELY = /^(of|to|in|on|at|by|for|with|from|into|onto|upon|about|over|under|than|via|per|like|my|your|his|her|its|our|their)$/, LESS = /^(and|or|but|nor|as|if|so|i|we|you|he|she|it|they|is|am|are|was|were|be|been|not|very|more|most|such)$/;
/** How bad it is for one word to end a line and the other to start the next. */
export function weakness(word: string, next: string): number {
  const w = word.toLowerCase().replace(/^[^\p{L}\p{N}]+/u, '');
  if (/^[-–—.…,;:!?)\]’”]/.test(next) || /[([“‘]$/.test(word)) return 200;
  if (NEVER.test(w) || /^[$£€]?\d[\d.,]*$/.test(w)) return 60;
  if (/\p{L}-$/u.test(word)) return 12; // a word with a hyphen of its own
  return RARELY.test(w) ? 12 : LESS.test(w) ? 3 : /^\p{Lu}/u.test(word) && /^\p{Lu}/u.test(next) && !/[.!?,;:—]$/.test(word) ? 8 : 0;
}

/** How much the letters, in ems, and the spaces, as a share of their width, may give. Twice this makes a straighter edge, but then you see loose lines beside tight ones. */
export const GIVE = { letters: .01, spaces: .1 };
/** Lines are tightened less than they are loosened: a letter's spacing falls on both sides of a space, so words close up sooner than they drift apart. */
export const TIGHT = -.75;
/** How far apart the lines end, as a percentage of the column. The last line doesn't count. */
export const spread = (lines: Line[]) => { const ends = lines.slice(0, -1).map((l) => l.end); return ends.length > 1 ? Math.max(...ends) - Math.min(...ends) : 0; };

/** Whether long words leave a hole in the edge, a quarter of the column or more. The browser can hyphenate them, so it is left to set the paragraph. */
export const holed = (lines: Line[]) => lines.length > 2 && lines.slice(0, -1).some((l) => l.end < 75);

/** The calmest lines for a paragraph, or null if a word is wider than the column. `first` is how far in the first line starts. */
export function setLines({ left, right, gaps, chars, weak }: Row, wide: number, first: number, space: number, em: number): Line[] | null {
  const n = left.length; let best = Infinity, lines: Line[] | null = null;
  for (let inset = 0; inset <= 3; inset++) { // the edge itself can sit a little inside the column, if more lines reach it there
    const edge = wide * (1 - inset / 100), cost = new Float64Array(n + 1).fill(Infinity), back = new Int32Array(n + 1), gives = new Float64Array(n + 1), ends = new Float64Array(n + 1); cost[0] = inset * inset * 1.5;
    for (let a = 0; a < n; a++) {
      if (cost[a] === Infinity) continue;
      for (let b = a + 1; b <= n; b++) {
        const long = right[b - 1] - left[a] + (a ? 0 : first), last = b === n, slack = (gaps[b - 1] - gaps[a]) * space * GIVE.spaces + ((b < n ? chars[b] : chars[n - 1] + 1) - chars[a]) * em * GIVE.letters;
        const give = long > edge ? (edge - long) / slack : last ? 0 : Math.min(1, (edge - long) / slack); if (give < TIGHT) break;
        const end = (long + give * slack) / wide * 100, short = last ? 0 : Math.max(0, edge / wide * 100 - end), dent = Math.max(0, short - 4);
        let c = cost[a] + short * short + 8 * dent * dent + 4 * give * give + (last ? 0 : weak[b - 1]) + (a && !last ? 20 * (gives[a] - give) ** 2 : 0);
        if (last && a) c += (gaps[b - 1] === gaps[a] ? 9000 : 0) + (end < 25 ? 60 : 0); // one word alone, or nearly
        if (c < cost[b]) { cost[b] = c; back[b] = a; gives[b] = give; ends[b] = end; }
      }
    }
    if (cost[n] < best) { best = cost[n]; lines = []; for (let b = n; b > 0; b = back[b]) lines.unshift({ from: back[b], to: b, give: gives[b], end: ends[b] }); }
  }
  return lines;
}

const WORDS = /[^ \t\n—–-]*[—–-]+(?=[^ \t\n—–-])|[^ \t\n]+/g;
/** How wide words are, by the type they are in. Most of a chapter is the same words again, and so is the next one. */
const widths = new Map<string, number>(), MANY = 30_000;
/** Measures words the way the page draws them, all at once. */
function measure(flow: HTMLElement, wanted: Map<string, { font: string; text: string }>, scale: number) {
  const box = document.createElement('div'); box.style.cssText = 'position:absolute;visibility:hidden;width:0;height:0;overflow:hidden;white-space:pre';
  const made = [...wanted].map(([key, { font, text }]) => { const s = document.createElement('span'); s.style.cssText = `position:absolute;font:${font}`; s.textContent = text; box.append(s); return { key, s }; });
  flow.after(box); if (widths.size > MANY) widths.clear(); for (const { key, s } of made) widths.set(key, s.getBoundingClientRect().width / scale); box.remove();
}
const undo = (p: HTMLElement) => { p.querySelectorAll('br.set').forEach((b) => b.remove()); p.querySelectorAll('span.set').forEach((s) => s.replaceWith(...s.childNodes)); p.normalize(); p.classList.remove('set'); };
/** Sets every paragraph in `flow` for the width it has now. Poems break where their author chose, so those are left alone. */
export function setRag(flow: HTMLElement) {
  flow.querySelectorAll<HTMLElement>('p.set').forEach(undo);
  // everything is read before anything is written, so the page is laid out as few times as it can be
  const scale = flow.getBoundingClientRect().width / flow.offsetWidth || 1, base = getComputedStyle(flow), em = parseFloat(base.fontSize), fonts = new Map<string, string>(), wanted = new Map<string, { font: string; text: string }>();
  const font = (c: CSSStyleDeclaration) => { const f = `${c.fontStyle} ${c.fontWeight} ${c.fontSize}/1 ${c.fontFamily}`; if (!fonts.has(f)) fonts.set(f, `${f}|${document.fonts.check(f)}|`); return f; }; // a typeface still on its way is measured again once it is here
  const key = (f: string, text: string) => { const k = fonts.get(f)! + text; if (!widths.has(k) && !wanted.has(k)) wanted.set(k, { font: f, text }); return k; }, blank = key(font(base), ' ');
  const all = [...flow.querySelectorAll<HTMLElement>('p')].filter((p) => !p.querySelector('br, img, button, p, div') && (p.textContent?.length ?? 0) > 40).map((p) => {
    const nodes: { node: Text; from: number; font: string }[] = [], walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), own = getComputedStyle(p), plain = font(own); let text = '';
    for (let t; (t = walk.nextNode());) { nodes.push({ node: t as Text, from: text.length, font: t.parentElement === p ? plain : font(getComputedStyle(t.parentElement!)) }); text += (t as Text).data; }
    let i = 0; const words = [...text.matchAll(WORDS)].map(({ 0: word, index: at }) => {
      const end = at + word.length, parts: string[] = []; while (i < nodes.length - 1 && nodes[i + 1].from <= at) i++;
      for (let j = i; j < nodes.length && nodes[j].from < end; j++) { const part = text.slice(Math.max(at, nodes[j].from), Math.min(end, nodes[j].from + nodes[j].node.length)); if (part) parts.push(key(nodes[j].font, part)); }
      return { text: word, at, end, parts };
    });
    return { p, nodes, words, wide: p.getClientRects()[0].width / scale, /* the first part of it: one that goes on over the page is in two columns */ first: parseFloat(own.textIndent) || 0 };
  });
  if (!all.length) return; if (wanted.size) measure(flow, wanted, scale);
  const space = widths.get(blank)!, plans = all.map(({ nodes, words, wide, first }) => {
    const row: Row = { left: [], right: [], gaps: [], chars: [], weak: [] }; let x = 0, gaps = 0;
    for (const [n, w] of words.entries()) {
      if (n && w.at > words[n - 1].end) { gaps++; x += space; }
      row.left.push(x); x += w.parts.reduce((sum, k) => sum + widths.get(k)!, 0); row.right.push(x);
      row.gaps.push(gaps); row.chars.push(w.at); row.weak.push(n < words.length - 1 ? weakness(w.text, words[n + 1].text) : 0);
    }
    const lines = first + x > wide ? setLines(row, wide, first, space, em) : null; return lines && !holed(lines) && { nodes, words, lines, space: space / em }; // or it fits on one line, or is better as it was
  });
  all.forEach(({ p }, n) => {
    const plan = plans[n]; if (!plan) return; p.classList.add('set');
    // from the last line to the first, so that what comes before stays where it was
    let j = plan.nodes.length - 1;
    for (const [n, { from, give }] of [...plan.lines.entries()].reverse()) {
      const start = n ? plan.words[from].at : 0;
      for (; j >= 0; j--) {
        const { node, from: at } = plan.nodes[j], inside = start > at, part = inside ? (start < at + node.length ? node.splitText(start - at) : null) : node;
        if (part?.length && Math.abs(give) > .02) { const s = document.createElement('span'); s.className = 'set'; s.style.letterSpacing = `${(give * GIVE.letters).toFixed(4)}em`; s.style.wordSpacing = `${(give * GIVE.spaces * plan.space).toFixed(4)}em`; part.replaceWith(s); s.append(part); }
        const head = part && (part.parentElement?.classList.contains('set') && part.parentElement !== p ? part.parentElement : part);
        if (at <= start) { if (n && head) { const b = document.createElement('br'); b.className = 'set'; head.before(b); } if (!inside) j--; break; }
      }
    }
  });
}
