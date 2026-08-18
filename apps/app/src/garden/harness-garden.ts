import type { ForecastDay } from '@trellis/domain';
import { frostBandFor } from '@trellis/weather/pure';

import { candidateOf, type CandidateSpec } from '../day/season.test-helper';
import { loadSeason, type Season, type SeededDay, type Spaces } from '../day/season';
import {
  gardenSpaceOf,
  type ContainerFixture,
  type PlantingFixture,
  type SpaceFixture,
} from './garden.test-helper';
import type { Garden } from './garden';

/**
 * A garden the visual harness can photograph, and nothing else.
 *
 * **Why it exists.** The garden the app opens on is a module generated at build
 * time from one curated space, so the running app sits on the bottom rung of
 * both ladders: one space and four containers. Two of the three garden surfaces
 * the design system draws are therefore unreachable in the app, and a surface
 * with no picture cannot be reviewed against the prototype. This stands in for
 * the gardener the prototype draws, who has eight spaces and an allotment of
 * fourteen containers.
 *
 * **It goes away when onboarding lands.** The real app reaches both surfaces the
 * moment a gardener has more than one space. What is missing is the flow that
 * creates them, not the data. Delete this file, `use-garden.harness.ts` and the
 * resolver hook in `metro.config.js` when that flow exists.
 *
 * **Nothing here is invented.** Every space goes through the real schema, every
 * crop is one of the three the seeded season curates, every container is a real
 * kind and every job is one of the templates the engine actually writes. This
 * file arranges them and states nothing of its own. Where the prototype names a
 * crop this repository has not curated, the space plants one it has rather than
 * inviting a record that does not exist.
 *
 * **It is never in a shipped bundle.** Nothing the app's entry point imports
 * reaches this file. It enters the graph only when `metro.config.js` is told to
 * prefer a `.harness.ts` sibling, which only the visual harness does.
 */

/** The three crops the seeded season curates, which are the only records the app carries. */
const BASIL = 'basil';
const TOMATO = 'cherry-tomato';
const RADISH = 'radish';

/**
 * The day the fixture is drawn on.
 *
 * Fixed rather than read off the clock, so two runs photograph the same garden.
 * It sits inside the season below, which is what makes the asking rows ask and
 * the quiet rows say when they will next speak up.
 */
export const HARNESS_TODAY = '2027-04-15';

/** The instant within that day every window state is derived at. */
export const HARNESS_CLOCK = new Date('2027-04-15T12:42:00.000Z');

/** How cold a frost job's forecast low is, in the Celsius every source states one in. */
const FROST_LOW_C = -2;

/**
 * The ordinary April day the five gardens that are not about frost are drawn on.
 *
 * A mid-April Minneapolis day, which is the place and the date every one of
 * these fixtures already sits at. The share is above the bright threshold
 * `component-surfaces.html` publishes; the frost garden carries none, because
 * that day's line is the frost sentence and a share it never states would be a
 * figure nobody could see.
 */
const STATUS_DAY_LOW_C = 6;
const STATUS_DAY_HIGH_C = 14;
const STATUS_DAY_SUNSHINE = 0.9;

/** The day the frost garden is drawn on, which is cold rather than mild. */
const STATUS_FROST_DAY_HIGH_C = 4;

/**
 * How a fixture's frost probability is counted, and over how many models.
 *
 * The free tier's own path: four independent national models, which is what
 * every committed forecast recording carries.
 */
const RESOLUTION = 'multi_model';
const STATUS_DAY_MODELS = 4;

/**
 * How many pots stand on the porch step inside the Back beds scene.
 *
 * Two, because `garden-plot.html` draws two of them there and its carousel card
 * for the same containers reads `2 pots`. It is one figure rather than two: the
 * container holds this many pots and the planting puts one plant in each, which
 * is what the card draws and what its `Tomato 2` chip counts.
 */
const PORCH_POTS = 2;

