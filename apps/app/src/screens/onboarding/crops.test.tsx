import { render, screen } from '@testing-library/react-native';
import type { CropRecord } from '@trellis/crop-schema/pure';
import type { ColorScheme } from '@trellis/design-tokens';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  defaultUnitPreferences,
  type ClimateCell,
  type UnitPreferences,
} from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import { loadSeason } from '../../day/season';
import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { NO_ANSWERS, type OnboardingAnswers } from '../../onboarding/answers';
import { depthBands, lengthBands } from '../../onboarding/bands';
import { CONDITION_MARKS, GROWING_CONDITIONS } from '../../onboarding/conditions';
import {
  ALREADY_ADDED,
  conditionRowLabel,
  GROW_IT,
  GROW_IT_ANYWAY,
  removePlantLabel,
  SEARCH_PLANTS,
  STATUS_LABEL,
} from '../../onboarding/copy';
import { shortlistFrom } from '../../onboarding/facts';
import type { CatalogueRow } from '../../onboarding/shortlist';
import { firstCursor } from '../../onboarding/flow';
import type { OnboardingHandle } from '../../onboarding/use-onboarding';
import { ThemeProvider } from '../../theme';
import { PlantsScreen, ShortlistScreen } from './crops';

/**
 * The two screens that draw a crop, held to what the gardener ticked.
 *
 * `onboarding/chosen.ts` decides which group every crop is in and
 * `chosen.test.ts` proves it. This is the other half, and it is the half that
 * was actually wrong on 14 August 2026: the table was right and the screens
 * ignored it, which is the same shape as the have-or-need mark on 2026-08-10.
 *
 * The captain hit it setting a garden up in mid-August: "if you select one from
 * a list, it does not show up, it just shows plant the ticked". Late in the
 * season every crop has run out of year, so the shortlist offers nothing;
 * pressing "Grow it anyway" behind the escape route added the crop, closed the
 * list, and landed the gardener back on a screen that drew only what had been
 * offered. The count on the button was the whole of the visible consequence.
 *
 * Nothing here is invented: the catalogue is the one that ships on the phone,
 * the cell is the derived Minneapolis one, and the crop that is grown anyway is
 * whichever one the real narrowing puts first.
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

/**
 * Late enough that nothing in the catalogue can still be started.
 *
 * The same instant `chosen.test.ts` and `out-of-season.test.ts` name, because it
 * is the same claim about the same catalogue and three dates would drift.
 */
const OUT_OF_SEASON = new Date('2026-11-20T00:00:00.000Z');

/**
 * The day, fixed.
 *
 * Both screens narrow against the instant the app holds, which is the one thing
 * about them that is not a pure function of their props. `use-clock.test.tsx` is
 * where the clock itself is proved.
 */
vi.mock('../../use-clock', () => ({ useClock: () => OUT_OF_SEASON }));

/** The real derived Minneapolis cell, which is what the seeded season carries. */
const MINNEAPOLIS: ClimateCell = loadSeason().climate;

/** The account settings that place decides, which is imperial and Fahrenheit. */
const UNITS: UnitPreferences = defaultUnitPreferences(loadSeason().spaces[0].location.country);

/** Every curated crop, which is what the app carries onto the phone. */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/** One raised bed, sunny, for food: the same garden every other fixture narrows. */
const ANSWERED: OnboardingAnswers = {
  ...NO_ANSWERS,
  place: { location: loadSeason().spaces[0].location, climate: MINNEAPOLIS },
  exposure: 'outdoor',
  containerKind: 'raised_bed',
  count: 1,
  lengthBandId: lengthBands(UNITS.length)[1]?.id ?? '',
  widthBandId: lengthBands(UNITS.length)[0]?.id ?? '',
  depthBandId: depthBands(UNITS.length)[2]?.id ?? '',
  sunHours: '6h_to_8h',
  timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes,
};

/**
 * The crop the gardener grows anyway, which the narrowing chooses.
 *
 * The first of the struggling ones on this date, so the fixture cannot go stale
 * against a catalogue that gains or loses a record.
 */
function struggling(): readonly CropRecord[] {
  const shortlist = shortlistFrom(ANSWERED, UNITS, CATALOGUE, OUT_OF_SEASON);
  const crops = shortlist?.struggles.map((row) => row.crop) ?? [];
  if (crops.length === 0) throw new Error('Nothing struggles in Minneapolis in November.');
  return crops;
}

/** The crop this file grows anyway, which is the first one that struggles. */
function grownAnyway(): CropRecord {
  const [crop] = struggling();
  if (crop === undefined) throw new Error('Nothing struggles in Minneapolis in November.');
  return crop;
}

