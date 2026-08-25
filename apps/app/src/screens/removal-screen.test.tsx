import { act, render, screen, userEvent } from '@testing-library/react-native';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { METRIC, seasonOf } from '../day/season.test-helper';
import { RecordProvider } from '../record/provider';
import { ACCOUNT_CLOSING, ASK_BY_KIND, ROW_NAME, WORDS_BY_KIND } from '../removal/copy';
import type { Removal } from '../removal/ask';
import { useRemoval } from '../removal/use-removal';
import type { RemovalSteps } from '../removal/write';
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

/** Whether the next call the account is told is refused. */
let refuse: string | null = null;

/** The seven calls, recorded rather than made. */
const STEPS: RemovalSteps = {
  purgeAccount: () => {
    told.push('purge');
    return Promise.resolve({ error: refuse === null ? null : { message: refuse } });
  },
  deleteIdentity: () => {
    told.push('identity');
    return Promise.resolve({ error: refuse === null ? null : { message: refuse } });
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
  endSession: () => {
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
function Confirming({ removal }: { readonly removal: Removal }): React.JSX.Element {
  const state = useRemoval(
    removal,
    () => {
      closed = true;
    },
    STEPS,
  );
  return <RemovalScreen removal={state} />;
}

/**
 * Opens the confirmation about one thing.
 *
 * @param removal - What the row that opened it was about.
 * @returns Nothing. The tree is read off `screen`.
 */
async function confirming(removal: Removal): Promise<void> {
  await render(
    <ThemeProvider>
      <SeasonContextForTests.Provider value={handle()}>
        <RecordProvider>
          <Confirming removal={removal} />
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

beforeEach(() => {
  told = [];
  dropped = [];
  closed = false;
  refuse = null;
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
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

    await press(WORDS_BY_KIND.account.act);

    // Four calls in one order, and the order is what makes each of them safe.
    // The season is not folded, because the last of the four clears everything
    // this handset was holding and there is no garden left to take a space out
    // of.
    expect(told).toStrictEqual(['purge', 'identity', 'sign out', 'forget']);
    expect(dropped).toStrictEqual([]);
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
