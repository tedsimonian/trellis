import type { MintedGarden } from '@trellis/db/garden';
import type { GardenSpace } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { gardenSpaceOf } from '../garden/garden.test-helper';
import type { HeldSpace } from '../garden/link-space';
import { ACCOUNT_STILL_CACHED, performSignOut } from '../sign-out';

import { SIGN_IN_STAYED } from './copy';
import {
  HANDSET_NOTE_NOT_SAID,
  THE_BED_IS_NOT_NAMED,
  THE_LAST_BED_STAYS,
  THE_THING_IN_THE_BED_IS_NOT_NAMED,
  UNKNOWN_REASON,
  performRemoval,
  type EndSessionCall,
  type RemovalGarden,
  type RemovalSteps,
} from './write';

/**
 * What the account is told, and in which order.
 *
 * Four rules carry the whole file. Nothing here touches the season, so a write
 * that did not happen leaves the garden exactly as it was and the failure card
 * in front of the gardener is telling the truth. The account is purged before
 * the sign-in identity is deleted and both before the session is ended, because
 * each of those orders is the only one that leaves nothing behind. A deletion
 * that got half way says so rather than reporting a deletion.
 *
 * **And every removal but the account's names the bed to the account first,
 * which is the rule this road broke.** The phone mints `space-<epoch>` and the
 * three functions behind these writes each declare their parameter as a `uuid`,
 * so a device identifier sent straight is refused at the cast before the
 * function's own ownership check is reached at all: measured against the real
 * migrations as `22P02 invalid input syntax for type uuid`, which the gardener
 * met as a failure card over a bed that stayed exactly where it was. So the
 * per-kind expectations below assert the identifier the *account* holds, and a
 * return to the device's own fails this file.
 *
 * **When the sentence is left is a claim of its own and it is made here.**
 * Ending the session replaces the screen the gardener is standing on, so a
 * sentence left after that call is a sentence nobody reads. Every case below
 * that leaves one reads it off the call order rather than off the returned
 * value, because the order is the whole of what makes it reachable.
 *
 * **The departure is one step and this act does not take it apart.** It was two
 * until 5 September 2026, and this file's own `forgetGardener` ran whatever the
 * session had answered; `a-sign-out-that-never-answers.test.ts` is where what
 * that cost is measured. So `departs` below is the real `performSignOut` rather
 * than a stub, and every `sign out` and `forget` in a call log here is that rule
 * making its own calls in its own order.
 */

const ON = '2026-08-24T09:00:00.000Z';

/** The climate cell this garden's place sits in, which is what recognises a bed. */
const CELL_KEY = '44.98,-93.26';

/** The one bed every removal below is about, as the device's own copy holds it. */
const SPACE: GardenSpace = gardenSpaceOf({
  id: 'back-beds',
  name: 'Back beds',
  purpose: 'food',
  containers: [{ id: 'pot', kind: 'pot', label: 'one pot' }],
  plantings: [{ id: 'basil', container: 'pot', crop: 'basil' }],
});

/**
 * A second bed, which every case below needs the garden to hold.
 *
 * A gardener's only garden space is the one act this rule refuses outright, so a
 * garden of one bed could not reach a single one of the writes; see
 * `the last bed` below, which is where that refusal is measured on its own. The
 * bed the removals are about is `SPACE` throughout, and nothing here ever names
 * this one.
 */
const A_SECOND_SPACE: GardenSpace = gardenSpaceOf({
  id: 'front-bed',
  name: 'Front bed',
  containers: [{ id: 'front-trough', label: 'one trough' }],
});

/** The garden the thing being taken out stands in, as the hook hands it over. */
const GARDEN: RemovalGarden = { spaces: [SPACE, A_SECOND_SPACE], cellKey: CELL_KEY };

/** The same garden with nothing beside the bed, which is what the refusal reads. */
const ONE_BED: RemovalGarden = { spaces: [SPACE], cellKey: CELL_KEY };

/**
 * What the account calls that bed, the pot in it and the plant in the pot.
 *
 * Uuid-shaped rather than any old string, because the shape is the whole of what
 * was wrong: these are the values `create_garden` really answers with, and they
 * are the only ones the three functions can be given.
 */
