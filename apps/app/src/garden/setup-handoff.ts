import { useSyncExternalStore } from 'react';

export type Handoff =
  | { readonly kind: 'none' }
  | { readonly kind: 'signing-in' }
  | { readonly kind: 'ready' }
  | { readonly kind: 'saving' }
  | { readonly kind: 'refused'; readonly message: string };

const NONE: Handoff = { kind: 'none' };

const SIGNING_IN: Handoff = { kind: 'signing-in' };

const READY: Handoff = { kind: 'ready' };

const SAVING: Handoff = { kind: 'saving' };

let held: Handoff = NONE;

const listeners = new Set<() => void>();

function move(next: Handoff): void {
  if (held === next) return;
  held = next;
  listeners.forEach((listen) => {
    listen();
  });
}

export function holdSetupForSignIn(): void {
  move(SIGNING_IN);
}

export function setupMayBeSaved(): void {
  if (held.kind === 'signing-in') move(READY);
}

export function setupSignInRefused(message: string): void {
  move({ kind: 'refused', message });
}

export function startSavingSetup(): void {
  move(SAVING);
}

export function releaseSetup(): void {
  move(NONE);
}

export function setupWasHeldBack(): boolean {
  return held.kind === 'signing-in' || held.kind === 'ready';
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
