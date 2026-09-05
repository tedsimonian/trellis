import { tokens } from '@trellis/design-tokens';
import {
  CONTAINER_KIND_NAMES,
  CONTAINER_KIND_VALUES,
  EXPOSURE_VALUES,
  TEMPERATURE_UNIT_VALUES,
  UNIT_SYSTEM_VALUES,
  WEEKLY_TIME_BUDGET_VALUES,
  type UnitPreferences,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { WEATHER_DATA, WEATHER_SOURCE } from '../attribution-copy';
import { NO_VERSION, VERSION } from '../build-copy';
import {
  CONDITIONS,
  CONTAINER,
  CONTAINERS,
  CONTENTS,
  COVER,
  DEPTH,
  FACING,
  FITTED,
  GREENHOUSE,
  KIND,
  LENGTH,
  NEEDS_FILLING,
  NO,
  NONE,
  NOT_FITTED,
  NOT_SAID_YET,
  NOT_SURE,
  PLANTS,
  QUANTITY,
  READY_TO_PLANT,
  RESTING,
  RESTING_AND_REMOVING,
  SETUP,
  SIZE,
  SOIL,
  SUN,
  THERMOMETER,
  VENTS,
  WHAT_IS_IN_THIS_BED,
  WIDTH,
  YES,
  coverRowLabel,
  sentenceCase,
} from '../garden/copy';
import { drawnTextWidth } from '../layout/text-advance';
import { ASPECT_ANSWERS, SUN_HOURS_ANSWERS, sunHoursFrom } from '../onboarding/answers';
import { bandLabel, depthBands, lengthBands } from '../onboarding/bands';
import {
  BAND_JOINER,
  BEARING_WORD,
  DEEPER_THAN,
  LONGER_THAN,
  TIME_BUDGET_VALUE,
  UNDER,
  WIDER_THAN,
  hoursPhrase,
} from '../onboarding/copy';
import { settingValueLabel } from '../settings';
import { THEME_CHOICE_VALUES } from '../theme-choice';
import {
  ACCOUNT,
  ALWAYS_ON,
  APP,
  DAILY_MESSAGE,
  DELIVERY_TIME,
  DISPLAY,
  FROST_WARNINGS,
  GARDEN,
  GOOGLE,
  MEASUREMENTS,
  NOTIFICATIONS,
  NOTIFICATIONS_NONE_DELIVERED,
  NOT_DELIVERED,
  OFF,
  ON,
  PHONE_NOTIFICATIONS,
  SIGNED_IN_WITH,
  TEMPERATURE,
  THEME,
  WEEKLY_TIME,
  hourLabel,
} from '../you/copy';
import { CHOOSABLE_HOURS } from '../you/reach';
import { PICK_ROW_HEADING_INSET, PICK_ROW_INSET } from './pick-row-inset';

/**
 * Every settings row and every heading over one, measured.
 *
 * The rule the whole surface is built on is values, not switches: a row states
 * its current answer in words, so the tab can be read without opening anything.
 * That only holds while the name and the answer share one line. `PickRow` gives
 * the answer `flexShrink: 0` and lets the name take whatever room is left, so a
 * pair too wide for the row does not overflow and does not truncate: the name
 * wraps onto a second line, the row grows, and the list a gardener came to read
 * down turns into a column of two-line rows with their answers hanging off the
 * ends.
 *
 * Nothing in the drawing can catch that, for the reason
 * `every-pick-sheet-label-fits-one-row.test.ts` beside it gives: React Native
 * measures after it has laid out. So it is measured here, in the real face,
 * against the narrowest width a container is ever drawn at.
 *
 * **It is the You tab and the garden's two settings screens together**, and it
 * was the You tab alone until 6 September 2026, when a bed's own settings and a
 * container's became rows of this same shape. One file rather than three,
 * because it is one rule about one component: the track arithmetic is the same
 * on all three screens, and three copies of it is three places for them to
 * disagree about how wide a row is.
 *
 * **It is a constraint on the words rather than on the row**, which is why the
 * sweep is over each caller's own vocabulary rather than over a fixture: a band
 * added to `data/enums/weekly_time_budget.yaml`, a container kind added to
 * `data/enums/container_kind.yaml`, an hour added to the ones the digest may be
 * sent at, or a name rewritten in `you/copy.ts` or `garden/copy.ts` is measured
 * here on the day it is written.
 *
 * **The headings over those rows are swept too, and that half was missing until
 * 6 September 2026.** A heading is one string on one line at `labelSmall` with
 * no answer beside it, so it looked like the safe half of the surface while
 * every heading was one word. It stopped being one that day: the
 * `Notifications` group takes a heading naming what a refusing phone costs, and
 * a heading that wraps is the same broken list a wrapped name is. It is the
 * same argument one level up, so it sweeps each surface's own heading
 * vocabulary rather than the new one alone.
 *
 * **A row whose answer is a caption is deliberately absent.** The city on the
 * You tab and on a bed's own settings, the `Email` row on the Account screen,
 * the name the gardener typed for a container, and the rows that end the
 * account, the bed and the container each state something under their name
 * rather than beside it, and a caption is a line of its own that wraps by
 * design; those are the rows whose answers are written outside this repository
 * or are a sentence about a destructive act, which is why they take a caption
 * in the first place.
 *
 * **The You tab's own account row is absent for the other half of that same
 * reason.** It states no answer at all: the address is the row's own name,
 * which is what every other product's account row does, so there is no pair to
 * measure and the one string on it is written outside this repository. A
 * gardener whose address is long enough reads it on two lines, which is the
 * cost of naming the row after the account rather than after the word
 * `Account`, and no vocabulary here bounds it.
 */

/**
 * How much of a row two lines of words really get, in dp, before the mark.
 *
 * `layout.containerMin` is the floor `ui/block.tsx` holds every container to.
 * Both lists pad themselves `space.sm` at each edge, which is the card's own
 * `0 12px 16px`, and the row spends `PICK_ROW_INSET` at each edge inside that.
 *
 * The row's own figure is read from the module that holds it rather than
 * restated, which is what that module exists for: the inset moved on 5
 * September 2026 and the guard beside this one went on measuring against the
 * old one because it had written the number down.
 */
const ROW_TRACK_DP = tokens.layout.containerMin - 2 * tokens.space.sm - 2 * PICK_ROW_INSET;

/**
 * What is left for the words on a row that opens something, in dp.
 *
 * The chevron stands after the answer and the row's own `space.sm` gap stands
 * between each pair of things in it, so a row drawing a name, an answer and a
 * mark spends that gap twice.
 */
const OPENS_TRACK_DP = ROW_TRACK_DP - 2 * tokens.space.sm - tokens.icon.size.sm;

/**
 * What is left for the words on a row that draws no mark, in dp.
 *
 * `RowMark` returns nothing at all where a row neither opens anything nor
 * stands in a list of answers, so such a row has two children and spends one
 * gap.
 */
const STATES_TRACK_DP = ROW_TRACK_DP - tokens.space.sm;

/**
 * What a group's heading gets, in dp.
 *
 * A heading is one line of words with nothing beside it, so it spends no gap
 * and leaves room for no mark: the whole of its own track is words. It stands
 * `PICK_ROW_HEADING_INSET` from each edge of the list rather than
 * `PICK_ROW_INSET`, because the card draws it a little left of the names it
 * labels, and that figure is read from the module that holds it for the reason
 * `ROW_TRACK_DP` reads the row's.
 */
const HEADING_TRACK_DP =
  tokens.layout.containerMin - 2 * tokens.space.sm - 2 * PICK_ROW_HEADING_INSET;

/**
 * The widest count a row is measured stating.
 *
 * A count is a figure the garden decides rather than a word this repository
 * writes, so no vocabulary here bounds it: `MVP_ALLOWANCES` meters none of the
 * three counts these rows carry, which are the containers in a bed, how many
 * there are of one group, and the plants standing in one of them. So a bound is
 * chosen rather than read, and three digits is it, because what it would take
 * to break the row is measured rather than guessed at: `Containers` is the
 * narrowest of the three and reads 107.32dp of its 196dp track at this figure,
 * a digit is 9.43dp in this face, and a count would therefore have to reach
 * twelve of them before the name wrapped.
 */
const WIDEST_COUNT = '999';

/** The gardener's two settings, in each length system, because a band reads both. */
const UNIT_SETTINGS: readonly UnitPreferences[] = UNIT_SYSTEM_VALUES.map((length) => ({
  length,
  temperature: 'celsius',
}));

/** A name and one of the answers it can state. */
type Row = readonly [name: string, answer: string];

/**
 * Every band one size row can state, in both unit systems.
 *
 * @param name - What the row is called.
 * @param bands - The table that row's answers come from, per unit system.
 * @param openHigh - What the band with no ceiling is called on that row.
 * @returns One row per band per system.
 */
function sizeRows(
  name: string,
  bands: (units: UnitPreferences) => readonly Parameters<typeof bandLabel>[0][],
  openHigh: string,
): readonly Row[] {
  return UNIT_SETTINGS.flatMap((units) =>
    bands(units).map((band): Row => [name, bandLabel(band, units, UNDER, openHigh, BAND_JOINER)]),
  );
}

/** Every row that opens a screen or a sheet and states its answer on the way. */
const OPENS: readonly Row[] = [
  ...WEEKLY_TIME_BUDGET_VALUES.map((band): Row => [WEEKLY_TIME, TIME_BUDGET_VALUE[band]]),
  [PHONE_NOTIFICATIONS, OFF],
  ...CHOOSABLE_HOURS.map((hour): Row => [DELIVERY_TIME, hourLabel(hour)]),
  // A bed's own settings. `Setup` states nothing at all, which is a name and a
  // chevron and is measured because the name still has to fit beside the mark.
  ...SUN_HOURS_ANSWERS.map((answer): Row => [SUN, hoursPhrase(sunHoursFrom(answer))]),
  [CONTAINERS, WIDEST_COUNT],
  [SETUP, ''],
  // Resting is one row on a bed and one on a container, with the same name and
  // the same two answers on both, so it is measured once.
  [RESTING, YES],
  [RESTING, NO],
  // A container's own settings.
  [QUANTITY, WIDEST_COUNT],
  ...sizeRows(LENGTH, (units) => lengthBands(units.length), LONGER_THAN),
  ...sizeRows(WIDTH, (units) => lengthBands(units.length), WIDER_THAN),
  ...sizeRows(DEPTH, (units) => depthBands(units.length), DEEPER_THAN),
  [SOIL, NOT_SAID_YET],
  [SOIL, READY_TO_PLANT],
  [SOIL, NEEDS_FILLING],
];

/** Every row that states its answer and draws no mark for it. */
const STATES: readonly Row[] = [
  [DAILY_MESSAGE, ON],
  [DAILY_MESSAGE, OFF],
  // The frost row is drawn in both states and only its answer moves, so both
  // answers are measured: the promise while the phone lets messages through,
  // and what a refusing phone costs.
  [FROST_WARNINGS, ALWAYS_ON],
  [FROST_WARNINGS, NOT_DELIVERED],
  ...THEME_CHOICE_VALUES.map((choice): Row => [THEME, settingValueLabel(choice)]),
  ...UNIT_SYSTEM_VALUES.map((system): Row => [MEASUREMENTS, settingValueLabel(system)]),
  ...TEMPERATURE_UNIT_VALUES.map((unit): Row => [TEMPERATURE, settingValueLabel(unit)]),
  [SIGNED_IN_WITH, GOOGLE],
  // The version itself is whatever `app.config.ts` carries, which is a figure
  // this repository sets and a phone reads back; what is measured is the answer
  // the row states where no copy names one, because that is the one the words
  // here decide.
  [VERSION, NO_VERSION],
  [WEATHER_DATA, WEATHER_SOURCE],
  // The two facts on a bed that nothing can change, so neither draws a mark.
  ...EXPOSURE_VALUES.map((exposure): Row => [COVER, coverRowLabel(exposure)]),
  ...ASPECT_ANSWERS.map((answer): Row => [
    FACING,
    answer === 'not_sure' ? NOT_SURE : settingValueLabel(BEARING_WORD[answer]),
  ]),
  // The two things fitted in a greenhouse. Each takes `onPress` rather than
  // `onOpen`, because the answer is the whole of the choice and there is no
  // screen behind it, so the row draws no chevron and takes the wider track.
  [THERMOMETER, FITTED],
  [THERMOMETER, NOT_FITTED],
  [VENTS, FITTED],
  [VENTS, NOT_FITTED],
  // A container's kind, which is the one thing about it that cannot change.
  ...CONTAINER_KIND_VALUES.map((kind): Row => [KIND, sentenceCase(CONTAINER_KIND_NAMES[kind])]),
  [PLANTS, NONE],
  [PLANTS, WIDEST_COUNT],
];

/**
 * Every heading these three surfaces can draw over a group of rows.
 *
 * The You tab's four, and the fifth the `Notifications` group takes on a phone
 * that will let nothing through. A bed's own settings and a container's draw
 * the rest, and `Contents` and `Resting and removing` are one heading on both
 * of those screens rather than two, so each is measured once.
 *
 * The Account screen's first group carries no heading at all, standing under a
 * bar that has already said the word, so there is nothing there to measure;
 * `App` is the one it does head.
 */
const HEADINGS: readonly string[] = [
  // The You tab.
  GARDEN,
  NOTIFICATIONS,
  NOTIFICATIONS_NONE_DELIVERED,
  DISPLAY,
  ACCOUNT,
  // The account, one press behind it.
  APP,
  // A bed's own settings.
  CONDITIONS,
  CONTENTS,
  GREENHOUSE,
  RESTING_AND_REMOVING,
  // A container's, and the list of them a bed holds.
  WHAT_IS_IN_THIS_BED,
  CONTAINER,
  SIZE,
];

/**
 * How wide a row's two lines of words are together, in dp.
 *
 * The name is `titleMedium` and the answer is `bodyMedium`, which is what
 * `PickRow` draws them at.
 *
 * @param row - The name and the answer beside it.
 * @returns The width the two really take.
 */
function rowWidth([name, answer]: Row): number {
  return drawnTextWidth(name, 'titleMedium') + drawnTextWidth(answer, 'bodyMedium');
}

describe('a row that opens something', () => {
  it('states its answer beside its name on one line, with the chevron after it', () => {
    // The rows that do not fit rather than the first of them, so a wording
    // change that breaks two is reported as two.
    const tooWide = OPENS.filter((row) => rowWidth(row) > OPENS_TRACK_DP);

    expect(tooWide).toStrictEqual([]);
  });
});

describe('a row that states an answer and leads nowhere', () => {
  it('states it beside its name on one line', () => {
    const tooWide = STATES.filter((row) => rowWidth(row) > STATES_TRACK_DP);

    expect(tooWide).toStrictEqual([]);
  });
});

describe('a heading over a group of rows', () => {
  it('stands on one line, because a wrapped heading is the same broken list a wrapped name is', () => {
    const tooWide = HEADINGS.filter(
      (heading) => drawnTextWidth(heading, 'labelSmall') > HEADING_TRACK_DP,
    );

    expect(tooWide).toStrictEqual([]);
  });
});