const MINTED: MintedGarden = {
  space: '7c0b9f26-0000-4000-8000-000000000001',
  location: '7c0b9f26-0000-4000-8000-000000000002',
  containers: { pot: '7c0b9f26-0000-4000-8000-000000000003' },
  plantings: { basil: '7c0b9f26-0000-4000-8000-000000000004' },
};

/** The same bed, as the row a read of the gardener's own spaces answers with. */
const HELD: HeldSpace = {
  id: MINTED.space,
  name: SPACE.name,
  exposure: SPACE.exposure,
  placement: SPACE.placement,
  locations: { id: MINTED.location ?? '', climate_cell_key: CELL_KEY },
  containers: [{ id: MINTED.containers['pot'] ?? '', kind: 'pot', label: 'one pot' }],
};

/** A record of which call was made, in order, with what. */
interface Made {
  readonly calls: string[];
}

/** What the ledger and the account answer with, where a test wants them to differ. */
interface Naming {
  /** What the device has already been told, keyed by its own name for the bed. */
  readonly ledger?: Readonly<Record<string, MintedGarden>>;
  /** What a read of the gardener's own spaces answers with. */
  readonly held?: readonly HeldSpace[];
  /** What the account refused that read with, or null where it answered. */
  readonly readRefused?: string;
}

/** The ledger that names the bed exactly, which is what a garden this handset wrote has. */
const LEDGER: Readonly<Record<string, MintedGarden>> = { [SPACE.id]: MINTED };

/**
 * Steps that record every call and answer that each one worked.
 *
 * The four that name the bed answer as a handset whose ledger already holds it,
 * because that is what every garden set up on this phone has and is the road the
 * defect was on. A test about the other roads hands `naming` instead.
 *
 * @param made - The log to record into.
 * @param refuse - What every write says, or null where they all work.
 * @param naming - What the ledger and the account answer, where they differ from
 *        a handset that wrote this garden itself.
 * @returns The calls.
 */
function stepsThatWork(
  made: Made,
  refuse: string | null = null,
  naming: Naming = {},
): RemovalSteps {
  const answer = { error: refuse === null ? null : { message: refuse } };
  return {
    readIdentities: () => Promise.resolve(naming.ledger ?? LEDGER),
    readAccountNames: () => Promise.resolve({}),
    readSpaces: () => {
      made.calls.push('read spaces');
      if (naming.readRefused !== undefined) {
        return Promise.resolve({ data: null, error: { message: naming.readRefused } });
      }
      return Promise.resolve({ data: naming.held ?? [], error: null });
    },
    remember: (spaceId, minted) => {
      made.calls.push(`remember ${spaceId} ${minted.space}`);
      return Promise.resolve();
    },
    purgeAccount: () => {
      made.calls.push('purge');
      return Promise.resolve(answer);
    },
    deleteIdentity: () => {
      made.calls.push('identity');
      return Promise.resolve(answer);
    },
    archiveSpace: (spaceId) => {
      made.calls.push(`space ${spaceId}`);
      return Promise.resolve(answer);
    },
    archiveContainer: (containerId, on) => {
      made.calls.push(`container ${containerId} ${on}`);
      return Promise.resolve(answer);
    },
    removePlanting: (plantingId, on) => {
      made.calls.push(`planting ${plantingId} ${on}`);
      return Promise.resolve(answer);
    },
    leaveNote: (sentence) => {
      made.calls.push(`note ${sentence}`);
    },
    endSession: departs(made, null, false),
  };
}

/**
 * The whole departure, as the real rule with each of its calls recorded here.
 *
 * `performSignOut` rather than a stub, because this act hands the departure over
 * whole and every claim below is about where that rule's own calls fall in this
 * act's order: where the sentence about this handset is left, and whether the
 * gardener's device keys go. Only the rule that owns those can say. The four
 * arguments are the ones `google-auth.ts` really hands it, with the two that
 * reach a service and the one that reaches the device recorded here instead.
 *
 * @param made - The log to record into.
 * @param session - What the session refused with, or null where it released.
 * @param accountStaysCached - Whether Play Services kept this account, which is
 *        what gives the sign-out a sentence of its own to offer.
 * @returns The call this act's `endSession` is.
 */
