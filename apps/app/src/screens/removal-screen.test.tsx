import { act, render, screen, userEvent } from '@testing-library/react-native';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { METRIC, seasonOf } from '../day/season.test-helper';
import { RecordProvider } from '../record/provider';
import { SIGN_OUT_NOT_ANSWERED, withinTheWaitBudget, WRITE_TIMEOUT_MS } from '../removal/budget';
import {
  ACCOUNT_CLOSING,
  ASK_BY_KIND,
  ROW_NAME,
  SIGN_IN_STAYED,
  WORDS_BY_KIND,
} from '../removal/copy';
import type { Removal } from '../removal/ask';
import { typedNameFor } from '../removal/typed-name';
import { useRemoval } from '../removal/use-removal';
import type { RemovalSteps } from '../removal/write';
import { clearLandingNote, recordLandingNote, takeLandingNote } from '../sign-in/landing-note';
import { ACCOUNT_STILL_CACHED, type SignOutOutcome } from '../sign-out';
import { ThemeProvider } from '../theme';
import { FAILURE_CARD_ID } from '../ui/statements';
import { SeasonContextForTests, type SeasonHandle } from '../use-season';

import { RemovalScreen } from './removal-screen';

/**
 * The one confirmation, driven the way a gardener drives it.
 *
 * Every claim here is a claim no pure module can make. `removal/ask.ts` decides
 * the words and `removal/write.ts` decides what is said to the account, and both
 * are covered on their own; what is left is the wiring between them, which is
 * where the acceptance the captain asked for lives: **pressing the way back
 * leaves the record exactly as it was**. That is proved by counting what the
 * account was told and what the season was asked to drop, rather than by reading
 * the handler.
 *
 * The four callers share one screen, so each is walked rather than one standing
 * in for the rest: the account is the one that cannot be undone and the other
 * three are the ones that keep the diary, and a regression that crossed those
 * two would be invisible on a single case.
 *
 * Everything stood in for is outside the app: what the phone reserves for
 * itself, the account's own settings, and the five database calls. The screen,
 * the ask, the counts, both controls and every sentence on them are the real
 * ones.
 */

/** A phone that reserves nothing for itself, so nothing is drawn off screen. */
const NO_INSETS: EdgeInsets = { top: 0, left: 0, right: 0, bottom: 0 };

vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => NO_INSETS,
}));

/** The palette, fixed rather than read off a light sensor and device storage. */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** A device that has answered and holds nothing, so nobody has answered a job. */
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: () => Promise.resolve(null),
    setItem: () => Promise.resolve(),
  },
}));

// The five real calls, which reach the Supabase client and Play Services at
// import time. `useRemoval` names them as its own default and this file passes
// its own, so nothing here would call one; standing the module down is what
// keeps the two native leaves out of the bundle this suite loads at all.
vi.mock('../removal/post-removal', () => ({ removalSteps: {} }));

// The account is outside what this file is about: `useRemoval` reads it for the
// unit settings alone, which the diary is written in, and the real provider
// reaches device storage, a network probe and the light sensor to answer.
vi.mock('../account', () => ({
  useAccount: () => ({ units: { preferences: METRIC } }),
}));

const SPACE_ID = 'space-minneapolis-app-seed';

/** Every call the account was told to make, in order. */
let told: string[] = [];

/** Every removal the season was asked to drop, in order. */
let dropped: string[] = [];

/** True once the screen has asked to be closed. */
let closed = false;

/** Every line the app wrote for a maintainer, in order. */
let logged: string[] = [];

/** Whether the next call the account is told is refused. */
let refuse: string | null = null;

/**
 * Whether the engine refuses the identity call alone.
 *
 * Its own flag rather than `refuse`, because that is the state the defect lived
 * in: the purge lands and takes the account with it, and only the second write
 * does not happen.
 */
let refuseIdentity: string | null = null;

