import { Button } from '@base-ui/react/button';
import { Input } from '@base-ui/react/input';
import { Select } from '@base-ui/react/select';
import { useState, type RefObject } from 'react';
import list from './classics.json';
import { Icon } from './icons.tsx';
import { Paged } from './Paged.tsx';
import { classicId, findClassics, newest, type Classic } from './shelf.ts';

const all: Classic[] = list, year = `${newest(all)}`;
const GENRES = [{ value: '', label: 'All genres' }, ...[...new Set(['Science fiction', ...all.map((c) => c.kind)])].map((k) => ({ value: k, label: k })), { value: year, label: `New for ${year}` }];

/** Books that are out of copyright, to search and open. The list of genres opens within `screen`. */
export function Classics({ has, getting, open, screen }: { has: (id: string) => boolean; getting: number; open: (c: Classic) => void; screen: RefObject<HTMLDivElement | null> }) {
  const [query, setQuery] = useState(''), [genre, setGenre] = useState(''), found = findClassics(all, query, genre);
  return (
    <>
      <form className="find" role="search" onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); }}>
        <Input type="search" value={query} onValueChange={setQuery} placeholder="Title or author" aria-label="Title or author" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search" />
        <Select.Root items={GENRES} value={genre} onValueChange={(v) => setGenre(v ?? '')}>
          <Select.Trigger className="genre" aria-label="Genre"><Select.Value /><Select.Icon className="down"><Icon name="down" /></Select.Icon></Select.Trigger>
          <Select.Portal container={screen}>
            <Select.Positioner className="lift" align="end" sideOffset={6} collisionPadding={12} alignItemWithTrigger={false}>
              <Select.Popup className="genres"><Select.List>{GENRES.map((g) => <Select.Item key={g.value} value={g.value} className="genre-item"><Select.ItemText>{g.label}</Select.ItemText><Select.ItemIndicator><Icon name="check" /></Select.ItemIndicator></Select.Item>)}</Select.List></Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </form>
      <Paged key={`${genre} ${query}`} row={68} items={found} empty={<p className="none">Nothing here by that name. If you have the EPUB, use + in your library.</p>}
        render={(c) => <Button className="line" disabled={getting > 0} onClick={() => open(c)}><span><b>{c.title}</b><i>{c.author}</i></span><small>{getting === c.n ? 'Getting it…' : has(classicId(c.n)) ? 'In library' : ''}</small></Button>} />
    </>
  );
}
