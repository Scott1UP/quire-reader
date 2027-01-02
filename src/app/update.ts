const AWAY = 30 * 60_000, AGAIN = 60_000, TOUCHES = ['pointerdown', 'keydown', 'wheel', 'dragenter'] as const;

/**
 * Keeps Quire up to date. It looks for a new version when it opens and each time you come back to it, since on a phone an installed app
 * is seldom opened afresh. A new version arrives in the background and is there the next time the page loads. The page loads again by
 * itself when you leave Quire, when you go back to the library, or if you have only just opened it, or come back after a while, and
 * haven't touched anything. Otherwise it waits, so nothing you are doing is interrupted. `free` says if this is a good moment.
 */
export function keepUpToDate(free: (leaving: boolean) => boolean) {
  const worker = navigator.serviceWorker; if (!worker) return { home: () => {}, stop: () => {} };
  let known = !!worker.controller, newer = false, touched = false, left = 0, looked = Date.now();
  const move = (now = document.hidden) => { if (newer && (now || !touched) && free(document.hidden)) { newer = false; location.reload(); } };
  const touch = () => { touched = true; }, arrived = () => { newer = known; known = true; move(); }; // the first one to arrive is this version
  const seen = () => {
    const now = Date.now(); if (document.hidden) { left = now; move(); return; }
    if (left && now - left >= AWAY) { touched = false; move(); }
    if (now - looked >= AGAIN) { looked = now; void worker.getRegistration().then((r) => r?.update()).catch(() => {}); } // offline: next time
  };
  worker.addEventListener('controllerchange', arrived); document.addEventListener('visibilitychange', seen); for (const t of TOUCHES) addEventListener(t, touch, { capture: true, passive: true });
  return {
    /** You are back in the library. */
    home: () => move(true),
    stop: () => { worker.removeEventListener('controllerchange', arrived); document.removeEventListener('visibilitychange', seen); for (const t of TOUCHES) removeEventListener(t, touch, { capture: true }); },
  };
}
