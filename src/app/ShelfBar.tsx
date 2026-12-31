import { Button } from '@base-ui/react/button';
import { EditCase, Icon } from './icons.tsx';
import { MARK, MARK_BOX } from './mark.ts';

export const Mark = () => <svg className="logo" viewBox={MARK_BOX} shapeRendering="crispEdges" aria-hidden="true" dangerouslySetInnerHTML={{ __html: MARK }} />;

/** The top of the shelf. */
export const ShelfBar = ({ busy = false, add, go }: { busy?: boolean; add?: () => void; go?: (at: 'look' | 'case' | 'classics') => void }) => (
  <header className="bar">
    <h1 className="name" aria-label="Quire"><Mark /></h1>
    <Button className="round" aria-label="Add a book from a file" title="Add a book from a file" disabled={busy} onClick={add}><Icon name="plus" /></Button>
    <Button className="round" aria-label="Screen" title="Screen" onClick={() => go?.('look')}><Icon name="sun" /></Button>
    <Button id="to-case" className="round" aria-label="Edit your case" title="Edit your case" onClick={() => go?.('case')}><EditCase /></Button>
    <Button className="browse" onClick={() => go?.('classics')}><span className="word">Browse</span></Button>
  </header>
);
