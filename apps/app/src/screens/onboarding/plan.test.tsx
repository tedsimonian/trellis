import { render, screen, userEvent, within } from '@testing-library/react-native';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  WEEKLY_TIME_BUDGET_VALUES,
  timeInvestmentForBand,
  type WeeklyTimeBudget,
} from '@trellis/domain';
import { describe, expect, it, vi, type Mock } from 'vitest';

import { NO_ANSWERS, TIME_BUDGET_OPENS_AT } from '../../onboarding/answers';
import { CLOSE_AND_KEEP_THE_TIME, NEXT, TIME_BUDGET_ANSWER } from '../../onboarding/copy';
import { firstCursor } from '../../onboarding/flow';
import type { OnboardingHandle } from '../../onboarding/use-onboarding';
import { ThemeProvider } from '../../theme';
import { SHEET_SURFACE_ID } from '../../ui/sheet';
import { TimeFoot, TimeScreen } from './plan';

/**
 * The weekly question as it is drawn, which is a row and a list behind it.
 *
 * The bands were a stack of choice controls until 5 September 2026 and the
 * captain's playtest asked for a drop-down, so what earns a drawn test here is
 * the pair of claims a control-per-band never had to make: that the screen
 * states one answer rather than none while the list is shut, and that leaving
 * the step without ever opening the list still records a band.
 *
 * **Nothing here counts the bands.** Every claim is made against
 * `WEEKLY_TIME_BUDGET_VALUES`, so a band added to the catalogue is drawn,
 * ordered and pressed by this file with nothing in it to change.
 */

