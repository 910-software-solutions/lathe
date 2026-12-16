import { useCallback, useEffect, useRef, type RefObject } from 'react';

// After a record's form or its remove question closes, the focus goes back to the actions that opened it (the record's
// Change toolbar, or a section's), scrolled into view in the card, where the form was opened. The write reloads the data,
// which may draw the page anew a moment later, drop the focus or push the toolbar out of view; until the Reader acts (a click, a key, the focus moved
// elsewhere), it is put back on the toolbar as drawn now, found by its name.

/** How long a reload may take to draw the page anew after the form closes (a section that reads its own query, such as a pattern's followers, draws its actions only once read). */
const RELOAD_MS = 10_000;
/** How often it looks again while it watches. */
const WATCH_MS = 50;

/** The watches still running, so that cancelBackToActions can stop them all. */
const running = new Set<() => void>();

/** Stops every focus watch still running (a test's cleanup, before its document goes). */
export function cancelBackToActions() {
  for (const cancel of [...running]) cancel();
}

/**
 * Puts the focus back on the toolbar the form was opened from, in view: `label` its accessible name, `toolbar` the one
 * drawn when the form opened, if the caller holds it. Returns how to stop the watch (its timer and its listeners).
 */
function backToActions(label: string, toolbar?: RefObject<HTMLElement | null>): () => void {
  const find = () => (toolbar?.current?.isConnected ? toolbar.current : document.querySelector<HTMLElement>(`[role="toolbar"][aria-label="${CSS.escape(label)}"]`));
  let placed: HTMLElement | null = null;
  const place = () => {
    const button = find()?.querySelector<HTMLElement>('button');
    if (!button) return;
    button.focus({ preventScroll: true });
    button.scrollIntoView?.({ block: 'nearest' });
    placed = button;
  };
  const until = performance.now() + RELOAD_MS;
  // The Reader acting ends the watch: from then on the focus is theirs.
  let acted = false;
  const act = () => { acted = true; };
  const events = ['pointerdown', 'keydown', 'wheel'] as const;
  for (const e of events) window.addEventListener(e, act, { capture: true, once: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  let ended = false;
  const end = () => {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    for (const e of events) window.removeEventListener(e, act, { capture: true });
    running.delete(end);
  };
  running.add(end);
  const watch = () => {
    if (ended) return;
    const active = document.activeElement;
    // The Reader acted, or moved the focus elsewhere: leave it there.
    if (acted || (placed && active !== placed && active !== document.body && active !== null)) { end(); return; }
    if (!placed || !placed.isConnected || active !== placed) place();
    // A reload that draws more above the toolbar moves it away while it keeps the focus: keep it in view.
    else placed.scrollIntoView?.({ block: 'nearest' });
    if (performance.now() < until) timer = setTimeout(watch, WATCH_MS);
    else end();
  };
  timer = setTimeout(watch, 0);
  return end;
}

/**
 * backToActions for a component: the watch it starts stops when the component unmounts (a page left, a record
 * changed) or when it starts another, so none outlives what it puts the focus back for.
 */
export function useBackToActions(): (label: string, toolbar?: RefObject<HTMLElement | null>) => void {
  const cancel = useRef<(() => void) | null>(null);
  useEffect(() => () => { cancel.current?.(); cancel.current = null; }, []);
  return useCallback((label: string, toolbar?: RefObject<HTMLElement | null>) => {
    cancel.current?.();
    cancel.current = backToActions(label, toolbar);
  }, []);
}
