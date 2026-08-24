import {
  containerCount,
  containersNamed,
  isResting,
  uniformContainerKind,
  type GardenSpace,
  type HeldNote,
  type Task,
  type UnitPreferences,
} from '@trellis/domain';

import { dayAndMonth, instantOn } from '../day/calendar';
import { jobsOn } from '../day/day';
import { dayOf, type Season } from '../day/season';
import type { AnswerLog } from '../record/answers';
import { drawsSpaceCards, drawsSpaceRow } from './add-entry';
import { needsByContainer, quietContainers, type Need, type QuietContainer } from './attention';
import {
  NOTHING_TO_DO_IN_ANY,
  RESTING,
  askingOfAll,
  quietContainersHeading,
  shortlistMeta,
  soonestLine,
  spaceAspect,
  spaceMeta,
  spaceSummary,
} from './copy';
import { nameRows, type NameRow } from './naming';
import { restingBand, type RestingBand } from './resting';
import { settingsRowLine, type SettingsRowLine } from './space-settings';
import { purposeRow, type PurposeRow } from './purpose';
import type { Garden } from './garden';
import { spaceOf } from './garden';
import { plantGroups, type PlantGroup } from './group';
import { plantTally, plantsByContainer } from './planting';
import { plotScene, type PlotScene } from './plot';
import { gardenIndex, type GardenIndex, type SpaceTasks } from './rows';
import { containerRung, spaceRung, type SpaceRung } from './scale';
import { waitingToSow, type WaitingToSow } from './sowing-opens';
import { containerSpecs, outstandingCount, type ContainerSpec } from './spec';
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
 * next". The jobs it lists are the ones belonging to the space being looked at,
 * drawn with the same card the Tasks screen uses, because two drawings of one
 * job would be two claims about it.
 */

/** One card in the space carousel. */
export interface SpaceCard {
  readonly spaceId: string;
  readonly name: string;
  /** How much is in it, which is the fact the drawing is too small to carry. */
  readonly meta: string;
  readonly current: boolean;
  /** The space's own shape, for the drawing on the card. */
  readonly scene: PlotScene;
  /**
   * True where the gardener has rested the bed.
   *
   * The card says so in two ways and dims nothing: the drawing's own box takes
   * the dashed boundary this system already spends on a thing that is here and
   * not being asked of, and the slot that says when the space will next want
   * something reads the word instead. `garden-paused-space.html` is emphatic
   * that a resting bed is never greyed, emptied or drawn faintly: it is a real
   * bed with real plants in it and the gardener chose this.
   */
  readonly resting: boolean;
}