/** The theme, stated rather than resolved, so no sensor and no storage is read. */
vi.mock('../../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

/**
 * The lowest band and the highest one, off the vocabulary rather than named.
 *
 * The catalogue is ordered low to high, so the lowest is where an unanswered
 * question falls and the highest is the one answer that can never be mistaken
 * for it.
 */
const LOWEST = WEEKLY_TIME_BUDGET_VALUES[0];
// `at` reads back as possibly absent, because the catalogue is a tuple and
// this index is arithmetic rather than a literal. A vocabulary always has a
// last value, and where it holds one that value is the first, so falling to
// `LOWEST` is the same band rather than a stand-in for a missing one.
const HIGHEST = WEEKLY_TIME_BUDGET_VALUES.at(-1) ?? LOWEST;

/**
 * What the flow was told, in the order it was told.
 *
 * Each is typed off the handle's own signature rather than left bare, so a case
 * asserting what `answer` was called with is held to what the flow really takes.
 */
interface Acts {
  readonly answer: Mock<OnboardingHandle['answer']>;
  readonly choose: Mock<OnboardingHandle['choose']>;
}

/**
 * A flow standing on the weekly question, with whatever band has been answered
 * so far.
 *
 * A band at the call sites rather than a week written out in three parts,
 * because every claim in this file is made about a band this sheet offers; the
 * crossing to the week the flow really holds is made once here, which is what
 * the screen itself reads back through `bandOfInvestment`.
 *
 * @param timeBudget - The band already answered, or null where nobody has.
 * @param acts - What recording and moving on each do.
 * @returns The handle, with every other act recorded and none of them pressed.
 */
function flowOnTheWeeklyQuestion(
  timeBudget: WeeklyTimeBudget | null,
  acts: Acts,
): OnboardingHandle {
  return {
    state: {
      kind: 'first-garden',
      cursor: firstCursor('first-garden'),
      answers: { ...NO_ANSWERS, timeInvestment: timeInvestmentForBand(timeBudget) },
      phase: { kind: 'asking' },
      matches: [],
      town: '',
    },
    catalogue: [],
    room: { containers: null, plantings: null },
    hasWayBack: true,
    back: vi.fn(),
    answer: acts.answer,
    choose: acts.choose,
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

/**
 * Draws the step, stage and foot together, which is how the frame draws it.
 *
 * @param timeBudget - The band already answered, or null where nobody has.
 * @returns What the flow was told.
 */
async function draw(timeBudget: WeeklyTimeBudget | null = null): Promise<Acts> {
  const acts: Acts = {
    answer: vi.fn<OnboardingHandle['answer']>(),
    choose: vi.fn<OnboardingHandle['choose']>(),
  };
  const flow = flowOnTheWeeklyQuestion(timeBudget, acts);
  await render(
    <ThemeProvider>
      <TimeScreen flow={flow} />
      <TimeFoot flow={flow} />
    </ThemeProvider>,
  );
  return acts;
}

/**
 * The list of bands, once it has been opened.
 *
 * The row on the step and the row for the same band inside the sheet carry the
 * same name, because the row states the answer and the question is the heading
 * over it. So every claim about the list is made inside the sheet's own box.
 *
 * @returns Queries scoped to the sheet.
 */
function list(): ReturnType<typeof within> {
  return within(screen.getByTestId(SHEET_SURFACE_ID));
}

/**
 * Opens the list from the row that states the band the step is standing on.
 *
 * @param standing - The band the row states.
 */
async function openTheList(standing: WeeklyTimeBudget): Promise<void> {
  await userEvent.press(screen.getByRole('button', { name: TIME_BUDGET_ANSWER[standing] }));
}

describe('the band an unanswered weekly question stands on', () => {
  it('is the lowest one, stated on the row before anybody has answered', async () => {
    await draw(null);

    // The catalogue is ordered "low to high, because an unanswered question
    // falls to the lowest band", and `Next` commits exactly what the row states,
    // so a row stating nothing would be one screen stating two answers.
    expect(TIME_BUDGET_OPENS_AT).toBe(LOWEST);
    expect(screen.getByRole('button', { name: TIME_BUDGET_ANSWER[LOWEST] })).toBeTruthy();
  });

  it('is what pressing on records, where the list was never opened at all', async () => {
    const acts = await draw(null);

    await userEvent.press(screen.getByRole('button', { name: NEXT }));

    // `timeInvestment` is in `ALWAYS_ASKED`, so a step left with nothing recorded
    // would leave the flow unable to finish at all.
    expect(acts.choose).toHaveBeenCalledWith({
      timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND[LOWEST],
    });
  });

  it('is marked inside the list, so the list opens on it as well', async () => {
    await draw(null);
    await openTheList(LOWEST);

    for (const band of WEEKLY_TIME_BUDGET_VALUES) {
      const row = list().getByRole('button', { name: TIME_BUDGET_ANSWER[band] });
      expect(row.props['accessibilityState']).toMatchObject({ selected: band === LOWEST });
    }
  });
});

describe('the list behind the row', () => {
  it('is not drawn until it is asked for', async () => {
    await draw(null);

    expect(screen.queryByTestId(SHEET_SURFACE_ID)).toBeNull();
    for (const band of WEEKLY_TIME_BUDGET_VALUES) {
      if (band === LOWEST) continue;
      expect(screen.queryByRole('button', { name: TIME_BUDGET_ANSWER[band] })).toBeNull();
    }
  });

  it('holds every band the catalogue declares, in the order it declares them', async () => {
    await draw(null);
    await openTheList(LOWEST);

    const drawn = list()
      .getAllByRole('button')
      .map((row) => row.props['accessibilityLabel'] as string);
    expect(drawn).toStrictEqual(WEEKLY_TIME_BUDGET_VALUES.map((band) => TIME_BUDGET_ANSWER[band]));
  });

  it('records the band without moving the flow on, because a sheet is not a way forward', async () => {
    const acts = await draw(null);
    await openTheList(LOWEST);

    await userEvent.press(list().getByRole('button', { name: TIME_BUDGET_ANSWER[HIGHEST] }));

    expect(acts.answer).toHaveBeenCalledWith({
      timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND[HIGHEST],
    });
    expect(acts.choose).not.toHaveBeenCalled();
    expect(screen.queryByTestId(SHEET_SURFACE_ID)).toBeNull();
  });

  it('changes nothing where it is left by its scrim', async () => {
    const acts = await draw(null);
    await openTheList(LOWEST);

    await userEvent.press(screen.getByLabelText(CLOSE_AND_KEEP_THE_TIME));

    expect(acts.answer).not.toHaveBeenCalled();
    expect(acts.choose).not.toHaveBeenCalled();
    expect(screen.queryByTestId(SHEET_SURFACE_ID)).toBeNull();
  });
});

describe('a band that has been answered', () => {
  it('is what the row states and what pressing on commits', async () => {
    const acts = await draw(HIGHEST);

    expect(screen.getByRole('button', { name: TIME_BUDGET_ANSWER[HIGHEST] })).toBeTruthy();

    await userEvent.press(screen.getByRole('button', { name: NEXT }));

    expect(acts.choose).toHaveBeenCalledWith({
      timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND[HIGHEST],
    });
  });
});