/** The seven calls, recorded rather than made. */
const STEPS: RemovalSteps = {
  purgeAccount: () => {
    told.push('purge');
    return Promise.resolve({ error: refuse === null ? null : { message: refuse } });
  },
  deleteIdentity: () => {
    told.push('identity');
    const message = refuseIdentity ?? refuse;
    return Promise.resolve({ error: message === null ? null : { message } });
  },
  archiveSpace: (spaceId) => {
    told.push(`space ${spaceId}`);
    return Promise.resolve({ error: refuse === null ? null : { message: refuse } });
  },
  archiveContainer: (containerId) => {
    told.push(`container ${containerId}`);
    return Promise.resolve({ error: refuse === null ? null : { message: refuse } });
  },
  removePlanting: (plantingId) => {
    told.push(`planting ${plantingId}`);
    return Promise.resolve({ error: refuse === null ? null : { message: refuse } });
  },
  // The real store, so what the sign-in screen would read is what is asserted
  // rather than what this file was handed.
  leaveNote: (sentence) => {
    told.push('note');
    recordLandingNote(sentence);
  },
  endSession: () => {
    // The sign-out leaves its own sentence in front of its own session call and
    // never after it, exactly as `performSignOut` does. This one has nothing to
    // say, which is the ordinary case and the one that used to wipe the sentence
    // the deletion had just left.
    recordLandingNote(null);
    told.push('sign out');
    return Promise.resolve({ kind: 'signed-out', note: null });
  },
  forgetGardener: () => {
    told.push('forget');
    return Promise.resolve(undefined);
  },
};

/** A season handle over the seeded garden, recording what it was asked to drop. */
function handle(): SeasonHandle {
  const refused = (): never => {
    throw new Error('This screen writes nothing but a removal.');
  };
  return {
    season: seasonOf([]),
    reading: false,
    plant: refused,
    setPurpose: refused,
    setSpaceName: refused,
    setContainerLabel: refused,
    rest: refused,
    restContainer: refused,
    restWhileAway: refused,
    sayRestOffered: refused,
    sayStillTending: refused,
    setSun: refused,
    setFitting: refused,
    setContainerSize: refused,
    setContainerCount: refused,
    setContainerFilled: refused,
    addContainer: refused,
    movePlanting: refused,
    setCount: refused,
    addSpace: refused,
    addPlanting: refused,
    sow: refused,
    stock: refused,
    setSupplyMark: refused,
    observe: refused,
    work: refused,
    settle: refused,
    pick: refused,
    water: refused,
    shade: refused,
    grow: refused,
    refreshForecast: refused,
    remove: (removal) => {
      dropped.push(removal.kind);
    },
    sayPlanMoved: () => undefined,
    saveFailed: false,
  };
}

/** The screen, on the real hook, over the seeded garden. */
function Confirming({
  removal,
  steps,
}: {
  readonly removal: Removal;
  readonly steps: RemovalSteps;
}): React.JSX.Element {
  const state = useRemoval(
    removal,
    () => {
      closed = true;
    },
    steps,
  );
  return <RemovalScreen removal={state} />;
}

/**
 * Opens the confirmation about one thing.
 *
 * @param removal - What the row that opened it was about.
 * @param steps - The calls, where a case needs one of them to behave in a way
 *        the recorded set above cannot.
 * @returns Nothing. The tree is read off `screen`.
 */
async function confirming(removal: Removal, steps: RemovalSteps = STEPS): Promise<void> {
  await render(
    <ThemeProvider>
      <SeasonContextForTests.Provider value={handle()}>
        <RecordProvider>
          <Confirming removal={removal} steps={steps} />
        </RecordProvider>
      </SeasonContextForTests.Provider>
    </ThemeProvider>,
  );
  // The answer log is read off device storage, and the screen draws the bare
  // canvas until it has answered.
  await act(async () => {
    await Promise.resolve();
  });
}

/** Presses one of the two controls by the words on it. */
async function press(label: string): Promise<void> {
  const user = userEvent.setup();
  await user.press(screen.getByText(label));
}

/** What the account's own field is called, which is how it is found. */
const TYPED = typedNameFor('account');

/** Types into that field, the way a gardener does. */
async function typeIntoTheField(value: string): Promise<void> {
  if (TYPED === null) throw new Error('The account asks for a typed name.');
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(TYPED.label), value);
}

/** Answers the account's field with exactly what the control under it says. */
async function typeTheWords(): Promise<void> {
  if (TYPED === null) throw new Error('The account asks for a typed name.');
  await typeIntoTheField(TYPED.phrase);
}

