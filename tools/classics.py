"""Fetches the free classics from Project Gutenberg, unmodified, and writes the list the reader searches.

    python3 tools/classics.py pg_catalog.csv.gz          fetches what is missing from classics.txt
    python3 tools/classics.py pg_catalog.csv.gz --here   only lists the files already here

The catalogue is https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv.gz. A book is used only if
everyone credited on it died in 1956 or earlier: 70 full years ago, so it moves on each January. A line in classics.txt
can end in |number to name one edition, and then |year for the year it joined: the newest year gets its own
place in the list of genres. Files already here are kept. It waits between downloads,
as Gutenberg asks.
"""
import csv, gzip, io, json, pathlib, re, subprocess, sys, time, zipfile

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent / 'public/books'
LAST_YEAR, MOST = 1956, 2_000_000

WANTED = (HERE / 'classics.txt').read_text()


def plain(s):
    return re.sub(r'[^a-z0-9 ]', '', s.lower().replace('ë', 'e').replace('á', 'a').replace('-', ' ')).strip()


def credited(authors):
    """Everyone named on the book, with the year each one died. None if a year is missing."""
    people = []
    for person in authors.split('; '):
        ancient = 'BCE' in person
        years = re.findall(r'\d{3,4}', person)
        dates = re.search(r'(\d{1,4})\??\s*-\s*(\d{3,4})\??', person)
        people.append(0 if ancient else int(dates.group(2)) if dates else None if not years else None)
        if 'Marcus Aurelius' in person: people[-1] = 180
        if person.startswith('Homer'): people[-1] = 0
    return people


def name(authors):
    first = [p for p in authors.split('; ') if '[' not in p][0]
    first = re.sub(r'\([^)]*\)', '', re.sub(r',?\s*(\d.*|Emperor of Rome.*)$', '', first))
    said = ' '.join(p.strip() for p in reversed(first.split(',')) if p.strip()).replace('  ', ' ')
    said = re.sub(r'^(graf|Baroness|Baron|Sir|Saint|Mrs\.) ', '', said)
    said = said.replace(' De la ', ' de la ')
    # a title repeats the family name: "Orczy, Emmuska Orczy, Baroness"
    return said if said == 'Edwin Abbott Abbott' else re.sub(r'\b(\w+) \1$', r'\1', said)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    rows = [r for r in csv.DictReader(io.StringIO(gzip.open(sys.argv[1], 'rt').read())) if r['Type'] == 'Text' and r['Language'] == 'en']
    books, skipped, total = [], [], 0
    kind, used = '', set()
    for line in WANTED.splitlines():
        if line.startswith('# '): kind = line[2:]; continue
        title, author, number, year, *_ = line.split('|') + ['', '']
        want = plain(title)
        found = [r for r in rows if plain(author) in plain(r['Authors'].split('; ')[0]) and re.match(rf'(the )?{re.escape(want)}($| or | by | the | a | in | and | \w+)', plain(re.split(r'[:;\n]', r['Title'])[0]) if ':' not in title else plain(r['Title']))]
        if number: found = [r for r in rows if r['Text#'] == number]
        found.sort(key=lambda r: (plain(re.split(r'[:;,\n]', r['Title'])[0]) != plain(re.split(r'[:,]', title)[0]), int(r['Text#'])))
        got = None
        for r in found[:8]:
            died = credited(r['Authors'])
            if r['Text#'] in used or any(d is None or d > LAST_YEAR for d in died): continue
            path = OUT / f"{r['Text#']}.epub"
            if not path.exists() and '--here' in sys.argv: continue
            if not path.exists():
                time.sleep(2)
                done = subprocess.run(['curl', '-sSfL', '-m', '60', '-o', str(path) + '.part', f"https://www.gutenberg.org/ebooks/{r['Text#']}.epub.noimages"])
                if done.returncode: continue
                pathlib.Path(str(path) + '.part').rename(path)
            size = path.stat().st_size
            if size > MOST or not zipfile.is_zipfile(path): skipped.append((title, r['Text#'], size)); path.unlink(); continue
            got = r; total += size
            break
        if not got: skipped.append((title, [(r['Text#'], r['Title'][:40], r['Authors'][:90]) for r in found[:3]])); continue
        used.add(got['Text#'])
        books.append({'n': int(got['Text#']), 'kind': kind, 'title': title.split(':')[0].replace("'", '’'), 'author': name(got['Authors']), **({'added': int(year)} if year else {})})
    (HERE.parent / 'src/app/classics.json').write_text('[\n' + ',\n'.join(json.dumps(b, ensure_ascii=False) for b in sorted(books, key=lambda b: re.sub(r'^(The|A|An) ', '', b['title']))) + '\n]\n')
    for path in OUT.glob('*.epub'):
        if path.stem not in used: print('not in the list:', path.name)
    for b in books: print(b['n'], b['title'], '/', b['author'])
    print(len(books), 'books,', round(total / 1e6, 1), 'MB'); print('skipped:', *skipped, sep='\n  ')


main()