/** The seven beds on the allotment, which is where its containers start. */
const ALLOTMENT_BEDS: readonly ContainerFixture[] = [
  { id: 'plot-bed-one', kind: 'raised_bed', label: 'Bed one' },
  { id: 'plot-bed-two', kind: 'raised_bed', label: 'Bed two' },
  { id: 'plot-bed-three', kind: 'raised_bed', label: 'Bed three' },
  { id: 'plot-bed-four', kind: 'raised_bed', label: 'Bed four' },
  { id: 'plot-bed-five', kind: 'raised_bed', label: 'Bed five' },
  { id: 'plot-bed-six', kind: 'raised_bed', label: 'Bed six' },
  { id: 'plot-bed-seven', kind: 'raised_bed', label: 'Bed seven' },
];

/** The other seven, which is what takes the allotment past the shortlist threshold. */
const ALLOTMENT_REST: readonly ContainerFixture[] = [
  { id: 'plot-cold-frame', kind: 'windowsill_tray', label: 'Seed trays, cold frame' },
  { id: 'plot-strawberry-row', kind: 'ground', label: 'The strawberry row' },
  { id: 'plot-shed-pot', kind: 'pot', label: 'Pot by the shed' },
  { id: 'plot-rhubarb-pot', kind: 'pot', label: 'Rhubarb pot' },
  { id: 'plot-herb-pot', kind: 'pot', label: 'Herb pot, by the gate' },
  { id: 'plot-spare-tray', kind: 'windowsill_tray', label: 'Spare tray' },
  { id: 'plot-bean-trench', kind: 'ground', label: 'The bean trench' },
];

/** Which crop each allotment container holds, one planting apiece. */
const ALLOTMENT_CROPS: Readonly<Record<string, string>> = {
  'plot-bed-one': RADISH,
  'plot-bed-two': RADISH,
  'plot-bed-three': RADISH,
  'plot-bed-four': BASIL,
  'plot-bed-five': BASIL,
  'plot-bed-six': RADISH,
  'plot-bed-seven': RADISH,
  'plot-cold-frame': TOMATO,
  'plot-strawberry-row': BASIL,
  'plot-shed-pot': TOMATO,
  'plot-rhubarb-pot': TOMATO,
  'plot-herb-pot': BASIL,
  'plot-spare-tray': TOMATO,
  'plot-bean-trench': RADISH,
};

/** How many plants each allotment container holds, which is what the drawing spaces out. */
const ALLOTMENT_QUANTITY = 4;

/** One planting per allotment container, named after the container it sits in. */
const ALLOTMENT_PLANTINGS: readonly PlantingFixture[] = [...ALLOTMENT_BEDS, ...ALLOTMENT_REST].map(
  (container) => ({
    id: `${container.id}-planting`,
    container: container.id,
    crop: ALLOTMENT_CROPS[container.id] ?? RADISH,
    quantity: ALLOTMENT_QUANTITY,
  }),
);

