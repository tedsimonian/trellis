import { color } from '@trellis/design-tokens';
import { act, fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import { DeviceEventEmitter, StyleSheet } from 'react-native';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { METRIC, seasonOf } from '../day/season.test-helper';
import { gardenSpaceOf } from '../garden/garden.test-helper';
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
import { typedNameFor, type TypedName } from '../removal/typed-name';
import { useRemoval } from '../removal/use-removal';
import type { RemovalSteps } from '../removal/write';
import { clearLandingNote, recordLandingNote, takeLandingNote } from '../sign-in/landing-note';
import { ACCOUNT_STILL_CACHED, type SignOutOutcome } from '../sign-out';
import { ThemeProvider } from '../theme';
import { FAILURE_CARD_ID } from '../ui/statements';
import { SeasonContextForTests, type SeasonHandle } from '../use-season';

import { RemovalScreen, TYPING_STEP_COLUMN_ID, TYPING_STEP_ID } from './removal-screen';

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

/**
 * What the account calls that bed, which is what the write has to carry.
 *
 * The phone knows the bed as `space-<epoch>` and `archive_garden_space` declares
 * its parameter as a `uuid`, so this is the whole of the difference between a
 * deletion that lands and the failure card the captain met on 5 September 2026.
 * The ledger below names it, which is what every garden set up on this handset
 * has, so the case that goes through with it is asserting the account's own
 * identifier reaching the call through the real hook.
 */
const MINTED_SPACE = '3b2e17a4-0000-4000-8000-000000000001';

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

/** Said by a step this screen's own removals never reach. */
function unasked(): never {
  throw new Error('The ledger names this bed, so nothing asks the account for it.');
}

/** The calls, recorded rather than made. */
const STEPS: RemovalSteps = {
  readIdentities: () => Promise.resolve({ [SPACE_ID]: { space: MINTED_SPACE, containers: {} } }),
  readAccountNames: () => Promise.resolve({}),
  readSpaces: unasked,
  remember: unasked,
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
};

/**
 * The seeded garden with a second bed beside it.
 *
 * A garden of one bed is the one act `performRemoval` refuses outright, so the
 * bed this screen is opened on has to have a neighbour or nothing here reaches
 * the account at all. Nothing on the screen names it: every count under the ask
 * is about the one bed being taken out.
 */
const TWO_BEDS: SeasonHandle['season'] = (() => {
  const season = seasonOf([]);
  return {
    ...season,
    spaces: [
      season.spaces[0],
      gardenSpaceOf({
        id: 'front-bed',
        name: 'Front bed',
        containers: [{ id: 'front-trough', label: 'one trough' }],
      }),
    ],
  };
})();

/** A season handle over that garden, recording what it was asked to drop. */
function handle(): SeasonHandle {
  const refused = (): never => {
    throw new Error('This screen writes nothing but a removal.');
  };
  return {
    season: TWO_BEDS,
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

/**
 * Presses one of the two controls by the words on it.
 *
 * By role rather than by text, because the words on the act control are also the
 * words the field asks to be typed: the label over that field draws the phrase
 * on a line of its own, so from the moment the step is up the same sentence is
 * on the glass twice and only one of the two is a control.
 */
async function press(label: string): Promise<void> {
  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: label }));
}

/** What the account's own field is called, which is how it is found. */
const TYPED = typedNameFor('account');

/**
 * Every row the account's own block can count.
 *
 * A row that would read nought is not drawn at all, so which of the three a
 * garden really has is the garden's answer rather than this file's; the case
 * below reads them off the confirmation instead of asserting a set.
 */
const COUNTED_ROWS = [ROW_NAME.spaces, ROW_NAME.plants, ROW_NAME.entries] as const;

/**
 * Raises the step that takes the typed name, the way a gardener does.
 *
 * The captain's playtest of 5 September 2026 made the field a step of the act
 * rather than a row of the screen, so every account case presses the act once to
 * reach the field and once more to run it.
 *
 * @returns Nothing. The tree is read off `screen`.
 */