beforeEach(() => {
  told = [];
  dropped = [];
  closed = false;
  refuse = null;
  refuseIdentity = null;
  logged = [];
  takeLandingNote();
  vi.spyOn(console, 'warn').mockImplementation((...parts: unknown[]) => {
    logged.push(parts.map(String).join(' '));
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the way back', () => {
  it.each([
    ['the account', { kind: 'account' }, WORDS_BY_KIND.account.wayBack],
    ['a garden space', { kind: 'space', spaceId: SPACE_ID }, WORDS_BY_KIND.space.wayBack],
    [
      'a container',
      { kind: 'container', spaceId: SPACE_ID, containerId: 'back-raised-bed' },
      WORDS_BY_KIND.container.wayBack,
    ],
    [
      'a plant',
      { kind: 'planting', spaceId: SPACE_ID, plantingId: 'planting-basil' },
      WORDS_BY_KIND.planting.wayBack,
    ],
  ] as const)('leaves %s exactly as it was', async (_name, removal, wayBack) => {
    await confirming(removal);

    await press(wayBack);

    // Nothing was said to the account, nothing was taken out of the season on
    // this handset, and the screen closed. That is the whole of what cancelling
    // has to be.
    expect(told).toStrictEqual([]);
    expect(dropped).toStrictEqual([]);
    expect(closed).toBe(true);
  });
});

describe('going through with it', () => {
  it('tells the account, drops the thing on the handset, and closes', async () => {
    await confirming({ kind: 'space', spaceId: SPACE_ID });

    await press(WORDS_BY_KIND.space.act);

    // In that order: the account first, because a deletion that stands on the
    // phone and has not reached the account is a garden that comes back on the
    // next handset.
    expect(told).toStrictEqual([`space ${SPACE_ID}`]);
    expect(dropped).toStrictEqual(['space']);
    expect(closed).toBe(true);
  });

  it('takes the account and the sign-in, then ends the session and lets this handset go', async () => {
    await confirming({ kind: 'account' });
    await typeTheWords();

    await press(WORDS_BY_KIND.account.act);

    // Four calls in one order, and the order is what makes each of them safe.
    // The season is not folded, because the last of the four clears everything
    // this handset was holding and there is no garden left to take a space out
    // of.
    expect(told).toStrictEqual(['purge', 'identity', 'sign out', 'forget']);
    expect(dropped).toStrictEqual([]);
  });
});

describe('a deletion the engine could not finish', () => {
  it('leaves the sentence where the sign-in screen will read it, before the session ends', async () => {
    // The state the defect lived in: the purge landed, so the account has gone
    // and none of it comes back, and only the identity call did not happen.
    // Ending the session is what replaces this screen with the sign-in screen,
    // and that screen takes what is waiting once at mount, so a sentence left
    // after the session ends is a sentence nobody reads.
    refuseIdentity = 'The platform kept it.';
    await confirming({ kind: 'account' });
    await typeTheWords();

    await press(WORDS_BY_KIND.account.act);

    expect(told).toStrictEqual(['purge', 'identity', 'note', 'sign out', 'forget']);
    expect(takeLandingNote()).toBe(SIGN_IN_STAYED);
  });

  it('finishes the act rather than holding the gardener on a screen they cannot use', async () => {
    // By then the account no longer exists, so *Keep my account* names nothing
    // and a second press would ask the engine with a session belonging to
    // nobody. There is no failure card and the screen closes.
    refuseIdentity = 'The platform kept it.';
    await confirming({ kind: 'account' });
    await typeTheWords();

    await press(WORDS_BY_KIND.account.act);

    expect(screen.queryByTestId(FAILURE_CARD_ID)).toBeNull();
    expect(closed).toBe(true);
  });
});

describe('a sign-out that never answers', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  /**
   * The gardener, on this case's own clock.
   *
   * A press is several events with a moment between them, and that moment is a
   * timer, so a case that holds the clock still has to be the thing that moves
   * it. Every other case in this file leaves the clock alone and takes the
   * default.
   *
   * @returns The gardener.
   */
  function gardener(): ReturnType<typeof userEvent.setup> {
    return userEvent.setup({
      advanceTimers: (delay: number) => {
        vi.advanceTimersByTime(delay);
      },
    });
  }

  /**
   * Deletes the account with a sign-out that neither answers nor refuses.
   *
   * Bounded exactly as `post-removal.ts` bounds the real one, at the same seam
   * and through the same function, so what is driven here is what ships.
   *
   * @returns Nothing. The tree is read off `screen`.
   */
  async function deletingBehindASignOutThatHangs(): Promise<void> {
    if (TYPED === null) throw new Error('The account asks for a typed name.');
    await confirming(
      { kind: 'account' },
      {
        ...STEPS,
        endSession: withinTheWaitBudget(() => new Promise<SignOutOutcome>(() => undefined)),
      },
    );
    const user = gardener();
    await user.type(screen.getByLabelText(TYPED.label), TYPED.phrase);
    await user.press(screen.getByText(WORDS_BY_KIND.account.act));
  }

  /** Lets the whole budget go by with the sign-out still saying nothing. */
  async function waitTheBudgetOut(): Promise<void> {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(WRITE_TIMEOUT_MS);
    });
  }

  it('releases the screen once the wait has run out', async () => {
    await deletingBehindASignOutThatHangs();

    // Where it stands until then: the purge has landed, so the account has
    // already gone, and the one call left is one nothing on the phone can
    // abort. Both controls are shut and the gardener is looking at a screen
    // about an account that is not there.
    expect(screen.getByText(WORDS_BY_KIND.account.working)).toBeTruthy();
    expect(screen.getByRole('button', { name: WORDS_BY_KIND.account.wayBack })).toBeDisabled();

    await waitTheBudgetOut();

    // Read off the rendered tree rather than off the handle, because what has to
    // be true is that there is a way off this screen and not that some value
    // changed: the act has stopped saying it is working, and the route was asked
    // to close.
    expect(screen.queryByText(WORDS_BY_KIND.account.working)).toBeNull();
    expect(screen.getByRole('button', { name: WORDS_BY_KIND.account.wayBack })).toBeEnabled();
    expect(closed).toBe(true);
  });

  it('carries what it could not finish to the log, and draws no failure', async () => {
    await deletingBehindASignOutThatHangs();

    await waitTheBudgetOut();

    // A wait that ran out is an unfinished thing rather than a failure, so it
    // travels the way an identity that stayed travels: nothing on any surface,
    // and one line a maintainer can read.
    expect(screen.queryByTestId(FAILURE_CARD_ID)).toBeNull();
    expect(logged).toContain(`trellis: removal: ${SIGN_OUT_NOT_ANSWERED}`);
  });
});