/** The eight spaces, in the order the prototype's index lists them. */
const SPACES: readonly SpaceFixture[] = [
  {
    id: 'porch-step',
    name: 'Porch step',
    containers: [{ id: 'porch-pots', kind: 'pot', label: 'pots by the door', quantity: 4 }],
    plantings: [
      { id: 'porch-tomato', container: 'porch-pots', crop: TOMATO, quantity: 2 },
      { id: 'porch-basil', container: 'porch-pots', crop: BASIL, quantity: 2 },
    ],
  },
  {
    id: 'kitchen-sill',
    name: 'Kitchen sill',
    exposure: 'indoor',
    containers: [{ id: 'sill-trays', kind: 'windowsill_tray', label: 'seed trays', quantity: 2 }],
    plantings: [
      { id: 'sill-basil', container: 'sill-trays', crop: BASIL, quantity: 6 },
      { id: 'sill-tomato', container: 'sill-trays', crop: TOMATO, quantity: 4 },
    ],
  },
  {
    id: 'back-beds',
    name: 'Back beds',
    aspect: 180,
    // Capitalised as `garden-plot.html` captions this exact scene, which is the
    // one the card draws: a container's caption states the gardener's own text
    // verbatim, so the casing has to be right in the fixture rather than
    // corrected on the way out.
    containers: [
      { id: 'bed-one', kind: 'raised_bed', label: 'Bed one' },
      { id: 'bed-two', kind: 'raised_bed', label: 'Bed two' },
      // The third container the card's scene draws, under the two beds: two
      // terracotta pots captioned `Porch step`, which its own carousel card
      // calls `2 pots`. Without it the app drew bare ground across the whole
      // lower half of the box, and the pair's colour score read the terracotta
      // the design draws there as a difference.
      { id: 'beds-porch-pots', kind: 'pot', label: 'Porch step', quantity: PORCH_POTS },
    ],
    plantings: [
      { id: 'bed-one-radish', container: 'bed-one', crop: RADISH, quantity: 8 },
      { id: 'bed-two-tomato', container: 'bed-two', crop: TOMATO, quantity: 3 },
      // One plant per pot, and tomato at the seedling stage because the card
      // names both twice: the chip under the scene reads `Tomato 2` and the job
      // on it is `Move the tomato seedlings under cover`, drawn with the same
      // seedling glyph the two beds above it use.
      {
        id: 'beds-porch-tomato',
        container: 'beds-porch-pots',
        crop: TOMATO,
        quantity: PORCH_POTS,
        stage: 'seedling',
      },
    ],
  },
  {
    id: 'allotment',
    name: 'Allotment',
    aspect: 180,
    containers: [...ALLOTMENT_BEDS, ...ALLOTMENT_REST],
    plantings: ALLOTMENT_PLANTINGS,
  },
  {
    id: 'greenhouse',
    name: 'Greenhouse',
    exposure: 'greenhouse',
    containers: [{ id: 'greenhouse-pots', kind: 'pot', label: 'pots', quantity: 6 }],
    plantings: [
      { id: 'greenhouse-tomato', container: 'greenhouse-pots', crop: TOMATO, quantity: 6 },
    ],
  },
  {
    id: 'front-border',
    name: 'Front border',
    containers: [{ id: 'border-ground', kind: 'ground', label: 'the border' }],
    plantings: [{ id: 'border-radish', container: 'border-ground', crop: RADISH, quantity: 9 }],
  },
  {
    id: 'propagator',
    name: 'Propagator',
    exposure: 'indoor',
    containers: [{ id: 'propagator-trays', kind: 'windowsill_tray', label: 'trays', quantity: 2 }],
    plantings: [
      { id: 'propagator-basil', container: 'propagator-trays', crop: BASIL, quantity: 12 },
    ],
  },
  {
    id: 'side-alley',
    name: 'Side alley',
    containers: [{ id: 'alley-bags', kind: 'grow_bag', label: 'grow bags', quantity: 3 }],
    plantings: [{ id: 'alley-tomato', container: 'alley-bags', crop: TOMATO, quantity: 3 }],
  },
];

/**
 * The jobs open on the day the fixture is drawn on.
 *
 * Four spaces are asking and four are not, which is the split the prototype's
 * index draws, and each of the three kinds of pressure a row can be under is on
 * the screen once: a window already past its deadline, a window the weather is
 * closing, and a window that closes on a day that can be named.
 */
const OPEN_TODAY: readonly CandidateSpec[] = [
  {
    id: 'porch-frost',
    space: 'porch-step',
    planting: 'porch-tomato',
    from: '2027-04-15',
    to: '2027-04-18',
    weather: true,
    frostLowC: FROST_LOW_C,
  },
  {
    id: 'sill-late',
    space: 'kitchen-sill',
    planting: 'sill-basil',
    from: '2027-04-13',
    to: '2027-04-15T09:00:00.000Z',
  },
  {
    id: 'beds-by-saturday',
    space: 'back-beds',
    planting: 'bed-one-radish',
    from: '2027-04-14',
    to: '2027-04-18',
  },
  {
    id: 'plot-cold-frame-frost',
    space: 'allotment',
    planting: 'plot-cold-frame-planting',
    from: '2027-04-15',
    to: '2027-04-18',
    weather: true,
    frostLowC: FROST_LOW_C,
  },
  {
    id: 'plot-bed-seven-thin',
    space: 'allotment',
    planting: 'plot-bed-seven-planting',
    from: '2027-04-14',
    to: '2027-04-18',
  },
  {
    id: 'plot-bed-four-stake',
    space: 'allotment',
    planting: 'plot-bed-four-planting',
    from: '2027-04-14',
    to: '2027-04-19',
  },
];

