/** Lands on a notch when close to one, and otherwise stays where it was put. */
export function snap(v: number, notches: readonly number[], [min, max]: readonly number[], step = 0): number {
  const near = notches.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
  return Math.abs(near - v) <= Math.max((max - min) * .035, step) ? near : v;
}
/** `n` notches, evenly spread. */
export const notched = ([min, max]: readonly number[], n: number) => Array.from({ length: n }, (_, i) => min + (max - min) * i / (n - 1));
