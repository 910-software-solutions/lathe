import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { cancelBackToActions } from '../src/edit/back-to-actions';
import { resetExpanded } from '../src/components/TreeList';

// jsdom has no EventSource or scrolling; the app uses both.
class FakeEventSource {
  onmessage: ((message: MessageEvent) => void) | null = null;
  constructor(public url: string) {}
  addEventListener() {}
  close() {}
}

// Node's own localStorage (without --localstorage-file) shadows jsdom's and throws, so both
// storages are plain in-memory ones here.
class MemoryStorage {
  private items = new Map<string, string>();
  get length() { return this.items.size; }
  clear() { this.items.clear(); }
  getItem(key: string) { return this.items.get(key) ?? null; }
  key(i: number) { return [...this.items.keys()][i] ?? null; }
  removeItem(key: string) { this.items.delete(key); }
  setItem(key: string, value: string) { this.items.set(key, String(value)); }
}
// What the canvas stages and TableScroll need from the browser that jsdom lacks (server and worker tests run in node).
if (typeof window !== 'undefined') await import('./graph/setup');

if (typeof window !== 'undefined') {
  // jsdom draws nothing on a canvas: the graph computes its scene and draws nothing (getContext gives null, as a browser without 2D would).
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
  for (const name of ['localStorage', 'sessionStorage']) {
    Object.defineProperty(window, name, { configurable: true, value: new MemoryStorage() });
    Object.defineProperty(globalThis, name, { configurable: true, value: (window as unknown as Record<string, unknown>)[name] });
  }
}

beforeEach(() => {
  if (typeof window === 'undefined') return; // server tests run in node
  vi.stubGlobal('EventSource', FakeEventSource);
  window.scrollTo = () => {};
  // A wide desktop window (jsdom's own is 1024 px), so no panel collapses for space unless a test narrows it.
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 1920 });
  window.history.replaceState(null, '', '/');
  // Remembered choices (view, nav, open rows) start fresh in every test.
  window.localStorage.clear();
  window.sessionStorage.clear();
  // The wiki's tests read the card's whole page, so the web's place starts with its card expanded (More) here; the
  // card's own tests clear this to see the summary it opens with by default.
  window.sessionStorage.setItem('lathe:place', JSON.stringify({ depth: 1, hiddenKinds: [], card: { open: true, expanded: true } }));
  resetExpanded();
});

afterEach(() => {
  // A form closed in a test leaves its focus watch running for up to 10 s; it must not outlive the test's document.
  cancelBackToActions();
  if (typeof window !== 'undefined') cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