/**
 * When each part of the garden will next want something.
 *
 * A quiet row says when it will next speak up, and that answer is read out of
 * the season ahead rather than off today's jobs, so a fixture that stopped at
 * today would draw eight rows saying nothing is dated. One job per quiet space
 * and per quiet allotment container, on the days the prototype names.
 */
const AHEAD: Readonly<Record<string, readonly string[]>> = {
  '2027-04-20': ['greenhouse-tomato', 'plot-bed-one-planting', 'plot-bed-two-planting'],
  '2027-04-27': ['border-radish', 'plot-bed-three-planting'],
  '2027-05-04': [
    'propagator-basil',
    'alley-tomato',
    'plot-bed-five-planting',
    'plot-bed-six-planting',
  ],
  '2027-05-11': ['plot-strawberry-row-planting', 'plot-shed-pot-planting'],
  '2027-05-18': ['plot-rhubarb-pot-planting', 'plot-herb-pot-planting'],
  '2027-05-25': ['plot-spare-tray-planting', 'plot-bean-trench-planting'],
};

/** Which space each planting belongs to, so a candidate can name it. */
const SPACE_BY_PLANTING: ReadonlyMap<string, string> = new Map(
  SPACES.flatMap((space) =>
    (space.plantings ?? []).map((planting) => [planting.id, space.id] as const),
  ),
);

/**
 * A day of the season ahead: one job per planting that wants something then.
 *
 * The window opens on the day and closes the day after, which is enough for
 * `nextDayBy` to file it and short enough that it never reaches back into the
 * day being drawn.
 *
 * @param date - The day.
 * @param plantings - What wants something on it.
 * @returns The day, in the shape the season holds.
 */
function dayAhead(date: string, plantings: readonly string[]): SeededDay {
  return {
    date,
    released: plantings.map((planting) =>
      candidateOf({
        id: `${planting}-${date}`,
        space: SPACE_BY_PLANTING.get(planting) ?? 'allotment',
        planting,
        from: date,
        to: nextDay(date),
      }),
    ),
  };
}

/** How many milliseconds a day is, for stepping one window's close past its open. */
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The calendar day after a given one.
 *
 * @param date - A day in `YYYY-MM-DD` form.
 * @returns The next day, in the same form.
 */
function nextDay(date: string): string {
  return new Date(new Date(`${date}T00:00:00.000Z`).getTime() + DAY_MS)
    .toISOString()
    .slice(0, date.length);
}

/**
 * The eight spaces, through the real schema.
 *
 * A tuple, because a season is typed as holding at least one space and this is
 * the fixture a season now stands on as well as a garden. `SPACES` is a literal
 * in this file, so the first element is there by construction; the throw is what
 * says so to the type system rather than a case that can happen.
 */
const GARDEN_SPACES = ((): Spaces => {
  const [first, ...rest] = SPACES.map((space) => gardenSpaceOf(space));
  if (first === undefined) throw new Error('The harness garden names no space.');
  return [first, ...rest];
})();

/**
 * The garden the harness draws.
 *
 * The crop records come from the seeded season, because they are the curated
 * ones and there is nowhere else in the app they exist.
 */
export const HARNESS_GARDEN: Garden = {
  spaces: GARDEN_SPACES,
  crops: loadSeason().crops,
};

/**
 * The season those spaces are drawn against: today's jobs, then the season ahead.
 *
 * It carries the fixture's own spaces rather than the seeded one's. Every job
 * below names a space out of `SPACES`, so a season claiming the seeded garden's
 * single bed was a season whose jobs belonged to a garden it did not hold, and
 * every surface that resolves a job's space by identifier correctly said nothing
 * about all of them. It is also what makes the sheet's place line drawable: a
 * garden of one space names no space on any row, by design.
 */