function departs(
  made: Made,
  session: { readonly message: string } | null,
  accountStaysCached: boolean,
): EndSessionCall {
  return () =>
    performSignOut(
      () => {
        made.calls.push('sign out');
        return Promise.resolve({ error: session });
      },
      () =>
        accountStaysCached
          ? Promise.reject(new Error('Play Services unavailable'))
          : Promise.resolve(null),
      () => {
        made.calls.push('forget');
        return Promise.resolve(undefined);
      },
      {
        leave: (sentence: string) => {
          made.calls.push(`note ${sentence}`);
        },
        takeBack: () => {
          made.calls.push('took back');
        },
      },
    );
}

/** The whole account act, in the order the four calls have to happen in. */
const THE_WHOLE_ACT = ['purge', 'identity', 'sign out', 'forget'];

describe('each of the four callers', () => {
  it('makes one call, and only its own, naming the row the account holds', async () => {
    // The identifier on each of the three is the account's own and never the one
    // this handset knows the thing by. `archive_garden_space`, `archive_container`
    // and `remove_planting` each declare theirs as a `uuid`, so `space back-beds`
    // here is the whole of the defect the captain reported: refused at the cast,
    // failure card, bed still there.
    for (const [removal, expected] of [
      [{ kind: 'account' }, THE_WHOLE_ACT],
      [{ kind: 'space', spaceId: SPACE.id }, [`space ${MINTED.space}`]],
      [
        { kind: 'container', spaceId: SPACE.id, containerId: 'pot' },
        [`container ${MINTED.containers['pot'] ?? ''} ${ON}`],
      ],
      [
        { kind: 'planting', spaceId: SPACE.id, plantingId: 'basil' },
        [`planting ${MINTED.plantings?.['basil'] ?? ''} ${ON}`],
      ],
    ] as const) {
      const made: Made = { calls: [] };
      const outcome = await performRemoval(stepsThatWork(made), removal, GARDEN, ON);
      expect(outcome).toStrictEqual({ kind: 'removed', unfinished: [] });
      expect(made.calls).toStrictEqual(expected);
    }
  });
});