async function raiseTheTypingStep(): Promise<void> {
  await press(WORDS_BY_KIND.account.act);
}

/** Whatever is drawn inside that step. */
function typingStep(): ReturnType<typeof within> {
  return within(screen.getByTestId(TYPING_STEP_ID));
}

/**
 * The account's own field, which that caller always has.
 *
 * @returns What is asked for.
 */
function typedName(): TypedName {
  if (TYPED === null) throw new Error('The account asks for a typed name.');
  return TYPED;
}

/** A phone's own glass, as a frame for the step to be laid out in. */
const PHONE_WIDTH = 360;
const PHONE_HEIGHT = 800;

/** Where the top of the keyboard lands, which is what it covers from. */
const KEYBOARD_TOP = 540;

/** What the keyboard therefore covers, which is what the step has to give up. */
const KEYBOARD_COVERS = PHONE_HEIGHT - KEYBOARD_TOP;

/**
 * Lays the step out, so there is a frame for the keyboard to be measured against.
 *
 * `KeyboardAvoidingView` reads its own frame off a layout and answers nought
 * until it has one, so a step that was never laid out cannot be shown lifting.
 *
 * @returns Nothing.
 */
async function layOutTheStep(): Promise<void> {
  await act(async () => {
    void fireEvent(screen.getByTestId(TYPING_STEP_COLUMN_ID), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: PHONE_WIDTH, height: PHONE_HEIGHT } },
      persist: () => undefined,
    });
    await Promise.resolve();
    await Promise.resolve();
  });
}

/**
 * Says the keyboard came up, in the words the phone says it in.
 *
 * `keyboardDidShow` and `keyboardDidHide` are what React Native subscribes to on
 * Android, which is the platform this suite runs on; on iOS it subscribes to
 * `keyboardWillShow` and `keyboardWillHide` and reads the same frame through the
 * same `_relativeKeyboardHeight`, so what differs there is when the lift starts
 * rather than what it comes to.
 *
 * @param name - Which of the two the phone said.
 * @returns Nothing.
 */
async function theKeyboard(name: 'keyboardDidShow' | 'keyboardDidHide'): Promise<void> {
  await act(async () => {
    DeviceEventEmitter.emit(name, {
      duration: 0,
      easing: 'keyboard',
      endCoordinates: {
        height: KEYBOARD_COVERS,
        screenX: 0,
        screenY: name === 'keyboardDidShow' ? KEYBOARD_TOP : PHONE_HEIGHT,
        width: PHONE_WIDTH,
      },
    });
    await Promise.resolve();
    await Promise.resolve();
  });
}

/**
 * The phone's own back gesture, as the step answers it.
 *
 * Read off the rendered tree rather than driven through the platform, because
 * that gesture reaches React Native's modal as `onRequestClose` and nothing
 * under this runner raises one; what is asserted is what the step really gave
 * the modal, which is the only thing an Android back press can reach while a
 * dialog holds the window.
 *
 * @returns Whatever the step gave the modal to answer it with.
 */
function theBackGesture(): () => void {
  return screen.getByTestId(TYPING_STEP_ID).props['onRequestClose'] as () => void;
}

