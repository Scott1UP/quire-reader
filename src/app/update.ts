const AWAY = 30 * 60_000, TOUCHES = ['pointerdown', 'keydown', 'wheel', 'dragenter'] as const;

/**
 * Keeps Quire up to date. A new version arrives in the background and is there the next time the page loads. If you have only just
 * opened Quire, or come back to it after a while, and haven't touched anything, it loads at once. Otherwise it waits, so nothing you
 * are doing is interrupted. `free` says if this is a good moment.
 */
export function keepUpToDate(free: () => boolean) {
  const worker = navigator.serviceWorker; if (!worker) return () => {};
  let known = !!worker.controller, newer = false, touched = false, left = 0;
  const move = () => { if (newer && !touched && free()) { newer = false; location.reload(); } };
  const touch = () => { touched = true; }, arrived = () => { newer = known; known = true; move(); }; // the first one to arrive is this version
  const seen = () => {
    if (document.hidden) { left = Date.now(); return; }
    if (!left || Date.now() - left < AWAY) return;
    touched = false; move(); void worker.getRegistration().then((r) => r?.update()).catch(() => {}); // offline: next time
  };
  worker.addEventListener('controllerchange', arrived); document.addEventListener('visibilitychange', seen); for (const t of TOUCHES) addEventListener(t, touch, { capture: true, passive: true });
  return () => { worker.removeEventListener('controllerchange', arrived); document.removeEventListener('visibilitychange', seen); for (const t of TOUCHES) removeEventListener(t, touch, { capture: true }); };
}
