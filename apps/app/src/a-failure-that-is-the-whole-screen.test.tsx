import { act, render, screen } from '@testing-library/react-native';
import type { ColorScheme } from '@trellis/design-tokens';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BACK, TAB_LABELS } from './day/copy';
import { statementForReadFailure } from './garden/read-failure';
import { statementForMissing } from './missing-answer';
import { NO_ANSWERS } from './onboarding/answers';
import {
  NO_PLACE_HEADING,
  NO_PLACE_SENTENCE,
  NO_RECORD_FOR_THAT_CROP_HEADING,
  NO_RECORD_FOR_THAT_CROP_SENTENCE,
} from './onboarding/copy';
import { firstCursor } from './onboarding/flow';
import type { OnboardingHandle } from './onboarding/use-onboarding';
import { GardenOutOfReachScreen } from './screens/garden-out-of-reach-screen';
import { MissingAnswerScreen } from './screens/missing-answer-screen';
import { FoundScreen } from './screens/onboarding/place';
import { RouteScreen } from './screens/onboarding/route';
import { ThemeProvider } from './theme';
import { MESSAGE_SHELL_ID } from './ui/message';

/**
 * A failure that is the whole of what a screen has to say cannot be pushed off
 * it.
 *
 * A message goes under a finger now, which is what the captain asked for on 11
 * September 2026, and that is exactly what a screen whose only content is the
 * failure must not do: pushing it away leaves a bar, a progress strip or a bare
 * canvas with nothing under them, which is the blank page `missing-answer.ts`
 * was written to end and the one `ui/onboarding.tsx` says its own card exists to
 * prevent.
 *
 * **This guards the class and not a screen.** `StandingFailure` and
 * `FailureCard` are two names for one drawing and the only difference between
 * them is whether the shell that lets go of a message is wrapped around it, so
 * which one a screen body reached for is invisible on the screen and stays
 * invisible until somebody pushes it. Three of the four screen bodies in this
 * product were moved to the standing card on 11 September 2026 and the fourth
 * was not, and nothing failed: the missed one carries an action, so it never
 * leaves on its own and every test of the duration passed over it. So the claim
 * here is made about the set rather than about any member of it, and it is made
 * the way a gardener makes it, which is by dragging a finger across the screen
 * and finding the words still there.
 *
 * The set is every screen body whose whole content is a ruled failure: the
 * pushed screen with nothing to draw, the garden that could not be read, and the
 * steps of setting up that cannot ask what they were opened to ask.
 * `ui/onboarding.tsx`'s own card is the whole of three of those steps, which are
 * the place that was never found, the narrowing that has nothing to narrow, and
 * the crop no curated record answers to; two of the three are drawn here,
 * because all three draw the one component and what is under test is the
 * component's shell rather than the branch that reached it.
 *
 * Nothing is stubbed between the screen and the shell. The finger is the same
 * record a phone hands `PanResponder`, so the gesture under test is the real one
 * and not a prop read off the tree, and the departure is the real animation,
 * which this runner finishes the moment it starts.
 */

/** The palette every screen here is drawn in. Nothing under test depends on which. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is device storage and the light sensor, and both are proved
 * elsewhere. Replacing it is what lets this file draw a screen at all.
 */
