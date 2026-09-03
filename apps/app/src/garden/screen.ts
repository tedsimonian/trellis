import {
  containerCount,
  containersNamed,
  isResting,
  uniformContainerKind,
  type GardenSpace,
  type Task,
  type UnitPreferences,
} from '@trellis/domain';

import { dayAndShortMonth, instantOn } from '../day/calendar';
import { jobsOn } from '../day/day';
import type { Season } from '../day/season';
import type { AnswerLog } from '../record/answers';
import { drawsSpaceCards, drawsSpaceRow } from './add-entry';
import { needsByPlanting, type Need } from './attention';
import { nextOn, spaceAspect, spaceMeta } from './copy';
import { indexFound, type IndexSearch } from './find';
import { spaceOf, type Garden } from './garden';
import { plantGroups } from './group';
import { containerNameUnder, spaceNameRow, type NameRow } from './naming';
import { plantTally } from './planting';
import { purposeRow, type PurposeRow } from './purpose';
import { restingBand, type RestingBand } from './resting';
import { gardenIndex, type GardenIndex, type SpaceTasks } from './rows';
import { spaceRung, type SpaceRung } from './scale';
import { setupCall, type SetupCall } from './setup';
import { settingsRowLine, type SettingsRowLine } from './space-settings';
import { containerSpecs, outstandingCount } from './spec';
import { nextDayByPlanting, nextDayBySpace } from './upcoming';

/**
 * The Garden tab, as a value.
 *
 * Everything here is a pure function of a garden, a season and a clock, which is
 * what makes the ladder testable without a device: the counts at which the
 * surface changes shape are the whole behaviour of this screen, and a count is
 * the one thing a rendering test is worst at proving.
 *
 * The tab answers "what have I got", and it never answers "what should I do
 * next".
 *
 * **What a space says at rest is chosen rather than collected.** The captain's
 * playtest of 3 September 2026 found the tab hard to read and hard to navigate,
 * and named two causes: the drawn scenes, and the amount of the garden stated at
 * once. So the drawing is gone and a space now states the smallest set of facts
 * a gardener needs in order to choose where to go next: what it is, what is
 * growing in it, which of those is asking, and the two ways on, which are one
 * plant and setting up. Everything else that used to be on this screen is one
 * tap away rather than absent, on `plant.ts` and on `setup.ts`.
 */

/**
 * One space in the switcher under an opened bed.
 *
 * The name and nothing else. It carried a count of what is in the bed until 3
 * September 2026, under a drawing of it; the drawing went with the captain's
 * playtest of that day, and the count went with the drawing rather than in
 * spite of it. A switcher says which places there are and which one is open,
 * and three counts about beds the gardener is not looking at is the crowding
 * that same playtest refused.
 */
export interface SpaceCard {
  readonly spaceId: string;
  readonly name: string;
  readonly current: boolean;
  /**
   * True where the gardener has rested the bed.
   *
   * The switcher marks it and dims nothing. `garden-paused-space.html` is
   * emphatic that a resting bed is never greyed, emptied or drawn faintly: it is
   * a real bed with real plants in it and the gardener chose this.
   */
  readonly resting: boolean;
}

/**
 * One plant in a space, as the list states it.
 *
 * A row and never a chip. The chip row was a picture's caption, and with the
 * picture gone what is left is a list of the plants in a bed, which is what a
 * list is for: one line each, in the order the gardener planted them, with the
 * one fact that decides whether to walk over there on the right of the row.
 *
 * It is the same three-slot row the garden index already draws one level up: a
 * name, a line under it, and one word or one date on the right. Two shapes for
 * one idea is how two surfaces come to disagree about the same garden.
 */
export interface PlantRow {
  /** The planting it is, which is what tapping the row opens. */
  readonly plantingId: string;
  /** What the row says: a crop and a count, or a crop and where it has got to. */
  readonly label: string;
  /**
   * Which thing in the bed it stands in, or null where the bed holds one thing.
   *
   * `containerNameUnder` is the one place that is decided, because the plant's
   * own screen states the same thing and two readings of it would eventually
   * disagree about the same bed.
   */
  readonly where: string | null;
  /** What it is asking for, or null where it is asking for nothing. */
  readonly need: Need | null;
  /**
   * When it will next want something, in words, or null where it has no date.
   *
   * Drawn only where the row is asking for nothing, because the two share the
   * row's one trailing slot. A row with neither carries nothing at all rather
   * than the index's own `Nothing dated`: that word earns its place on a list of
   * beds, where a bed with no date has to be told apart from one nobody has
   * looked at, and here the label already says where the plant has got to.
   */
  readonly next: string | null;
}

