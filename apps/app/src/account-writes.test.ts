import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest';

import { accountWrites, type AccountSetting } from './account-writes';

/**
 * The one boundary every account setting is written through.
 *
 * Three settings live on the account and each had its own write effect firing
 * the moment its own value moved, so two presses inside one round trip put two
 * requests in the air at once. The account then settled on whichever the server
 * applied last rather than on the answer the gardener chose last, and a later
 * write could fail while an earlier one landed, which put the rows back past an
 * answer the account really took.
 *
 * What is held here is the rule that closes it: one write in the air per
 * setting, an offer made while one is out refused rather than queued, and the
 * recording of a landed write freeing the boundary before it reaches the store
 * that owes the next answer. The stores' own halves are held where they live,
 * in `use-unit-preferences.test.tsx`, `you/use-reach.test.tsx` and
 * `you/use-time-budget.test.tsx`, because whether a press reaches this boundary
 * at all is a question about a tick and no pure module can hold one.
 */

/** A write nobody has answered yet, and the two ways to answer it. */
interface Pending {
  readonly value: string;
  readonly land: () => void;
  readonly refuse: (reason: Error) => void;
}

/** The calls a test makes, and the outcomes it hands back one at a time. */
function stand(): {
  readonly pending: Pending[];
  readonly landed: string[];
  readonly refused: string[];
  readonly offer: (writes: ReturnType<typeof accountWrites<string>>, value: string) => void;
} {
  const pending: Pending[] = [];
  const landed: string[] = [];
  const refused: string[] = [];
  return {
    pending,
    landed,
    refused,
    offer(writes, value) {
      writes.offer({
        value,
        write: (sent) =>
          new Promise<void>((resolve, reject) => {
            pending.push({
              value: sent,
              land: () => {
                resolve();
              },
              refuse: (reason) => {
                reject(reason);
              },
            });
          }),
        landed: (sent) => {
          landed.push(sent);
        },
        refused: (sent) => {
          refused.push(sent);
        },
      });
    },
  };
}

/** Lets every already-settled promise run its handlers. */
async function settle(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

/**
 * Silences the one line `log.ts` writes, and hands it back to the test.
 *
 * Taken per test rather than once for the file, which is the idiom `log.test.ts`
 * and `garden/catch-up.test.ts` already keep: a test that never refuses a write
 * never touches the log, so it says nothing about one.
 *
 * @returns The spy standing in for `console.warn`.
 */
function watchTheLog(): MockInstance<typeof console.warn> {
  return vi.spyOn(console, 'warn').mockImplementation(() => undefined);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('a setting with nothing in the air', () => {
  it('sends the offer at once', async () => {
    const bench = stand();
    const writes = accountWrites<string>('units');

    bench.offer(writes, 'metric');

    expect(bench.pending.map((write) => write.value)).toEqual(['metric']);
    bench.pending[0]?.land();
    await settle();
    expect(bench.landed).toEqual(['metric']);
  });
});

describe('a setting with a write already in the air', () => {
  it('refuses the offer rather than putting it in a line behind that write', async () => {
    // Queueing would send an answer the gardener has since moved past. The
    // caller offers again on the recording below, so what goes next is whatever
    // is owed then rather than whatever was owed when the press was made.
    const bench = stand();
    const writes = accountWrites<string>('units');

    bench.offer(writes, 'metric');
    bench.offer(writes, 'imperial');
    await settle();

    expect(bench.pending.map((write) => write.value)).toEqual(['metric']);
  });

  it('takes the next offer once that write has landed', async () => {
    const bench = stand();
    const writes = accountWrites<string>('units');

    bench.offer(writes, 'metric');
    bench.pending[0]?.land();
    await settle();
    bench.offer(writes, 'imperial');
    await settle();

    // Both answers reached the account, in the order they were offered.
    expect(bench.pending.map((write) => write.value)).toEqual(['metric', 'imperial']);
  });

  it('is free again by the time a landing is recorded', async () => {
    // The recording is what a store's own write effect depends on, so a
    // boundary still marked busy while it ran would drop the answer waiting
    // behind the write that had just landed and nothing would ever offer again.
    const bench = stand();
    const writes = accountWrites<string>('units');
    let freeWhenRecorded: boolean | null = null;

    writes.offer({
      value: 'metric',
      write: () => Promise.resolve(),
      landed: () => {
        bench.offer(writes, 'imperial');
        freeWhenRecorded = bench.pending.length === 1;
      },
      refused: () => undefined,
    });
    await settle();

    expect(freeWhenRecorded).toBe(true);
  });

  it('takes the next offer once that write has been refused', async () => {
    // A refusal frees the boundary too. Whether anything is offered after one is
    // the store's own rule, which is that the failed state writes nothing until
    // the gardener answers again.
    watchTheLog();
    const bench = stand();
    const writes = accountWrites<string>('units');

    bench.offer(writes, 'metric');
    bench.pending[0]?.refuse(new Error('refused'));
    await settle();
    bench.offer(writes, 'imperial');

    expect(bench.pending.map((write) => write.value)).toEqual(['metric', 'imperial']);
    expect(bench.refused).toEqual(['metric']);
  });
});

describe('two settings', () => {
  it('do not hold each other up', async () => {
    // Three rows answering three questions against three functions. Ordering one
    // against another would describe nothing a gardener could observe and would
    // let a slow daily-message write hold up a unit row.
    const bench = stand();
    const units = accountWrites<string>('units');
    const message = accountWrites<string>('daily_message');

    bench.offer(units, 'metric');
    bench.offer(message, 'off');
    await settle();

    expect(bench.pending.map((write) => write.value)).toEqual(['metric', 'off']);
  });
});

describe('a refused write', () => {
  /** Every setting, so a fourth cannot ship with a refusal nobody can find. */
  const SETTINGS: readonly { readonly setting: AccountSetting; readonly says: string }[] = [
    { setting: 'units', says: 'a change to the units did not reach the account' },
    { setting: 'daily_message', says: 'a change to the daily message did not reach the account' },
    {
      setting: 'weekly_time_budget',
      says: 'a change to the weekly time budget did not reach the account',
    },
  ];

  it.each(SETTINGS)('leaves the reason in the log, naming $setting', async ({ setting, says }) => {
    // The card a gardener reads carries no code, so this is the only place the
    // reason survives at all. Without it nobody, maintainer included, can tell a
    // refused connection from a refused session from a schema with no write
    // path, and the two `you/` stores said nothing anywhere until this boundary.
    const warned = watchTheLog();
    const bench = stand();
    const writes = accountWrites<string>(setting);

    bench.offer(writes, 'answered');
    bench.pending[0]?.refuse(new Error('no signal'));
    await settle();

    expect(warned).toHaveBeenCalledWith(`trellis: ${says}: no signal`);
    expect(bench.refused).toEqual(['answered']);
  });

  it('carries whatever was thrown, even where it was not an error', async () => {
    // A write is a Supabase call rather than one of ours, and what a client
    // rejects with is its own business, so the reason is read off whatever came
    // back rather than off a shape this boundary assumed.
    const warned = watchTheLog();
    const writes = accountWrites<string>('units');
    const refused: string[] = [];

    writes.offer({
      value: 'answered',
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- a client really can reject with a bare value, and that is the case under test
      write: () => Promise.reject('the schema has no such function'),
      landed: () => undefined,
      refused: (sent) => {
        refused.push(sent);
      },
    });
    await settle();

    expect(warned).toHaveBeenCalledWith(
      'trellis: a change to the units did not reach the account: the schema has no such function',
    );
    expect(refused).toEqual(['answered']);
  });
});
