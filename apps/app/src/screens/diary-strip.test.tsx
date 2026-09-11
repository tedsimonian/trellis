import { render, screen } from '@testing-library/react-native';
import { tokens } from '@trellis/design-tokens';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EdgeInsets } from 'react-native-safe-area-context';

import { addDays } from '../day/calendar';
import { type Season } from '../day/season';
import { candidateOf, METRIC, seasonOf } from '../day/season.test-helper';
import { bookChrome } from '../diary/book';
import { openMonthLabel } from '../diary/copy';
import type { DiaryHandle } from '../diary/use-diary';
import { styleOf, type Drawn } from '../ui/drawn.test-helper';

/**
 * The month strip, drawn.
 *
 * `book.ts` already holds which chips the strip has and whether each carries a
 * year, and no pure module can hold the half this covers: a table can be right
 * while the component that reads it ignores a field. That is the same argument
 * `ui/garden/container-spec-card.test.tsx` makes, and it was the live defect
 * there, so the claim that the year really reaches the screen is asserted off
 * the rendered tree.
 */

/** What the phone reserved, stated rather than measured. */
const NO_INSETS: EdgeInsets = { top: 0, right: 0, bottom: 0, left: 0 };

/**
 * The phone's own insets, stated rather than measured, for the reason the
 * account screen's own file gives: `vitest-native` replaces this module wholesale
 * and its hook answers from fixed state rather than from a provider.
 */
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: (): EdgeInsets => NO_INSETS,
}));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is device storage and the light sensor, and both are proved
 * elsewhere. Replacing it is what lets this file draw the screen at all.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

/**
 * The book's own store, which is device storage and the app's one clock.
 *
 * Every word this file reads off the screen is still `bookChrome`'s own: what is
 * stood in for is which season and which morning, not what either says.
 */
const useDiary = vi.hoisted(() => vi.fn<(units: unknown) => DiaryHandle>());
vi.mock('../diary/use-diary', () => ({ useDiary }));

const { DiaryScreen } = await import('./diary-screen');
const { ThemeProvider } = await import('../theme');

afterEach(() => {
  vi.clearAllMocks();
});

/** The day after a `YYYY-MM-DD` day, which is where an exclusive window ends. */
function nextDay(date: string): string {
  return addDays(date, 1) ?? date;
}

/** A season holding one job on each day named, released on the day it opens. */
function seasonOfDays(dates: readonly string[]): Season {
  return seasonOf(
    dates.map((date, index) => ({
      date,
      released: [
        candidateOf({
          id: `job-${String(index)}`,
          from: date,
          to: nextDay(date),
          planting: `planting-${String(index)}`,
        }),
      ],
      held: [],
    })),
  );
}

/**
 * Draws the book over a season, on a day, with the real chrome the fold builds.
 *
 * Only the store is stood in for, which is device storage and the app's own
 * clock; every word on the strip is `bookChrome`'s own.
 */
async function drawOn(season: Season, today: string): Promise<void> {
  useDiary.mockReturnValue({
    chrome: bookChrome(season, today),
    rows: [],
    notice: null,
    today,
    retry: (): void => undefined,
  });
  await render(
    <ThemeProvider>
      <DiaryScreen units={METRIC} />
    </ThemeProvider>,
  );
}

describe('the month strip', () => {
  it('draws a year under every month once it spans more than one', async () => {
    await drawOn(seasonOfDays(['2026-08-18', '2027-08-12']), '2027-08-12');
    // Two Augusts twelve months apart: the plan holds one month behind today,
    // and the months the strip reaches ahead to are all in the year the
    // gardener is standing in.
    expect(screen.getAllByText('Aug')).toHaveLength(2);
    expect(screen.getAllByText("'26")).toHaveLength(1);
    expect(screen.getAllByText("'27")).toHaveLength(3);
  });

  it('draws no year at all on a strip inside one year', async () => {
    await drawOn(seasonOfDays(['2026-07-30', '2026-08-11']), '2026-08-12');
    expect(screen.getByText('Jul')).toBeTruthy();
    expect(screen.getByText('Aug')).toBeTruthy();
    expect(screen.queryByText("'26")).toBeNull();
  });

  /**
   * The chip a strip inside one year draws, which is nearly every strip there is.
   *
   * Splitting the chip into a box and a label moved four properties off the
   * `Text` and onto a `View` around it, and the claim this branch makes is that
   * a strip with no year in it is drawn exactly as it was. The visual harness is
   * where that is settled in pixels, and it could not be run here: see the note
   * in the pull request. What is asserted instead is the half a rendered tree
   * can carry, which is that the box is the same box and that nothing is drawn
   * inside it but the month.
   */

  /** Every box property the month's own `Text` carried before the chip existed. */
  const BOX = {
    borderRadius: tokens.radius.xs,
    flexBasis: 0,
    flexGrow: 1,
    paddingVertical: tokens.space['2xs'],
  };

  /** The chip a month is drawn in, which is the parent of its label. */
  function chipOf(label: string): Drawn {
    const parent = screen.getByText(label).parent;
    if (parent === null) throw new Error(`${label} was drawn outside a chip.`);
    return parent;
  }

  it('gives the chip the same box the month itself used to carry', async () => {
    await drawOn(seasonOfDays(['2026-07-30', '2026-08-11']), '2026-08-12');
    expect(styleOf(chipOf('Jul'))).toMatchObject(BOX);
    expect(styleOf(chipOf('Aug'))).toMatchObject(BOX);
  });

  it('draws nothing under the month where there is no year', async () => {
    await drawOn(seasonOfDays(['2026-07-30', '2026-08-11']), '2026-08-12');
    // One child, which is the month, so the chip gains no second line box on a
    // strip that stays inside one year.
    expect(chipOf('Jul').children).toHaveLength(1);
    expect(chipOf('Aug').children).toHaveLength(1);
  });

  it('marks the month it is standing in on the chip, not on the words', async () => {
    await drawOn(seasonOfDays(['2026-07-30', '2026-08-11']), '2026-08-12');
    expect(styleOf(chipOf('Aug'))['backgroundColor']).toBeDefined();
    expect(styleOf(chipOf('Jul'))['backgroundColor']).toBeUndefined();
  });

  it('names each chip as a control, in words rather than in three letters', async () => {
    await drawOn(seasonOfDays(['2026-07-30', '2026-08-11']), '2026-08-12');
    expect(screen.getByLabelText(openMonthLabel('September'))).toBeTruthy();
  });

  it('says how much growing is left, not how long the plan has run', async () => {
    // 12 August 2027 is 63 days short of the seeded cell's 14 October median
    // first autumn frost, which is nine whole weeks, and the plan behind it
    // opened in the August before. Counting the plan is what read `54 weeks in`
    // here until 25 August 2026, and counting a week of the season at all is
    // what the captain's playtest of 5 September 2026 took off both surfaces.
    await drawOn(seasonOfDays(['2026-08-18', '2027-08-12']), '2027-08-12');
    expect(screen.getByText('Nine more growing weeks.')).toBeTruthy();
  });
});