/** One space, opened. */
export interface SpaceView {
  readonly spaceId: string;
  readonly name: string;
  /** What it is, under its name: where, which way it faces, how much sun. */
  readonly meta: string;
  /**
   * What is in it, named by kind, which the bar over it has no room for.
   *
   * Drawn at the right of the `This space` heading, over the rows naming what is
   * in the space. The same string the index row and the carousel card already
   * state, so it counts containers and not rows: a container holding three grow
   * bags is three of this count and one row. See `spaceMeta`.
   */
  readonly containers: string;
  /**
   * Every plant in the space, in the order the gardener planted them.
   *
   * All of them and never a shortlist. A plant is what a tap acts on, so a cap
   * would leave one with no way to be reached while its neighbour kept one,
   * which is what the captain's decision of 9 August 2026 rules out. There is no
   * fold either, which the shortlist rung used to need: a row is one line, and a
   * list of forty of them is a list rather than the five rows of wrapped chips a
   * fold was buying its way out of.
   */
  readonly plants: readonly PlantRow[];
  /**
   * True where the gardener has chosen nothing for it, which is where every
   * space starts.
   *
   * It is not "nothing is growing": a bed whose crops are all chosen and none of
   * them in the ground is a bed the gardener has filled in, and telling them it
   * was empty on the day they did is finding 3 of the fourth walkthrough. That
   * space says what it holds the way any other does, in its rows.
   */
  readonly empty: boolean;
  /**
   * The one control that leads to setting the space up, or null where nothing
   * is outstanding.
   *
   * One control and never a list. The captain settled it on 3 September 2026:
   * "If you need the user to set up things then just have simple CTA's that will
   * say let's go to setup instead of showing a huge list of things that they
   * need to do". So what each plant needs to grow in is on the screen this
   * opens, and the space says only that there is something to do there.
   */
  readonly setup: SetupCall | null;
  /**
   * What the gardener said this space is for, as a row at the foot of it.
   *
   * Null where the space names no purpose, which a space built before the
   * question existed does. The row states an answer and never a blank, because
   * a row offering to change something nobody was asked would be the product
   * inventing the question it never put.
   */
  readonly purpose: PurposeRow | null;
  /**
   * What the gardener calls this bed, as the first row of the same block.
   *
   * The bed alone, where the block carried a row per container until 3 September
   * 2026. A bed of fifteen containers put fifteen naming rows on the screen and
   * that is most of what the captain meant by too much shown at once; every one
   * of them is still reached, through Settings, then the container, then what
   * you call them, which is the door `garden-containers.html` already draws.
   */
  readonly nameRow: NameRow;
  /**
   * The way in to what this bed is, as the last row of the same block.
   *
   * Always drawn. `garden-space-settings.html` puts it last and says why: the
   * rows above it are the answers the gardener wrote, and this one is what the
   * product worked out, so the gardener's own words sit above the agent's.
   *
   * Its own heading is `meta` above, which is the same three facts in the same
   * words the app bar states them in. The card is emphatic that there is one
   * wording rather than two, because two would let the bar and the row disagree
   * about the same bed.
   */
  readonly settings: SettingsRowLine;
  /**
   * The band at the top of a resting bed and the one control on it, or null.
   *
   * Null while the bed is being tended, which is every bed until a gardener
   * rests one.
   */
  readonly resting: RestingBand | null;
}

/** The whole screen. */
export interface GardenScreen {
  /** The instant every window state on this screen is derived at. */
  readonly at: Date;
  readonly rung: SpaceRung;
  /** The garden index, where the ladder says the tab opens on it. */
  readonly index: GardenIndex | null;
  /**
   * The field that finds one bed in that index, or null where there is none.
   *
   * Null on every rung below the largest and on every screen that opens on a
   * space, because a field over three rows is a control that costs a press to
   * answer a question the gardener can already see. See `find.ts`.
   */
  readonly search: IndexSearch | null;
  /** The space being looked at, or null while the index is open. */
  readonly space: SpaceView | null;
  /**
   * The row of cards under the space, or null where the ladder draws no row.
   *
   * An empty list is not the same as null: it is the row with nothing on it but
   * the card that adds a space, which is what a garden of one space draws.
   * See `add-entry.ts`.
   */
  readonly carousel: readonly SpaceCard[] | null;
}

