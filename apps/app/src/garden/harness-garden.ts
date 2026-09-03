import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  BASE_URGENCY_BY_FAMILY,
  formatIsoDate,
  parseIsoDate,
  type ForecastDay,
  type HeldNote,
  type StageKey,
  type TaskCandidate,
} from '@trellis/domain';
import { SOW_DIRECT_FIELDS, sowingOutlookFor } from '@trellis/task-engine';
import { frostBandFor } from '@trellis/weather/pure';

import { FROST_LOW_C, candidateOf, type CandidateSpec } from '../day/season.test-helper';
import { loadSeason, type Season, type SeededDay, type Spaces } from '../day/season';
import {
  curatedCrop,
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
 * with no picture cannot be reviewed against the design system's own cards. So
 * this file states three gardens, one per rung of the ladder those cards draw:
 * the three spaces `garden-plot.html` carries a carousel over, the seven
 * `garden-scale.html` sorts into an index, and the one allotment of fourteen
 * containers it opens on rung three. They are three gardens and not one,
 * because no single garden can be on two rungs of the ladder at once.
 *
 * **It goes away when onboarding lands.** The real app reaches both surfaces the
 * moment a gardener has more than one space. What is missing is the flow that
 * creates them, not the data. Delete this file, `use-garden.harness.ts` and the
 * resolver hook in `metro.config.js` when that flow exists.
 *
 * **Nothing here is invented.** Every space goes through the real schema, every
 * crop is a curated record out of `CROP_CATALOGUE`, every container is a real
 * kind and every job is one of the templates the engine actually writes. This
 * file arranges them and states nothing of its own.
 *
 * **It plants what the cards plant, wherever the catalogue curates it.**
 * The catalogue has held every curated record since onboarding landed on 12
 * August 2026, and the app hands the whole of it to the garden it draws, so the
 * old rule that this fixture could reach only the seeded season's three crops
 * stopped being true that day. Seven of the cards' crops are still
 * uncurated and each one is named where it is stood in for: `ALLOTMENT_CROPS`
 * carries six of them and the greenhouse carries the seventh. A stand-in is the
 * curated crop whose drawn silhouette is nearest, because the silhouette and its
 * two colours are the whole of what a plant glyph can carry.
 *
 * **It is never in a shipped bundle.** Nothing the app's entry point imports
 * reaches this file. It enters the graph only when `metro.config.js` is told to
 * prefer a `.harness.ts` sibling, which only the visual harness does.
 */

/**
 * The curated crops the cards' own gardens name, by slug.
 *
 * Each one is a record in `data/crops`, so a garden built out of these is a
 * garden the app could really hold. The four stand-in constants below are kept
 * apart from these, because a stand-in is a statement about what the catalogue
 * is missing rather than about what the cards drew.
 */
const BASIL = 'basil';
const TOMATO = 'cherry-tomato';
const RADISH = 'radish';
const LETTUCE = 'lettuce';
const SQUASH = 'squash';
const BEETROOT = 'beetroot';
const CABBAGE = 'cabbage';
const BEAN = 'bush-bean';
const PEPPER = 'sweet-pepper';

/**
 * The curated crops that stand in for one the repository has not curated.
 *
 * Nearest silhouette rather than nearest name, because a glyph carries a shape
 * and two colours and nothing else: an allium is the upright bunch of leaves an
 * onion, a leek and an asparagus spear all read as, a root is the shape a potato
 * is lifted as, and chard is the leaf-and-stalk clump rhubarb draws. Every use
 * of one names the card's own crop beside it.
 */
const ALLIUM = 'spring-onion';
const ROOT = 'carrot';
const LOW_ROSETTE = 'spinach';
const LEAF_STALK = 'swiss-chard';

/**
 * The curated record behind every crop a set of spaces plants, keyed by slug.
 *
 * The same shape the app itself carries: `restore.ts` reads `CROP_CATALOGUE` and
 * keeps the records for the crops the gardener actually grows, so a fixture that
 * handed over the whole catalogue would be drawing a garden no gardener has.
 * `curatedCrop` refuses a slug the catalogue does not hold, which is what stops
 * this file naming a crop that does not exist.
 *
 * @param spaces - The spaces whose plantings are to be drawn.
 * @returns One curated record per crop planted in any of them.
 */
function curatedCropsIn(spaces: Spaces): ReadonlyMap<string, CropRecord> {
  const grown = new Map<string, CropRecord>();
  for (const space of spaces) {
    for (const planting of space.plantings)
      grown.set(planting.crop_slug, curatedCrop(planting.crop_slug));
  }
  return grown;
}

/**
 * The day the fixture is drawn on.
 *
 * Fixed rather than read off the clock, so two runs photograph the same garden.
 * It sits inside the season below, which is what makes the asking rows ask and
 * the quiet rows say when they will next speak up.
 */
export const HARNESS_TODAY = '2027-04-15';

/** How the fields of an ISO date are ordered, so a parse names them once. */
const ISO_FIELDS = { year: 0, month: 1, day: 2 } as const;

/**
 * An instant that reads as the same calendar day and hour wherever it is read.
 *
 * **The two pinned clocks below cannot be written as a UTC instant.** The app
 * reads the device's own calendar for what day it is and how far through the day
 * it is, which `apps/app/src/day/calendar.ts` argues for: the gardener is
 * standing in the garden holding the phone. So one fixed UTC instant is a
 * different date in Seoul from the one it is in Chicago, and it is a different
 * share of the day again, which puts the window bar's notch somewhere else along
 * its track. A picture frozen on one machine would then be a red run on the
 * next, and `tools/visual-harness/baseline` is exactly that picture.
 *
 * Chrome cannot be told to answer a chosen timezone here: the browser is reached
 * through a bridge process that outlives any one run, so `TZ` on a command never
 * gets to it. Measured on 2026-08-22, on a fresh session, twice.
 *
 * Building the instant from local fields is the cure that needs nothing outside
 * the app. The clock reads the same day and the same hour on every machine, and
 * the UTC instant behind it moves instead, which is the half nothing draws.
 * The one assumption is that the capture machine is between UTC-11 and UTC+12,
 * so that the instant stays inside the same UTC day the season keys its rows on.
 *
 * @param date - The day, in `YYYY-MM-DD` form.
 * @param hour - The hour of that day, in the reader's own timezone.
 * @returns The instant.
 */
function localInstant(date: string, hour: number): Date {
  const fields = date.split('-').map(Number);
  return new Date(
    fields[ISO_FIELDS.year] ?? 0,
    (fields[ISO_FIELDS.month] ?? 1) - 1,
    fields[ISO_FIELDS.day] ?? 1,
    hour,
  );
}

/**
 * The hour of the day both pinned clocks stand at.
 *
 * Midday, so that the instant is as far from either midnight as it can be and a
 * timezone the assumption above did not allow for moves the date rather than
 * silently drawing the small hours.
 */
const PINNED_HOUR = 12;

/** The instant within that day every window state is derived at. */
export const HARNESS_CLOCK = localInstant(HARNESS_TODAY, PINNED_HOUR);

/**
 * The day the seeded season is photographed on.
 *
 * Midday on the third day the seeded forecast covers, which is a Thursday. The
 * hour matters as much as the day: the window bar's notch is placed by
 * `instantWithinDay` in `apps/app/src/day/calendar.ts`, so a run at a different
 * hour draws the notch in a different place and the picture is a function of
 * when the shutter went.
 *
 * A named day rather than one read off the artefact, because no field in it
 * answers this question: the artefact states which days it covers and says
 * nothing about which of them a picture should be taken on, and an hour cannot
 * be derived at all. `harness-clock-pin.test.ts` is the gate that holds it
 * inside the forecast the artefact does state, so moving the seed moves this or
 * fails.
 */
export const SEEDED_DAY = '2026-08-20';

/** The instant the seeded season is drawn at, on the day above. */
export const SEEDED_CLOCK = localInstant(SEEDED_DAY, PINNED_HOUR);

/**
 * The ordinary April day every fixture that is not about frost is drawn on.
 *
 * A mid-April Minneapolis day, which is the place and the date every one of
 * these fixtures already sits at. The share is above the bright threshold
 * `component-surfaces.html` publishes; the frost garden carries none, because
 * that day's line is the frost sentence and a share it never states would be a
 * figure nobody could see.
 */
const MILD_DAY_LOW_C = 6;
const MILD_DAY_HIGH_C = 14;
const MILD_DAY_SUNSHINE = 0.9;

/** The day the frost garden is drawn on, which is cold rather than mild. */
const FROST_DAY_HIGH_C = 4;

/**
 * How a fixture's frost probability is counted, and over how many models.
 *
 * The free tier's own path: four independent national models, which is what
 * every committed forecast recording carries.
 */
const RESOLUTION = 'multi_model';
const FIXTURE_DAY_MODELS = 4;

/**
 * The readings every fixture day carries and no rule reads.
 *
 * Null rather than a figure on all four, because a fixture may not invent a
 * reading the product has no threshold for. Shared so that a rule which starts
 * reading one of them finds one place to answer rather than several.
 */
const UNREAD_READINGS = {
  precipitation_mm: 0,
  precipitation_probability: null,
  wind_speed_max_kmh: null,
  reference_evapotranspiration_mm: null,
  frost_probability_resolution: RESOLUTION,
  frost_member_count: FIXTURE_DAY_MODELS,
} as const;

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

/** What one allotment container holds, where the container says more than a crop. */
interface AllotmentPlanting {
  /** The curated crop, by slug. */
  readonly crop: string;
  /** How many plants, where the card's own drawing counts them. */
  readonly quantity?: number;
  /** How far along, where the card's own glyph says which stage it drew. */
  readonly stage?: StageKey;
}

/**
 * Which crop each allotment container holds, one planting apiece.
 *
 * `garden-scale.html` names a crop on eleven of the fourteen. Its quiet list writes
 * five of them, from bed one naming onions to bed six naming leeks; its two
 * cards name the radishes in bed seven and the squash in the cold frame; and
 * four container labels are themselves a crop, which is the strawberry row, the
 * rhubarb pot, the herb pot and the bean trench. Bed four is named by its drawing instead: a
 * growing rosette, which is what lettuce is drawn as. The pot by the shed and
 * the spare tray name nothing at all and plant what the garden already grows.
 *
 * Five of the eleven are curated and are planted as written. The other six carry
 * the card's own word in a comment beside the stand-in, so a reader can
 * check the claim against `data/crops` and disprove it the day one is curated.
 *
 * The three containers the drawing shortlists carry a count and a stage as well,
 * because the card draws their plants rather than only naming them: two
 * growing rosettes in bed four, two seedlings in bed seven and four sown marks
 * across the cold frame.
 */
const ALLOTMENT_CROPS: Readonly<Record<string, AllotmentPlanting>> = {
  // Onions. No bulb onion is curated, and the allium is the shape one is drawn as.
  'plot-bed-one': { crop: ALLIUM },
  // Asparagus. Not curated, and its spears read as the same upright allium bunch.
  'plot-bed-two': { crop: ALLIUM },
  // Potatoes. Not curated, and a tuber is lifted the way the root silhouette is.
  'plot-bed-three': { crop: ROOT },
  'plot-bed-four': { crop: LETTUCE, quantity: 2 },
  // Brassicas. The card names the family rather than a crop, and cabbage is one.
  'plot-bed-five': { crop: CABBAGE },
  // Leeks. Not curated, and an allium again.
  'plot-bed-six': { crop: ALLIUM },
  'plot-bed-seven': { crop: RADISH, quantity: 2, stage: 'seedling' },
  'plot-cold-frame': { crop: SQUASH, quantity: 4, stage: 'sown' },
  // Strawberries. Not curated, and a low rosette is the clump one grows as.
  'plot-strawberry-row': { crop: LOW_ROSETTE },
  'plot-shed-pot': { crop: TOMATO },
  // Rhubarb. Not curated, and chard is the same leaf on the same standing stalk.
  'plot-rhubarb-pot': { crop: LEAF_STALK },
  // A herb pot, which is what the label says and what basil is.
  'plot-herb-pot': { crop: BASIL },
  'plot-spare-tray': { crop: TOMATO },
  'plot-bean-trench': { crop: BEAN },
};

/** How many plants an allotment container holds where the card counts none. */
const ALLOTMENT_QUANTITY = 4;

/** One planting per allotment container, named after the container it sits in. */
const ALLOTMENT_PLANTINGS: readonly PlantingFixture[] = [...ALLOTMENT_BEDS, ...ALLOTMENT_REST].map(
  (container) => {
    const held = ALLOTMENT_CROPS[container.id] ?? { crop: RADISH };
    return {
      id: `${container.id}-planting`,
      container: container.id,
      crop: held.crop,
      quantity: held.quantity ?? ALLOTMENT_QUANTITY,
      // Spread rather than set, because the stage is absent on most of them and
      // the fixture's own type refuses a property explicitly set to undefined.
      ...(held.stage === undefined ? {} : { stage: held.stage }),
    };
  },
);

/**
 * How many stretches of radish the front border was sown in.
 *
 * Nine, which is what `garden-scale.html` counts on that row. It is the one row
 * of its index holding more plantings than the row will name, so it is also the
 * only place a picture of this fixture can show the counted tail at all.
 */
const BORDER_PLANTINGS_COUNT = 9;

/** Those stretches, the first keeping the identifier the season ahead names. */
const BORDER_PLANTINGS: readonly PlantingFixture[] = Array.from(
  { length: BORDER_PLANTINGS_COUNT },
  (_unused, index) => ({
    id: index === 0 ? 'border-radish' : `border-radish-${String(index + 1)}`,
    container: 'border-ground',
    crop: RADISH,
  }),
);

/**
 * The seven spaces `garden-scale.html` draws on its index rung, in its order.
 *
 * Three of them are asking and four are not, which is the split the card's own
 * closing sentence states: "Three spaces want something this week. The other
 * four are fine". There is no allotment among them, and that absence is the
 * whole of what this fixture was re-cut for: it held eight spaces because it was
 * cut against the prototype's gardener, and the card the app is measured against
 * draws seven.
 *
 * The allotment did not go anywhere. It is a garden of its own below, because
 * the card draws it as one space opened rather than as a row of this index, and
 * a garden holding both cannot draw either rung as the card draws it.
 */
const INDEX_SPACES: readonly SpaceFixture[] = [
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
    // Two beds and nothing else, because the row this space is judged against
    // reads `2 beds · lettuce, radish, carrots`. The same bed carries a third
    // container in the carousel garden below, where it is judged against
    // `garden-plot.html`'s own scene instead: the two cards draw two different
    // Back beds, so each fixture follows the card that photographs it rather
    // than one of them being corrected against the other.
    containers: [
      { id: 'bed-one', kind: 'raised_bed', label: 'Bed one' },
      { id: 'bed-two', kind: 'raised_bed', label: 'Bed two' },
    ],
    // Three plantings and three crops, which is what makes the row name all
    // three of them: `garden-scale.html`'s own table says a row states its crops
    // at three plantings or fewer and a count of them past that.
    plantings: [
      {
        id: 'bed-one-lettuce',
        container: 'bed-one',
        crop: LETTUCE,
        quantity: 2,
        stage: 'seedling',
      },
      { id: 'bed-two-radish', container: 'bed-two', crop: RADISH, quantity: 1, stage: 'sown' },
      { id: 'bed-two-carrot', container: 'bed-two', crop: ROOT, quantity: 2, stage: 'sown' },
    ],
  },
  {
    id: 'greenhouse',
    name: 'Greenhouse',
    exposure: 'greenhouse',
    containers: [{ id: 'greenhouse-pots', kind: 'pot', label: 'pots', quantity: 6 }],
    // `6 pots · peppers, chillies` on the card's own row. The pepper is curated
    // and the chilli is not, so this row names one crop where the card names
    // two, and that is the seventh stand-in.
    plantings: [
      { id: 'greenhouse-pepper', container: 'greenhouse-pots', crop: PEPPER, quantity: 6 },
    ],
  },
  {
    id: 'front-border',
    name: 'Front border',
    containers: [{ id: 'border-ground', kind: 'ground', label: 'the border' }],
    // Nine plantings and not one planting of nine, because the card's own row
    // reads `Open ground · 9 plantings`: a border is sown a stretch at a time
    // and each stretch is its own row in the schema. The drawing is unchanged
    // either way, since a planting is drawn as the plants it stands for.
    plantings: BORDER_PLANTINGS,
  },
  {
    id: 'propagator',
    name: 'Propagator',
    exposure: 'indoor',
    containers: [{ id: 'propagator-trays', kind: 'windowsill_tray', label: 'trays', quantity: 2 }],
    // `2 trays · squash, beetroot`, and both are curated.
    plantings: [
      { id: 'propagator-squash', container: 'propagator-trays', crop: SQUASH, quantity: 6 },
      { id: 'propagator-beetroot', container: 'propagator-trays', crop: BEETROOT, quantity: 6 },
    ],
  },
  {
    id: 'side-alley',
    name: 'Side alley',
    containers: [{ id: 'alley-bags', kind: 'grow_bag', label: 'grow bags', quantity: 3 }],
    // `3 grow bags · empty until May`, which is the schema's own `planned`: a
    // crop and a place chosen and nothing in the ground, so the drawing puts no
    // plant in the bags. The planting still has to exist, because the row's
    // `Next 4 May` is a job and a job is about a planting.
    plantings: [
      { id: 'alley-tomato', container: 'alley-bags', crop: TOMATO, quantity: 3, status: 'planned' },
    ],
  },
];