export const HARNESS_SEASON: Season = {
  ...loadSeason(),
  spaces: GARDEN_SPACES,
  days: [
    { date: HARNESS_TODAY, released: OPEN_TODAY.map((spec) => candidateOf(spec)) },
    ...Object.entries(AHEAD).map(([date, plantings]) => dayAhead(date, plantings)),
  ],
};

/**
 * How many beds the crowded garden holds.
 *
 * Twelve is the top of the rung that still draws every container a space has,
 * which is where the re-packing does all of its work: a thirteenth would send
 * the drawing to the shortlist instead and the picture would stop being about
 * how it packs. `scale.ts` states that rung and its reasoning.
 */
const CROWDED_BEDS = 12;

/**
 * The beds of the crowded garden, one crop each of the three the season curates.
 *
 * Numbered rather than named, because a gardener with twelve beds numbers them.
 */
const CROWDED_CONTAINERS: readonly ContainerFixture[] = Array.from(
  { length: CROWDED_BEDS },
  (_unused, index) => ({
    id: `crowded-bed-${String(index + 1)}`,
    kind: 'raised_bed' as const,
    label: `Bed ${String(index + 1)}`,
  }),
);

/** How many plants stand in each of those beds. */
const CROWDED_QUANTITY = 6;

/** The three curated crops, dealt round the beds so no two neighbours match. */
const CROWDED_CROPS = [RADISH, BASIL, TOMATO] as const;

/**
 * A garden crowded enough to make the picture re-pack, and nothing else.
 *
 * The captain settled on 14 August 2026 that a garden too big for the box
 * re-packs into more, smaller columns rather than growing the box taller. No
 * space in the garden above can show it: the prototype's largest holds fourteen
 * containers and three of them ask, so the drawing shortlists to those three and
 * draws them at full size. This is the one garden in the repository that puts
 * every container it has into one fixed box, which is what the re-packing is
 * for.
 *
 * It is a second gardener rather than a ninth space, deliberately. Adding a
 * space to the garden above would move the index's own counts and the sentence
 * under them, and those are the picture the design system is compared against.
 */
const CROWDED_SPACES = ((): Spaces => [
  gardenSpaceOf({
    id: 'crowded-allotment',
    name: 'Twelve beds',
    aspect: 180,
    containers: CROWDED_CONTAINERS,
    plantings: CROWDED_CONTAINERS.map((container, index) => ({
      id: `${container.id}-planting`,
      container: container.id,
      crop: CROWDED_CROPS[index % CROWDED_CROPS.length] ?? RADISH,
      quantity: CROWDED_QUANTITY,
    })),
  }),
])();

/** That garden, with the same curated crop records the garden above draws. */
export const HARNESS_CROWDED_GARDEN: Garden = {
  spaces: CROWDED_SPACES,
  crops: loadSeason().crops,
};

/**
 * The season it is drawn against, which is an empty one.
 *
 * Nothing in this garden is asking for anything, because the surface is about
 * how twelve containers pack into one box and a ring on one of them would be a
 * second thing to look at. The season still has to be the fixture's own spaces,
 * for the reason `HARNESS_SEASON` gives.
 */
export const HARNESS_CROWDED_SEASON: Season = {
  ...loadSeason(),
  spaces: CROWDED_SPACES,
  days: [],
};

/**
 * The six statuses a card can be under, as gardens the harness can photograph.
 *
 * **Why they exist.** `component-status-line.html` settled six statuses on 16
 * August 2026, one glyph and one hue each, and the reviewer's bar is a picture
 * of each beside the card. The season the app opens on releases watering jobs
 * and nothing else, so five of the six are unreachable in a picture without a
 * fixture, and the two gardens above put at most four cards on a day because
 * `renderRule.dayMaxCards` is four.
 *
 * So each of these is one space holding one job, which puts that job on the
 * stage on its own. Nothing here is invented: the crop is one the seeded season
 * curates, the container is a real kind, and every job goes through the same
 * `candidateOf` the tests use, so each card is written by the real templates and
 * its status is derived by the real `cardStatus` rather than asserted.
 *
 * The windows are chosen so each one lands on its own status at `HARNESS_CLOCK`,
 * and the comment on each says which figure puts it there.
 */