/** Everything the screen is derived from. */
export interface GardenInput {
  readonly garden: Garden;
  readonly season: Season;
  /** Today, as the phone's own calendar states it. */
  readonly today: string;
  /** The instant the phone read off its clock, once, at the edge. */
  readonly clock: Date;
  readonly units: UnitPreferences;
  /** The space the gardener last opened, or null for the one the ladder picks. */
  readonly openSpaceId: string | null;
  /** True once the gardener has stepped back up from a space to the index. */
  readonly atIndex: boolean;
  /**
   * Everything the gardener has answered, which is what says a job is behind
   * them.
   *
   * The tab asks which part of the garden is asking, and a job already answered
   * is not asking. It is the same log and the same reading the Tasks screen
   * takes, because a job the day has finished with must not still be lighting a
   * bed up on the tab beside it. `jobsOn` is where both halves of that reading
   * are taken; the day answered today is the half this tab used to miss.
   */
  readonly log: AnswerLog;
  /**
   * The container the tab is drawn in, in dp.
   *
   * Read at the edge with `useContainerWidth`, like every other width in the
   * app, and handed down rather than reached for: `layout/width.ts` states that
   * every reading comes from `useWindowDimensions`, and a rule that reads the
   * window for itself is a rule that cannot be tested without a device.
   *
   * The index is the one thing on this tab that spends it: a row names as many
   * of a space's crops as fit on the line it has, so what a row says depends on
   * how wide the row is.
   */
  readonly trackWidth: number;
  /**
   * What the gardener has typed into the field over a large index.
   *
   * Empty on every other screen and on every rung that draws no field, which is
   * what an untouched field holds and is why it is a string rather than a
   * nullable one: there is no difference between a field nobody has typed in
   * and one they have cleared.
   */
  readonly finding: string;
}

/** Where a space sits on the ground: outdoors, under glass, or inside. */
const EXPOSURE_WORDS = {
  outdoor: 'Outdoors',
  greenhouse: 'In the greenhouse',
  indoor: 'Indoors',
} as const;

/** Everything open in one space today. */
function tasksIn(tasks: readonly Task[], space: GardenSpace): readonly Task[] {
  return tasks.filter((task) => task.garden_space_id === space.id);
}

/**
 * The plants in a space, one row each.
 *
 * The trailing slot is the index row's own and is filled the same way: what the
 * plant is asking for where it is asking for something, and otherwise when it
 * will next want anything. `nextOn` is the index's own wording rather than the
 * bare date the folded panel of quiet containers used to draw, because that
 * panel had a sentence over it saying every date under it was a next one and
 * this list has none.
 *
 * @param space - The space.
 * @param garden - The garden it belongs to, for the crop records behind it.
 * @param tasks - The jobs open in it today.
 * @param context - The instant, the day, and when each planting next wants something.
 * @returns One row per plant, in the order they were planted.
 */
function plantRows(
  space: GardenSpace,
  garden: Garden,
  tasks: readonly Task[],
  context: {
    readonly at: Date;
    readonly shown: string;
    readonly nextByPlanting: ReadonlyMap<string, string>;
  },
): readonly PlantRow[] {
  const needs = needsByPlanting(tasks, context.at);
  return plantGroups(space, garden.crops, garden.climate, context.shown).map((group) => {
    const need = needs.get(group.plantingId) ?? null;
    const next = context.nextByPlanting.get(group.plantingId);
    return {
      plantingId: group.plantingId,
      label: group.label,
      where: containerNameUnder(space, group.containerId),
      need,
      next: need !== null || next === undefined ? null : nextOn(dayAndShortMonth(next)),
    };
  });
}

/**
 * One space, drawn.
 *
 * @param space - The space.
 * @param garden - The garden it belongs to, for the crop records behind it.
 * @param tasks - The jobs open in it today.
 * @param context - The instant, the day, the gardener's units, and when each
 *        planting will next want something.
 * @returns The view.
 */