vi.mock('./use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** How far a finger travels before anything on this phone reads it as a drag at all. */
const CLAIM_TRAVEL = 12;

/** Far enough that anything willing to be pushed away has been pushed away. */
const PUSHED_RIGHT_ACROSS = 300;

afterEach(() => {
  vi.restoreAllMocks();
});

/**
 * One finger, where it was and where it is now.
 *
 * `PanResponder` works out the travel itself, out of the touch history the
 * responder system hands it, so a test cannot simply state a distance: it has to
 * hand over the same record a phone would. This is that record for one finger on
 * the glass.
 *
 * @param from - Where the finger was, across the screen.
 * @param to - Where it is now.
 * @param at - Which moment this is, which has to rise with every event or the
 *        responder reads the second one as a repeat of the first and drops it.
 * @returns The event a phone would dispatch.
 */
function fingerMoved(from: number, to: number, at: number): unknown {
  const touch = {
    touchActive: true,
    startPageX: 0,
    startPageY: 0,
    startTimeStamp: 0,
    currentPageX: to,
    currentPageY: 0,
    currentTimeStamp: at,
    previousPageX: from,
    previousPageY: 0,
    previousTimeStamp: at - 1,
  };
  return {
    nativeEvent: { touches: [touch] },
    touchHistory: {
      touchBank: [touch],
      numberActiveTouches: 1,
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: at,
    },
  };
}

/**
 * Drags a finger right across whatever on this screen is willing to be pushed.
 *
 * A screen carrying nothing that takes a finger is left exactly as it was, which
 * is the answer a standing failure gives and is what makes the assertion after
 * it one sentence rather than two: the words are still there either because
 * nothing claimed the finger or because what claimed it refused to go.
 *
 * The order is the responder system's own: the capture pass accumulates the
 * travel, the claim is read off it, the grant zeroes what the claim spent, and
 * the release is judged on every move after that.
 */
async function aFingerCrossesTheScreen(): Promise<void> {
  for (const shell of screen.queryAllByTestId(MESSAGE_SHELL_ID)) {
    const props = shell.props as Record<string, ((event: unknown) => unknown) | undefined>;
    const claim = fingerMoved(0, CLAIM_TRAVEL, 1);
    const push = fingerMoved(CLAIM_TRAVEL, CLAIM_TRAVEL + PUSHED_RIGHT_ACROSS, 2);
    await act(async () => {
      props['onStartShouldSetResponderCapture']?.(fingerMoved(0, 0, 0));
      props['onMoveShouldSetResponderCapture']?.(claim);
      props['onMoveShouldSetResponder']?.(claim);
      props['onResponderGrant']?.(claim);
      props['onResponderMove']?.(push);
      props['onResponderRelease']?.(push);
      await Promise.resolve();
    });
  }
}

/**
 * A flow standing where it cannot ask what the step was opened to ask.
 *
 * It has no place and no route question, which is what puts both of the steps
 * below on their own ruled card. Every act is recorded and none is pressed: what
 * is under test is what a step draws when the answer behind it is absent, and
 * nothing here presses the one control that card carries.
 *
 * @returns The handle.
 */
function flowWithNothingToAsk(): OnboardingHandle {
  return {
    state: {
      kind: 'first-garden',
      cursor: firstCursor('first-garden'),
      answers: NO_ANSWERS,
      phase: { kind: 'asking' },
      matches: [],
      town: '',
    },
    catalogue: [],
    room: { containers: null, plantings: null },
    hasWayBack: true,
    back: vi.fn(),
    answer: vi.fn(),
    choose: vi.fn(),
    next: vi.fn(),
    useMyLocation: vi.fn(),
    typeATown: vi.fn(),
    setTown: vi.fn(),
    findTown: vi.fn(),
    takeMatch: vi.fn(),
    toggle: vi.fn(),
    grow: vi.fn(),
    routeAsked: null,
    routeEndsTheFlow: false,
    chooseRoute: vi.fn(),
    finish: vi.fn(),
  };
}

/** One screen body whose whole content is a ruled failure, and the words on it. */
interface ScreenBody {
  /** What the screen is, in the words this file describes the set in. */
  readonly what: string;
  /** Draws it the way the app draws it. */
  readonly draw: () => React.JSX.Element;
  /** The agent's own heading on it. */
  readonly heading: string;
  /** The reason under the heading. */
  readonly sentence: string;
}

/**
 * Every screen body in this product whose whole content is a ruled failure.
 *
 * Found by reading every caller of `FailureCard` and `StandingFailure` in
 * `apps/app/src` and asking of each whether the screen holds anything else at
 * all. Everything left out holds its failure over something: a control the
 * message is the reason for, a list of rows, a question, or the day itself.
 */
const SCREEN_BODIES: readonly ScreenBody[] = [
  {
    what: 'a pushed screen with nothing to draw',
    draw: () => (
      <MissingAnswerScreen
        backLabel={BACK}
        missing="space"
        onBack={() => undefined}
        title={TAB_LABELS.garden}
      />
    ),
    heading: statementForMissing('space').heading,
    sentence: statementForMissing('space').sentence,
  },
  {
    what: 'a garden that could not be read',
    draw: () => (
      <GardenOutOfReachScreen
        failure="unreachable"
        onRetry={() => undefined}
        onSignOut={() => Promise.resolve({ kind: 'signed-out', note: null })}
      />
    ),
    heading: statementForReadFailure('unreachable').heading,
    sentence: statementForReadFailure('unreachable').sentence,
  },
  {
    what: 'setting up, with no place to plan against',
    draw: () => <FoundScreen flow={flowWithNothingToAsk()} />,
    heading: NO_PLACE_HEADING,
    sentence: NO_PLACE_SENTENCE,
  },
  {
    what: 'setting up, on a crop no curated record answers to',
    draw: () => <RouteScreen flow={flowWithNothingToAsk()} />,
    heading: NO_RECORD_FOR_THAT_CROP_HEADING,
    sentence: NO_RECORD_FOR_THAT_CROP_SENTENCE,
  },
];

describe('a failure that is the whole of what a screen has to say', () => {
  for (const body of SCREEN_BODIES) {
    it(`stays on the screen when a finger crosses it: ${body.what}`, async () => {
      await render(<ThemeProvider>{body.draw()}</ThemeProvider>);

      await aFingerCrossesTheScreen();

      expect(screen.getByText(body.heading)).toBeTruthy();
      expect(screen.getByText(body.sentence)).toBeTruthy();
    });
  }
});
