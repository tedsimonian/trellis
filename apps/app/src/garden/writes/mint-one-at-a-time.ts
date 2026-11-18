let queue: Promise<void> = Promise.resolve();
import { ignoreFailure } from '../../model/log';

export function mintOneAtATime<T>(act: () => Promise<T>): Promise<T> {
  const turn = queue.then(act, act);
  queue = turn.then(ignoreFailure, ignoreFailure);
  return turn;
}