export type StatusFixture = 'late' | 'frost' | 'heat' | 'closing' | 'routine' | 'unconfirmed';

/**
 * The same six as a list, in the order the design system's own table reads.
 *
 * Typed against the union so a seventh status cannot be added without a garden
 * to photograph it in.
 */
export const STATUS_KEYS: readonly StatusFixture[] = [
  'late',
  'frost',
  'heat',
  'closing',
  'routine',
  'unconfirmed',
];

/** The one bed each status garden holds, labelled for the status it is drawn for. */
function statusSpace(status: StatusFixture): SpaceFixture {
  return {
    id: `status-${status}`,
    name: `The ${status} bed`,
    containers: [{ id: `status-${status}-bed`, kind: 'raised_bed', label: 'the bed' }],
    plantings: [
      { id: `status-${status}-planting`, container: `status-${status}-bed`, crop: RADISH },
    ],
  };
}

/**
 * The job each status garden opens on.
 *
 * Every window is stated against `HARNESS_TODAY`, which is a Thursday, so the
 * weekday a kicker names is the one written beside it here.
 *
 * **A window has to hold its status for the whole of that day, not at one
 * instant of it.** The day is not drawn at the fixture's own clock: `dayScreen`
 * shows the last day the season reaches and reads it at the time of day it is
 * now, so the instant behind a picture is whatever hour the capture ran at. A
 * window that crossed a threshold at noon would photograph as two different
 * statuses depending on when the shutter went, which is exactly what happened on
 * 16 August 2026. `harness-garden.test.ts` sweeps the whole day for that reason.
 */
const STATUS_JOBS: Readonly<Record<StatusFixture, CandidateSpec>> = {
  // Closed a millisecond into the day, which is the one shape a late card can
  // take. `coversDay` in `day/day.ts` requires the window to touch the day being
  // drawn, and `taskWindowState` requires the instant to be past its end, so the
  // day's own late card is always one that ran out during it. Closing at the
  // very top of the day leaves every instant of the day but that first
  // millisecond drawing it late.
  late: { id: 'status-late-job', from: '2027-04-11', to: '2027-04-15T00:00:00.001Z' },
  // A night that kills, closing on the Saturday. The frost template is what
  // `frostLowC` asks for.
  frost: { id: 'status-frost-job', from: '2027-04-15', to: '2027-04-18', frostLowC: FROST_LOW_C },
  // A run of hot days, on the same window, so the two weather cards differ by
  // exactly the thing the design system says has to tell them apart.
  heat: { id: 'status-heat-job', from: '2027-04-15', to: '2027-04-18', weather: true },
  // Seven of a nine-day window already spent at the top of the day and eight of
  // it by the end, so the whole day is past the three quarters the closing
  // status is defined at, with one day left to run.
  closing: { id: 'status-closing-job', from: '2027-04-08', to: '2027-04-17' },
  // A fifth of an eight-day window spent, which is comfortable, closing on the
  // Wednesday.
  routine: { id: 'status-routine-job', from: '2027-04-14', to: '2027-04-22' },
  // A window that closed with nothing said, which is a gap in the record rather
  // than a job going wrong.
  unconfirmed: {
    id: 'status-unconfirmed-job',
    from: '2027-04-14',
    to: '2027-04-17',
    asksAbout: 'status-routine-job',
  },
};

/**
 * What the card in each status garden says over its headline.
 *
 * The windows above were chosen to land on these, so this is the fixture saying
 * what it is for rather than a second copy of the product's own words:
 * `harness-garden.test.ts` runs the real `statusKicker` over each fixture and
 * fails if any of them stops being true.
 *
 * The visual harness waits for one of these before the shutter, and
 * `tools/visual-harness/src/surfaces.test.ts` looks for it in this file. Four of
 * the six are composed at run time from a slack and a weekday, so a check
 * reading only the copy modules could not see them, and a stale one costs a
 * whole capture run.
 */
