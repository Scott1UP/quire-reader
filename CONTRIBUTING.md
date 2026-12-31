# Contributing

Bug reports, fixes and ideas are welcome. For anything big, open an issue first so we can agree on it before you build it.

**Reporting a bug.** Say what you did, what happened, and which phone or computer and browser you used. Quire depends on
touch, and phones differ, so that part matters.

**Sending a change.** Keep it to one thing, and run these before you open a pull request:

```sh
npm run check
npm test
npm run build
```

There is also a longer run that uses the reader as a person would. In one terminal, run `npm run preview`. In another:

```sh
npx playwright install chromium   # the first time only
npm run test:browser
```

**Suggesting a book.** It has to be on Project Gutenberg, and everyone credited on it has to have died in 1956 or earlier.
Add its title and author to `tools/classics.txt`. The top of `tools/classics.py` explains how to fetch it. Don't change
the files themselves.

**Design.** Design for a phone first, used with one hand, in light and dark. Quire is a quiet thing: if a detail doesn't
help someone read, leave it out.
