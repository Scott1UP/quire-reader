# Quire

A quire is a set of folded pages, the unit books were made in. Quire puts the classics on an ink-like screen, free, for
anyone. The brand joins the two ends of that: the first letters ever printed, drawn in the dots an ink screen is made of.

**Name.** A blackletter, the kind Gutenberg printed with, drawn by hand one square at a time. It is a drawing, not a
typeface, so never set "Quire" in another blackletter to stand in for it.

**Mark.** The Q alone, split down the middle like an open book. Inside the reader the mark stands for the name.

**Icons.** [Pixelarticons](https://github.com/halfmage/pixelarticons) by Gerrit Halfmann, MIT license. Every line is two units thick on a grid of 24, so show them at 24 pixels, or a multiple of it, to keep the squares sharp. Line spacing and the case editor have none in the set, so theirs are drawn on the same grid in `../src/app/controls.tsx`. One color on one color. Leave two of its own squares
clear on every side. Show it at sizes where each square covers a whole number of pixels: 16, 32, 48 and so on.
`tab-icon.svg` is a separate, smaller drawing for browser tabs.

**Line.** The classics, free and open.

| Color | Hex | For |
| --- | --- | --- |
| Bottle | `#0b4a37` | The ground. Green cloth is what old books were bound in |
| Rose | `#f7b7d2` | The name and mark on bottle |
| Chalk | `#e4e7e4` | Screens |
| Ink | `#171a18` | Text, and the name on chalk |

Bottle and rose belong together. The other cloth colors in `../src/app/case.ts` are for cases, not for the brand.

**Type.** Literata for anything you read. Atkinson Hyperlegible Next for anything you press. Jacquard 24, also a
blackletter made of squares, only for the name you stamp on your case. All three are under the SIL Open Font License.

**The case.** Every reader is yours to make, so pictures of Quire show several, all different and each open at a
different book.

**Voice.** Short and plain. It explains what a thing does and stops.

`node tools/brand.mjs` makes every picture again. The drawing itself is in `../src/app/mark.ts`.