/** One space, opened. */
export interface SpaceView {
  readonly spaceId: string;
  readonly name: string;
  /** What it is, under its name: where, which way it faces, how much sun. */
  readonly meta: string;
  /**
   * What is in it, named by kind, which the bar over it no longer has room for.
   *
   * The fourth fact of the meta line until 20 August 2026, when four facts beside
   * a 98dp back control wrapped the bar and pushed the whole screen down a line.
   * It is drawn at the right of the `This space` heading, over the rows naming
   * what is in the space. The same string the index row and the carousel card
   * already state, so it counts containers and not rows: a container holding
   * three grow bags is three of this count and one row. See `spaceMeta`.
   */
  readonly containers: string;
  /**
   * How many containers there are and how many are asking, or null.
   *
   * Only where the scene has stopped drawing all of them, which is the one place
   * the gardener has to be told that the picture is a shortlist rather than the
   * whole garden.
   */
  readonly shortlist: string | null;
  /**
   * How many containers the drawing shows, of how many there are, or null.
   *
   * The figure at the right of the heading over a shortlisted drawing, and null
   * everywhere the drawing is the whole space: a heading saying four of four is
   * the screen telling the gardener something they can already see.
   */
  readonly askingCount: string | null;
  readonly scene: PlotScene;
  /** What each container is asking for, which is what a ring on the scene means. */
  readonly needs: ReadonlyMap<string, Need>;
  /**
   * Every group in the space, in the order the gardener planted them, or none.
   *
   * All of them or none of them, and never a shortlist of them. A group is what
   * a tap acts on, so a cap would leave one with no way to be reached while its
   * neighbour kept one, which is what the captain's decision of 9 August 2026
   * rules out. See `group.ts`.
   *
   * None on a shortlisted space, which is the captain's decision of 18 August
   * 2026 and the one rung `garden-scale.html` draws with no chip row under the
   * picture. The row states what is growing, and above the shortlist threshold
   * the picture above it has already stopped claiming to be the whole space: on
   * a fourteen container garden the row was fifteen chips over five rows, which
   * is most of a screen of scrolling before the panel naming the containers the
   * drawing left out is reached. It is all of them or none of them here for the
   * same reason it is never a cap, and none is what this rung draws.
   *
   * The counted field is reached from a chip and from nowhere else, so it is out
   * of reach on this rung as well. Named here so the gap is a known one rather
   * than something a build discovers: reaching a group on a large space needs a
   * surface the design system has not drawn.
   */
  readonly groups: readonly PlantGroup[];
  /** The jobs open in this space today, in the order the day would hand them over. */
  readonly tasks: readonly Task[];
  /** The containers the scene is not drawing, or empty where it draws them all. */
  readonly quiet: readonly QuietContainer[];
  /** What the panel holding them is called, or null where there is no panel. */
  readonly quietHeading: string | null;
  /** What that panel says under its heading, or null where there is no panel. */
  readonly quietSentence: string | null;
  /**
   * The crops here that are waiting on a sowing window, each with its two dates.
   *
   * Empty on a space whose drawing has become a shortlist, for the same reason
   * `groups` is: the rung `garden-scale.html` draws with no chip row under the
   * picture draws no roll call of any kind, and a list of sentences where the
   * chips were told is the same wall of rows by another name.
   *
   * See `sowing-opens.ts`. It is the only thing on this screen that reads what
   * the engine held back.
   */
  readonly waiting: readonly WaitingToSow[];
  /** One card per planting: what it needs to grow in, and whether they have it. */
  readonly specs: readonly ContainerSpec[];
  /** How many of those marks are not "have it". */
  readonly outstanding: number;
  /**
   * True where the gardener has chosen nothing for it, which is where every
   * space starts.
   *
   * It is not "nothing is growing": a bed whose crops are all chosen and none of
   * them in the ground is a bed the gardener has filled in, and telling them it
   * was empty on the day they did is finding 3 of the fourth walkthrough. That
   * space says what it holds the way any other does, in its chips.
   */
  readonly empty: boolean;
  /**
   * What the gardener said this space is for, as the row at the foot of it.
   *
   * Null where the space names no purpose, which a space built before the
   * question existed does. The row states an answer and never a blank, because
   * a row offering to change something nobody was asked would be the product
   * inventing the question it never put.
   */
  readonly purpose: PurposeRow | null;
  /**
   * What the gardener calls this space and each thing in it, as the rows above
   * the purpose row in the same block.
   *
   * Always at least one, unlike the purpose row: every space carries a name and
   * every container carries a label, because the schema will take neither
   * without one. See `naming.ts`.
   */
  readonly names: readonly NameRow[];
  /**
   * The way in to what this bed is, as the last row of the same block.
   *
   * Always drawn. `garden-space-settings.html` puts it last and says why: the
   * three rows above it are the answers the gardener wrote, and this one is what
   * the product worked out, so the gardener's own words sit above the agent's.
   *
   * Its own heading is `meta` above, which is the same three facts in the same
   * words the app bar states them in. The card is emphatic that there is one
   * wording rather than two, because two would let the bar and the row disagree
   * about the same bed.
   *
   * How this space goes was the last row of this block until 24 August 2026. It
   * is on the screen this row opens now, in that card's `Resting and removing`
   * group, so deleting a bed has one door rather than two.
   */
  readonly settings: SettingsRowLine;
  /**
   * The band at the top of a resting bed and the one control on it, or null.
   *
   * Null while the bed is being tended, which is every bed until a gardener
   * rests one. The control stands where the jobs would have been, because on a
   * resting bed there are none and an empty column under a band saying the
   * product has stopped asking would say the same thing twice.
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
  /** The space being looked at, or null while the index is open. */
  readonly space: SpaceView | null;
  /**
   * The row of cards under the plot, or null where the ladder draws no row.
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
}

/** Where a space sits on the ground: outdoors, under glass, or inside. */
const EXPOSURE_WORDS = {
  outdoor: 'Outdoors',
  greenhouse: 'In the greenhouse',
  indoor: 'Indoors',
} as const;

/**
 * What the panel of quiet containers says under its heading.
 *
 * The soonest date any of them has, so a shortlist is a statement rather than a
 * truncation: the gardener is told both that there are more and that none of
 * them wants anything before that day.
 *
 * The day and the month spelled out, which is how `garden-scale.html` writes it
 * in this sentence: it is prose rather than a row, and a weekday would be the
 * window bar's form on a date that can be a season away.
 */
function quietSentenceOf(quiet: readonly QuietContainer[]): string | null {
  if (quiet.length === 0) return null;
  const soonest = quiet.find((container) => container.nextDate !== null)?.nextDate;
  return soonest === undefined || soonest === null
    ? NOTHING_TO_DO_IN_ANY
    : soonestLine(dayAndMonth(soonest));
}

/** Everything open in one space today. */
function tasksIn(tasks: readonly Task[], space: GardenSpace): readonly Task[] {
  return tasks.filter((task) => task.garden_space_id === space.id);
}

/**
 * One space, drawn.
 *
 * @param space - The space.
 * @param garden - The garden it belongs to, for the crop records behind it.
 * @param tasks - The jobs open in it today.
 * @param context - The instant, the gardener's units, what they have marked, and
 *        when each planting will next want something.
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
     * Today, which is the same day `at` is an instant within, so the picture,
     * the jobs and the chips under them all answer for one day. It fell back to
     * the last day the plan reached until 25 August 2026; see `dayScreen`.
     */
    readonly shown: string;
    readonly units: UnitPreferences;
    /** When each planting will next want something, from the season ahead. */
    readonly nextByPlanting: ReadonlyMap<string, string>;
    /**
     * What the shown day decided not to ask for, in the closed vocabulary.
     *
     * The shown day and not today, so the sentences under the chips answer for
     * the same day the picture and the jobs above them do.
     */
    readonly held: readonly HeldNote[];
  },
): SpaceView {
  const needs = needsByContainer(space, tasks, context.at);
  const asking = new Set(needs.keys());
  const plants = plantsByContainer(space, garden.crops);
  const containers = containerCount(space);
  const held = containersNamed(uniformContainerKind(space.containers), containers);
  const tally = plantTally(space, garden.crops);
  const shortlisted = containerRung(containers) === 'asking';
  const specs = containerSpecs(space, garden.crops, context.units);
  const quiet = shortlisted ? quietContainers(space, asking, context.nextByPlanting, plants) : [];

  return {
    spaceId: space.id,
    name: space.name,
    meta: spaceMeta(
      EXPOSURE_WORDS[space.exposure],
      spaceAspect(space.aspect_degrees),
      space.sun_hours_estimate,
    ),
    containers: held,
    shortlist: shortlisted ? shortlistMeta(held, asking.size) : null,
    askingCount: shortlisted ? askingOfAll(asking.size, containers) : null,
    scene: plotScene({ space, plants, asking }),
    needs,
    groups: shortlisted ? [] : plantGroups(space, garden.crops, garden.climate, context.shown),
    waiting: shortlisted ? [] : waitingToSow(space, garden.crops, context.held),
    tasks,
    quiet,
    quietHeading: quiet.length === 0 ? null : quietContainersHeading(quiet.length),
    quietSentence: quietSentenceOf(quiet),
    specs,
    outstanding: outstandingCount(specs),
    // Not "nothing is growing". A space holding three chosen plantings is a
    // space the gardener has told us about, and calling it empty was the screen
    // saying the bed was empty above a chip for every crop in it.
    // `garden-planned-planting.html` states the four forms of this sentence and
    // this is its first one: nothing planted and nothing chosen either.
    empty: tally.planted === 0 && tally.planned === 0,
    purpose: purposeRow(space),
    names: nameRows(space),
    settings: settingsRowLine(),
    resting: restingBand(space),
  };
}