/**
 * A flow standing on the shortlist, with whatever has been ticked.
 *
 * Built rather than driven, because what is under test is what the two screens
 * draw from a state and not how the state got there. `use-onboarding.test.ts`
 * is where the reducer is walked.
 *
 * @param picks - The slugs the gardener has ticked.
 * @returns The handle, with every act recorded and none of them pressed here.
 */
function flowWith(picks: readonly string[]): OnboardingHandle {
  return {
    // Built rather than taken from `startFor`, which lives beside the reducer
    // and would drag the device location, the geocoder and the archive into a
    // file that presses none of them.
    state: {
      kind: 'first-garden',
      cursor: firstCursor('first-garden'),
      answers: { ...ANSWERED, picks },
      phase: { kind: 'asking' },
      matches: [],
      town: '',
    },
    catalogue: CATALOGUE,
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
    // Neither screen draws the route question, so it has nothing to ask.
    routeAsked: null,
    routeEndsTheFlow: false,
    chooseRoute: vi.fn(),
    finish: vi.fn(),
  };
}

describe('a crop the gardener grew anyway, late in the season', () => {
  it('is drawn on the shortlist, which had nothing of its own to offer', async () => {
    const crop = grownAnyway();
    await render(
      <ThemeProvider>
        <ShortlistScreen flow={flowWith([crop.slug])} units={UNITS} />
      </ThemeProvider>,
    );

    // One list rather than a group of its own, since the captain's playtest of
    // 11 September 2026: the crop is a row like any other, and what says it has
    // been added is the control on that row, which takes it off again.
    expect(screen.getByText(crop.common_name)).toBeTruthy();
    expect(screen.getByLabelText(removePlantLabel(crop.common_name))).toBeTruthy();
  });

  it('is not drawn there while nothing has been ticked', async () => {
    const crop = grownAnyway();
    await render(
      <ThemeProvider>
        <ShortlistScreen flow={flowWith([])} units={UNITS} />
      </ThemeProvider>,
    );

    expect(screen.queryByText(crop.common_name)).toBeNull();
    expect(screen.queryByLabelText(removePlantLabel(crop.common_name))).toBeNull();
  });

  it('says so on its own card in the catalogue, and stops offering the control it came from', async () => {
    const crop = grownAnyway();
    await render(
      <ThemeProvider>
        <PlantsScreen flow={flowWith([crop.slug])} units={UNITS} />
      </ThemeProvider>,
    );

    // The added words are on the card where its control was, rather than over
    // a group of rows: the captain's playtest of 11 September 2026 moved the
    // grouping onto the filter row and left every plant in one grid, so the
    // card itself is the only thing that can say a crop is already taken.
    // Before 14 August 2026 the first group was built out of the fitting crops
    // alone, so a crop grown anyway stayed where it was and went on offering
    // the control that had just been pressed.
    expect(screen.getByText(ALREADY_ADDED)).toBeTruthy();
    expect(screen.getAllByText(crop.common_name)).toHaveLength(1);
    // Every other plant there is, each still carrying the control this one no
    // longer does. Counted against the curated catalogue rather than against
    // the narrowing, because the catalogue narrows nothing: it lists every
    // plant, including the ones `speakableIn` drops from the three lists. This
    // date is late enough that nothing fits, so every one of them carries the
    // struggling word.
    expect(screen.queryAllByText(GROW_IT)).toHaveLength(0);
    expect(screen.getAllByText(GROW_IT_ANYWAY)).toHaveLength(CATALOGUE.length - 1);
  });
});

/**
 * Every plant there is, answered against this garden.
 *
 * Read off the real narrowing rather than written down, for the reason
 * `struggling()` above is: the catalogue gains and loses records, and a fixture
 * counting eight rows of thirty-five would go stale without anything failing.
 *
 * @returns One row per curated crop, each carrying its whole report.
 */
function everyPlant(): readonly CatalogueRow[] {
  const shortlist = shortlistFrom(ANSWERED, UNITS, CATALOGUE, OUT_OF_SEASON);
  if (shortlist === null) throw new Error('The Minneapolis bed narrows nothing.');
  return shortlist.catalogue;
}

/**
 * How many cards really answer one condition that way.
 *
 * @param condition - Which row of the matrix.
 * @param mark - What this garden answered on it.
 * @returns The count, taken off the reports the screen is drawn from.
 */
function answeredThatWay(
  condition: (typeof GROWING_CONDITIONS)[number],
  mark: (typeof CONDITION_MARKS)[number],
): number {
  return everyPlant().filter((row) =>
    row.report.verdicts.some((verdict) => verdict.condition === condition && verdict.mark === mark),
  ).length;
}

