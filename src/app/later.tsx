import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';

/** A part of the app that loads after the shelf. Once it is here it shows at once, with no blank moment. `load` fetches it early, `wait` shows until it comes, and `lost` is called if it doesn't. */
export function later<P extends object>(get: () => Promise<ComponentType<P>>) {
  let here: ComponentType<P> | null = null;
  const load = async () => (here ??= await get());
  const Later = ({ wait = null, lost, ...props }: P & { wait?: ReactNode; lost: () => void }) => {
    const [part, setPart] = useState(() => here && { Part: here }), miss = useRef(lost); miss.current = lost;
    useEffect(() => { if (part) return; let left = false; load().then((Part) => { if (!left) setPart({ Part }); }, () => { if (!left) miss.current(); }); return () => { left = true; }; }, [part]);
    return part ? <part.Part {...props as unknown as P} /> : wait;
  };
  return Object.assign(Later, { load });
}