function spaceView(
  space: GardenSpace,
  garden: Garden,
  tasks: readonly Task[],
  context: {
    readonly at: Date;
    /**
     * The day the screen is speaking about, in `YYYY-MM-DD` form.
     *
     * Today, which is the same day `at` is an instant within, so the rows and
     * the jobs behind them all answer for one day. It fell back to the last day
     * the plan reached until 25 August 2026; see `dayScreen`.
     */
    readonly shown: string;
    readonly units: UnitPreferences;
    /** When each planting will next want something, from the season ahead. */
    readonly nextByPlanting: ReadonlyMap<string, string>;
  },
): SpaceView {
  const containers = containerCount(space);
  const tally = plantTally(space, garden.crops);
  const specs = containerSpecs(space, garden.crops, context.units);

  return {
    spaceId: space.id,
    name: space.name,
    meta: spaceMeta(
      EXPOSURE_WORDS[space.exposure],
      spaceAspect(space.aspect_degrees),
      space.sun_hours_estimate,
    ),
    containers: containersNamed(uniformContainerKind(space.containers), containers),
    plants: plantRows(space, garden, tasks, context),
    // Not "nothing is growing". A space holding three chosen plantings is a
    // space the gardener has told us about, and calling it empty was the screen
    // saying the bed was empty above a row for every crop in it.
    // `garden-planned-planting.html` states the four forms of this sentence and
    // this is its first one: nothing planted and nothing chosen either.
    empty: tally.planted === 0 && tally.planned === 0,
    setup: setupCall(outstandingCount(specs)),
    purpose: purposeRow(space),
    nameRow: spaceNameRow(space),
    settings: settingsRowLine(),
    resting: restingBand(space),
  };
}

/** One control per space, with the one being looked at marked. */
function carouselOf(garden: Garden, current: string): readonly SpaceCard[] {
  return garden.spaces.map((space) => ({
    spaceId: space.id,
    name: space.name,
    current: space.id === current,
    resting: isResting(space),
  }));
}

/** Each space with the jobs open in it, which is what the index is sorted on. */
function spaceTasks(garden: Garden, jobs: readonly Task[]): readonly SpaceTasks[] {
  return garden.spaces.map((space) => ({ space, tasks: tasksIn(jobs, space) }));
}

/**
 * Whether the tab opens on the index rather than on a space.
 *
 * From four spaces upward the index is what the tab opens on, because three
 * cards and the add card fill the carousel row and a fourth space would have to
 * be scrolled to. Opening a space from the index closes it again, which is what
 * `openSpaceId` carries.
 */
function opensOnIndex(rung: SpaceRung, input: GardenInput): boolean {
  if (rung === 'single' || rung === 'carousel') return false;
  return input.atIndex || input.openSpaceId === null;
}

/**
 * Builds the whole screen.
 *
 * @param input - The garden, the season, the clock and what the gardener has open.
 * @returns The screen, ready to draw.
 */
export function gardenScreen(input: GardenInput): GardenScreen {
  // Today, and never the last day the plan reached. The same removal
  // `scenario-coming-back.html` makes on the Tasks screen, made here for the
  // same reason: a bed marked as asking off a plan that ran out last October is
  // the tab claiming work the gardener does not have.
  const shown = input.today;
  const at = instantOn(shown, input.clock);
  const jobs = jobsOn({
    season: input.season,
    date: shown,
    today: input.today,
    at,
    units: input.units,
    log: input.log,
  });
  const rung = spaceRung(input.garden.spaces.length);
  const open = spaceOf(input.garden, input.openSpaceId);

  if (opensOnIndex(rung, input) || open === null) {
    const whole = gardenIndex(
      spaceTasks(input.garden, jobs),
      input.garden.crops,
      at,
      nextDayBySpace(input.season, shown),
      input.trackWidth,
    );
    const { index, search } = indexFound(rung, whole, input.finding);
    return { at, rung, index, search, space: null, carousel: null };
  }

  return {
    at,
    rung,
    index: null,
    search: null,
    space: spaceView(open, input.garden, tasksIn(jobs, open), {
      at,
      shown,
      units: input.units,
      nextByPlanting: nextDayByPlanting(input.season, shown),
    }),
    // Null means no row at all, and an empty list means the row with the add
    // card alone on it, which is what a garden of one space draws.
    // `add-entry.ts` is the one place either of those is decided.
    carousel: drawsSpaceRow(rung)
      ? drawsSpaceCards(rung)
        ? carouselOf(input.garden, open.id)
        : []
      : null,
  };
}