/**
 * The three spaces `garden-plot.html` draws its carousel over, in its order.
 *
 * Back beds first, because the card opens on it and `spaceOf` opens on the first
 * space where nothing else is asked for. The other two are the cards beside it
 * in the row, and the row's own counts are what each space holds: `Back beds 5
 * plants`, `Porch step 2 pots` and `Kitchen sill 2 plants`.
 *
 * It is a garden of its own rather than three rows of the index above, because
 * the ladder in `scale.ts` draws a carousel at two or three spaces and the index
 * from four: a seven-space garden opens on the index and draws no carousel at
 * all, so the surface `garden-plot.html` photographs was unreachable while one
 * fixture served both cards.
 */
const CAROUSEL_SPACES: readonly SpaceFixture[] = [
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
    // What the card's own scene draws and its chip row counts: `Lettuce 2`,
    // `Radish sown`, `Tomato 2`, which is the five plants its carousel counts.
    plantings: [
      {
        id: 'bed-one-lettuce',
        container: 'bed-one',
        crop: LETTUCE,
        quantity: 2,
        stage: 'seedling',
      },
      { id: 'bed-two-radish', container: 'bed-two', crop: RADISH, quantity: 1, stage: 'sown' },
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
    id: 'carousel-porch-step',
    name: 'Porch step',
    // `Porch step 2 pots` on the card's own carousel, which is two pots holding
    // the two tomato seedlings the opened scene beside it draws.
    containers: [
      { id: 'carousel-porch-pots', kind: 'pot', label: 'pots by the door', quantity: PORCH_POTS },
    ],
    plantings: [
      {
        id: 'carousel-porch-tomato',
        container: 'carousel-porch-pots',
        crop: TOMATO,
        quantity: PORCH_POTS,
        stage: 'seedling',
      },
    ],
  },
  {
    id: 'carousel-kitchen-sill',
    name: 'Kitchen sill',
    exposure: 'indoor',
    // `Kitchen sill 2 plants`, which is the one count that card's carousel
    // states about this space, in two seed trays on the sill.
    containers: [
      { id: 'carousel-sill-trays', kind: 'windowsill_tray', label: 'seed trays', quantity: 2 },
    ],
    plantings: [
      { id: 'carousel-sill-basil', container: 'carousel-sill-trays', crop: BASIL, quantity: 2 },
    ],
  },
];