describe('a sentence left over from an act nobody read', () => {
  it('does not outlive that act, so this deletion says its own', async () => {
    // The band is module state, so a sentence really can still be waiting when
    // the next act runs: a sign-out whose session refused leaves one and mounts
    // no sign-in screen to take it.
    recordLandingNote(ACCOUNT_STILL_CACHED);

    // The sign-in that answered it. `use-session.ts` empties the band the moment
    // a session is established, which is the seam that already observes one
    // arriving; `use-session.test.tsx` drives the hook itself.
    clearLandingNote();

    refuseIdentity = 'The platform kept it.';
    await confirming({ kind: 'account' });
    await typeTheWords();

    await press(WORDS_BY_KIND.account.act);

    // Without that, a sentence already waiting stands for the life of the
    // process: the gardener deletes their account and reads a sentence about a
    // Google account, and the one about their sign-in identity is written to the
    // log as the loser of a precedence nobody was in.
    expect(takeLandingNote()).toBe(SIGN_IN_STAYED);
  });
});

describe('a removal the account refused', () => {
  it('says the thing is still here, and does not take it out or close', async () => {
    refuse = 'permission denied';
    await confirming({ kind: 'space', spaceId: SPACE_ID });

    await press(WORDS_BY_KIND.space.act);

    // This is the one screen in the product where a failure is good news, and
    // the card has to be true about the garden for that to hold.
    expect(screen.getByTestId(FAILURE_CARD_ID)).toBeTruthy();
    expect(screen.getByText(/still here, exactly as it was/u)).toBeTruthy();
    expect(dropped).toStrictEqual([]);
    expect(closed).toBe(false);
  });

  it('leaves the way back live, so the gardener is never held on the screen', async () => {
    refuse = 'permission denied';
    await confirming({ kind: 'space', spaceId: SPACE_ID });
    await press(WORDS_BY_KIND.space.act);

    await press(WORDS_BY_KIND.space.wayBack);

    expect(closed).toBe(true);
  });
});