/** What the step is holding clear of the keyboard, in pixels. */
function whatTheStepGaveUp(): number {
  const style = StyleSheet.flatten(screen.getByTestId(TYPING_STEP_COLUMN_ID).props['style']) as {
    readonly paddingBottom?: number;
  };
  return style.paddingBottom ?? 0;
}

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
    expect(told).toStrictEqual([`space ${MINTED_SPACE}`]);
    expect(dropped).toStrictEqual(['space']);
    expect(closed).toBe(true);
  });

  it('takes the account and the sign-in, then ends the session and lets this handset go', async () => {
    await confirming({ kind: 'account' });
    await raiseTheTypingStep();
    await typeTheWords();

    await press(WORDS_BY_KIND.account.act);

    // Three calls in one order, and the order is what makes each of them safe.
    // The last of them is the whole departure, which ends the session and lets
    // this handset go behind its own rule; the season is not folded, because
    // there is no garden left to take a space out of.
    expect(told).toStrictEqual(['purge', 'identity', 'sign out']);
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
    await raiseTheTypingStep();
    await typeTheWords();

    await press(WORDS_BY_KIND.account.act);

    expect(told).toStrictEqual(['purge', 'identity', 'note', 'sign out']);
    expect(takeLandingNote()).toBe(SIGN_IN_STAYED);
  });

  it('finishes the act rather than holding the gardener on a screen they cannot use', async () => {
    // By then the account no longer exists, so *Keep my account* names nothing
    // and a second press would ask the engine with a session belonging to
    // nobody. There is no failure card and the screen closes.
    refuseIdentity = 'The platform kept it.';
    await confirming({ kind: 'account' });
    await raiseTheTypingStep();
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
    await user.press(screen.getByRole('button', { name: WORDS_BY_KIND.account.act }));
    await user.type(screen.getByLabelText(TYPED.label), TYPED.phrase);
    await user.press(screen.getByRole('button', { name: WORDS_BY_KIND.account.act }));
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
    await raiseTheTypingStep();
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
  it('draws no field until the act is pressed, and then draws it in a step of its own', async () => {
    // The captain's playtest of 5 September 2026: "Instead let it be a modal
    // that pops up when they click delete my account." So the field is not on
    // the screen the row opens, and pressing the act is what raises it.
    await confirming({ kind: 'account' });
    expect(screen.queryByLabelText(typedName().label)).toBeNull();
    expect(screen.queryByTestId(TYPING_STEP_ID)).toBeNull();

    await raiseTheTypingStep();

    expect(typingStep().getByLabelText(typedName().label)).toBeTruthy();
    expect(typingStep().getByText(typedName().label)).toBeTruthy();
  });

  it('marks the words to type out of the sentence asking for them, in ink and not weight', async () => {
    // The captain's other finding of the same day: the words "blend in with the
    // background in dark mode". The whole sentence is still the field's name, and
    // the phrase inside it is a run of its own so it can be inked apart from the
    // words around it. Ink and never weight is the captain's own decision of
    // 24 August 2026 about the figures table, said about a sentence rather than
    // about a row: the scale publishes no semibold body step to reach for.
    await confirming({ kind: 'account' });
    await raiseTheTypingStep();

    const label = typingStep().getByText(typedName().label);
    const phrase = within(label).getByText(typedName().phrase);
    const marked = StyleSheet.flatten(phrase.props['style']) as {
      readonly color?: string;
      readonly fontSize?: number;
      readonly fontWeight?: string;
    };

    const around = StyleSheet.flatten(label.props['style']) as { readonly color?: string };

    expect(around.color).toBe(color('text.secondary', 'light'));
    expect(marked.color).toBe(color('text.primary', 'light'));
    // The whole of what the run carries. A weight or a step here would be the
    // second hierarchy the system does not publish.
    expect(marked.fontWeight).toBeUndefined();
    expect(marked.fontSize).toBeUndefined();
  });

  it.each([
    ['a garden space', { kind: 'space', spaceId: SPACE_ID }],
    ['a container', { kind: 'container', spaceId: SPACE_ID, containerId: 'back-raised-bed' }],
    ['a plant', { kind: 'planting', spaceId: SPACE_ID, plantingId: 'planting-basil' }],
  ] as const)('raises no step on %s, and leaves its act live', async (_name, removal) => {
    await confirming(removal);

    expect(screen.queryByLabelText(typedName().label)).toBeNull();
    expect(screen.queryByTestId(TYPING_STEP_ID)).toBeNull();
    // The other half of the same claim: a caller with no field is not one whose
    // act is shut for want of an answer nobody can give.
    expect(screen.getByRole('button', { name: WORDS_BY_KIND[removal.kind].act })).toBeEnabled();
  });

  it('holds the act shut until the words match, and takes nothing while it is shut', async () => {
    await confirming({ kind: 'account' });
    await raiseTheTypingStep();

    // Drawn shut, which is what a gardener reads.
    expect(typingStep().getByRole('button', { name: WORDS_BY_KIND.account.act })).toBeDisabled();

    // And refused, which is what makes it a property of the removal rather than
    // of the control: pressing it with the field empty says nothing to the
    // account and leaves the step exactly where it was.
    await press(WORDS_BY_KIND.account.act);
    expect(told).toStrictEqual([]);
    expect(closed).toBe(false);
    expect(screen.getByTestId(TYPING_STEP_ID)).toBeTruthy();
  });

  it('will not take a partial answer, however close it is', async () => {
    await confirming({ kind: 'account' });
    await raiseTheTypingStep();

    await typeIntoTheField('Delete my');

    expect(typingStep().getByRole('button', { name: WORDS_BY_KIND.account.act })).toBeDisabled();
    await press(WORDS_BY_KIND.account.act);
    expect(told).toStrictEqual([]);
  });

  it('opens the act once the words are there', async () => {
    await confirming({ kind: 'account' });
    await raiseTheTypingStep();

    await typeTheWords();

    expect(typingStep().getByRole('button', { name: WORDS_BY_KIND.account.act })).toBeEnabled();
    await press(WORDS_BY_KIND.account.act);
    expect(told).toStrictEqual(['purge', 'identity', 'sign out']);
  });

  it('forgives the capital a phone keyboard puts there by itself', async () => {
    // The captain named this one: failing a gardener for what the keyboard did
    // is a trap rather than a safeguard.
    await confirming({ kind: 'account' });
    await raiseTheTypingStep();

    await typeIntoTheField('DELETE MY ACCOUNT ');

    expect(typingStep().getByRole('button', { name: WORDS_BY_KIND.account.act })).toBeEnabled();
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

describe('the step that takes the typed name', () => {
  it('offers one way out and no other, so nothing dismisses it by accident', async () => {
    // `component-naming.html` refuses a sheet for a screen carrying a field: "a
    // scrim over a half-typed name is not a way out, it is a way to lose it."
    // This step draws no scrim at all, so what is on it is the whole of what can
    // end it, and that is the act and the way back.
    await confirming({ kind: 'account' });
    await raiseTheTypingStep();

    expect(typingStep().getAllByRole('button')).toHaveLength(2);
    expect(typingStep().getByRole('button', { name: WORDS_BY_KIND.account.act })).toBeTruthy();
    expect(typingStep().getByRole('button', { name: WORDS_BY_KIND.account.wayBack })).toBeTruthy();
  });

  it('leaves one act control and one way back on the glass, never two', async () => {
    // The step carries the pair while it is up and the screen behind it gives
    // them up, so a screen reader walks one pair and a gardener reads one.
    await confirming({ kind: 'account' });
    await raiseTheTypingStep();

    expect(screen.getAllByRole('button', { name: WORDS_BY_KIND.account.act })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: WORDS_BY_KIND.account.wayBack })).toHaveLength(1);
  });

  it('says what the act costs on it, so the press that cannot be undone is made over it', async () => {
    // The step is where the account really goes, so the block naming what goes
    // with it comes along: the same counted rows and the same closing sentence
    // the confirmation draws, rather than a second, shorter account of the same
    // garden.
    await confirming({ kind: 'account' });
    const counted = COUNTED_ROWS.filter((name) => screen.queryByText(name) !== null);
    expect(counted.length).toBeGreaterThan(0);

    await raiseTheTypingStep();

    const step = typingStep();
    for (const name of counted) {
      expect(step.getByText(name)).toBeTruthy();
    }
    // And the half of the block that is not a count, which is the sentence
    // saying there is no way to undo it and no way to get any of it back.
    expect(step.getByText(ACCOUNT_CLOSING)).toBeTruthy();
  });

  it("closes the step alone on the phone's own back gesture, and keeps the half-typed name", async () => {
    // React Native routes the Android back button on a modal to
    // `onRequestClose`, so this is that gesture rather than a stand-in for it.
    // The step exists because "a scrim over a half-typed name is not a way out,
    // it is a way to lose it", and an edge swipe is at least as easy to make by
    // accident as a scrim tap, so it costs the step and never the words.
    await confirming({ kind: 'account' });
    await raiseTheTypingStep();
    await typeIntoTheField('Delete my');

    await act(async () => {
      theBackGesture()();
      await Promise.resolve();
    });

    // The step has gone, the confirmation behind it is back with its own pair of
    // answers, and the flow was not left.
    expect(screen.queryByTestId(TYPING_STEP_ID)).toBeNull();
    expect(screen.getByRole('button', { name: WORDS_BY_KIND.account.act })).toBeTruthy();
    expect(screen.getByRole('button', { name: WORDS_BY_KIND.account.wayBack })).toBeTruthy();
    expect(told).toStrictEqual([]);
    expect(closed).toBe(false);

    // And the words are still there, so a gardener who swiped by accident types
    // nothing again.
    await raiseTheTypingStep();
    expect(typingStep().getByLabelText(typedName().label).props['value']).toBe('Delete my');
  });

  it('leaves the flow only by the control that says so', async () => {
    // The gesture is one step back and the labelled way back is the way out, so
    // the two are told apart by what each of them does rather than by their
    // words.
    await confirming({ kind: 'account' });
    await raiseTheTypingStep();

    await press(WORDS_BY_KIND.account.wayBack);

    expect(told).toStrictEqual([]);
    expect(closed).toBe(true);
  });

  it('refuses that gesture while the write is in the air', async () => {
    // The one control in the product where a press mid-act would be answering a
    // question that has already been sent, said about the gesture as well: the
    // step stays exactly where it is rather than giving the ask back behind an
    // act that has already gone.
    await confirming(
      { kind: 'account' },
      { ...STEPS, purgeAccount: () => new Promise(() => undefined) },
    );
    await raiseTheTypingStep();
    await typeTheWords();
    await press(WORDS_BY_KIND.account.act);

    await act(async () => {
      theBackGesture()();
      await Promise.resolve();
    });

    expect(screen.getByTestId(TYPING_STEP_ID)).toBeTruthy();
    expect(closed).toBe(false);
  });

  it('holds the controls clear of the keyboard, and gives the room back after it', async () => {
    // The captain's finding was that the keyboard covered the field. The step
    // answers it twice over: the question and the field are at the top of it, so
    // a keyboard can never reach them, and the column gives up exactly what the
    // keyboard covers, so the controls under them stay on the glass rather than
    // going behind it.
    await confirming({ kind: 'account' });
    await raiseTheTypingStep();
    await layOutTheStep();
    expect(whatTheStepGaveUp()).toBe(0);

    await theKeyboard('keyboardDidShow');

    expect(whatTheStepGaveUp()).toBe(KEYBOARD_COVERS);

    await theKeyboard('keyboardDidHide');

    expect(whatTheStepGaveUp()).toBe(0);
  });

  it('keeps the field and both controls on the step while the keyboard is up', async () => {
    await confirming({ kind: 'account' });
    await raiseTheTypingStep();
    await layOutTheStep();

    await theKeyboard('keyboardDidShow');

    expect(typingStep().getByLabelText(typedName().label)).toBeTruthy();
    expect(typingStep().getByRole('button', { name: WORDS_BY_KIND.account.act })).toBeTruthy();
    expect(typingStep().getByRole('button', { name: WORDS_BY_KIND.account.wayBack })).toBeTruthy();

    await theKeyboard('keyboardDidHide');
  });

  it('says what could not be done on the step, over the control that is the retry', async () => {
    refuse = 'permission denied';
    await confirming({ kind: 'account' });
    await raiseTheTypingStep();
    await typeTheWords();

    await press(WORDS_BY_KIND.account.act);

    expect(typingStep().getByTestId(FAILURE_CARD_ID)).toBeTruthy();
    expect(closed).toBe(false);
    // And the words stay in the field, because retyping an account deletion to
    // retry would be the product punishing a gardener for being out of signal.
    expect(typingStep().getByRole('button', { name: WORDS_BY_KIND.account.act })).toBeEnabled();
  });
});
