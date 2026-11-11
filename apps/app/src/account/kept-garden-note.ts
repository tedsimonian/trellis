import { useSyncExternalStore } from 'react';

let shown = false;

const listeners = new Set<() => void>();

function move(next: boolean): void {
  if (shown === next) return;
  shown = next;
  listeners.forEach((listen) => {
    listen();
  });
}

export function showKeptGardenNote(): void {
  move(true);
}

export function closeKeptGardenNote(): void {
  move(false);
}

function subscribe(listen: () => void): () => void {
  listeners.add(listen);
  return () => {
    listeners.delete(listen);
  };
}

function read(): boolean {
  return shown;
}

export function useKeptGardenNote(): boolean {
  return useSyncExternalStore(subscribe, read);
}
