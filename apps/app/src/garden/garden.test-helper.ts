import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  MEDIA_BY_CONTAINER_KIND,
  gardenSpaceSchema,
  type ContainerKind,
  type GrowingMedium,
  type GardenSpace,
  type PlantArchetype,
  type PlantingSource,
  type PlantingStatus,
  type SpacePurpose,
  type StageKey,
} from '@trellis/domain';

import { loadSeason } from '../day/season';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';

/**
 * Hand-built gardens, for the rules that must hold on any garden rather than on
 * the one the season was seeded from.
 *
 * The whole Garden tab is a ladder of counts, and a count is the one thing a
 * test against real data is worst at proving: the seeded fixture has one space
 * and four containers, so it exercises the bottom rung of both ladders and
 * nothing above them. These build the gardens the rungs are stated for.
 *
 * Every space here goes through the real schema rather than being cast into
 * shape, so a fixture that could not exist in the product cannot be tested
 * against either.
 */

/** The seeded season's own crop records, keyed by slug. Real curated data. */
export const SEEDED_CROPS = loadSeason().crops;

/** The seeded season's one space, which is the garden the app opens on. */
export const SEEDED_SPACE = loadSeason().spaces[0];

/**
 * The seeded season's own climate cell, terrain guard already applied.
 *
 * Real derived data, for the same reason the crops above are. A hand-built cell
 * would let a test decide when a sowing window shuts, which is the one thing
 * `sowing-closed.ts` exists to take out of a caller's hands.
 */
export const SEEDED_CLIMATE = loadSeason().climate;

/**
 * The record every hand-built crop below is a copy of.
 *
 * Copied rather than invented so that a hand-built crop still carries real
 * citations, real bounds and a real fill, and only the three fields that say
 * what a crop looks like are changed. Stated as a failure rather than as a
 * fallback: if the
 * seeded garden ever stops planting radish, these helpers need rebuilding on
 * whatever it does plant, and silently substituting something would hide that.
 */
function seedRecord(): CropRecord {
  const record = SEEDED_CROPS.get('radish');
  if (record === undefined) {
    throw new Error(
      'The seeded season plants no radish. The garden test helpers copy its record, so point them at a crop the seed does plant.',
    );
  }
  return record;
}

const RADISH = seedRecord();

/**
 * One curated record by slug, refusing a slug the catalogue does not hold.
 *
 * Stated as a failure rather than a fallback, for the reason `seedRecord` is:
 * a test standing on a crop the catalogue has stopped publishing should say so
 * rather than quietly test something else.
 *
 * @param slug - The crop.
 * @returns Its curated record.
 * @throws {Error} When the catalogue holds no such crop.
 */
export function curatedCrop(slug: string): CropRecord {
  const record = CROP_CATALOGUE[slug];
  if (record === undefined) throw new Error(`The curated catalogue holds no ${slug}.`);
  return record;
}

/** What a test says about one container. Everything else is filled in. */
export interface ContainerFixture {
  readonly id: string;
  readonly kind?: ContainerKind;
  readonly label?: string;
  /** How many real containers this one record stands for. */
  readonly quantity?: number;
  /** How deep it is, where a test is about depth. */
  readonly depthCm?: number;
  /** How much it holds, where a test is about which container has more room. */
  readonly volumeL?: number;
}

/** What a test says about one planting. */
export interface PlantingFixture {
  readonly id: string;
  readonly container: string;
  readonly crop: string;
  readonly quantity?: number;
  readonly status?: PlantingStatus;
  readonly stage?: StageKey;
  /**
   * Whether it began at a seed or at a bought plant.
   *
   * Seed unless a test says otherwise, because that is what almost every fixture
   * here is. A test about a sowing window needs the other one: a gardener who
   * bought plants is not waiting on a sowing at all.
   */
  readonly source?: PlantingSource;
  /**
   * Which way it is being started, where a test is about a sowing window.
   *
   * Three answers rather than two, which is what the column carries: true is a
   * tray on a bench, false is the seed going straight where it will grow, and
   * left off is nobody having said. Absent is what almost every fixture here
   * wants, because it is what a garden written before the question existed
   * carries.
   */
  readonly raisedUnderCover?: boolean;
  /** The day it went in, where a test is about telling two batches apart. */
  readonly startedOn?: string;
  /**
   * The day it was chosen, where a test is about a window that has shut.
   *
   * A chosen planting's `stage_entered_on` is the day the gardener picked the
   * crop, and from 25 August 2026 two readers ask whether that day is before or
   * after the crop's last sowing window closed: a plant chosen while a window
   * was open lost one it was offered, and one chosen afterwards is the gardener
   * insisting. The shared day is years after the seasons some fixtures are
   * written in, so a test about either reading has to state its own.
   */
  readonly chosenOn?: string;
}