describe('naming the bed to the account', () => {
  it('takes the ledger’s own answer without asking the account for anything', async () => {
    // Which is what every garden set up on this handset has, and is why the read
    // below is never reached on the road a gardener is actually on.
    const made: Made = { calls: [] };
    await performRemoval(stepsThatWork(made), { kind: 'space', spaceId: SPACE.id }, GARDEN, ON);
    expect(made.calls).toStrictEqual([`space ${MINTED.space}`]);
  });

  it('asks the account for a bed the ledger cannot name, and writes down what it learned', async () => {
    // A garden written before `create_garden` answered with its identities. It
    // is recognised once and recorded, so the next removal takes the ledger.
    const made: Made = { calls: [] };
    const outcome = await performRemoval(
      stepsThatWork(made, null, { ledger: {}, held: [HELD] }),
      { kind: 'space', spaceId: SPACE.id },
      GARDEN,
      ON,
    );
    expect(outcome).toStrictEqual({ kind: 'removed', unfinished: [] });
    expect(made.calls).toStrictEqual([
      'read spaces',
      `remember ${SPACE.id} ${MINTED.space}`,
      `space ${MINTED.space}`,
    ]);
  });

  it('writes nothing where nothing can name the bed', async () => {
    // The ledger does not hold it and the account answers to no row it could be
    // recognised as. Nothing is sent, because the only identifier left to send
    // is the one Postgres refuses at the cast.
    const made: Made = { calls: [] };
    const outcome = await performRemoval(
      stepsThatWork(made, null, { ledger: {}, held: [] }),
      { kind: 'space', spaceId: SPACE.id },
      GARDEN,
      ON,
    );
    expect(outcome).toStrictEqual({ kind: 'failed', reason: THE_BED_IS_NOT_NAMED });
    expect(made.calls).toStrictEqual(['read spaces']);
  });

  it('writes nothing where the garden does not hold the space at all', async () => {
    const made: Made = { calls: [] };
    const outcome = await performRemoval(
      stepsThatWork(made),
      { kind: 'space', spaceId: 'a-bed-that-went' },
      GARDEN,
      ON,
    );
    expect(outcome).toStrictEqual({ kind: 'failed', reason: THE_BED_IS_NOT_NAMED });
    expect(made.calls).toStrictEqual([]);
  });

  it('writes nothing where the bed is named and the thing in it is not', async () => {
    // A different fact and a different way out, so it is a line of its own: a
    // ledger entry written before the containers and the plants travelled with
    // the identities names the bed exactly and names nothing inside it.
    const bedAlone: MintedGarden = { space: MINTED.space, containers: {} };
    for (const removal of [
      { kind: 'container', spaceId: SPACE.id, containerId: 'pot' },
      { kind: 'planting', spaceId: SPACE.id, plantingId: 'basil' },
    ] as const) {
      const made: Made = { calls: [] };
      const outcome = await performRemoval(
        stepsThatWork(made, null, { ledger: { [SPACE.id]: bedAlone } }),
        removal,
        GARDEN,
        ON,
      );
      expect(outcome).toStrictEqual({
        kind: 'failed',
        reason: THE_THING_IN_THE_BED_IS_NOT_NAMED,
      });
      expect(made.calls).toStrictEqual([]);
    }
  });

  it('reports a read the account refused rather than throwing out of the act', async () => {
    // `mintedForSpace` reports a refused read by throwing, and a rejection out of
    // here would reject out through `use-removal.ts`, which awaits it with
    // nothing around it: the confirmation would stay drawn as working for ever
    // with no way off it.
    const made: Made = { calls: [] };
    const outcome = await performRemoval(
      stepsThatWork(made, null, { ledger: {}, readRefused: 'JWT expired' }),
      { kind: 'space', spaceId: SPACE.id },
      GARDEN,
      ON,
    );
    expect(outcome).toStrictEqual({ kind: 'failed', reason: 'JWT expired' });
    expect(made.calls).toStrictEqual(['read spaces']);
  });

  it('asks nothing about a bed when the account itself is what is going', async () => {
    // The one caller that names no bed: the row it deletes is the caller's own
    // profile, read off the session, which is why it was the one deletion in the
    // product that worked.
    const made: Made = { calls: [] };
    await performRemoval(
      stepsThatWork(made, null, { ledger: {} }),
      { kind: 'account' },
      { spaces: [], cellKey: CELL_KEY },
      ON,
    );
    expect(made.calls).toStrictEqual(THE_WHOLE_ACT);
  });
});

describe('the last bed', () => {
  it('is refused before the account is asked anything at all', async () => {
    // `withoutRemoved` has always refused the same act on the device and it
    // refuses it after this call, so the account would have put the bed beyond
    // reach and the phone would have handed the same garden back: a bed the
    // gardener watched the screen close over and then found still standing, and
    // a garden with no space in it on the next handset. `archive_garden_space`
    // refuses nothing, unlike `archive_container` beside it, so this is the only
    // place the act can be stopped.
    const made: Made = { calls: [] };

    const outcome = await performRemoval(
      stepsThatWork(made),
      { kind: 'space', spaceId: SPACE.id },
      ONE_BED,
      ON,
    );

    expect(outcome).toStrictEqual({ kind: 'failed', reason: THE_LAST_BED_STAYS });
    // Not even named, because a bed this is going to refuse is a bed there is
    // no point asking the account about.
    expect(made.calls).toStrictEqual([]);
  });

  it('is the bed alone, because the account refuses the last container itself', async () => {
    // `archive_container` refuses the last live container in a space by name and
    // the row that would open it is drawn without a press, so a container in a
    // garden of one bed is taken out exactly as it is in a garden of ten.
    const made: Made = { calls: [] };

    const outcome = await performRemoval(
      stepsThatWork(made),
      { kind: 'container', spaceId: SPACE.id, containerId: 'pot' },
      ONE_BED,
      ON,
    );

    expect(outcome).toStrictEqual({ kind: 'removed', unfinished: [] });
    expect(made.calls).toStrictEqual([`container ${MINTED.containers['pot'] ?? ''} ${ON}`]);
  });
});

