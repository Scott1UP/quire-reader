// The reader before the app has loaded: awake enough to be seen. It is drawn when the site is built, and index.astro puts your case on it.
import { Case } from './Case.tsx';
import { Mark, ShelfBar } from './ShelfBar.tsx';
import { DEFAULTS } from './store.ts';

export const Shell = () => <div inert><Case look={DEFAULTS.case} picture="" away={false} screen={{ current: null }}><section className="view shelf"><ShelfBar /><div className="wake"><Mark /></div></section></Case></div>;