/**
 * The part of a planting fixture that says which way it is being started.
 *
 * A test sweeping all three answers holds them in one list and hands each to a
 * fixture, and the third one cannot be handed over as a value: `raisedUnderCover`
 * is absent where nobody has said, and an absent property and one holding
 * `undefined` are two different things under `exactOptionalPropertyTypes`. Only
 * the first is what the column carries, so the third answer is this returning
 * nothing at all rather than a key with nothing under it.
 *
 * @param raisedUnderCover - A tray, the ground, or undefined for nobody having said.
 * @returns The one key, or no key at all.
 */
export function startedBy(
  raisedUnderCover: boolean | undefined,
): Pick<PlantingFixture, 'raisedUnderCover'> {
  return raisedUnderCover === undefined ? {} : { raisedUnderCover };
}

/** What a test says about one space. */
export interface SpaceFixture {
  readonly id: string;
  readonly name?: string;
  readonly exposure?: 'outdoor' | 'indoor' | 'greenhouse';
  /** The compass bearing the space faces, which is where the sun is drawn. */
  readonly aspect?: number;
  readonly containers: readonly ContainerFixture[];
  readonly plantings?: readonly PlantingFixture[];
  /** What the gardener said it is for, where a test is about the shortlist. */
  readonly purpose?: SpacePurpose;
  /**
   * How much sun it gets, where a test is about what will grow there.
   *
   * Left off, it is `CARD_SUN_HOURS`. Null is a bed nobody has watched, which is
   * what `not_sure` writes, and it is spelled out rather than defaulted to,
   * because a fixture garden states its own facts.
   */
  readonly sunHours?: number | null;
}

/**
 * The hours a fixture space gets where the test says nothing about the sun.
 *
 * Six, which is what `garden-plot.html` draws on its own space. It is a figure
 * a bed was watched for, unlike the absence `not_sure` writes, so a fixture that
 * says nothing about the sun still states something rather than leaving the
 * sunlight row unanswered on every crop in the catalogue.
 */
const CARD_SUN_HOURS = 6;

/** Which placement each exposure implies, so a test never has to name one. */
const PLACEMENT = {
  outdoor: 'backyard',
  indoor: 'windowsill',
  greenhouse: 'greenhouse_interior',
} as const;

/** The only greenhouse profile these tests need: unheated, which is the fixture's own. */
const UNHEATED = {
  structure: 'freestanding_glass',
  heating: 'none',
  ventilation: 'manual_vents_only',
  shading: 'none',
  thermometer: 'none',
} as const;

/** Where every hand-built space is, which nothing under test reads. */
const LOCATION = {
  label: 'Minneapolis, MN',
  latitude: 44.98,
  longitude: -93.26,
  timezone: 'America/Chicago',
  country: 'US',
  admin1: 'Minnesota',
  source: 'manual',
} as const;

/**
 * A space, through the real schema.
 *
 * @param spec - What the test cares about.
 * @returns The space.
 */
/**
 * A fill this kind of container can actually hold.
 *
 * The container and its fill are two questions and the schema refuses a pair
 * that disagrees, so a fixture that named one fill for every kind could not
 * build a tray or a pot at all. The raised bed keeps its own mix where the kind
 * allows it, so nothing already written moves.
 *
 * @param kind - What the container is.
 * @returns What is in it.
 */
function mediumFor(kind: ContainerKind): GrowingMedium {
  const allowed = MEDIA_BY_CONTAINER_KIND[kind];
  if (allowed.includes('raised_bed_mix')) return 'raised_bed_mix';
  return allowed[0] ?? 'garden_soil';
}

export function gardenSpaceOf(spec: SpaceFixture): GardenSpace {
  return gardenSpaceSchema.parse({
    id: spec.id,
    name: spec.name ?? spec.id,
    exposure: spec.exposure ?? 'outdoor',
    placement: PLACEMENT[spec.exposure ?? 'outdoor'],
    location: LOCATION,
    aspect_degrees: spec.aspect,
    purpose: spec.purpose,
    greenhouse: spec.exposure === 'greenhouse' ? UNHEATED : undefined,
    ...(spec.sunHours === null ? {} : { sun_hours_estimate: spec.sunHours ?? CARD_SUN_HOURS }),
    shade_level: 'light',
    grow_light: 'none',
    containers: spec.containers.map((container) => ({
      id: container.id,
      kind: container.kind ?? 'raised_bed',
      label: container.label ?? container.id,
      depth_cm: container.depthCm ?? 30,
      volume_l: container.volumeL ?? 340,
      growing_medium: mediumFor(container.kind ?? 'raised_bed'),
      quantity: container.quantity ?? 1,
    })),
    plantings: (spec.plantings ?? []).map(plantingRowOf),
  });
}

