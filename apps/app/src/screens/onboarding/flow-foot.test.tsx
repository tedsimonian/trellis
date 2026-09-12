import { act, render, screen } from '@testing-library/react-native';
import { color, type ColorScheme } from '@trellis/design-tokens';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { nowhereToPutHeading, nowhereToPutSomeLine } from '../../garden/copy';
import { lingerFor } from '../../message/dismiss';
import { holdEveryAnimation, type HeldAnimation } from '../../motion.test-helper';
import {
  COULD_NOT_FINISH,
  COULD_NOT_PLANT_THAT,
  COULD_NOT_PLANT_YOUR_GARDEN,
  PLANTING_YOUR_GARDEN,
  plantLabel,
} from '../../onboarding/copy';
import type { Phase } from '../../onboarding/use-onboarding';
import { ThemeProvider } from '../../theme';
import { drawn, styleOf } from '../../ui/drawn.test-helper';
import { MESSAGE_SHELL_ID } from '../../ui/message';
import { FlowFoot } from './flow-foot';

/**
 * The control that ends onboarding, read off the rendered tree.
 *
 * `ending.test.ts` proves the decision and this proves the drawing, because the
 * defect the captain reported on 14 August 2026 was entirely on this side of the
 * line: the flow had been setting a failed phase for weeks and no screen read
 * it, so the whole visible consequence of a failure was a button that did
 * nothing. A table that is right and a component that ignores it is the same
 * shape as the have-or-need mark on 2026-08-10, and it is the shape a pure test
 * cannot catch.
 *
 * Two claims, and both are the design system's own: a control mid-act draws its
 * working state and is never greyed out, and a failure the app has to say sits
 * above the control that failed rather than under it.
 *
 * The third is the same kind of thing said about the message surface that landed
 * on 11 September 2026, and it is here for the same reason the first two are:
 * `ending.test.ts` proves which kind of card the ending asks for and only a
 * rendered tree can say whether the card the gardener is looking at goes away.
 */

