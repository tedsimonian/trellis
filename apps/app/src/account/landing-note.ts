export interface LandingNote {
  readonly leave: (sentence: string) => void;
  readonly takeBack: () => void;
}

let pending: string | null = null;

let heldBy: symbol | null = null;

const watchers = new Set<() => void>();

export function watchLandingNote(onLeft: () => void): () => void {
  watchers.add(onLeft);
  return () => {
    watchers.delete(onLeft);
  };
}

/**
 * Opens a note for the sign-in screen to read as it mounts. Leave the sentence before calling
 * `supabase.auth.signOut`, which tells its subscribers before it resolves.
 */
export function openLandingNote(): LandingNote {
  const run = Symbol('one act on the way out');
  return {
    leave: (sentence: string) => {
      if (pending !== null) return;
      pending = sentence;
      heldBy = run;
      watchers.forEach((watcher) => {
        watcher();
      });
    },
    takeBack: () => {
      if (heldBy !== run) return;
      pending = null;
      heldBy = null;
    },
  };
}

export function recordLandingNote(note: string | null): void {
  if (note === null) return;
  openLandingNote().leave(note);
}

export function clearLandingNote(): void {
  pending = null;
  heldBy = null;
}

export function takeLandingNote(): string | null {
  const note = pending;
  pending = null;
  heldBy = null;
  return note;
}