/**
 * One card per space, each with the shape of the place on it.
 *
 * The card's drawing carries no ring, because the row of cards is a switcher and
 * a hue on one of them would be a second claim about a space the index already
 * makes in words. It does carry the plants: every space card
 * `garden-scale.html` draws has something growing in it, and a place drawn empty
 * says the place is empty.
 *
 * A resting card says so where the count would have been.
 * `garden-paused-space.html`: "A card has room for one line under the name and
 * the count is the thing that gives way, because *Resting* is the more useful
 * of the two at that size."
 */
function carouselOf(garden: Garden, current: string): readonly SpaceCard[] {
  const nothingAsking = new Set<string>();
  return garden.spaces.map((space) => ({
    spaceId: space.id,
    name: space.name,
    meta: isResting(space)
      ? RESTING
      : spaceSummary(plantTally(space, garden.crops), containerCount(space)),
    current: space.id === current,
    resting: isResting(space),
    scene: plotScene({
      space,
      plants: plantsByContainer(space, garden.crops),
      asking: nothingAsking,
      drawnAs: 'thumbnail',
    }),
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
  // same reason: a bed ringed as asking off a plan that ran out last October is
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
    const index = gardenIndex(
      spaceTasks(input.garden, jobs),
      input.garden.crops,
      at,
      nextDayBySpace(input.season, shown),
      input.trackWidth,
    );
    return { at, rung, index, space: null, carousel: null };
  }

  return {
    at,
    rung,
    index: null,
    space: spaceView(open, input.garden, tasksIn(jobs, open), {
      at,
      shown,
      units: input.units,
      nextByPlanting: nextDayByPlanting(input.season, shown),
      held: dayOf(input.season, shown)?.held ?? [],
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
