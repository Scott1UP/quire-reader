import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';

/** Some browsers never ask again for a script that failed once, so with the connection back only a fresh page helps. It opens where you were going. Not twice in a row, in case that isn't it. */
async function startOver() {
  try {
    if (Date.now() - Number(sessionStorage.getItem('quire:again')) < 15_000 || !(await fetch('/', { method: 'HEAD', cache: 'no-store' })).ok) return false;
    sessionStorage.setItem('quire:again', String(Date.now())); location.reload(); return true;
  } catch { return false; }
}

/** Loads a piece of the app once. If it fails, then fails again with the connection back, the page starts over. */
export function piece<T>(get: () => Promise<T>) {
  let here: T | null = null, missed = false;
  const load = async (): Promise<T> => { const again = missed; try { return here ??= await get(); } catch (e) { missed = true; if (again && await startOver()) return new Promise(() => {}); throw e; } };
  return Object.assign(load, { now: () => here });
}

/** A part of the app that loads after the shelf. Once it is here it shows at once, with no blank moment. `load` fetches it early, `wait` shows until it comes, and `lost` is called if it doesn't. */
export function later<P extends object>(get: () => Promise<ComponentType<P>>) {
  const load = piece(get);
  const Later = ({ wait = null, lost, ...props }: P & { wait?: ReactNode; lost: () => void }) => {
    const [part, setPart] = useState(() => { const Part = load.now(); return Part && { Part }; }), miss = useRef(lost); miss.current = lost;
    useEffect(() => { if (part) return; let left = false; load().then((Part) => { if (!left) setPart({ Part }); }, () => { if (!left) miss.current(); }); return () => { left = true; }; }, [part]);
    return part ? <part.Part {...props as unknown as P} /> : wait;
  };
  return Object.assign(Later, { load });
}
