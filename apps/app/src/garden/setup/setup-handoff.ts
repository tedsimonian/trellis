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

let current: Handoff = NONE;

const listeners = new Set<() => void>();

function move(next: Handoff): void {
  if (current === next) return;
  current = next;
  listeners.forEach((listen) => {
    listen();
  });
}

export function holdSetupForSignIn(): void {
  move(SIGNING_IN);
}

export function setupMayBeSaved(): void {
  if (current.kind === 'signing-in') move(READY);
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

export function setupWaitsForSignIn(): boolean {
  return current.kind === 'signing-in' || current.kind === 'ready';
}

function subscribe(listen: () => void): () => void {
  listeners.add(listen);
  return () => {
    listeners.delete(listen);
  };
}

function read(): Handoff {
  return current;
}

export function useSetupHandoff(): Handoff {
  return useSyncExternalStore(subscribe, read);
}