/** The day every fixture planting entered whichever stage it is standing on. */
const STAGE_ENTERED_ON = '2027-04-14';

/** The day a fixture planting that is already in the ground went in. */
const WENT_IN_ON = '2027-03-19';

/** Whether a fixture planting is chosen rather than standing in the soil. */
function isChosen(planting: PlantingFixture): boolean {
  return (planting.status ?? 'active') === 'planned';
}

/**
 * The day a fixture planting went in, or nothing where it is only chosen.
 *
 * Absent while the planting is still chosen rather than growing, because that is
 * exactly what `planned` says in the other direction; see `plantingSchema`. A
 * fixture that gave one a start date would be a planting the product cannot
 * produce, and it would hide the reader that asks whether a seed has gone in.
 *
 * @param planting - What the test said about it.
 * @returns The day, or undefined.
 */
function wentInOn(planting: PlantingFixture): string | undefined {
  if (isChosen(planting)) return undefined;
  return planting.startedOn ?? WENT_IN_ON;
}

/**
 * The day a fixture planting entered the stage it stands on.
 *
 * Never before the day the plant went in, because no real row can be: a planting
 * enters its first stage by being sown. A fixture stating a later start than the
 * shared day would otherwise describe a plant that entered a stage before it
 * existed.
 *
 * @param planting - What the test said about it.
 * @param wentIn - The day it went in, or undefined where it is only chosen.
 * @returns The day.
 */
function stageEnteredOn(planting: PlantingFixture, wentIn: string | undefined): string {
  if (wentIn === undefined) return planting.chosenOn ?? STAGE_ENTERED_ON;
  return wentIn > STAGE_ENTERED_ON ? wentIn : STAGE_ENTERED_ON;
}

/**
 * The stage a fixture planting stands on.
 *
 * A plant that is chosen and not yet in the ground stands on the first stage of
 * its own spine, which `startingStageFor` parks it on and which is `sown` for
 * everything here, since every fixture plant is a seed. Growing is the default
 * because most of these fixtures are drawn.
 *
 * @param planting - What the test said about it.
 * @returns The stage key.
 */
function standingOn(planting: PlantingFixture): StageKey {
  if (planting.stage !== undefined) return planting.stage;
  return isChosen(planting) ? 'sown' : 'vegetative';
}

/**
 * One planting, as the schema takes it.
 *
 * Lifted out of `gardenSpaceOf` because the fill-in for one field reads another
 * field's own fill-in twice, so the whole object was one function as far as the
 * complexity gate is concerned. The two days and the stage are lifted out of
 * this one for the same reason.
 *
 * @param planting - What the test said about it.
 * @returns The row.
 */
function plantingRowOf(planting: PlantingFixture) {
  const wentIn = wentInOn(planting);
  return {
    id: planting.id,
    container_id: planting.container,
    crop_slug: planting.crop,
    quantity: planting.quantity ?? 1,
    source: planting.source ?? 'seed',
    raised_under_cover: planting.raisedUnderCover,
    status: planting.status ?? 'active',
    current_stage_key: standingOn(planting),
    stage_entered_on: stageEnteredOn(planting, wentIn),
    started_on: wentIn,
    planting_year_index: 1,
  };
}

/**
 * A crop record thin enough to draw and no thinner.
 *
 * Only the fields a row and a chip read. Anything that states a figure
 * a gardener acts on is tested against the real curated records instead, because
 * a made-up depth would prove the card renders and nothing about whether it
 * renders the truth.
 *
 * @param slug - The crop's slug.
 * @param name - What a gardener calls it.
 * @param archetype - Which of the eleven shapes it is drawn as.
 * @param colours - Its two drawn colours, where the case under test cares which.
 * @returns Enough of a record for a row to read.
 */
export function cropOf(
  slug: string,
  name: string,
  archetype: PlantArchetype,
  colours: Partial<Pick<CropRecord['appearance'], 'leaf' | 'crop_part'>> = {},
): CropRecord {
  return {
    ...RADISH,
    slug,
    common_name: name,
    appearance: { ...RADISH.appearance, archetype, ...colours },
  };
}

/**
 * The crop records a hand-built garden draws from.
 *
 * @param records - The records.
 * @returns Them, keyed by slug.
 */
export function cropsOf(records: readonly CropRecord[]): ReadonlyMap<string, CropRecord> {
  return new Map(records.map((record) => [record.slug, record]));
}
