import { describe, expect, it } from 'vitest';

import { mintOneAtATime } from './minting';

/**
 * The turn every act that can mint a garden takes.
 *
 * The reason it exists is a race nothing else can see: setting up plants the
 * season on the device and only then hands the garden over, so the catch-up's
 * trigger fires while that write is still in the air. What the turn has to
 * guarantee is that no two of those acts overlap, and that a caller gets its own
 * answer rather than somebody else's.
 */

/** A settled promise, and the resolver that settles it, held apart. */
function held<T>(): { readonly promise: Promise<T>; settle: (value: T) => void } {
  let settle: (value: T) => void = () => undefined;
  const promise = new Promise<T>((resolve) => {
    settle = resolve;
  });
  return { promise, settle };
}

describe('one garden minted at a time', () => {
  it('holds the second act back until the first has finished', async () => {
    const first = held<string>();
    const order: string[] = [];
    let secondStarted = false;

    const one = mintOneAtATime(async () => {
      order.push('one started');
      return await first.promise;
    });
    const two = mintOneAtATime(async () => {
      secondStarted = true;
      order.push('two started');
      return await Promise.resolve('two');
    });

    // The first act is still in the air, so nothing else has begun.
    await Promise.resolve();
    expect(secondStarted).toBe(false);

    first.settle('one');
    await Promise.all([one, two]);
    expect(order).toStrictEqual(['one started', 'two started']);
  });

  it('hands every caller its own answer rather than the first one running', async () => {
    const answers = await Promise.all([
      mintOneAtATime(() => Promise.resolve('a garden')),
      mintOneAtATime(() => Promise.resolve('another garden')),
    ]);
    expect(answers).toStrictEqual(['a garden', 'another garden']);
  });

  it('lets the next act take its turn after one that ended badly', async () => {
    const refused = mintOneAtATime(() => Promise.reject(new Error('the network went')));
    await expect(refused).rejects.toThrow('the network went');
    await expect(mintOneAtATime(() => Promise.resolve('after'))).resolves.toBe('after');
  });
});