/**
 * The one space of fourteen containers `garden-scale.html` draws on rung three.
 *
 * One space and not eight, because the rung is a picture of a space opened: its
 * app bar reads `Allotment` over `14 containers · 3 asking`, its scene draws the
 * three that are asking, and its dashed panel folds the other eleven away. A
 * garden holding this space beside the seven above would draw an index of eight
 * on the rung the card draws seven on.
 */
const ALLOTMENT_SPACES: readonly SpaceFixture[] = [
  {
    id: 'allotment',
    name: 'Allotment',
    aspect: 180,
    containers: [...ALLOTMENT_BEDS, ...ALLOTMENT_REST],
    plantings: ALLOTMENT_PLANTINGS,
  },
];

/**
 * The jobs open on the index garden's own day.
 *
 * Three spaces asking and four quiet, which is the split `garden-scale.html`
 * draws, and each of the three kinds of pressure a row can be under is on the
 * screen once: a window already past its deadline, a window the weather is
 * closing, and a window that closes on a day that can be named. The card's own
 * three words are `Frost`, `Late` and `By Sat`, in that order.
 */
const INDEX_OPEN_TODAY: readonly CandidateSpec[] = [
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
    planting: 'bed-one-lettuce',
    from: '2027-04-14',
    to: '2027-04-18',
  },
];

