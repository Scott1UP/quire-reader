// The screen: what the paper and ink look like under the front light, and how pictures become ink.
type Rgb = [number, number, number];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => a.map((v, i) => v + (b[i] - v) * t) as Rgb;
export const hex = (c: Rgb) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;

/** E-ink paper reflects the room and is never pure white. The front light adds to it, and warmth turns that light amber. */
export function screenColors(o: { light: number; warmth: number; black: boolean; room: 'day' | 'night' }): { paper: string; ink: string } {
  const l = Math.max(0, Math.min(24, o.light)) / 24, w = Math.max(0, Math.min(24, o.warmth)) / 24;
  const unlit: Rgb = o.room === 'day' || o.black ? [203, 207, 203] : [154, 158, 155], lit: Rgb = [242, 245, 242];
  const amber: Rgb = [1, 1 - .13 * w, 1 - .36 * w];
  const warm = (c: Rgb) => c.map((v, i) => v * amber[i]) as Rgb;
  const paper = warm(mix(unlit, lit, l)), ink = warm(mix([22, 22, 21], [30, 30, 28], l));
  return o.black ? { paper: hex(mix([15, 15, 14], ink, .5)), ink: hex(mix([0, 0, 0], paper, .86)) } : { paper: hex(paper), ink: hex(ink) };
}

export function contrast(a: string, b: string): number {
  const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + .05) / (y + .05);
}

const linear = (v: number) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), curved = (v: number) => (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055);
/** Oklab: how light a color looks, and its hue as two numbers. */
function toLab(h: string): Rgb {
  const [r, g, b] = [1, 3, 5].map((i) => linear(parseInt(h.slice(i, i + 2), 16) / 255)), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}
function fromLab([L, a, b]: Rgb): Rgb {
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map((v) => 255 * curved(Math.max(0, Math.min(1, v)))) as Rgb;
}
/** The color of a highlight: the roller's, a little lighter, under the same light as the page. It moves further if words on it would be hard to read, or if it would be lost against the paper. */
export function markColors(grip: string, page: { paper: string; ink: string }): { mark: string; on: string } {
  const [L, a, b] = toLab(grip), bright = contrast(page.paper, '#000000') > contrast(page.ink, '#000000') ? page.paper : page.ink, lit = [1, 3, 5].map((i) => parseInt(bright.slice(i, i + 2), 16) / 243), under = toLab(page.paper), want = Math.min(7, contrast(page.paper, page.ink) * .62);
  const at = (l: number) => { const mark = hex(fromLab([l, a, b]).map((v, i) => v * lit[i]) as Rgb), on = [page.ink, page.paper].sort((x, y) => contrast(y, mark) - contrast(x, mark))[0], m = toLab(mark); return { mark, on, clear: contrast(mark, on), apart: Math.hypot(m[0] - under[0], m[1] - under[1], m[2] - under[2]) }; };
  const first = L + (1 - L) * .24, way = first < .5 ? -1 : 1; let best = at(first);
  for (let l = first; best.clear < want && l > 0 && l < 1; l += way * .01) best = at(l);
  for (let l = .94; best.apart < .1 && l > .5; l -= .01) best = at(l); // a white roller on white paper
  return { mark: best.mark, on: best.on };
}

/** Turns a picture into what a color ink screen can show: sixteen steps each of red, green and blue, passing each rounding error on to the pixels beside it. Greys stay grey. Changes `data`. */
export function toInk(data: Uint8ClampedArray, width: number, height: number): void {
  const left = new Float32Array(width * height);
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < left.length; i++) { const a = data[i * 4 + 3] / 255; left[i] = data[i * 4 + c] * a + 255 * (1 - a); }
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const i = y * width + x, v = Math.max(0, Math.min(15, Math.round(left[i] / 17))) * 17, off = left[i] - v;
      if (x + 1 < width) left[i + 1] += off * 7 / 16;
      if (y + 1 < height) { if (x) left[i + width - 1] += off * 3 / 16; left[i + width] += off * 5 / 16; if (x + 1 < width) left[i + width + 1] += off / 16; }
      data[i * 4 + c] = v;
    }
  }
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
}