export const STATUS_KICKERS: Readonly<Record<StatusFixture, string>> = {
  late: 'Still open, 1 day past',
  frost: 'Frost before Saturday',
  heat: 'Heat before Saturday',
  closing: 'Tomorrow is the last day',
  routine: 'Any day up to Wednesday',
  unconfirmed: 'Nothing written down',
};

/**
 * The garden behind one status: one space, one bed, one plant.
 *
 * @param status - Which of the six the card on it is under.
 * @returns The garden, with the seeded season's own curated crop records.
 */
export function statusGarden(status: StatusFixture): Garden {
  return { spaces: statusSpaces(status), crops: loadSeason().crops };
}

/** That garden's one space, as the non-empty list a season and a garden both take. */
function statusSpaces(status: StatusFixture): Spaces {
  return [gardenSpaceOf(statusSpace(status))];
}

/**
 * The day's own weather in each status garden, which the header states.
 *
 * The season these gardens are cut from is the seeded one, whose recording runs
 * seven days from August 2026 and reaches nothing at `HARNESS_TODAY`, so every
 * status picture used to head itself with the offline band instead of the
 * weather. A fixture claiming a frost on the stage and saying it does not know
 * the weather at the top of the same screen is a fixture that cannot photograph
 * either. So each of the six carries the day it is drawn for.
 *
 * Nothing is invented past what the status already claims. The frost garden
 * takes the same `FROST_LOW_C` its own card is written from, so the header and
 * the card state one night once. The other five take an ordinary April day, and
 * they carry a sunshine share above the bright threshold because
 * `component-surfaces.html` measured the real distribution and put 82.6 per cent
 * of recorded days there: a fixture drawing a sky word should draw the one a
 * gardener actually reads most mornings.
 *
 * @param status - Which of the six.
 * @returns The forecast row for `HARNESS_TODAY`.
 */
function statusWeather(status: StatusFixture): ForecastDay {
  const freezing = status === 'frost';
  const probability = freezing ? 1 : 0;
  return {
    date: HARNESS_TODAY,
    temperature_min_c: freezing ? FROST_LOW_C : STATUS_DAY_LOW_C,
    temperature_max_c: freezing ? STATUS_FROST_DAY_HIGH_C : STATUS_DAY_HIGH_C,
    precipitation_mm: 0,
    precipitation_probability: null,
    soil_temperature_c: null,
    sunshine_fraction: freezing ? null : STATUS_DAY_SUNSHINE,
    // Null on both, because no rule reads either yet and a fixture may not
    // invent a reading the product has no threshold for.
    wind_speed_max_kmh: null,
    reference_evapotranspiration_mm: null,
    frost_probability: probability,
    // Derived rather than stated, so a fixture cannot carry a band its own
    // probability would not produce.
    frost_band: frostBandFor(probability, RESOLUTION),
    frost_probability_resolution: RESOLUTION,
    frost_member_count: STATUS_DAY_MODELS,
  };
}

/**
 * The season behind it: one day, holding that one job.
 *
 * One job rather than six, because the day shows at most
 * `renderRule.dayMaxCards` of them and a stack would put the status being
 * photographed behind however many the order put in front of it.
 *
 * @param status - Which of the six.
 * @returns The season, on that garden's own space.
 */
export function statusSeason(status: StatusFixture): Season {
  const seeded = loadSeason();
  return {
    ...seeded,
    forecast: { ...seeded.forecast, days: [statusWeather(status)] },
    spaces: statusSpaces(status),
    days: [
      {
        date: HARNESS_TODAY,
        released: [
          candidateOf({
            ...STATUS_JOBS[status],
            space: `status-${status}`,
            planting: `status-${status}-planting`,
          }),
        ],
      },
    ],
  };
}