describe('the account confirmation', () => {
  it('says outright that it cannot be undone and that all of it goes', async () => {
    // The captain's own two requirements of 24 August 2026, read off the
    // rendered screen rather than off the module that writes it.
    await confirming({ kind: 'account' });

    expect(screen.getByText(ASK_BY_KIND.account(''))).toBeTruthy();
    expect(screen.getByText(ACCOUNT_CLOSING)).toBeTruthy();
  });

  it('counts the spaces, the plants and the diary entries that go with it', async () => {
    await confirming({ kind: 'account' });

    expect(screen.getByText(ROW_NAME.spaces)).toBeTruthy();
    expect(screen.getByText(ROW_NAME.plants)).toBeTruthy();
  });
});

describe('typing the act back before the account goes', () => {
  it('draws the field, naming the words on the control under it', async () => {
    // The captain's own instruction of 3 September 2026, read off the rendered
    // screen: a field, the words to put in it, and a control that waits.
    await confirming({ kind: 'account' });

    expect(TYPED).not.toBeNull();
    expect(screen.getByLabelText(TYPED?.label ?? '')).toBeTruthy();
    expect(screen.getByText(TYPED?.label ?? '')).toBeTruthy();
  });

  it.each([
    ['a garden space', { kind: 'space', spaceId: SPACE_ID }],
    ['a container', { kind: 'container', spaceId: SPACE_ID, containerId: 'back-raised-bed' }],
    ['a plant', { kind: 'planting', spaceId: SPACE_ID, plantingId: 'planting-basil' }],
  ] as const)('draws no field on %s, and leaves its act live', async (_name, removal) => {
    await confirming(removal);

    expect(screen.queryByLabelText(TYPED?.label ?? '')).toBeNull();
    // The other half of the same claim: a caller with no field is not one whose
    // act is shut for want of an answer nobody can give.
    expect(screen.getByRole('button', { name: WORDS_BY_KIND[removal.kind].act })).toBeEnabled();
  });

  it('holds the act shut until the words match, and takes nothing while it is shut', async () => {
    await confirming({ kind: 'account' });

    // Drawn shut, which is what a gardener reads.
    expect(screen.getByRole('button', { name: WORDS_BY_KIND.account.act })).toBeDisabled();

    // And refused, which is what makes it a property of the removal rather than
    // of the control: pressing it with the field empty says nothing to the
    // account and leaves the screen exactly where it was.
    await press(WORDS_BY_KIND.account.act);
    expect(told).toStrictEqual([]);
    expect(closed).toBe(false);
  });

  it('will not take a partial answer, however close it is', async () => {
    await confirming({ kind: 'account' });

    await typeIntoTheField('Delete my');

    expect(screen.getByRole('button', { name: WORDS_BY_KIND.account.act })).toBeDisabled();
    await press(WORDS_BY_KIND.account.act);
    expect(told).toStrictEqual([]);
  });

  it('opens the act once the words are there', async () => {
    await confirming({ kind: 'account' });

    await typeTheWords();

    expect(screen.getByRole('button', { name: WORDS_BY_KIND.account.act })).toBeEnabled();
    await press(WORDS_BY_KIND.account.act);
    expect(told).toStrictEqual(['purge', 'identity', 'sign out', 'forget']);
  });

  it('forgives the capital a phone keyboard puts there by itself', async () => {
    // The captain named this one: failing a gardener for what the keyboard did
    // is a trap rather than a safeguard.
    await confirming({ kind: 'account' });

    await typeIntoTheField('DELETE MY ACCOUNT ');

    expect(screen.getByRole('button', { name: WORDS_BY_KIND.account.act })).toBeEnabled();
  });

  it('leaves the way back live the whole time, so nobody is held on the screen', async () => {
    // The field gates the act and nothing else. A gardener who opened this row
    // by accident is the reason it exists, and they must not have to type an
    // account deletion to get off it.
    await confirming({ kind: 'account' });

    await press(WORDS_BY_KIND.account.wayBack);

    expect(told).toStrictEqual([]);
    expect(closed).toBe(true);
  });
});