/** The palette. Nothing here depends on which one is drawn. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** The theme, stated rather than resolved, so no sensor and no storage is read. */
vi.mock('../../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** One crop ticked, which is all the control's label counts. */
const PICKS = 1;

/**
 * Draws the foot in one phase.
 *
 * The state is stated rather than driven, for the reason `crops.test.tsx`
 * states: what is under test is what one state draws, and building a whole flow
 * would drag the device location, the geocoder and the archive into a file that
 * presses none of them.
 *
 * @param phase - Where the flow stands.
 */
async function foot(phase: Phase): Promise<void> {
  await render(
    <ThemeProvider>
      <FlowFoot onFinish={() => undefined} state={{ kind: 'first-garden', picks: PICKS, phase }} />
    </ThemeProvider>,
  );
}

describe('while the garden is being planted', () => {
  it('says so on the control, and announces it', async () => {
    await foot({ kind: 'working' });

    const control = drawn(screen.getByRole('button'), 'ending control');
    expect(screen.getByText(PLANTING_YOUR_GARDEN)).toBeTruthy();
    expect(control.props['accessibilityState']).toMatchObject({ busy: true });
  });

  it('steps along its own ink ramp rather than taking the shut fill', async () => {
    await foot({ kind: 'working' });
    const fill = styleOf(drawn(screen.getByRole('button'), 'ending control'))['backgroundColor'];

    // `component-sign-out.html`'s own rule: an ink fill mid-act steps one place
    // along its ramp. What it must never take is `bg.sunken` under
    // `text.disabled`, which is what a shut control draws and what this control
    // drew until 2026-08-12, at a measured 1.59:1.
    expect(fill).toBe(color('action.primaryFillPressed', palette.scheme));
    expect(fill).not.toBe(color('bg.sunken', palette.scheme));
  });
});

describe('when the garden could not be planted', () => {
  it('says what did not happen and why, above the control that failed', async () => {
    await foot({ kind: 'failed', message: COULD_NOT_FINISH });

    expect(screen.getByText(COULD_NOT_PLANT_YOUR_GARDEN)).toBeTruthy();
    expect(screen.getByText(COULD_NOT_FINISH)).toBeTruthy();
  });

  it('leaves the control pressable, because it is the retry the card offers', async () => {
    await foot({ kind: 'failed', message: COULD_NOT_FINISH });

    const control = drawn(screen.getByRole('button'), 'ending control');
    expect(screen.getByText(plantLabel(PICKS))).toBeTruthy();
    expect(control.props['accessibilityState']).toMatchObject({ busy: false, disabled: false });
  });
});

describe('while nothing has gone wrong', () => {
  it('draws no card at all', async () => {
    await foot({ kind: 'asking' });

    expect(screen.queryByText(COULD_NOT_PLANT_YOUR_GARDEN)).toBeNull();
  });
});

/**
 * The two cards the foot draws, once one of them can take itself away.
 *
 * A message stands for its own time and is then gone for good, which is right
 * for the press that did not work and wrong for the bed's own sentence: that one
 * is derived from the ticks rather than held anywhere, so a card that left would
 * leave a shut control, or a count shorter than the gardener's own ticks, with
 * nothing on the screen saying why and nothing that could ever say it again.
 *
 * Nothing is stubbed between the foot and the card. The time is the real one
 * `lingerFor` states and the departure is the real animation, held so this can
 * decide when it ends.
 */
describe('once a message would have had its whole time', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    // `holdEveryAnimation` spies on `Animated.timing` and is undone here.
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  /** The one tick this bed has nowhere to put, in the gardener's own words. */
  const CANNOT_PLACE: readonly string[] = ['cantaloupe'];

  /** Two ticks, so one of them still has somewhere to go and the rest is planted. */
  const TICKS = 2;

  /** What the bed says about that tick, derived exactly as the foot derives it. */
  const BED_HEADING = nowhereToPutHeading(CANNOT_PLACE.length);
  const BED_SENTENCE = nowhereToPutSomeLine(CANNOT_PLACE);

  /**
   * Draws the foot of the one flow that can be handed a tick the bed cannot hold.
   *
   * @param phase - Where the flow stands.
   * @param onFailureGone - What the flow drops once a message has left.
   */
  async function planting(
    phase: Phase,
    onFailureGone: () => void = () => undefined,
  ): Promise<void> {
    await render(
      <ThemeProvider>
        <FlowFoot
          onFailureGone={onFailureGone}
          onFinish={() => undefined}
          state={{
            kind: 'a-plant-here',
            picks: TICKS,
            cannotPlace: CANNOT_PLACE,
            phase,
          }}
        />
      </ThemeProvider>,
    );
  }

  /**
   * Lets the whole of a message's own time pass, and then lets it leave.
   *
   * Every held animation is finished rather than the two a leaving message
   * starts, because a card that never began to leave has started none and the
   * honest report of that is the words still being on the screen afterwards.
   *
   * @param held - Every animation started so far.
   * @param heading - The heading the time is counted from.
   * @param sentence - The sentence under it, which is the other half of that time.
   */
  async function letTheWholeTimePass(
    held: readonly HeldAnimation[],
    heading: string,
    sentence: string,
  ): Promise<void> {
    await act(async () => {
      vi.advanceTimersByTime(lingerFor(heading, sentence));
      await Promise.resolve();
    });
    await act(async () => {
      for (const part of held) part.finish();
      await Promise.resolve();
    });
  }

  it('leaves the bed standing, because nothing on the screen would say it again', async () => {
    const held = holdEveryAnimation();
    await planting({ kind: 'asking' });
    expect(screen.getByText(BED_HEADING)).toBeTruthy();

    await letTheWholeTimePass(held, BED_HEADING, BED_SENTENCE);

    expect(screen.getByText(BED_HEADING)).toBeTruthy();
    expect(screen.getByText(BED_SENTENCE)).toBeTruthy();
    // And no finger can take it either, which is the other way out of a message
    // and the one a passing clock says nothing about.
    expect(screen.queryByTestId(MESSAGE_SHELL_ID)).toBeNull();
  });

  it('lets the press that did not work go, and says so to the flow holding it', async () => {
    const held = holdEveryAnimation();
    const gone = vi.fn();
    await planting({ kind: 'failed', message: COULD_NOT_FINISH }, gone);

    // The press outranks the bed while it stands, so this is the failure's own
    // card rather than the bed's.
    expect(screen.getByText(COULD_NOT_PLANT_THAT)).toBeTruthy();

    await letTheWholeTimePass(held, COULD_NOT_PLANT_THAT, COULD_NOT_FINISH);

    expect(screen.queryByText(COULD_NOT_PLANT_THAT)).toBeNull();
    // Reported rather than merely drawn away: the flow holds the failed phase,
    // and a phase left standing after the words had gone would suppress the
    // bed's own sentence with nothing on the screen to explain the shut control.
    expect(gone).toHaveBeenCalledTimes(1);
  });
});