/**
 * The condition matrix as a gardener really meets it.
 *
 * `conditions.test.ts` proves the report and `condition-appearance.test.ts`
 * proves the three marks are told apart with every colour stripped off, and
 * neither of them can prove the card drew what the report said. That is the
 * failure this file was opened for on 14 August 2026, and it is the same shape
 * as the have-or-need mark's on 2026-08-10: the table was right and the
 * component ignored it.
 *
 * The counts are taken off the real reports rather than written down, so a card
 * that dropped a row, drew a row twice or drew the wrong answer on one fails
 * here whatever the catalogue holds on the day.
 */
describe('the conditions a card is ticked and crossed on', () => {
  it('draws every condition on every card, saying what this garden answered', async () => {
    await render(
      <ThemeProvider>
        <PlantsScreen flow={flowWith([])} units={UNITS} />
      </ThemeProvider>,
    );

    for (const condition of GROWING_CONDITIONS) {
      for (const mark of CONDITION_MARKS) {
        expect(screen.queryAllByLabelText(conditionRowLabel(condition, mark))).toHaveLength(
          answeredThatWay(condition, mark),
        );
      }
    }
  });

  it('leaves a row nobody has answered unanswered, and crosses nothing for it', async () => {
    // A fact nobody has stated is not a fact that is false, and exactly one
    // condition can reach that mark: this bed was never asked what is in it.
    // So the dashed box is drawn on `Fill` and on no other row, which is what
    // stops the product drawing a container as having the wrong fill in it.
    await render(
      <ThemeProvider>
        <PlantsScreen flow={flowWith([])} units={UNITS} />
      </ThemeProvider>,
    );

    const unsaid = GROWING_CONDITIONS.filter(
      (condition) =>
        screen.queryAllByLabelText(conditionRowLabel(condition, 'not_said')).length > 0,
    );

    expect(unsaid).toStrictEqual(['growing_medium']);
    expect(answeredThatWay('growing_medium', 'not_said')).toBe(CATALOGUE.length);
  });

  it('says its status in the filter row’s own words, and states no sentence at all', async () => {
    // The playtest's own complaint: "THe descriptions on each cards are
    // incorrect most of the time and do not make sense." A reason still exists
    // and belongs to the condition that crossed, so what proves the card is
    // silent is that no reason of any crop is drawn anywhere on the screen.
    await render(
      <ThemeProvider>
        <PlantsScreen flow={flowWith([])} units={UNITS} />
      </ThemeProvider>,
    );

    for (const row of everyPlant()) {
      expect(screen.queryAllByText(STATUS_LABEL[row.report.status]).length).toBeGreaterThan(0);
      for (const verdict of row.report.verdicts) {
        if (verdict.struggle !== null)
          expect(screen.queryByText(verdict.struggle.reason)).toBeNull();
      }
    }
  });
});

/**
 * The one control on this screen that has to be recognised before it is used.
 *
 * A filter and the arrangement control each carry their own words on their own
 * face, so a gardener reads what they do without being told. A free-text field
 * carries nothing at all until something names it, and until 12 September 2026
 * nothing did: `SEARCH_PLANTS` reached it as an accessibility label alone, so a
 * sighted gardener met an empty rounded box over the filter row and the view
 * the captain asked to have made searchable said nowhere that it was.
 *
 * `component-inputs.html` already publishes the label, so the answer is to draw
 * the one that exists rather than to invent a state that does not. The other
 * two fields in the app that draw none are safe for a reason this one cannot
 * borrow: each stands directly under a heading asking that same question in
 * those same words, and the heading over this one is `Every plant`, which asks
 * nothing.
 *
 * Both halves are asserted, because the fix is worth nothing if it trades one
 * for the other: the name is drawn where it can be seen, and it is still what
 * the field announces to a reader who cannot see it.
 */
describe('the field the catalogue is searched with', () => {
  it('draws its own name as well as announcing it', async () => {
    await render(
      <ThemeProvider>
        <PlantsScreen flow={flowWith([])} units={UNITS} />
      </ThemeProvider>,
    );

    // Drawn once, over the field. Twice would be the label and a heading both
    // asking, which is what the catalogue deliberately does not have.
    expect(screen.getAllByText(SEARCH_PLANTS)).toHaveLength(1);

    // And still announced, by the field itself rather than by the words above
    // it, so nothing a reader hears was spent buying something a gardener sees.
    expect(screen.getAllByLabelText(SEARCH_PLANTS)).toHaveLength(1);
  });
});