describe('deleting the account', () => {
  it('purges, then takes the sign-in, then ends the session, never another way round', async () => {
    const made: Made = { calls: [] };
    await performRemoval(stepsThatWork(made), { kind: 'account' }, GARDEN, ON);
    expect(made.calls).toStrictEqual(THE_WHOLE_ACT);
  });

  it('leaves the gardener signed in with everything they had when the purge is refused', async () => {
    // The failure card in front of them says the account is still here, and it
    // has to be true: a sign-out here would put them on the sign-in screen with
    // an account that was never deleted, and an identity deleted here would
    // leave a garden nobody can ever reach or delete.
    const made: Made = { calls: [] };
    const outcome = await performRemoval(
      stepsThatWork(made, 'permission denied'),
      { kind: 'account' },
      GARDEN,
      ON,
    );
    expect(outcome).toStrictEqual({ kind: 'failed', reason: 'permission denied' });
    expect(made.calls).toStrictEqual(['purge']);
  });

  it('finishes the act where the sign-in stayed, and says so rather than reporting a clean deletion', async () => {
    // The captain's ruling of 25 August 2026 is that a deletion leaves nothing,
    // the sign-in identity included, so this is not reported as a clean one. It
    // is still finished: by this point the account has gone, so the session
    // belongs to nobody and leaving it standing would put the gardener in front
    // of a control that cannot work. What is left over travels as a note.
    const made: Made = { calls: [] };
    const steps: RemovalSteps = {
      ...stepsThatWork(made),
      deleteIdentity: () => {
        made.calls.push('identity');
        return Promise.resolve({ error: { message: 'The platform kept it.' } });
      },
    };

    const outcome = await performRemoval(steps, { kind: 'account' }, GARDEN, ON);

    expect(outcome).toStrictEqual({ kind: 'removed', unfinished: ['The platform kept it.'] });
    // And the sentence is left before the session ends rather than after it,
    // which is the whole of whether the sign-in screen ever reads it: ending the
    // session is what mounts that screen, and it takes what is waiting once.
    expect(made.calls).toStrictEqual([
      'purge',
      'identity',
      `note ${SIGN_IN_STAYED}`,
      'sign out',
      'forget',
    ]);
  });

  it('is removed even where the sign-out afterwards had something to report', async () => {
    // By then the account and the identity are gone, so there is nothing left to
    // press and nothing to retry. What that sign-out reports is a note about
    // this handset.
    const made: Made = { calls: [] };
    const steps: RemovalSteps = {
      ...stepsThatWork(made),
      endSession: departs(made, null, true),
    };
    expect(await performRemoval(steps, { kind: 'account' }, GARDEN, ON)).toStrictEqual({
      kind: 'removed',
      unfinished: [],
    });
    // The sign-out leaves that sentence in front of its own session call, for
    // the reason this act leaves its own in front of the sign-out: the call that
    // ends the session is the call that mounts the screen which reads it.
    // Nothing is written to the log about it, because this act left nothing for
    // it to lose to.
    expect(made.calls).toStrictEqual([
      'purge',
      'identity',
      `note ${ACCOUNT_STILL_CACHED}`,
      'sign out',
      'forget',
    ]);
  });

  it('writes the handset note to the log where the sign-in identity outranked it', async () => {
    // Only one band is drawn and the sign-in identity is the graver of the two
    // facts, so the sentence about this handset loses. It is named for a
    // maintainer rather than dropped, because a sentence nobody sees and nobody
    // records is a sentence that was never written.
    const made: Made = { calls: [] };
    const steps: RemovalSteps = {
      ...stepsThatWork(made),
      deleteIdentity: () => {
        made.calls.push('identity');
        return Promise.resolve({ error: { message: 'The platform kept it.' } });
      },
      endSession: departs(made, null, true),
    };

    expect(await performRemoval(steps, { kind: 'account' }, GARDEN, ON)).toStrictEqual({
      kind: 'removed',
      unfinished: ['The platform kept it.', HANDSET_NOTE_NOT_SAID],
    });
    // Both are offered and both are offered before the session ends, which is
    // what makes the precedence a real question rather than a hypothetical one:
    // the band takes the first and `sign-in/landing-note.ts` refuses the second.
    expect(made.calls).toStrictEqual([
      'purge',
      'identity',
      `note ${SIGN_IN_STAYED}`,
      `note ${ACCOUNT_STILL_CACHED}`,
      'sign out',
      'forget',
    ]);
  });

  it('leaves this handset alone where the session itself refused', async () => {
    // This act does not decide that and no longer tries to. The session was not
    // released, so it is still reaching the gardener's own keys, and the rule is
    // `performSignOut`'s single one: nothing of the gardener's is let go of while
    // the session that reaches it is still held. It ran a `forgetGardener` of its
    // own here until 5 September 2026, on the reading that the account behind the
    // session has gone, and `a-sign-out-that-never-answers.test.ts` measures what
    // that cost on the case the reading is wrong about.
    const made: Made = { calls: [] };
    const steps: RemovalSteps = {
      ...stepsThatWork(made),
      endSession: departs(made, { message: 'That token names nobody.' }, false),
    };

    expect(await performRemoval(steps, { kind: 'account' }, GARDEN, ON)).toStrictEqual({
      kind: 'removed',
      unfinished: ['That token names nobody.'],
    });
    expect(made.calls).toStrictEqual(['purge', 'identity', 'sign out', 'took back']);
  });

  it('finishes the act where the departure threw', async () => {
    // The departure may not stop this. By the time it runs the purge has landed,
    // so a rejection thrown out of here would leave the confirmation screen drawn
    // as working for ever, with no way off it and an account that no longer
    // exists behind it.
    const made: Made = { calls: [] };
    const steps: RemovalSteps = {
      ...stepsThatWork(made),
      endSession: () => Promise.reject(new Error('The session client threw.')),
    };

    expect(await performRemoval(steps, { kind: 'account' }, GARDEN, ON)).toStrictEqual({
      kind: 'removed',
      unfinished: ['The session client threw.'],
    });
  });

  it('has something to write in the log where the session threw a bare value', async () => {
    const made: Made = { calls: [] };
    const steps: RemovalSteps = {
      ...stepsThatWork(made),
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- a native module really can reject with a bare value, and that is the case under test
      endSession: () => Promise.reject('nope'),
    };

    expect(await performRemoval(steps, { kind: 'account' }, GARDEN, ON)).toStrictEqual({
      kind: 'removed',
      unfinished: [UNKNOWN_REASON],
    });
  });
});

