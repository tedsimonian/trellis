import { useSyncExternalStore } from 'react';

export type Handoff = 'none' | 'signing-in' | 'ready' | 'saving';

let held: Handoff = 'none';

const listeners = new Set<() => void>();

function move(next: Handoff): void {
  if (held === next) return;
  held = next;
  listeners.forEach((listen) => {
    listen();
  });
}

export function holdSetupForSignIn(): void {
  move('signing-in');
}

export function setupMayBeSaved(): void {
  if (held === 'signing-in') move('ready');
}

export function startSavingSetup(): void {
  move('saving');
}

export function releaseSetup(): void {
  move('none');
}

export function setupWasHeldBack(): boolean {
  return held === 'signing-in' || held === 'ready';
}

function subscribe(listen: () => void): () => void {
  listeners.add(listen);
  return () => {
    listeners.delete(listen);
  };
}

function read(): Handoff {
  return held;
}

export function useSetupHandoff(): Handoff {
  return useSyncExternalStore(subscribe, read);
}
