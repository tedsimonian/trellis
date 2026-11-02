function settled(): void {
  // Nothing.
}

let queue: Promise<void> = Promise.resolve();

export function mintOneAtATime<T>(act: () => Promise<T>): Promise<T> {
  const turn = queue.then(act, act);
  queue = turn.then(settled, settled);
  return turn;
}
