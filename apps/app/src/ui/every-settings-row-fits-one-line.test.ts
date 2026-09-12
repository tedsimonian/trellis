import { tokens } from '@trellis/design-tokens';
import {
  AMOUNT_BOUNDS_BY_UNIT,
  CONTAINER_KIND_NAMES,
  CONTAINER_KIND_VALUES,
  EXPOSURE_VALUES,
  NOTIFICATION_KIND_VALUES,
  TEMPERATURE_UNIT_VALUES,
  TIME_PERIOD_VALUES,
  TIME_UNIT_VALUES,
  UNIT_SYSTEM_VALUES,
  type TimeUnit,
  type UnitPreferences,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { WEATHER_DATA, WEATHER_SOURCE } from '../attribution-copy';
import { NO_VERSION, VERSION } from '../build-copy';
import {
  CITY,
  CONTAINER,
  CONTAINERS,
  CONTENTS,
  COVER,
  DEPTH,
  ENVIRONMENT,
  FACING,
  FITTED,
  GREENHOUSE,
  KIND,
  LENGTH,
  NAME,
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
  TAKE_THESE_OUT,
  THERMOMETER,
  VENTS,
  WIDTH,
  YES,
  coverRowLabel,
  sentenceCase,
} from '../garden/copy';
import { drawnTextWidth } from '../layout/text-advance';
import { ASPECT_ANSWERS, SUN_HOURS_ANSWERS } from '../onboarding/answers';
import { bandLabel, depthBands, lengthBands } from '../onboarding/bands';
import {
  BAND_JOINER,
  BEARING_WORD,
  DEEPER_THAN,
  LONGER_THAN,
  SUN_HOURS_LABEL,
  UNDER,
  WIDER_THAN,
} from '../onboarding/copy';
import { DELETE_ACCOUNT_ROW, DELETE_SPACE_ROW, LAST_SPACE_ROW } from '../removal/copy';
import { settingValueLabel } from '../settings';
import { THEME_CHOICE_VALUES } from '../theme-choice';
import {
  ACCOUNT,
  APP,
  DELIVERY_TIME,
  DISPLAY,
  EMAIL,
  GARDEN,
  GOOGLE,
  MEASUREMENTS,
  MESSAGES,
  NONE_DELIVERED,
  NOTIFICATIONS,
  NOTIFICATIONS_NONE_DELIVERED,
  NOTIFICATION_KIND_LABEL,
  NO_EMAIL,
  OFF,
  ON,
  PHONE_NOTIFICATIONS,
  SIGNED_IN_WITH,
  TEMPERATURE,
  THEME,
  TIME_INVESTMENT,
  hourLabel,
  investmentPhrase,
} from '../you/copy';
import { CHOOSABLE_HOURS } from '../you/reach';
import { PICK_ROW_HEADING_INSET, PICK_ROW_INSET } from './pick-row-inset';
import { PUSHED_LISTED_BODY_INSET } from './pushed-listed-body-inset';
import { SETTINGS_LIST_INSET } from './settings-list-inset';

/**
 * Every name on a settings row, every answer stated beside one, every heading
 * over a group of them, and the one title a screen draws over a whole list,
 * measured.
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
 * **It is the You tab, the Account screen behind it, a bed's own settings, a
 * container's own settings and the list of containers a bed holds**, and it was
 * the You tab alone until 6 September 2026, when the garden's settings screens
 * became rows of this same shape. One file rather than one per screen, because
 * it is one rule about one component: every one of them draws `PickRow`, and a
 * copy of the arithmetic per screen is a place for them to disagree about how
 * wide a row is. The surfaces are named here rather than counted, for the
 * reason this repository states about every list it writes prose beside: a
 * number is falsified in silence by the next surface to join, and this sentence
 * has already been corrected twice that way.
 *
 * **They sit in two frames and the two frames are not the same width**, which
 * is why every row and every heading swept below says which of them it is drawn
 * in. The You tab and the Account screen are lists in their own right and pad
 * themselves `SETTINGS_LIST_INSET`; the garden's settings screens are lists
 * inside `PushedScreen`, which pads its body `PUSHED_LISTED_BODY_INSET`
 * instead. One track for all of them measured every row against the wider of
 * the two and so allowed a bed's rows and a container's 16dp more than either
 * really gets, which is a guard that fails open on every screen drawn in the
 * narrower of the two.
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
 * vocabulary rather than the new one alone. One of these surfaces heads its
 * list from outside `PickGroup`, at another step and on another track, and is
 * measured apart for it under `LIST_TITLES` below.
 *
 * **A row whose answer is a caption is measured by its name, and by its answer
 * only where this repository writes that answer itself.** The city on the You
 * tab and on a bed's own settings, the `Email` row on the Account screen, the
 * `Name` row on a container's own settings, whose own name is that one word and
 * whose caption is what the gardener called the thing, and the rows that end the
 * account, the bed and the container each state something under their name
 * rather than beside it. The answer is out on every one of those, because each
 * of them is written outside this repository or is a sentence about a
 * destructive act, and nothing here can bound what it did not write. The name is
 * in because a name still stands beside a mark whatever is written under it, and
 * the mark is what decides whether it fits: `SETUP` has been swept on exactly
 * that ground since this file was written, stating nothing at all and measured
 * because the name still has to fit beside the chevron.
 *
 * **`Time investment` is the one caption this repository writes out of a closed
 * vocabulary, so the phrase under it is measured as well**, under `CAPTIONS`
 * below. The rule the other captions are left out under does not reach it: every
 * phrase that row can state is the domain's own amount bounds crossed with the
 * catalogue's own units and periods, which is a vocabulary this guard can sweep
 * in exactly the way it sweeps a name. So the row is in `OPENS` for its name,
 * which still has to fit beside the chevron, and in `CAPTIONS` for the phrase
 * standing under it, and what the two say together is that the row is two lines
 * and never three.
 *
 * **The address on the You tab's own account row is absent for the other half
 * of that same reason.** That row states no answer at all: the address is the
 * row's own name, which is what every other product's account row does, so
 * there is no pair to measure and the one string on it is written outside this
 * repository. A gardener whose address is long enough reads it on two lines,
 * which is the cost of naming the row after the account rather than after the
 * word `Account`, and no vocabulary here bounds it. What this repository does
 * write for that row is swept like any other name, which is `NO_EMAIL`, the
 * name it takes where the session carries no address.
 *
 * **Every row of the list of containers a bed holds is absent whole, for that
 * same reason.** A name still stands beside a mark on one of those rows, so the
 * rule the caption rows are kept by holds there and there is nothing for it to
 * keep: the name is what the gardener called that group, and this repository
 * cannot measure text it did not write. What bounds it instead is
 * `NAME_MAX_CHARS` in `garden/naming.ts`, which is 28 characters derived by
 * measurement from `component-naming.html`, and a cap on characters is not a
 * vocabulary this guard can sweep. The caption under it is out under the rule
 * above rather than this one: this repository does write it, out of the
 * container's own figures, and it is a caption, so it is a line of its own and
 * wraps by design. What that screen writes for itself is its own title over the
 * list, and that is measured, one declaration below the headings.
 */

/**
 * Which of the two frames a row or a heading is drawn in.
 *
 * `list` is the You tab and the Account screen, each of which is a list in its
 * own right. `pushed` is a bed's own settings and a container's, each of which
 * is a list inside `PushedScreen`.
 */
type Frame = 'list' | 'pushed';

/**
 * What each frame's list pads itself at each edge, in dp.
 *
 * Both figures are read from the module the drawings themselves import rather
 * than restated here, which is what that module exists for: the row's own inset
 * moved on 5 September 2026 and the guard beside this one went on measuring
 * against the old one because it had written the number down.
 */
const LIST_INSET_DP: Record<Frame, number> = {
  list: SETTINGS_LIST_INSET,
  pushed: PUSHED_LISTED_BODY_INSET,
};

/**
 * What is left inside a container once the list and the row have each paid
 * their own inset at both edges, in dp.
 *
 * `layout.containerMin` is the floor `ui/block.tsx` holds every container to,
 * which is the narrowest a row is ever drawn at.
 *
 * @param frame - Which of the two frames the row is drawn in.
 * @param inset - What the row or the heading spends at each edge inside the list.
 * @returns The track, in dp.
 */
function trackWithin(frame: Frame, inset: number): number {
  return tokens.layout.containerMin - 2 * LIST_INSET_DP[frame] - 2 * inset;
}

/**
 * What is left for the words on a row that opens something, in dp.
 *
 * The chevron stands after the answer and the row's own `space.sm` gap stands
 * between each pair of things in it, so a row drawing a name, an answer and a
 * mark spends that gap twice.
 *
 * @param frame - Which of the two frames the row is drawn in.
 * @returns The track, in dp.
 */
function opensTrackDp(frame: Frame): number {
  return trackWithin(frame, PICK_ROW_INSET) - 2 * tokens.space.sm - tokens.icon.size.sm;
}

/**
 * What is left for the words on a row that draws no mark, in dp.
 *
 * `RowMark` returns nothing at all where a row neither opens anything nor
 * stands in a list of answers, so such a row has two children and spends one
 * gap.
 *
 * @param frame - Which of the two frames the row is drawn in.
 * @returns The track, in dp.
 */
function statesTrackDp(frame: Frame): number {
  return trackWithin(frame, PICK_ROW_INSET) - tokens.space.sm;
}

/**
 * What is left for a caption under a row's name, in dp.
 *
 * A caption is a line of its own inside the row's body, and the body is what is
 * left once the mark and the one gap in front of it have had theirs. So it is
 * the `opens` track with the answer's own gap given back, because the answer a
 * caption stands in place of is exactly what is not there beside it.
 *
 * @param frame - Which of the two frames the row is drawn in.
 * @returns The track, in dp.
 */
function captionTrackDp(frame: Frame): number {
  return trackWithin(frame, PICK_ROW_INSET) - tokens.space.sm - tokens.icon.size.sm;
}

/**
 * What a group's heading gets, in dp.
 *
 * A heading is one line of words with nothing beside it, so it spends no gap
 * and leaves room for no mark: the whole of its own track is words. It stands
 * `PICK_ROW_HEADING_INSET` from each edge of the list rather than
 * `PICK_ROW_INSET`, because the card draws it a little left of the names it
 * labels, and that figure is read from the module that holds it for the reason
 * `LIST_INSET_DP` reads the two the lists spend.
 *
 * @param frame - Which of the two frames the heading is drawn in.
 * @returns The track, in dp.
 */
function headingTrackDp(frame: Frame): number {
  return trackWithin(frame, PICK_ROW_HEADING_INSET);
}

/**
 * The widest count a row is measured stating.
 *
 * A count is a figure the garden decides rather than a word this repository
 * writes, so no vocabulary here bounds it: `MVP_ALLOWANCES` meters none of the
 * three counts these rows carry, which are the containers in a bed, how many
 * there are of one group, and the plants standing in one of them. So a bound is
 * chosen rather than read, and three digits is it, because what it would take
 * to break the row is measured rather than guessed at: `Containers` leaves the
 * least room of the three and reads 107.32dp of its 180dp track at this figure,
 * a digit is 9.43dp in this face, and a count would therefore have to reach
 * eleven digits before the name wrapped.
 */
const WIDEST_COUNT = '999';

/** The gardener's two settings, in each length system, because a band reads both. */
const UNIT_SETTINGS: readonly UnitPreferences[] = UNIT_SYSTEM_VALUES.map((length) => ({
  length,
  temperature: 'celsius',
}));

/** The frame a row is drawn in, its name, and one of the answers it can state. */
type Row = readonly [frame: Frame, name: string, answer: string];

/** The frame a heading is drawn in, and the heading. */
type Heading = readonly [frame: Frame, heading: string];

/** The frame a caption is drawn in, and the caption. */
type Caption = readonly [frame: Frame, caption: string];

/**
 * Every band one size row can state, in both unit systems.
 *
 * @param frame - Which of the two frames that row is drawn in.
 * @param name - What the row is called.
 * @param bands - The table that row's answers come from, per unit system.
 * @param openHigh - What the band with no ceiling is called on that row.
 * @returns One row per band per system.
 */
function sizeRows(
  frame: Frame,
  name: string,
  bands: (units: UnitPreferences) => readonly Parameters<typeof bandLabel>[0][],
  openHigh: string,
): readonly Row[] {
  return UNIT_SETTINGS.flatMap((units) =>
    bands(units).map((band): Row => [
      frame,
      name,
      bandLabel(band, units, UNDER, openHigh, BAND_JOINER),
    ]),
  );
}

/** Every row that opens a screen or a sheet and states its answer on the way. */
const OPENS: readonly Row[] = [
  // The You tab. The time investment states its answer in a caption, so what is
  // measured here is the name beside the chevron and `CAPTIONS` below measures
  // the phrase standing under it.
  ['list', TIME_INVESTMENT, ''],
  // The one row the tab states about notifications, which opens the view and
  // states no answer, so what is measured is the name beside its chevron.
  ['list', MESSAGES, ''],
  ['list', PHONE_NOTIFICATIONS, OFF],
  ...CHOOSABLE_HOURS.map((hour): Row => ['list', DELIVERY_TIME, hourLabel(hour)]),
  // The city, whose answer is a caption and is therefore left out of the pair.
  // The name is measured all the same, because it still stands beside a chevron.
  ['list', CITY, ''],
  // What the account row is called where the session names no address. The
  // address itself is out, because nothing here writes it; this is the one
  // string on that row this repository does write.
  ['list', NO_EMAIL, ''],
  // The Account screen, one press behind the tab and a list in the same frame.
  ['list', DELETE_ACCOUNT_ROW.label, ''],
  // A bed's own settings. `Setup` states nothing at all, which is a name and a
  // chevron and is measured because the name still has to fit beside the mark.
  // The sun row states the band that was pressed rather than the figure that
  // band plans with, so every one of the five is measured in its own words.
  ...SUN_HOURS_ANSWERS.map((answer): Row => ['pushed', SUN, SUN_HOURS_LABEL[answer]]),
  ['pushed', CONTAINERS, WIDEST_COUNT],
  ['pushed', SETUP, ''],
  // The row that ends the bed, which is one name on a garden of several and
  // another on a gardener's only one. The two hold the same words today and are
  // measured apart, because they are two constants and either may be reworded.
  ['pushed', DELETE_SPACE_ROW.label, ''],
  ['pushed', LAST_SPACE_ROW.label, ''],
  // Resting is one row on a bed and one on a container, with the same name and
  // the same two answers on both, and both screens are drawn in the same frame,
  // so it is measured once.
  ['pushed', RESTING, YES],
  ['pushed', RESTING, NO],
  // A container's own settings.
  ['pushed', QUANTITY, WIDEST_COUNT],
  // What the gardener calls it, and the row that takes it out. Both answer in a
  // caption, and both carry a chevron on a bed holding more than one group.
  ['pushed', NAME, ''],
  ['pushed', TAKE_THESE_OUT, ''],
  ...sizeRows('pushed', LENGTH, (units) => lengthBands(units.length), LONGER_THAN),
  ...sizeRows('pushed', WIDTH, (units) => lengthBands(units.length), WIDER_THAN),
  ...sizeRows('pushed', DEPTH, (units) => depthBands(units.length), DEEPER_THAN),
  ['pushed', SOIL, NOT_SAID_YET],
  ['pushed', SOIL, READY_TO_PLANT],
  ['pushed', SOIL, NEEDS_FILLING],
];

/** Every row that states its answer and draws no mark for it. */
const STATES: readonly Row[] = [
  // The Notifications view, which is a row per kind of message and the two
  // answers each of them can state. It is swept off the catalogue rather than
  // written out, so a kind added to `data/enums/notification_kind.yaml` is
  // measured on the day it is named. The frost warning stated `Always on` and
  // could not be pressed until 11 September 2026; it is a row like any other
  // now, so it is measured like any other.
  ...NOTIFICATION_KIND_VALUES.flatMap((kind): readonly Row[] => [
    ['list', NOTIFICATION_KIND_LABEL[kind], ON],
    ['list', NOTIFICATION_KIND_LABEL[kind], OFF],
  ]),
  // The You tab.
  ...THEME_CHOICE_VALUES.map((choice): Row => ['list', THEME, settingValueLabel(choice)]),
  ...UNIT_SYSTEM_VALUES.map((system): Row => ['list', MEASUREMENTS, settingValueLabel(system)]),
  ...TEMPERATURE_UNIT_VALUES.map((unit): Row => ['list', TEMPERATURE, settingValueLabel(unit)]),
  // The account, one press behind it, which is a list of its own in the same
  // frame the tab is.
  ['list', SIGNED_IN_WITH, GOOGLE],
  // The address stands in a caption, so what is measured is the name over it.
  ['list', EMAIL, ''],
  // The version itself is whatever `app.config.ts` carries, which is a figure
  // this repository sets and a phone reads back; what is measured is the answer
  // the row states where no copy names one, because that is the one the words
  // here decide.
  ['list', VERSION, NO_VERSION],
  ['list', WEATHER_DATA, WEATHER_SOURCE],
  // The three facts on a bed that nothing can change, so none of them draws a
  // mark. The city answers in a caption, because a geocoder wrote that label.
  ['pushed', CITY, ''],
  ...EXPOSURE_VALUES.map((exposure): Row => ['pushed', COVER, coverRowLabel(exposure)]),
  ...ASPECT_ANSWERS.map((answer): Row => [
    'pushed',
    FACING,
    answer === 'not_sure' ? NOT_SURE : settingValueLabel(BEARING_WORD[answer]),
  ]),
  // The two things fitted in a greenhouse. Each takes `onPress` rather than
  // `onOpen`, because the answer is the whole of the choice and there is no
  // screen behind it, so the row draws no chevron and takes the wider track.
  ['pushed', THERMOMETER, FITTED],
  ['pushed', THERMOMETER, NOT_FITTED],
  ['pushed', VENTS, FITTED],
  ['pushed', VENTS, NOT_FITTED],
  // A container's kind, which is the one thing about it that cannot change.
  ...CONTAINER_KIND_VALUES.map((kind): Row => [
    'pushed',
    KIND,
    sentenceCase(CONTAINER_KIND_NAMES[kind]),
  ]),
  ['pushed', PLANTS, NONE],
  ['pushed', PLANTS, WIDEST_COUNT],
  // The last group in a bed keeps its row and loses its chevron, so the same
  // name is measured against the wider track as well.
  ['pushed', TAKE_THESE_OUT, ''],
];

/**
 * Every amount one unit's dial can be walked to, least first.
 *
 * The bounds and the step are the domain's own rather than figures written
 * here, so a dial retuned there is swept here without this file moving.
 *
 * @param unit - The unit the dial is standing in.
 * @returns Each amount that dial can state, in the order it reaches them.
 */
function amountsFor(unit: TimeUnit): readonly number[] {
  const { least, most, step } = AMOUNT_BOUNDS_BY_UNIT[unit];
  const amounts: number[] = [];
  for (let amount = least; amount <= most; amount += step) {
    amounts.push(amount);
  }
  return amounts;
}

/**
 * Every caption this repository writes out of a closed vocabulary.
 *
 * One phrase per amount the dial can stand at, in each unit, against each
 * period, which is every week the Time investment view can produce and so every
 * phrase its row on the You tab can state. It is derived rather than listed, so
 * a bound moved, a step retuned or a period added to
 * `data/enums/time_period.yaml` is measured here on the day it lands.
 *
 * Measured on 12 September 2026, when the vocabulary was 115 phrases, against
 * the caption track's 208.00dp in the `list` frame: the shortest is
 * `1 hour a day` at 82.64dp and the longest is `55 minutes every 2 weeks` at
 * 173.01dp, which leaves 34.99dp under the widest week the view can produce.
 *
 * That measurement is also what settles the row's shape rather than taste. Not
 * one of the 115 fits beside the name instead: `Time investment` is 124.40dp of
 * the 196.00dp opens track, so 71.60dp is left there against a shortest phrase
 * of 82.64dp, and a row stating this answer beside its name would be the wrapped
 * two-line row this whole file refuses.
 */
const CAPTIONS: readonly Caption[] = TIME_UNIT_VALUES.flatMap((unit) =>
  amountsFor(unit).flatMap((amount) =>
    TIME_PERIOD_VALUES.map((period): Caption => [
      'list',
      investmentPhrase({ amount, unit, period }),
    ]),
  ),
);

/**
 * Every heading these surfaces can draw over a group of rows.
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
const HEADINGS: readonly Heading[] = [
  // The You tab.
  ['list', GARDEN],
  ['list', NOTIFICATIONS],
  ['list', NOTIFICATIONS_NONE_DELIVERED],
  // The Notifications view's own group, headed with what a refusing phone
  // costs and drawn unheaded otherwise.
  ['list', NONE_DELIVERED],
  ['list', DISPLAY],
  ['list', ACCOUNT],
  // The account, one press behind it.
  ['list', APP],
  // A bed's own settings.
  ['pushed', ENVIRONMENT],
  ['pushed', CONTENTS],
  ['pushed', GREENHOUSE],
  ['pushed', RESTING_AND_REMOVING],
  // A container's.
  ['pushed', CONTAINER],
  ['pushed', SIZE],
];

/**
 * What a screen's own title over a whole list spends at each edge, in dp.
 *
 * Nothing. `ContainerListScreen` draws that title as a bare `Text` carrying
 * `paddingBottom` and no horizontal padding at all, so the gutter
 * `PushedScreen` pays for its listed body is the whole of what stands between
 * those words and the edge of the container.
 */
const LIST_TITLE_INSET = 0;

/**
 * What that title gets, in dp.
 *
 * It is the whole listed body, which is the one place on these surfaces where
 * that track and the heading's own are not the same figure.
 */
const LIST_TITLE_TRACK_DP = trackWithin('pushed', LIST_TITLE_INSET);

/**
 * The one title a screen draws over a whole list.
 *
 * It is measured apart from the headings above rather than beside them, because
 * every claim `HEADINGS` is swept under is false of it. It is a screen's own
 * title over a list rather than a heading over a group of rows within one; it
 * is a bare `Text` with no horizontal padding of its own rather than a
 * `PickGroup` heading standing `PICK_ROW_HEADING_INSET` in from each edge, so
 * what insets it is the frame's own body gutter and nothing else; and it is
 * drawn at `actionTitle`, which is the step the system gives the one thing a
 * screen is asking for, rather than at the uppercase label step a group heading
 * takes. Its track is therefore the whole listed body rather than the heading
 * track, and it is measured at its own step against that.
 *
 * There is one entry because there is one such title: it is the only heading
 * these screens draw outside `PickGroup`. Measuring it under `HEADINGS` read it
 * at the wrong step against the wrong track, which is a guard that fails open,
 * and teaching `HEADINGS` two rules would be keeping the heterogeneous array
 * that produced that.
 */
const LIST_TITLES: readonly string[] = [CONTAINERS];

/**
 * How wide a row's two lines of words are together, in dp.
 *
 * The name is `titleMedium` and the answer is `bodyMedium`, which is what
 * `PickRow` draws them at.
 *
 * @param name - What the row is called.
 * @param answer - What it states beside the name.
 * @returns The width the two really take.
 */
function rowWidth(name: string, answer: string): number {
  return drawnTextWidth(name, 'titleMedium') + drawnTextWidth(answer, 'bodyMedium');
}

describe('a row that opens something', () => {
  it('states its answer beside its name on one line, with the chevron after it', () => {
    // The rows that do not fit rather than the first of them, so a wording
    // change that breaks two is reported as two, and each is measured against
    // the track of the screen it is really drawn on.
    const tooWide = OPENS.filter(
      ([frame, name, answer]) => rowWidth(name, answer) > opensTrackDp(frame),
    );

    expect(tooWide).toStrictEqual([]);
  });
});

describe('a row that states an answer and leads nowhere', () => {
  it('states it beside its name on one line', () => {
    const tooWide = STATES.filter(
      ([frame, name, answer]) => rowWidth(name, answer) > statesTrackDp(frame),
    );

    expect(tooWide).toStrictEqual([]);
  });
});

describe('a caption under a row that opens something', () => {
  it('stands on the one line a caption gets, so the row is two lines and never three', () => {
    const tooWide = CAPTIONS.filter(
      ([frame, caption]) => drawnTextWidth(caption, 'bodyMedium') > captionTrackDp(frame),
    );

    expect(tooWide).toStrictEqual([]);
  });

  it('sweeps every amount a dial holds against every period the catalogue declares', () => {
    // A derived sweep that came to nothing would pass in silence, so what it
    // really covered is claimed rather than left to the measurement quoted over
    // the declaration, which is a dated reading and goes stale without failing.
    for (const unit of TIME_UNIT_VALUES) {
      expect(amountsFor(unit).length).toBeGreaterThan(0);
    }

    expect(CAPTIONS).toHaveLength(
      TIME_UNIT_VALUES.reduce((total, unit) => total + amountsFor(unit).length, 0) *
        TIME_PERIOD_VALUES.length,
    );
  });
});

describe('a heading over a group of rows', () => {
  it('stands on one line, because a wrapped heading is the same broken list a wrapped name is', () => {
    const tooWide = HEADINGS.filter(
      ([frame, heading]) => drawnTextWidth(heading, 'labelSmall') > headingTrackDp(frame),
    );

    expect(tooWide).toStrictEqual([]);
  });
});

describe("a screen's own title over a whole list", () => {
  it('stands on one line at the step it is drawn at, across the body it is drawn in', () => {
    const tooWide = LIST_TITLES.filter(
      (title) => drawnTextWidth(title, 'actionTitle') > LIST_TITLE_TRACK_DP,
    );

    expect(tooWide).toStrictEqual([]);
  });
});
