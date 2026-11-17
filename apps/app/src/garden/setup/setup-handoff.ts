import { createValueStore, useStoreValue } from '../../device/value-store';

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

const handoff = createValueStore<Handoff>(NONE);

export function holdSetupForSignIn(): void {
  handoff.set(SIGNING_IN);
}

export function setupMayBeSaved(): void {
  if (handoff.read().kind === 'signing-in') handoff.set(READY);
}

export function setupSignInRefused(message: string): void {
  handoff.set({ kind: 'refused', message });
}

export function startSavingSetup(): void {
  handoff.set(SAVING);
}

export function releaseSetup(): void {
  handoff.set(NONE);
}

export function setupWaitsForSignIn(): boolean {
  const { kind } = handoff.read();
  return kind === 'signing-in' || kind === 'ready';
}

export function useSetupHandoff(): Handoff {
  return useStoreValue(handoff);
}