describe('a write that did not happen', () => {
  it('reports what the account said, whichever of the two ways it said it', async () => {
    // Supabase resolves to `{ error }` when the database refuses and throws when
    // it cannot be reached at all, and both are the same answer here: nothing
    // was deleted.
    const made: Made = { calls: [] };
    const refused = await performRemoval(
      stepsThatWork(made, 'that is not yours'),
      { kind: 'space', spaceId: SPACE.id },
      GARDEN,
      ON,
    );
    expect(refused).toStrictEqual({ kind: 'failed', reason: 'that is not yours' });

    const thrown = await performRemoval(
      {
        ...stepsThatWork(made),
        archiveSpace: () => Promise.reject(new Error('Network request failed')),
      },
      { kind: 'space', spaceId: SPACE.id },
      GARDEN,
      ON,
    );
    expect(thrown).toStrictEqual({ kind: 'failed', reason: 'Network request failed' });
  });

  it('notes the sign-in stayed even where the engine could not be reached at all', async () => {
    // The same two ways of failing, on the call that has to say something
    // different: an engine that threw took no identity away, and the account it
    // was asked about has already gone.
    const made: Made = { calls: [] };
    const outcome = await performRemoval(
      {
        ...stepsThatWork(made),
        deleteIdentity: () => Promise.reject(new Error('Network request failed')),
      },
      { kind: 'account' },
      GARDEN,
      ON,
    );
    expect(outcome).toStrictEqual({ kind: 'removed', unfinished: ['Network request failed'] });
    expect(made.calls).toStrictEqual(['purge', `note ${SIGN_IN_STAYED}`, 'sign out', 'forget']);
  });

  it('has something to write in the log even where the client threw a bare value', async () => {
    // No code reaches the surface, so this is never drawn. It is what stops the
    // log holding nothing at all on the one act that cannot be undone.
    const made: Made = { calls: [] };
    const outcome = await performRemoval(
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- a client really can reject with a bare value, and that is the case under test
      { ...stepsThatWork(made), purgeAccount: () => Promise.reject('nope') },
      { kind: 'account' },
      GARDEN,
      ON,
    );
    expect(outcome).toStrictEqual({ kind: 'failed', reason: UNKNOWN_REASON });
    expect(made.calls).toStrictEqual([]);
  });
});