/**
 * The one job open on the carousel garden's own day.
 *
 * `garden-plot.html` draws one card over its opened space, headed `Move the
 * tomato seedlings under cover` and ruled in the cold hue, about the two pots on
 * the porch step rather than about either bed. So the job names the planting
 * standing in those pots, and its status line reads the frost the card states.
 */
const CAROUSEL_OPEN_TODAY: readonly CandidateSpec[] = [
  {
    id: 'beds-porch-frost',
    space: 'back-beds',
    planting: 'beds-porch-tomato',
    from: '2027-04-15',
    to: '2027-04-18',
    weather: true,
    frostLowC: FROST_LOW_C,
  },
];

/**
 * The jobs open on the allotment garden's own day.
 *
 * Three of fourteen containers, which is what the app bar counts and what the
 * scene rings: the cold frame under the cold hue, and bed seven and bed four
 * under the growth one.
 */
const ALLOTMENT_OPEN_TODAY: readonly CandidateSpec[] = [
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
 * When each quiet space of the index garden will next want something.
 *
 * A quiet row says when it will next speak up, and that answer is read out of
 * the season ahead rather than off today's jobs, so a fixture that stopped at
 * today would draw four rows saying nothing is dated. The days are the card's
 * own: `Next 20 Apr`, `Next 27 Apr` and `Next 4 May` twice.
 */
const INDEX_AHEAD: Readonly<Record<string, readonly string[]>> = {
  '2027-04-20': ['greenhouse-pepper'],
  '2027-04-27': ['border-radish'],
  '2027-05-04': ['propagator-squash', 'alley-tomato'],
};

/**
 * When each quiet container of the allotment will next want something.
 *
 * The eleven rows of the card's own dashed panel, on the days it writes beside
 * them, from the asparagus bed on 20 April to the bean trench on 25 May. The
 * panel's own line names the soonest of them, so a fixture that dated none of
 * them would draw a panel that could not say when.
 */
const ALLOTMENT_AHEAD: Readonly<Record<string, readonly string[]>> = {
  '2027-04-20': ['plot-bed-one-planting', 'plot-bed-two-planting'],
  '2027-04-27': ['plot-bed-three-planting'],
  '2027-05-04': ['plot-bed-five-planting', 'plot-bed-six-planting'],
  '2027-05-11': ['plot-strawberry-row-planting', 'plot-shed-pot-planting'],
  '2027-05-18': ['plot-rhubarb-pot-planting', 'plot-herb-pot-planting'],
  '2027-05-25': ['plot-spare-tray-planting', 'plot-bean-trench-planting'],
};

/**
 * Which space each planting belongs to, so a candidate can name it.
 *
 * Over all three gardens at once, because `dayAhead` below is shared and a map
 * per garden would be three places for the same fact.
 */
const SPACE_BY_PLANTING: ReadonlyMap<string, string> = new Map(
  [...INDEX_SPACES, ...CAROUSEL_SPACES, ...ALLOTMENT_SPACES].flatMap((space) =>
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
    // Nothing declined here: this day is written to hold exactly what it names.
    held: [],
    // Nothing taken back either: no fixture garden is ever rebuilt.
    withdrawn: [],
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
 * A fixture's spaces through the real schema, as the list a season takes.
 *
 * A tuple, because a season is typed as holding at least one space. Each list
 * below is a literal in this file, so the first element is there by
 * construction; the throw is what says so to the type system rather than a case
 * that can happen.
 *
 * @param spaces - The fixture spaces.
 * @param name - What the garden is called, for the refusal.
 * @returns Those spaces, through the schema.
 * @throws {Error} When the list is empty.
 */
function gardenSpacesOf(spaces: readonly SpaceFixture[], name: string): Spaces {
  const [first, ...rest] = spaces.map((space) => gardenSpaceOf(space));
  if (first === undefined) throw new Error(`The ${name} harness garden names no space.`);
  return [first, ...rest];
}

/**
 * The cell every garden in this file is planned against.
 *
 * The seeded season's own, which is real derived data for a real place. Every
 * garden here stands in for the same gardener at the same address, so one cell
 * is the honest shape: a hand-built one would let this file decide when a sowing
 * window shuts, and the chip that states it would then be photographed against a
 * calendar nobody derived.
 */
const HARNESS_CLIMATE = loadSeason().climate;

/**
 * One fixture garden and the season it is drawn against.
 *
 * The two are built together because they carry the same spaces and the same
 * curated records: a season claiming a garden it does not hold is a season whose
 * jobs belong to somebody else's beds, and every surface that resolves a job's
 * space by identifier then says nothing about any of them.
 *
 * @param spaces - The fixture spaces.
 * @param name - What the garden is called, for the refusal `gardenSpacesOf` makes.
 * @param today - The jobs open on the day it is drawn on.
 * @param ahead - When each quiet part of it will next want something.
 * @returns The garden and the season.
 */
function fixtureOf(
  spaces: readonly SpaceFixture[],
  name: string,
  today: readonly CandidateSpec[],
  ahead: Readonly<Record<string, readonly string[]>> = {},
): { readonly garden: Garden; readonly season: Season } {
  const drawn = gardenSpacesOf(spaces, name);
  const crops = curatedCropsIn(drawn);
  return {
    garden: { spaces: drawn, crops, climate: HARNESS_CLIMATE },
    season: {
      ...loadSeason(),
      spaces: drawn,
      crops,
      days: [
        {
          date: HARNESS_TODAY,
          released: today.map((spec) => candidateOf(spec)),
          held: [],
          withdrawn: [],
        },
        ...Object.entries(ahead).map(([date, plantings]) => dayAhead(date, plantings)),
      ],
    },
  };
}

/**
 * The garden `garden-scale.html`'s index rung draws, and its season.
 *
 * The crop records come out of the whole curated catalogue, narrowed to what
 * these spaces plant, which is exactly what `restore.ts` hands the real app.
 *
 * **The card's own count of plantings is not reachable from its own rows.** Its
 * app bar reads `7 spaces · 31 plantings` and its row table states that a row
 * names its crops at three plantings or fewer and counts them past that, so the
 * six rows drawing crop names hold at most eighteen plantings between them and
 * the seventh states nine on its face. Twenty-seven is the most a garden drawing
 * those seven rows can hold, and this one holds twenty, which is one planting
 * per crop each row names. The count went from `8 spaces · 45 plantings` to `7
 * spaces · 31 plantings` when the allotment left the rung, so the figure is the
 * old one less that space's fourteen containers rather than a count of anything
 * the card draws. Padding the fixture to reach it would put plantings in beds
 * the card says are not there, so the difference is reported rather than faked.
 */
const INDEX_FIXTURE = fixtureOf(INDEX_SPACES, 'index', INDEX_OPEN_TODAY, INDEX_AHEAD);

/** The garden `garden-plot.html` draws its carousel over, and its season. */
const CAROUSEL_FIXTURE = fixtureOf(CAROUSEL_SPACES, 'carousel', CAROUSEL_OPEN_TODAY);

/** The one space `garden-scale.html`'s third rung draws, and its season. */
const ALLOTMENT_FIXTURE = fixtureOf(
  ALLOTMENT_SPACES,
  'allotment',
  ALLOTMENT_OPEN_TODAY,
  ALLOTMENT_AHEAD,
);

export const HARNESS_INDEX_GARDEN: Garden = INDEX_FIXTURE.garden;
export const HARNESS_INDEX_SEASON: Season = INDEX_FIXTURE.season;
export const HARNESS_CAROUSEL_GARDEN: Garden = CAROUSEL_FIXTURE.garden;
export const HARNESS_CAROUSEL_SEASON: Season = CAROUSEL_FIXTURE.season;
export const HARNESS_ALLOTMENT_GARDEN: Garden = ALLOTMENT_FIXTURE.garden;
export const HARNESS_ALLOTMENT_SEASON: Season = ALLOTMENT_FIXTURE.season;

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
 * space in any garden above can show it: the allotment holds fourteen
 * containers and three of them ask, so the drawing shortlists to those three and
 * draws them at full size. This is the one garden in the repository that puts
 * every container it has into one fixed box, which is what the re-packing is
 * for.
 *
 * It is a fourth garden rather than an eighth space of the index, deliberately.
 * Adding a space there would move the index's own counts and the sentence under
 * them, and those are the picture the design system is compared against.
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

/** The curated records behind what its twelve beds plant, read once for both. */
const CROWDED_CROP_RECORDS = curatedCropsIn(CROWDED_SPACES);

/** That garden, with the curated records its own beds plant. */
export const HARNESS_CROWDED_GARDEN: Garden = {
  spaces: CROWDED_SPACES,
  crops: CROWDED_CROP_RECORDS,
  climate: HARNESS_CLIMATE,
};

/**
 * The season it is drawn against, which is an empty one.
 *
 * Nothing in this garden is asking for anything, because the surface is about
 * how twelve containers pack into one box and a ring on one of them would be a
 * second thing to look at. The season still has to be the fixture's own spaces,
 * for the reason `fixtureOf` above gives.
 */
export const HARNESS_CROWDED_SEASON: Season = {
  ...loadSeason(),
  spaces: CROWDED_SPACES,
  crops: CROWDED_CROP_RECORDS,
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
  // A night that kills, closing with the Saturday, which is the shape
  // `pushFrostProtect` emits: a frost window runs to the end of the night the
  // frost falls on, so the event is the window's own final day. The card names
  // no night of its own, so the window is the only thing that says when the job
  // has to be done and the kicker and the bar both read it. The frost template
  // is what `frostLowC` asks for.
  frost: {
    id: 'status-frost-job',
    from: '2027-04-15',
    to: '2027-04-18T00:00:00.000Z',
    frostLowC: FROST_LOW_C,
  },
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
  // Every late card the day can draw says this, and not only this fixture's.
  // `coversDay` keeps a card only while its window still touches the day being
  // drawn, so a job whose window closed yesterday is gone by this morning and a
  // late one is always a job that ran out during today. The counted shape
  // beside it is for a list of cards, which the app does not yet draw.
  late: 'Still open, closed today',
  frost: 'Frost, up to Saturday',
  heat: 'Heat, up to Saturday',
  closing: 'Tomorrow is the last day',
  routine: 'Any day up to Wednesday',
  unconfirmed: 'Nothing written down',
};

/**
 * The garden behind one status: one space, one bed, one plant.
 *
 * @param status - Which of the six the card on it is under.
 * @returns The garden, with the curated record behind the one crop it plants.
 */
export function statusGarden(status: StatusFixture): Garden {
  const spaces = statusSpaces(status);
  return { spaces, crops: curatedCropsIn(spaces), climate: HARNESS_CLIMATE };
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
    ...UNREAD_READINGS,
    date: HARNESS_TODAY,
    temperature_min_c: freezing ? FROST_LOW_C : MILD_DAY_LOW_C,
    temperature_max_c: freezing ? FROST_DAY_HIGH_C : MILD_DAY_HIGH_C,
    // Null because no status job is about the soil, and a fixture may not
    // invent a reading its own card never states.
    soil_temperature_c: null,
    sunshine_fraction: freezing ? null : MILD_DAY_SUNSHINE,
    frost_probability: probability,
    // Derived rather than stated, so a fixture cannot carry a band its own
    // probability would not produce.
    frost_band: frostBandFor(probability, RESOLUTION),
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
  const spaces = statusSpaces(status);
  return {
    ...seeded,
    forecast: { ...seeded.forecast, days: [statusWeather(status)] },
    spaces,
    crops: curatedCropsIn(spaces),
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
        held: [],
        withdrawn: [],
      },
    ],
  };
}

/**
 * The garden behind the three surfaces a gardener reaches by acting on the job
 * on the stage, and the reason those three stopped being photographable on 19
 * August 2026.
 *
 * **Why it exists.** The task detail view is reached by pressing the card, the
 * filed diary entry is reached by answering it, and a harness can only press a
 * control it can name. So all three were keyed to the words of whatever job
 * the seeded season happened to open on, and the seeded season is real data
 * replayed against the wall clock: on 18 August the day opened on a watering
 * job and on 19 August a heat run in the recording put `heat.protect.bolt` in
 * front of it. Two surfaces then went looking for a card the app was never going
 * to draw and the third held the whole run for ten minutes waiting on an entry it
 * was never going to file. `task-detail-expanded` could not have been
 * photographed on that day whatever the card was called, because the heat
 * template writes no `connective_weather_clause` and the reason disclosure it
 * presses is therefore not drawn.
 *
 * **So the job is stated here rather than chosen by the calendar.** One space,
 * one bed, one planting and one released job, on a season of one day, which
 * `dayScreen` draws whatever day it is: a season that does not reach today shows
 * the last day it knows about. Nothing about the weather, the seed artefact or
 * the date a run happens on can move it.
 *
 * **The job is a direct sowing because that is the one family whose template
 * fills every part of the two screens keyed to it.** It cites the sowing figures
 * the detail view's table draws, it carries the thinning technique behind the
 * first disclosure, and it writes the connective clause behind the second, which
 * is the pair `task-detail-expanded` is a picture of. It also files a diary
 * entry in the past tense, which is what `diary-filed` waits for.
 *
 * **Nothing here is invented.** Every figure the job states is read off the
 * curated radish record below, and a record that stopped publishing one of them
 * fails this module at load with the field named rather than substituting a
 * number.
 */

/** The one bed the sowing garden holds, and the label the job's own prose names. */
const SOWING_BED = { id: 'sowing-bed', kind: 'raised_bed', label: 'seed bed' } as const;

/**
 * The one space, holding one planting that has not gone in yet.
 *
 * `planned` rather than `active`, because that is the state a `sow.direct` task
 * is generated for: `planting_status.yaml` says so where it declares the value,
 * and a planting claiming to be growing already is a planting nothing would tell
 * anybody to sow.
 */
const SOWING_SPACE: SpaceFixture = {
  id: 'sowing-space',
  name: 'The seed bed',
  containers: [SOWING_BED],
  plantings: [
    {
      id: 'sowing-planting',
      container: SOWING_BED.id,
      crop: RADISH,
      status: 'planned',
      stage: 'sown',
    },
  ],
};

/** That space, as the non-empty list a season and a garden both take. */
const SOWING_SPACES: Spaces = [gardenSpaceOf(SOWING_SPACE)];

/** The curated records behind what it plants, read once for both. */
const SOWING_CROPS = curatedCropsIn(SOWING_SPACES);

/** The curated record every figure the sowing job states is read out of. */
const SOWING_RECORD = curatedCrop(RADISH);

/**
 * One optional figure off that record, or a refusal naming the field.
 *
 * Stated as a failure rather than a fallback, for the reason `curatedCrop` is:
 * a fixture that quietly substituted a number would put a figure on a gardener's
 * screen that no source published, which is the one thing this repository
 * refuses outright.
 *
 * @param path - The dotted path, as the justification cites it.
 * @param figure - What the record publishes there, if anything.
 * @returns The figure.
 * @throws {Error} When the record publishes none.
 */
function curatedFigure(path: string, figure: number | undefined): number {
  if (figure === undefined) {
    throw new Error(
      `The curated ${RADISH} record publishes no ${path}, which the sowing fixture's job states. Point the fixture at a crop that publishes it.`,
    );
  }
  return figure;
}

/** How deep the seed goes, which is the top of the record's own band. */
const SOWING_DEPTH_MM = SOWING_RECORD.sowing.sow_depth_mm.max;

/** What the row is thinned to, which is the top of the record's standing band. */
const SOWING_SPACING_CM = curatedFigure(
  'sowing.spacing_in_row_cm',
  SOWING_RECORD.sowing.spacing_in_row_cm?.max,
);

/** The soil temperature this crop will not germinate below. */
const SOWING_SOIL_MIN_C = curatedFigure(
  'sowing.soil_temp_germination_min_c',
  SOWING_RECORD.sowing.soil_temp_germination_min_c,
);

/**
 * What the soil reads on the day the fixture is drawn.
 *
 * The bottom of the crop's own curated germination optimum, rather than a
 * temperature chosen to look plausible, so the day the picture is taken on is a
 * day the soil gate really would let this sowing through. The card itself never
 * states it: `sowDirectCopy` in the engine fills the crop record's own minimum
 * and no reading at all, so a fixture that put one in a slot would be
 * photographing a card the generator does not build.
 */
const SOWING_DAY_SOIL_C = curatedFigure(
  'sowing.soil_temp_germination_optimal_c',
  SOWING_RECORD.sowing.soil_temp_germination_optimal_c?.min,
);

/**
 * The job's window: eight days, one of them spent.
 *
 * The same shape the routine status garden carries, and for the same reason.
 * The detail view is opened from a card at rest, so the window has to stay
 * comfortable for the whole of the day whatever hour the shutter goes; a window
 * that crossed the closing threshold at noon would photograph as two different
 * cards. `harness-garden.test.ts` sweeps the day and holds it.
 */
const SOWING_WINDOW = { from: '2027-04-14T00:00:00.000Z', to: '2027-04-22T00:00:00.000Z' } as const;

/**
 * The curated fields the job rests on, which is what the figures table is built
 * from.
 *
 * What `sowDirectFields` cites for a sowing inside the crop's own curated band,
 * which is what mid-April is for a radish in Minneapolis. The list itself is
 * imported rather than retyped, because a hand-kept second copy is how the
 * picture comes to show a card the app no longer draws.
 *
 * The days to maturity is added here rather than being in that list, because the
 * rule decides it per record: radish counts its span from sowing and stands
 * behind the figure, so its sowing states it. The two fields cited only for a
 * late sowing counted back from the first autumn frost are deliberately absent,
 * because citing them would be the fixture claiming a season it is not in to buy
 * one more row in a table.
 */
const SOWING_CITED_FIELDS: readonly string[] = [...SOW_DIRECT_FIELDS, 'sowing.days_to_maturity'];

/**
 * The one job the day opens on, in the shape the generator produces.
 *
 * Written here rather than through `candidateOf` because that helper knows four
 * templates and this is a fifth, and because it carries no citations: the
 * figures table is built from `justification.crop_fields` and a job that cited
 * nothing would draw a detail view with the table missing.
 */
const SOWING_JOB: TaskCandidate = {
  id: 'sowing-job',
  garden_space_id: SOWING_SPACE.id,
  planting_id: 'sowing-planting',
  subject_task_id: null,
  family: 'sow.direct',
  rule_id: 'sow.direct.open_window',
  template_id: 'sow.direct.open_window',
  slot_values: {
    plant_name: SOWING_RECORD.common_name.toLowerCase(),
    container_label: SOWING_BED.label,
    sow_depth: SOWING_DEPTH_MM,
    spacing: SOWING_SPACING_CM,
    soil_temp_min: SOWING_SOIL_MIN_C,
  },
  urgency: BASE_URGENCY_BY_FAMILY['sow.direct'],
  weather_dependent: false,
  window_start: new Date(SOWING_WINDOW.from),
  window_end: new Date(SOWING_WINDOW.to),
  justification: {
    crop_fields: SOWING_CITED_FIELDS,
    crop_version: SOWING_RECORD.version,
    weather_rows: [],
    observations: [],
    // No figure in it, because the two it would name are already on the screen
    // in the gardener's own units and nothing draws this sentence at all.
    precondition:
      'the sowing window is open and the soil has reached the minimum this crop germinates at',
  },
};

/**
 * What the card and the entry it files are headed with.
 *
 * Stated rather than derived, for the reason `STATUS_KICKERS` is: the visual
 * harness presses the card by the first and waits for the second, and
 * `tools/visual-harness/src/surfaces.test.ts` looks for both in this file, so a
 * sentence assembled at run time could not be checked there at all.
 * `harness-garden.test.ts` runs the real templates over the fixture and fails if
 * either stops being true, which is the check that costs milliseconds instead of
 * a capture run.
 */
export const SOWING_JOB_HEADLINE = 'Sow radish outdoors';
export const SOWING_JOB_FILED = 'Sowed the radish outdoors';

/** The day the sowing garden is drawn under: the mild April day, with its soil read. */
function sowingWeather(): ForecastDay {
  return {
    ...UNREAD_READINGS,
    date: HARNESS_TODAY,
    temperature_min_c: MILD_DAY_LOW_C,
    temperature_max_c: MILD_DAY_HIGH_C,
    soil_temperature_c: SOWING_DAY_SOIL_C,
    sunshine_fraction: MILD_DAY_SUNSHINE,
    frost_probability: 0,
    frost_band: frostBandFor(0, RESOLUTION),
  };
}

/** That garden, with the curated record behind the one crop it plants. */
export const HARNESS_SOWING_GARDEN: Garden = {
  spaces: SOWING_SPACES,
  crops: SOWING_CROPS,
  climate: HARNESS_CLIMATE,
};

/** The season behind it: one day, holding that one job. */
export const HARNESS_SOWING_SEASON: Season = {
  ...loadSeason(),
  forecast: { ...loadSeason().forecast, days: [sowingWeather()] },
  spaces: SOWING_SPACES,
  crops: SOWING_CROPS,
  days: [{ date: HARNESS_TODAY, released: [SOWING_JOB], held: [], withdrawn: [] }],
};

/**
 * The crop the waiting garden holds.
 *
 * Cantaloupe, because its whole window in this cell is three days: it opens on
 * 3 May and the last sowing of the year is on 5 May. That is the case
 * `notSownUntilLine` was widened for on 22 August 2026, so it is the case worth
 * photographing rather than one where the far date is a formality.
 */
const CANTALOUPE = 'cantaloupe';

/** The one bed the waiting garden holds. */
const WAITING_BED = { id: 'waiting-bed', kind: 'raised_bed', label: 'the melon bed' } as const;

/**
 * The one space, holding one crop the gardener has chosen and cannot sow yet.
 *
 * `planned`, which is what a chosen plant is until it goes in, and it is what
 * makes the chip read `Cantaloupe to plant`. The sentence under that chip is
 * what this fixture exists to photograph.
 */
const WAITING_SPACE: SpaceFixture = {
  id: 'waiting-space',
  name: 'The melon bed',
  containers: [WAITING_BED],
  plantings: [
    {
      id: 'waiting-planting',
      container: WAITING_BED.id,
      crop: CANTALOUPE,
      status: 'planned',
    },
  ],
};

/** That space, as the non-empty list a season and a garden both take. */
const WAITING_SPACES: Spaces = [gardenSpaceOf(WAITING_SPACE)];

/** The curated record behind the one crop it plants. */
const WAITING_CROPS = curatedCropsIn(WAITING_SPACES);

/**
 * What the engine holds back on this day, derived rather than stated.
 *
 * `sowingOutlookFor` is the judgement `sowDirectHold` writes the two dates out
 * of, so reading it here produces exactly the note a real run would produce and
 * the picture cannot claim a window the data does not have. A refusal rather
 * than a fallback, for the reason `curatedFigure` above is one: a fixture that
 * quietly substituted a date would photograph a sentence no gardener could see.
 *
 * @returns The one held reason the day carries.
 * @throws {Error} When the crop's sowing is not still ahead on the fixture's day.
 */
function waitingHold(): HeldNote {
  const crop = curatedCrop(CANTALOUPE);
  const outlook = sowingOutlookFor(crop, HARNESS_CLIMATE, parseIsoDate(HARNESS_TODAY), 'outdoor');
  if (outlook.kind !== 'available' || outlook.opens === null || outlook.closes === null) {
    throw new Error(
      `The ${CANTALOUPE} record no longer leaves a sowing ahead of ${HARNESS_TODAY}, so the waiting garden has nothing to say. Point the fixture at a crop that does.`,
    );
  }
  return {
    planting_id: 'waiting-planting',
    reason: {
      kind: 'sowing_opens',
      opens_on: formatIsoDate(outlook.opens),
      last_sowing_on: formatIsoDate(outlook.closes),
    },
  };
}

/** That garden, with the curated record behind the one crop it plants. */
export const HARNESS_WAITING_GARDEN: Garden = {
  spaces: WAITING_SPACES,
  crops: WAITING_CROPS,
  climate: HARNESS_CLIMATE,
};

/**
 * The season behind it: one day, releasing nothing and holding one sowing back.
 *
 * Nothing is released, because the surface is about what the screen says when
 * there is no job to show: a chip that reads `to plant` and, under it, the two
 * dates the engine is waiting on.
 */
export const HARNESS_WAITING_SEASON: Season = {
  ...loadSeason(),
  spaces: WAITING_SPACES,
  crops: WAITING_CROPS,
  days: [{ date: HARNESS_TODAY, released: [], held: [waitingHold()], withdrawn: [] }],
};
/**
 * The stage the resting garden's one radish stands on.
 *
 * `vegetative`, because it is a stage the curated record gives both a watering
 * action and a `task_cadence_days`, which is what a rain hold is raised against.
 */
const RESTING_STAGE: StageKey = 'vegetative';

/** The one bed the resting garden holds. */
const RESTING_BED = { id: 'resting-bed', kind: 'raised_bed', label: 'the bed' } as const;

/** The one space, holding one growing plant the rain is about to water. */
const RESTING_SPACE: SpaceFixture = {
  id: 'resting-space',
  name: 'The back bed',
  containers: [RESTING_BED],
  plantings: [
    {
      id: 'resting-planting',
      container: RESTING_BED.id,
      crop: RADISH,
      stage: RESTING_STAGE,
    },
  ],
};

/** That space, as the non-empty list a season and a garden both take. */
const RESTING_SPACES: Spaces = [gardenSpaceOf(RESTING_SPACE)];

/** The curated record behind the one crop it plants. */
const RESTING_CROPS = curatedCropsIn(RESTING_SPACES);

/**
 * How much rain the resting day's forecast carries, in millimetres.
 *
 * Above `component-surfaces.html`'s own one-millimetre threshold, so the weather
 * line at the top of the picture names the rain and the sentence at the bottom
 * says what it covers. A picture whose header said nothing about rain under a
 * sentence about rain would be arguing with itself.
 */
const RESTING_DAY_RAIN_MM = 6;

/**
 * The day's own weather in the resting garden.
 *
 * The same shape `statusWeather` takes and for the same reason: the seeded
 * recording reaches nothing at `HARNESS_TODAY`, so a fixture that carried no day
 * of its own would head itself with the offline band instead of the weather.
 *
 * @returns The forecast row for `HARNESS_TODAY`.
 */
function restingWeather(): ForecastDay {
  return {
    ...UNREAD_READINGS,
    date: HARNESS_TODAY,
    precipitation_mm: RESTING_DAY_RAIN_MM,
    temperature_min_c: MILD_DAY_LOW_C,
    temperature_max_c: MILD_DAY_HIGH_C,
    // Null because nothing on this day is about the soil, and a fixture may not
    // invent a reading its own screen never states.
    soil_temperature_c: null,
    // Null because a day carrying this much rain is not one the sky words were
    // measured on, and the rain row of the weather line wins over the sky one
    // anyway.
    sunshine_fraction: null,
    frost_probability: 0,
    frost_band: frostBandFor(0, RESOLUTION),
  };
}

/**
 * What the engine holds back on this day, with the horizon read off the record.
 *
 * The cadence is the crop's own `task_cadence_days` at the stage the plant
 * stands on, which is the figure `waterFacts` slices the forecast by, so the
 * picture states a horizon a real run would state rather than one chosen here. A
 * refusal rather than a fallback, for the reason `waitingHold` refuses: a
 * fixture that quietly substituted a number would photograph a sentence no
 * gardener could see.
 *
 * @returns The one held reason the day carries.
 * @throws {Error} When the record stops stating a cadence at that stage.
 */
function restingHold(): HeldNote {
  const stage = curatedCrop(RADISH).stages.find((entry) => entry.stage_key === RESTING_STAGE);
  const cadence = stage?.task_cadence_days;
  if (cadence === undefined) {
    throw new Error(
      `The ${RADISH} record no longer states a task_cadence_days at ${RESTING_STAGE}, so the resting garden has no horizon to name. Point the fixture at a stage that does.`,
    );
  }
  return {
    planting_id: 'resting-planting',
    reason: { kind: 'rain_covers_watering', forecast_days: cadence },
  };
}

/** That garden, with the curated record behind the one crop it plants. */
export const HARNESS_RESTING_GARDEN: Garden = {
  spaces: RESTING_SPACES,
  crops: RESTING_CROPS,
  climate: HARNESS_CLIMATE,
};

/**
 * The season behind it: one day, releasing nothing and holding one watering back.
 *
 * Nothing is released anywhere in the season, so no window closes inside the
 * week and both halves of the quiet day's reason are drawn. That whole sentence
 * is what this fixture exists to photograph, and it is unreachable in the app's
 * own season: the seeded recording is a week of August whose rain never covers
 * what a crop needs, so it holds one watering back for a can and none for rain.
 */
export const HARNESS_RESTING_SEASON: Season = {
  ...loadSeason(),
  forecast: { ...loadSeason().forecast, days: [restingWeather()] },
  spaces: RESTING_SPACES,
  crops: RESTING_CROPS,
  days: [{ date: HARNESS_TODAY, released: [], held: [restingHold()], withdrawn: [] }],
};
