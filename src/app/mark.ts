// Quire's mark and name, drawn one square at a time: Gutenberg's kind of letter, out of the dots an ink screen is made of.
// The Q is split down the middle like an open book.
const Q = `
.....#..##......
....###.#####...
...####.######..
..###.#.#..###..
.###..#.#..####.
.###..#.#...###.
.###..#.#...###.
.###..#.#...###.
.###..#.#...###.
.###..#.#...###.
.####.#.#..####.
..#####.######..
...####.#####...
.....##.#####...
.........######.
...........#####`;
/** The same letter on fewer squares, for a browser tab. */
const TINY = `
...#.##...
.###.####.
###..#.###
##...#..##
##.#.#..##
##.#.#..##
##.#.#..##
###..#.###
.###.####.
...#.###..
......####
........##`;
const U = `
.#....#...
###..###..
.###..###.
.###..###.
.###..###.
.###..###.
.###..###.
.####.####
..##...##.`, I = `
..#..
.###.
..#..
.....
.#...
###..
.###.
.###.
.###.
.###.
.###.
.####
..##.`, R = `
.#...#..
###.####
.#######
.###..#.
.###....
.###....
.###....
.####...
..##....`, E = `
....#...
...####.
.###.###
.###..##
.###.##.
.#####..
.###...#
.######.
...##...`;
const rows = (s: string) => s.trim().split('\n');
const draw = (s: string, dx = 0, dy = 0) => rows(s).map((r, y) => [...r.matchAll(/#+/g)].map((m) => `M${dx + m.index} ${dy + y}h${m[0].length}v1h-${m[0].length}z`).join('')).join('');
const word = [[Q, 0, 0], [U, 16, 4], [I, 27, 0], [R, 33, 4], [E, 41, 4]] as const;
export const MARK = `<path d="${draw(Q)}" fill="currentColor"/>`, NAME = `<path d="${word.map(([l, x, y]) => draw(l, x, y)).join('')}" fill="currentColor"/>`;
export const MARK_BOX = '0 0 16 16', NAME_BOX = '0 0 49 16';
export const GREEN = '#0b4a37', PINK = '#f7b7d2', INK = '#171a18', CHALK = '#e4e7e4';
export const TAB = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><path d="M1 0h14v1h1v14h-1v1H1v-1H0V1h1z" fill="${GREEN}"/><path d="${draw(TINY, 3, 2)}" fill="${PINK}"/></svg>`;
export const svg = (body: string, box: string, color: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" shape-rendering="crispEdges" color="${color}">${body}</svg>`;
