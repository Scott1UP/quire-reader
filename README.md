![Quire: five e-readers in different cases, each open at the first page of a classic](public/og.jpg)

# Quire

The classics, free and open, on an ink-like screen in a case you make yourself.

Quire is an e-reader that lives in your browser, on a phone or a computer. There is nothing to sign up for. Your books,
your place, your highlights and your case stay in your browser and are never sent anywhere.

- **285 classics to read**, from *Alice’s Adventures in Wonderland* to *Walden*. Search them, or browse by genre.
- **Your own books**, as EPUB files.
- **A screen that behaves like ink.** Pages change in steps, leave a faint ghost, and flash now and then to clear it. A front light has brightness and warmth.
- **A roller to turn pages.** One stroke is one page. Pull fast and more go by. Taps, swipes and arrow keys work too.
- **Highlights** that run on across pages and chapters.
- **Works without a connection** after your first visit, with every book you have added. Add it to your home screen and it opens like an app.
- **A case that is yours**: any color, a pattern or a photo, with a few letters stamped on it.

## Run it

You need [Node](https://nodejs.org) 22.18 or newer.

```sh
git clone https://github.com/Scott1UP/quire-reader
cd quire-reader
npm install
npm run dev
```

`npm run build` makes the finished site in `dist/`. It is plain files, so any static host can serve it from the root of
a domain. Netlify needs no setup. Elsewhere, set `SITE_URL` to the site's address when you build, so that shared links
show the right image.

## Find your way around

| Folder | What is in it |
| --- | --- |
| `src/pages/index.astro` | The page |
| `src/app/` | The reader. `App.tsx` is the library, `Reader.tsx` a book, `Case.tsx` the device and its roller, `Bench.tsx` the case editor, `epub.ts` opens books |
| `public/books/` | The classics |
| `tools/` | Scripts that fetch the classics, write the guide, draw the icons and test everything in a browser |
| `brand/` | The name, the mark and [how to use them](brand/README.md) |

Built with [Astro](https://astro.build), [React](https://react.dev) and [Base UI](https://base-ui.com).

## The books

The classics are [Project Gutenberg](https://www.gutenberg.org)'s own files, unchanged, with its license inside each one (except *The Gods of Mars*, which
came without it).
Thank you to the volunteers who made them. Quire is not connected with or endorsed by Project Gutenberg.

- Only books whose credited authors, translators and illustrators all died in 1956 or earlier are here, so they are out of
  copyright in the US and in places that count 70 years from an author's death. **Some countries count longer.** If you
  are not sure, check the rules where you live.
- Sharing the files for free is fine. **Charging for them is not**, without Project Gutenberg's permission.
  See [their license](https://www.gutenberg.org/policy/license.html).

If they are any use to you, [Project Gutenberg takes donations](https://www.gutenberg.org/donate/).

## License

The code and artwork are under the [MIT License](LICENSE). These parts have their own:

| Part | License |
| --- | --- |
| The classics in `public/books/` | [Project Gutenberg License](https://www.gutenberg.org/policy/license.html), inside the files |
| Literata, Atkinson Hyperlegible Next and Jacquard 24 | SIL Open Font License, next to each font in `public/fonts/` |
| Icons from [Pixelarticons](https://github.com/halfmage/pixelarticons) | MIT |

[Getty's Quire](https://quire.getty.edu) is a separate project, a tool for publishing books.
