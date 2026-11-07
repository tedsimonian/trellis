let queue: Promise<void> = Promise.resolve();
import { ignoreFailure } from '../../crash/log';

export function mintOneAtATime<T>(act: () => Promise<T>): Promise<T> {
  const turn = queue.then(act, act);
  queue = turn.then(ignoreFailure, ignoreFailure);
  return turn;
}
