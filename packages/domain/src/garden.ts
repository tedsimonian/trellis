import { z } from 'zod';

import {
  containerDepthBandSchema,
  containerKindSchema,
  containerLengthBandSchema,
  exposureSchema,
  greenhouseHeatingSchema,
  greenhouseReadingKindSchema,
  greenhouseReadingSourceSchema,
  greenhouseShadingSchema,
  greenhouseStructureSchema,
  greenhouseThermometerSchema,
  greenhouseVentilationSchema,
  growLightSchema,
  growingMediumSchema,
  locationSourceSchema,
  plantingSourceSchema,
  plantingStatusSchema,
  readinessMarkSchema,
  shadeLevelSchema,
  spacePlacementSchema,
  spacePurposeSchema,
  stageKeySchema,
  supplyKindSchema,
  type ContainerKind,
  type Exposure,
  type GrowingMedium,
  type ReadinessMark,
  type SupplyKind,
} from './generated/enums.js';

/** Degrees in a full turn, used to bound a compass aspect. */
const DEGREES_IN_A_TURN = 360;

/** Hours of daylight at the summer solstice at high latitude, as a sanity ceiling on sun hours. */
const MAX_PLAUSIBLE_SUN_HOURS = 24;

/**
 * Where a garden space is, in the world and in the climate reference.
 *
 * Location is a first-class editable field and never implicitly the device.
 * That is what makes it possible to test a Minneapolis garden from anywhere,
 * and it is also the fix for a documented category-wide complaint about users
 * who move and cannot find the setting.
 */
export const locationSchema = z.strictObject({
  label: z.string().min(1),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  /** IANA timezone. Taken from the location, never from the device. */
  timezone: z.string().min(1),
  country: z.string().length(2),
  admin1: z.string().min(1).optional(),
  source: locationSourceSchema,
});
export type Location = z.infer<typeof locationSchema>;

/**
 * Which fills each kind of container may hold.
 *
 * The container is one question and what goes in it is another, and the second
 * one kills plants: a gardener who fills a pot with garden soil loses the crop
 * to compaction. That failure is why this table exists rather than the card
 * listing every medium a crop tolerates and leaving the reader to pick.
 *
 * Every row is read from a source rather than chosen. NC State Extension
 * Gardener Handbook chapter 16 says never to use soil from the yard in a
 * container, and chapter 18 says field soils hold too much water and leave too
 * little pore space for oxygen; Clemson HGIC 1251 says the same and gives the
 * mix. Clemson HGIC 1257 prepares a raised bed by working the existing soil and
 * blending organic matter into it, which is why a bed takes both the native
 * soil and a blend and a pot takes neither.
 *
 * It sits beside the container rather than on the crop record because it is a
 * property of the container, identical for every crop. Putting it on the crop
 * would have made forty records restate one fact about pots.
 */
export const MEDIA_BY_CONTAINER_KIND: Readonly<Record<ContainerKind, readonly GrowingMedium[]>> = {
  ground: ['garden_soil'],
  raised_bed: ['garden_soil', 'raised_bed_mix'],
  pot: ['soilless_potting_mix'],
  plastic_container: ['soilless_potting_mix'],
  grow_bag: ['soilless_potting_mix'],
  windowsill_tray: ['soilless_potting_mix'],
};

/**
 * Whether a seed sown into this kind of container is already where it will grow.
 *
 * The question `direct_sow` turns on, and it is a property of the container
 * rather than of the crop or of the roof over it, which is why it sits beside
 * `MEDIA_BY_CONTAINER_KIND` and takes the same shape. A bed, a pot, a plastic
 * container and a grow bag are all places a crop is grown on to harvest, and
 * that is true under the open sky and under glass alike.
 *
 * A windowsill tray is the one kind that is not. Its own rationale in
 * `data/enums/container_kind.yaml` calls it "a shallow indoor tray" and "the
 * only container that suits microgreens and nothing that roots", so a seed sown
 * into one is a seed waiting to be moved, which is `sow_indoor_transplant` and
 * not this.
 */
const FINAL_POSITION_BY_CONTAINER_KIND: Readonly<Record<ContainerKind, boolean>> = {
  ground: true,
  raised_bed: true,
  pot: true,
  plastic_container: true,
  grow_bag: true,
  windowsill_tray: false,
};

/**
 * Whether a seed sown into this container is in its final position.
 *
 * @param kind - What the container is.
 * @returns True where the crop would be grown on to harvest in it.
 */
export function isFinalPosition(kind: ContainerKind): boolean {
  return FINAL_POSITION_BY_CONTAINER_KIND[kind];
}

/**
 * Whether a space of this exposure can hold a final position at all.
 *
 * The other half of the same question, asked of the space rather than of the
 * container. Open ground and a greenhouse border are both somewhere a crop is
 * grown to harvest, and `data/enums/exposure.yaml` already treats a greenhouse
 * as "a first-class third model" joined to the weather tables rather than as a
 * variety of indoors.
 *
 * A dwelling is the exception and it is refused deliberately rather than by
 * omission. `exposure.yaml` says an indoor space "never joins the weather
 * tables at all", the containers onboarding offers one are the three that stand
 * on a sill or a table, and whether a crop produces anything there is a
 * question the crop record answers for itself in `suitability.indoor_viable`.
 * Sowing a carrot straight into a pot in a living room is not a thing the
 * product should tell anybody to do.
 *
 * @param exposure - What the space is exposed to.
 * @returns True where a seed sown in this space could be sown where it grows.
 */
export function canHoldAFinalPosition(exposure: Exposure): boolean {
  return exposure !== 'indoor';
}

/**
 * Whether the outdoor forecast is the weather a space of this exposure stands in.
 *
 * One reading of the sentence `data/enums/exposure.yaml` already writes about
 * `outdoor`: it "joins the frost, rain and forecast-driven watering rules", and
 * neither of the other two does. A greenhouse is joined to the weather tables
 * but reads them differently, because by day a closed house runs hotter than
 * the air outside by an amount nothing here knows and no rain lands inside it
 * at all; a dwelling never joins them.
 *
 * It lives here rather than in either reader because both of them ask it. The
 * generator asks it of a planting, through `standsInTheForecast`, to decide
 * whether a heat or a watering job may be raised at all; the clause catalogue
 * asks it of a job's own act, to decide whether a sentence about rain is true
 * of that act. Two questions, one fact about the roof.
 *
 * @param exposure - What the space is exposed to.
 * @returns True where the day's rain and evaporation are this space's own.
 */
export function standsInTheOutdoorForecast(exposure: Exposure): boolean {
  return exposure === 'outdoor';
}

/**
 * Whether the outdoor night minimum is the night a space of this exposure spends.
 *
 * Deliberately wider than the reading above, and the two are separate for the
 * reason plan section 6.6 states outright: by dawn an unheated house has lost
 * its heat to a clear sky and sits close to outside, so a greenhouse never
 * suppresses a frost warning however little the outdoor maximum says about its
 * interior at noon. A dwelling is the one exposure the night does not reach.
 *
 * @param exposure - What the space is exposed to.
 * @returns True where the forecast's own night minimum is this space's night.
 */
export function facesTheOutdoorNight(exposure: Exposure): boolean {
  return exposure !== 'indoor';
}

/**
 * What each fill is called in a sentence a gardener reads.
 *
 * The enumeration's values are identifiers, and two of the three do not read as
 * English: a task that said `soilless_potting_mix` would be the product reading
 * its own schema out loud. Nothing here is invented. Each name is the phrase
 * that value's own rationale in `data/enums/growing_medium.yaml` uses for it,
 * so the catalogue stays the source of the word as well as of the value.
 *
 * `soilless_potting_mix` reads "potting mix" on purpose. The distinction the
 * enumeration draws is against field soil, and "potting mix, not soil" is how
 * both the container spec card and the establishment walk state it.
 */
export const GROWING_MEDIUM_NAMES: Readonly<Record<GrowingMedium, string>> = {
  garden_soil: 'garden soil',
  raised_bed_mix: 'raised bed mix',
  soilless_potting_mix: 'potting mix',
};

/**
 * What each kind of container is called in a sentence a gardener reads.
 *
 * The same job `GROWING_MEDIUM_NAMES` does, for the same reason: the
 * enumeration's values are identifiers, and a card that said
 * `windowsill_tray` would be the product reading its own schema out loud.
 *
 * Each name is the phrase that value's own rationale in
 * `data/enums/container_kind.yaml` uses for it, so the catalogue stays the
 * source of the word as well as of the value. The article is part of the name
 * because open ground does not take one and every other kind does, and a
 * sentence that joined them would have to know that anyway.
 */
export const CONTAINER_KIND_NAMES: Readonly<Record<ContainerKind, string>> = {
  ground: 'open ground',
  raised_bed: 'a raised bed',
  pot: 'a pot',
  plastic_container: 'a plastic container',
  grow_bag: 'a grow bag',
  windowsill_tray: 'a windowsill tray',
};

/**
 * What a number of containers of one kind is called, in one word and its plural.
 *
 * `CONTAINER_KIND_NAMES` names one container inside a sentence, so it carries an
 * article and cannot be counted. This is the same vocabulary as a count: `4
 * pots`, `2 trays`, `2 beds`. Each word is the one the design system's own
 * garden cards write for that kind, and where no card draws a kind the word is
 * the enumeration's own, in the same way its sibling above takes its words from
 * `data/enums/container_kind.yaml`.
 *
 * `garden-scale.html` draws four of the five: pots on the porch step and in the
 * greenhouse, trays on the kitchen sill and in the propagator, beds in the back
 * garden, and grow bags down the side alley. `plastic_container` is the one kind
 * no card has drawn a count of, so it keeps the enumeration's own words.
 *
 * Open ground is not in this table at all, because it is not countable. See
 * `containersNamed`.
 */
const CONTAINER_KIND_COUNTED: Readonly<
  Record<Exclude<ContainerKind, 'ground'>, { readonly one: string; readonly many: string }>
> = {
  raised_bed: { one: 'bed', many: 'beds' },
  pot: { one: 'pot', many: 'pots' },
  plastic_container: { one: 'plastic container', many: 'plastic containers' },
  grow_bag: { one: 'grow bag', many: 'grow bags' },
  windowsill_tray: { one: 'tray', many: 'trays' },
};

/**
 * The category word, which is what a mixture of kinds is called.
 *
 * `garden-scale.html` uses it in exactly one place: the allotment, which holds
 * beds, pots, trays and open ground together and reads `14 containers · 3
 * asking`. Every space on that card holding one kind is named by the kind
 * instead.
 */
const CONTAINER_CATEGORY = { one: 'container', many: 'containers' } as const;

/**
 * What a space's containers are, named by their kind rather than by the
 * category word.
 *
 * Open ground is not counted at all. It has no edges and no units, so `3 open
 * grounds` is not a thing anybody owns; the design system writes `Open ground`
 * and leaves the number to the plantings beside it.
 *
 * @param kind - The kind every container in the space is, or null where they
 *        are not all one kind.
 * @param count - How many individual containers there are.
 * @returns The phrase, with its number where it takes one.
 */
export function containersNamed(kind: ContainerKind | null, count: number): string {
  if (kind === 'ground') return CONTAINER_KIND_NAMES.ground;
  const words = kind === null ? CONTAINER_CATEGORY : CONTAINER_KIND_COUNTED[kind];
  return `${String(count)} ${count === 1 ? words.one : words.many}`;
}

/**
 * The one word a gardener would use for one container of this kind.
 *
 * The singular of the same vocabulary a count is written in, which is the
 * vocabulary the design system's naming card asks for by name: "bed, pot, tray,
 * grow bag, plastic container, and open ground, which is the one kind that is
 * never counted". It is the noun the naming question is asked with, so *What do
 * you call this bed?* and *What you call this bed* are one question in one voice
 * on the two surfaces that write them.
 *
 * Open ground keeps the article-free word `CONTAINER_KIND_NAMES` already holds
 * for it, because it has no singular of its own to take: the counted table
 * deliberately does not carry it.
 *
 * @param kind - The kind of container.
 * @returns The noun, with no article and no number in front of it.
 */
export function containerNoun(kind: ContainerKind): string {
  return kind === 'ground' ? CONTAINER_KIND_NAMES.ground : CONTAINER_KIND_COUNTED[kind].one;
}

/**
 * The one kind every container in a space is, or null where they differ.
 *
 * @param containers - The space's containers.
 * @returns The shared kind, or null.
 */
export function uniformContainerKind(
  containers: readonly { readonly kind: ContainerKind }[],
): ContainerKind | null {
  const first = containers[0];
  if (first === undefined) return null;
  return containers.every((container) => container.kind === first.kind) ? first.kind : null;
}

/**
 * What this crop may be grown in, in this kind of container.
 *
 * The intersection of what the container can hold and what the crop's curated
 * `medium.media` allow-list names. Empty means the pairing has no fill at all,
 * which the crop linter refuses to let a record ship.
 *
 * @param kind - The kind of container the planting sits in.
 * @param allowed - The crop's curated allow-list.
 * @returns The media that suit both, in the table's order.
 */
export function mediaForContainer(
  kind: ContainerKind,
  allowed: readonly GrowingMedium[],
): readonly GrowingMedium[] {
  return MEDIA_BY_CONTAINER_KIND[kind].filter((medium) => allowed.includes(medium));
}

/**
 * The container kinds whose recorded volume is a box the product measured.
 *
 * Onboarding asks a bed for a length and a width and asks no other kind for
 * either, because a bed is the one container whose volume follows from figures
 * a gardener can state; `bedVolumeLitres` below is that multiplication and
 * `bedGrowingAreaCm2` is the same relation read back the other way. A pot is
 * round and tapered and a bag slumps, so neither states a volume at all and
 * neither has a growing area anything here could recover from one.
 *
 * Open ground is a bed on the same reading: the gardener states how much of it
 * they are gardening, and that rectangle is what the plants stand in.
 */
export const BED_CONTAINER_KINDS: readonly ContainerKind[] = ['ground', 'raised_bed'];

/**
 * Whether this kind of container is a box, so its length and width are asked
 * and its volume is those two multiplied by its depth.
 *
 * One definition, read by onboarding to decide which questions to ask and by
 * `bedGrowingAreaCm2` to decide whether a recorded volume can be divided back
 * into an area. Two definitions would let the flow write a volume the reader
 * refused to read.
 *
 * @param kind - The kind of container.
 * @returns Whether it is a bed.
 */
export function isBedKind(kind: ContainerKind): boolean {
  return BED_CONTAINER_KINDS.includes(kind);
}

/** Cubic centimetres in a litre. */
const CUBIC_CM_PER_LITRE = 1000;

/**
 * How much a bed of these three dimensions holds, in litres.
 *
 * A rectangular box, which is what a raised bed is. It is the one container
 * whose volume the product can compute rather than guess at, so it is the one
 * container a volume is written for; `containers.volume_l` is optional in the
 * schema and absent means nobody knows, which for a pot is the truth. The
 * design system's card says a container's volume "follows from the kind and the
 * depth" and names no relation it follows by, and inventing one would be
 * inventing a number.
 *
 * @param lengthCm - The length figure, in centimetres.
 * @param widthCm - The width figure, in centimetres.
 * @param depthCm - The depth figure, in centimetres.
 * @returns The volume in litres.
 */
export function bedVolumeLitres(lengthCm: number, widthCm: number, depthCm: number): number {
  return (lengthCm * widthCm * depthCm) / CUBIC_CM_PER_LITRE;
}

/**
 * The ground a container offers plants, in square centimetres, or null where the
 * record states nothing that could answer.
 *
 * The exact inverse of `bedVolumeLitres`, which is what makes this a reading of
 * the container's own dimensions rather than an estimate: the volume written for
 * a bed is its length by its width by its depth, so dividing that volume by that
 * same depth gives back the length by the width and nothing has been guessed at
 * on the way. It is multiplied by `quantity` because one record stands for as
 * many identical containers as the gardener said, exactly as `fillVolume` in the
 * task engine already reads it.
 *
 * Null for every other kind of container, and for a bed that carries no volume.
 * A pot's volume is not a box, so dividing it by the depth would give a rim area
 * nobody measured, and a container that states no volume states no area either.
 * Null means "the product cannot read this", never nought.
 *
 * @param container - The container.
 * @returns The area in square centimetres, or null.
 */
export function bedGrowingAreaCm2(container: {
  readonly kind: ContainerKind;
  readonly depth_cm: number;
  readonly volume_l?: number | undefined;
  readonly quantity: number;
}): number | null {
  if (!isBedKind(container.kind)) return null;
  if (container.volume_l === undefined) return null;
  return ((container.volume_l * CUBIC_CM_PER_LITRE) / container.depth_cm) * container.quantity;
}

/**
 * The thing the plants are in: what it is, how deep it is, and what fills it.
 *
 * **Each of the three sizes is a figure and, beside it, the answer that figure
 * was derived from.** The band is what the gardener pressed and the figure is
 * what the product plans with, and storing only the second was the defect the
 * captain named on 12 September 2026: a derivation whose rule changes leaves
 * every row holding a number nothing can honestly correct. `container-size.ts`
 * is the whole of that reading and `sizeAnswerFor` is the one place a band's
 * absence is interpreted.
 */
export const containerSchema = z
  .strictObject({
    id: z.string().min(1),
    kind: containerKindSchema,
    label: z.string().min(1),
    /**
     * Usable rooting depth. This is the number a crop's
     * `container_depth_min_cm` is checked against, and the check is a hard gate
     * rather than a warning: a radish in a 5 cm tray does not grow a radish.
     *
     * It is derived from `depth_band` wherever one is there, and is the answer
     * itself where none is.
     */
    depth_cm: z.number().positive(),
    /**
     * Which band the gardener pressed to say how deep it is, or absent where the
     * figure beside it is the answer.
     *
     * Absent is a statement rather than a silence: it says somebody stated the
     * depth outright, which is what every garden in `data/fixtures` does and what
     * a typed measurement would do. It is never "a band we have forgotten",
     * because a row that could not say which band it was answered as was cleared
     * by `0056_what_the_gardener_said_about_a_container.sql` rather than guessed
     * at.
     */
    depth_band: containerDepthBandSchema.optional(),
    /**
     * How long one of these is, in centimetres, or absent where nobody was asked.
     *
     * Onboarding has always asked how long and how wide a bed is, multiplied both
     * by the depth into `volume_l` and thrown the two answers away, so no surface
     * could state a size back to a gardener and no surface could let them correct
     * one. `garden-containers.html` draws a row for each of the three, so the two
     * that were discarded are kept from 24 August 2026.
     *
     * Optional, and absent means nobody was asked rather than meaning nothing: a
     * pot and a grow bag are never asked, because neither is a box a length and a
     * width describe, and no container described before that day was either. That
     * is the same reading `already_filled` below takes.
     */
    length_cm: z.number().positive().optional(),
    /**
     * Which band the gardener pressed to say how long it is, or absent where the
     * figure beside it is the answer or where nobody was asked at all.
     *
     * The length and the width are answered from one table, which is why both
     * carry the same vocabulary: a bed narrower than a metre and a bed shorter
     * than a metre are the same answer about a different side.
     */
    length_band: containerLengthBandSchema.optional(),
    /** How wide one of these is, in centimetres, on the same terms as the length. */
    width_cm: z.number().positive().optional(),
    /** Which band the gardener pressed to say how wide it is, on the same terms. */
    width_band: containerLengthBandSchema.optional(),
    volume_l: z.number().positive().optional(),
    /**
     * What the container is actually filled with.
     *
     * Optional, and absent means the gardener has not said rather than meaning
     * anything about the fill. Defaulting it would be the product inventing user
     * context, which the vision forbids outright, and the fill is the one field
     * on the container where a wrong assumption costs the crop.
     */
    growing_medium: growingMediumSchema.optional(),
    /**
     * Whether the container already holds its fill, as the gardener answered when
     * they added it.
     *
     * A different question from `growing_medium`, which says *what* is in it. A
     * gardener knows perfectly well whether the bed is full and very often could
     * not name the mix, so asking for the value in order to learn the fact would
     * be asking the harder question to answer the easier one. The captain's
     * decision of 24 August 2026 asks for the fact: "Whether a container is
     * already filled. Asked when the container is added, correctable afterwards.
     * Today this is a constant, which is why the app asks a gardener to fill a bed
     * that is already full."
     *
     * Optional, and absent means nobody has said. That is what every container
     * written before this field existed carries, and it resolves to exactly the
     * behaviour those gardens already had: the fill job is raised, because a
     * container the product has never been told about is a container it cannot
     * claim is full. Defaulting it either way would be the product inventing user
     * context, which is the same refusal `growing_medium` above makes.
     *
     * `fillVolume` in the task engine is the one reader, and it reads this beside
     * the medium: a container that records what is in it is a container that is
     * filled, and a container that says it is filled is one too.
     */
    already_filled: z.boolean().optional(),
    /**
     * The day the gardener rested this container, or absent while they are
     * tending it.
     *
     * The same field `garden_spaces.resting_since` is, one level down, and it
     * means exactly the same thing: nothing standing in it is planned for, and
     * none of the gardener's week is spent on it. The captain settled it on 25
     * August 2026, because a gardener with one bed of eight containers who has
     * finished with two of them had no way at all to say so.
     *
     * `resolvePlantings` in the task engine is the one reader that matters. It
     * drops every planting standing here before a single rule runs, so a resting
     * container proposes nothing rather than proposing work that is filtered
     * somewhere downstream, which is what keeps it out of the weekly count without
     * the count having to know about resting. That is the same argument
     * `isResting` makes for the bed.
     *
     * It is not archiving. `archived_at` writes the plants out as `removed` and
     * cannot take the last container in a bed; this moves nothing and refuses
     * nothing, and one press starts it again.
     */
    resting_since: z.string().min(1).optional(),
    quantity: z.number().int().positive(),
  })
  .check((ctx) => {
    // A band with no figure beside it is half an answer. The figure is what every
    // rule in the product reads and the band is what a correction re-derives it
    // from, so a record carrying one without the other is a record no reader can
    // use; the same pair is refused in SQL by `a_band_states_its_own_figure` in
    // `0056_what_the_gardener_said_about_a_container.sql`.
    for (const side of ['length', 'width'] as const) {
      if (ctx.value[`${side}_band`] === undefined || ctx.value[`${side}_cm`] !== undefined)
        continue;
      ctx.issues.push({
        code: 'custom',
        input: ctx.value,
        path: [`${side}_cm`],
        message: `A container answered a ${side} band states the ${side} that band means.`,
      });
    }
  });
export type Container = z.infer<typeof containerSchema>;

/**
 * Whether the product is planning anything for this container.
 *
 * One reading of the container's own `resting_since`, so nothing anywhere else
 * compares that field against `undefined` for itself. It is deliberately not the
 * same function as `isResting`: the two fields sit on different rows, a bed can
 * rest while its containers do not, and reading one through the other is how two
 * surfaces come to disagree about which of them the gardener rested.
 *
 * @param container - The container.
 * @returns True where the gardener has rested it.
 */
export function isContainerResting(container: Pick<Container, 'resting_since'>): boolean {
  return container.resting_since !== undefined;
}

/**
 * The container, rested from a day, or being tended again.
 *
 * Takes the day rather than only ever moving forward, for the reason
 * `withResting` does: a gardener rests a container in May, starts it again in
 * June and may rest it again in August, and each of those is the true answer at
 * the time.
 *
 * @param container - The container.
 * @param on - The day it was rested, as `YYYY-MM-DD`, or null to tend it again.
 * @returns The container, or the same one where nothing moved.
 */
export function withContainerResting(container: Container, on: string | null): Container {
  const next = on ?? undefined;
  if (container.resting_since === next) return container;
  if (next === undefined) return withoutTheKey(container, 'resting_since');
  return { ...container, resting_since: next };
}

/**
 * What the user told us about their greenhouse.
 *
 * Every field here is deterministic user-supplied context, which the vision
 * explicitly permits. Nothing in this record is inferred, and the interior
 * conditions it implies are still not derivable: see the greenhouse honesty
 * rules in plan section 6.1.
 */
export const greenhouseProfileSchema = z.strictObject({
  structure: greenhouseStructureSchema,
  heating: greenhouseHeatingSchema,
  /**
   * The temperature the heater holds, in degrees Celsius. Required whenever
   * heating is not `none`, because the frost rule reasons over the set point
   * the user gave rather than over a model of the structure.
   */
  heater_set_point_c: z.number().optional(),
  ventilation: greenhouseVentilationSchema,
  shading: greenhouseShadingSchema,
  thermometer: greenhouseThermometerSchema,
  glazing_layers: z.number().int().positive().optional(),
  floor_area_m2: z.number().positive().optional(),
});
export type GreenhouseProfile = z.infer<typeof greenhouseProfileSchema>;

/**
 * One number the user read off an instrument, or a sensor reported.
 *
 * Both doors exist from record one so that when sensors land they enter through
 * the same one a user reading does and every downstream rule keeps working.
 */
export const greenhouseReadingSchema = z.strictObject({
  kind: greenhouseReadingKindSchema,
  value: z.number(),
  observed_at: z.string().min(1),
  source: greenhouseReadingSourceSchema,
});
export type GreenhouseReading = z.infer<typeof greenhouseReadingSchema>;

/**
 * What the gardener has said about owning one kind of supply for one planting.
 *
 * The have-or-need mark from the design system's container spec card, in the
 * shape the engine reads. A specification nobody has confirmed is a document;
 * the mark is what turns it into a job, which is why the acquisition rule
 * consults it before it raises anything.
 *
 * A row per supply kind rather than a map, because that is the row
 * `planting_supply_marks` holds, and because a mark carries its own state rather
 * than being present or absent: `not_said` is a genuine third answer and
 * collapsing it into a missing key would lose it.
 */
export const supplyMarkSchema = z.strictObject({
  supply: supplyKindSchema,
  mark: readinessMarkSchema,
});
export type SupplyMark = z.infer<typeof supplyMarkSchema>;

/**
 * One job that only ever happens once to a plant, and the day it happened.
 *
 * `REPEAT_BY_FAMILY` says which families those are. A rule of one of them stops
 * firing when a row is here for it, which is the whole mechanism: until this
 * existed, a job whose act wrote nothing on the garden came back on the same
 * cadence for the rest of the season however many times it was answered.
 *
 * The template rather than the family, because that is the rule the schema
 * already keeps: `tasks` stores the template it was written from and `familyOf`
 * derives the family, so there is one definition of which family a job belongs
 * to rather than two that can disagree. The reader below is where the derivation
 * happens.
 *
 * The day is a calendar date and it is the day the work happened, which is the
 * day a late completion asked the gardener for and not the instant we heard.
 */
export const jobDoneSchema = z.strictObject({
  template_id: z.string().min(1),
  on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
export type JobDone = z.infer<typeof jobDoneSchema>;

/** One plant or group of plants of a single crop, in one container. */
export const plantingSchema = z.strictObject({
  id: z.string().min(1),
  container_id: z.string().min(1),
  crop_slug: z.string().min(1),
  cultivar: z.string().min(1).optional(),
  quantity: z.number().int().positive(),
  source: plantingSourceSchema,
  status: plantingStatusSchema,
  /** Where on the crop's stage spine this planting currently sits. */
  current_stage_key: stageKeySchema,
  /** When it entered that stage, as a calendar date. */
  stage_entered_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /**
   * The day the gardener started this planting, as a calendar date.
   *
   * The day it was sown where the planting begins at a seed, and the day the
   * bought plant arrived in the garden where it begins at a plant. Both are the
   * same fact: the first day this planting existed as something the gardener
   * was looking after. Absent means it has not started, which is what `planned`
   * says in the other direction.
   */
  started_on: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  /**
   * Whether this planting was raised under cover rather than sown where it grows.
   *
   * Three answers and the third one matters. True is a seed started in a tray or
   * a plant somebody else raised, both of which spend every stage up to planting
   * out indoors; false is a seed sown straight into its final position, which
   * has never been under cover at all. **Absent means nobody has said**, which is
   * every planting written before this field existed, and `isUnderCover` in the
   * task engine falls back to the crop record's own `propagation_methods` for
   * one rather than guessing.
   *
   * It is a fact about this planting and not about the crop, which is the whole
   * reason it exists. Basil, broccoli, cabbage and cauliflower can each be
   * started either way, so the record settles nothing for them and a tray of
   * broccoli seedlings on a windowsill was being told to cover itself against a
   * frost it was never in.
   *
   * `plantings.source` is the neighbouring question and not this one: it says
   * whether the gardener began at a seed or at a bought plant, which leaves
   * where a seed was sown unanswered.
   */
  raised_under_cover: z.boolean().optional(),
  /**
   * How many days of the hardening-off run the gardener has confirmed.
   *
   * A count of days done and not a date the plan expects, because those two
   * diverge the first time somebody is away for a weekend. The schedule is a
   * graduated fortnight and every day of it earns the plant a little more
   * conditioning; a day nobody did earns it none. So the next day offered is
   * always the one after the last one confirmed, and a missed day moves the end
   * of the run and the planting-out date with it rather than being skipped over.
   * Michigan State Extension states the same rule for the gardener: "If you miss
   * a day, continue when you can."
   *
   * Zero is the normal state and means the run has not begun.
   *
   * `plantings.hardening_off_days_done` is where it lives, as of
   * `0031_what_the_gardener_did_on_the_day.sql`, and the count and the day below
   * it move together: a check constraint refuses one without the other, because
   * a run that has begun and records no day could count the same day twice.
   */
  hardening_off_days_done: z.number().int().nonnegative().default(0),
  /**
   * The day the most recent hardening-off day was confirmed.
   *
   * Paired with the count above, and it answers a different question: the count
   * says how far along the plant is, this says whether today's session has
   * already happened. Without it the same day could be confirmed twice and the
   * plant would be credited with conditioning it never got.
   */
  last_hardened_off_on: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  /**
   * When this planting was last watered, as a calendar date. Absent means it
   * has never been watered, which for a sown-but-not-germinated planting is the
   * normal state on day one.
   *
   * `plantings.last_watered_on` is where it lives, as of
   * `0031_what_the_gardener_did_on_the_day.sql`. Both watering rules hold the
   * next card back on it and it had no column until that day, so a gardener who
   * reinstalled mid-season was asked to water everything on the first morning
   * back whatever they had done.
   */
  last_watered_on: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  /**
   * The last day the shade the gardener put up over this plant is standing for,
   * as a calendar date. Absent means no shade is up, which is the normal state.
   *
   * **An "until" and not an "on", which is what makes it exact.** Every other
   * date on a planting records a day something happened; this records the day
   * the thing that happened stops being true. Shade cloth goes over a bed before
   * a hot run and comes off when the heat breaks, so the useful fact is not when
   * it went up but how long it is up for, and the heat card already carries that
   * number: its window runs to the last day the forecast had this crop above its
   * own onset temperature. So the answer writes the card's own last usable day
   * here, and `ruleHeatProtect` stays silent while today is inside it rather than
   * asking a gardener to shade a bed they already shaded.
   *
   * Read across the plants of one crop in one container rather than off one
   * plant, because the cloth is one sheet over a bed; see `JobSubject` in the
   * constants. So a batch sown under a cloth that is already up is covered by it
   * without anything having to write to the new planting.
   *
   * Frost cover is deliberately not this field. Fleece comes off at dawn so the
   * plants get light and goes back on at dusk, so a frost card is one card per
   * night and there is nothing standing between two of them.
   *
   * `plantings.shade_up_until` is where it lives, as of
   * `0032_what_the_shade_is_standing_until.sql`, and it is the one date on a
   * planting that is deliberately in the future: `set_planting_shade_up` has no
   * "cannot be after today" guard, because the cloth is standing until then.
   */
  shade_up_until: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  /**
   * How many picking jobs in a row the gardener has answered *I did not*.
   *
   * On a picking job that answer means the gardener went out to pick and there
   * was nothing to pick, so a run of them is the gardener saying so more than
   * once. `voice-is-it-finished.html` makes three of them in a row one of the
   * two triggers for asking whether the crop is finished, and the captain
   * settled the figure on 24 August 2026: **three, counted by the gardener's own
   * answers rather than by elapsed time**. One would fire on a bad week, and a
   * count of days would fire on a crop between flushes.
   *
   * In a row, so a picking the gardener really did pick something on puts it
   * back to nought. Zero is the normal state and means the last trip out was not
   * empty-handed, which is also what a plant nobody has picked from yet carries.
   *
   * It is stored rather than counted off the answer log because the log is a
   * fact about a device and the rules are asked on a server: `GenerationContext`
   * carries no answers at all, and the account is the only thing both a scheduled
   * pass and a second handset can read. That is the same argument
   * `hardening_off_days_done` above makes for the same shape.
   *
   * `plantings.empty_handed_pickings` is where it lives, as of
   * `0038_when_a_crop_is_finished.sql`.
   */
  empty_handed_pickings: z.number().int().nonnegative().default(0),
  /**
   * The day the gardener last answered *There is more to come*, as a calendar
   * date. Absent means they have never been asked, or have never said it.
   *
   * **One date moving one way**, which is the shape `voice-is-it-finished.html`
   * asks for by name: "a gardener who says a crop is still going and is asked
   * again three days later has been told the product was not listening." So the
   * answer is kept rather than being a press that settles one card, and it is
   * what silences the picking-period trigger for good: the calendar has nothing
   * further to say about a crop the gardener has already contradicted it about.
   * The empty-handed run is what can ask again, and it starts again from nought.
   *
   * Forward only, like `last_watered_on` above and for the same reason: an
   * answer log replayed in any order has to land on one day.
   *
   * `plantings.still_picking_said_on` is where it lives, as of
   * `0038_when_a_crop_is_finished.sql`.
   */
  still_picking_said_on: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  /** Which year of a perennial's life this is. Always 1 for an annual. */
  planting_year_index: z.number().int().positive().default(1),
  /**
   * What the gardener has said about owning what this planting needs.
   *
   * Empty is the normal state and means nothing has been said about anything,
   * which counts as outstanding rather than as fine.
   *
   * Read by `readinessMarkFor`, which the acquisition family consults before it
   * raises a job, and stored in `planting_supply_marks`. It is written by the
   * gardener answering the job asking them to get something, and by the
   * have-or-need mark on the container spec card.
   */
  supply_marks: z.array(supplyMarkSchema).default([]),
  /**
   * The jobs that only ever happen once to this plant and have been done.
   *
   * One row per finished job, appended and never amended, which is the same
   * append-only shape `task_status_events` keeps about the answer that produced
   * it. Read by `oneTimeJobIsDone` in the task engine, which the validator
   * consults before it releases a candidate of a `once_per_planting` family.
   *
   * Empty is the normal state and means the plant has finished none of them,
   * which is exactly what a plant nobody has answered anything about has done.
   *
   * Defaulted like `supply_marks` beside it, and the difference between them is
   * gone. It was absent while nothing on the phone wrote one, so that every
   * garden the app already held kept compiling and the seeded artefact stayed as
   * it was; `season/once.ts` in the app is the write, so this is now a field
   * every planting carries and no reader guards against its absence.
   *
   * A garden written to a device before that day carries no field at all, and
   * `liftedSeason` in the app is where that is settled: a stored season is cast
   * rather than parsed, so this default never runs over one.
   */
  jobs_done: z.array(jobDoneSchema).default([]),
});
export type Planting = z.infer<typeof plantingSchema>;

/**
 * What the gardener has said about one supply for one planting.
 *
 * The single reader of `supply_marks`, so nothing else has to know that an
 * absent row and `not_said` are the same answer.
 *
 * @param planting - The planting the mark would sit on.
 * @param supply - The kind of supply being asked about.
 * @returns The mark, or `not_said` when the product has not been told.
 */
export function readinessMarkFor(planting: Planting, supply: SupplyKind): ReadinessMark {
  return planting.supply_marks.find((row) => row.supply === supply)?.mark ?? 'not_said';
}

/**
 * The planting with one supply mark on it.
 *
 * The writer beside the reader, so nothing else has to know that the marks are a
 * list keyed on the supply rather than a map. A supply already carrying that
 * answer hands the same planting back, which is what keeps a replayed answer log
 * from rewriting a garden it has already moved.
 *
 * `not_said` is stored rather than removed. It is a genuine third answer and the
 * gardener can only reach it by never having said anything, so nothing writes it
 * today; storing it keeps the fold total rather than making the absence of a row
 * mean two things.
 *
 * @param planting - The planting the mark sits on.
 * @param supply - The kind of supply being answered about.
 * @param mark - What the gardener said.
 * @returns The planting, or the same one where it already said that.
 */
/**
 * The day one job was done to one plant, or null where it has not been.
 *
 * The single reader of `jobs_done`, so nothing else has to know that an absent
 * field and an empty list are the same answer.
 *
 * @param planting - The planting the record would sit on.
 * @param templateId - The template the job was written from.
 * @returns The calendar date, or null when the product has not been told.
 */
export function jobDoneOn(planting: Planting, templateId: string): string | null {
  return planting.jobs_done.find((row) => row.template_id === templateId)?.on ?? null;
}

/**
 * The planting with one finished one-time job written on it.
 *
 * The writer beside the reader. A job already recorded hands the same planting
 * back rather than restating the day, because the first time the work happened
 * is the fact and a replayed answer log must not move it.
 *
 * @param planting - The planting the record sits on.
 * @param templateId - The template the job was written from.
 * @param on - The day the work happened, as a calendar date.
 * @returns The planting, or the same one where the job was already recorded.
 */
export function withJobDone(planting: Planting, templateId: string, on: string): Planting {
  if (jobDoneOn(planting, templateId) !== null) return planting;
  return {
    ...planting,
    jobs_done: [...planting.jobs_done, { template_id: templateId, on }],
  };
}

/**
 * The planting with the day it was last watered written on it.
 *
 * **The latest day wins, and it is the opposite of `withJobDone` above.** A
 * stake going in is one act and the first answer is the true one, so a replayed
 * log must not move the day it was recorded on. Watering is a thing that happens
 * again: the field is the answer to "how long has it been", so a watering three
 * days after the last one is a new answer to that question and it replaces the
 * old one. Keeping the first would freeze the plant on the day it was first
 * watered and hold every card back for the rest of the season, which is worse
 * than the defect.
 *
 * Forward only, so an answer given late about a day already passed cannot pull
 * the record backwards and hand the gardener a card they have already dealt
 * with. That is the same guard `plantingAfterHardeningDay` makes and for the
 * same reason: an answer log replayed in any order lands on one day.
 *
 * It is also the rule the account keeps. `set_planting_watered` in
 * `0031_what_the_gardener_did_on_the_day.sql` moves `plantings.last_watered_on`
 * forward and never back, so a handset that is behind cannot pull the record
 * backwards on a garden another one has already answered for.
 *
 * @param planting - The planting the day sits on.
 * @param on - The day the gardener says they watered, as a calendar date.
 * @returns The planting, or the same one where it already knew a later day.
 */
export function withWatering(planting: Planting, on: string): Planting {
  if (on <= (planting.last_watered_on ?? '')) return planting;
  return { ...planting, last_watered_on: on };
}

/**
 * The planting with the day the shade over it is standing until written on it.
 *
 * The furthest day wins, and forward only, which is the same rule `withWatering`
 * above keeps and for the same reason: an answer log replayed in any order has
 * to land on one day, and a spell already covered to Friday is not uncovered by
 * a later answer about a card that only reached Wednesday.
 *
 * It is also the rule the account keeps. `set_planting_shade_up` in
 * `0032_what_the_shade_is_standing_until.sql` moves `plantings.shade_up_until`
 * further out and never nearer, so a handset holding a shorter spell cannot
 * uncover a bed another one has already answered for.
 *
 * @param planting - The planting the day sits on.
 * @param until - The last day the shade is up for, as a calendar date.
 * @returns The planting, or the same one where it already knew a later day.
 */
export function withShadeUp(planting: Planting, until: string): Planting {
  if (until <= (planting.shade_up_until ?? '')) return planting;
  return { ...planting, shade_up_until: until };
}

/**
 * The planting with the settled length of its empty-handed run on it.
 *
 * A run of trips out with nothing to pick is one of the two triggers for asking
 * whether the crop is finished; see `empty_handed_pickings` above for the
 * captain's figure and why it is a count of answers rather than of days.
 *
 * **The settled figure and never an increment**, which is the rule
 * `set_hardening_progress` already keeps for the other count on this row: the
 * device folds its whole append-only answer log into one number and states it,
 * so replaying that log lands where a morning at a time lands and a send that
 * did not reach the account leaves nothing double-counted.
 *
 * **In a row is the whole of the measure**, so the fold behind this puts it back
 * to nought on a picking the gardener really picked something on. A crop between
 * flushes is exactly the case the captain's decision names, and it is that reset
 * which keeps it from being read as a crop that has stopped.
 *
 * Unbounded on purpose. The trigger reads *at least* the threshold, so a
 * gardener who goes on answering while the question waits on the day's caps is
 * still counted honestly, and nothing has to decide what a count past the
 * threshold would mean.
 *
 * @param planting - The planting the count sits on.
 * @param run - How many trips out in a row found nothing, as the log states it.
 * @returns The planting, or the same one where it already held that figure.
 */
export function withEmptyHandedRun(planting: Planting, run: number): Planting {
  if (planting.empty_handed_pickings === run) return planting;
  return { ...planting, empty_handed_pickings: run };
}

/**
 * The planting with the day the gardener said there was more to come on it.
 *
 * Forward only, like `withWatering` and `withShadeUp` above, and it puts the
 * empty-handed run back to nought in the same move: the gardener has just said
 * the crop is still going, so the three trips out that produced the question
 * have been answered and counting them again would ask the same question twice
 * off the same evidence.
 *
 * @param planting - The planting the day sits on.
 * @param on - The day the gardener said it, as a calendar date.
 * @returns The planting, or the same one where it already knew a later day.
 */
export function withMorePickingToCome(planting: Planting, on: string): Planting {
  if (on <= (planting.still_picking_said_on ?? '')) return planting;
  return { ...planting, still_picking_said_on: on, empty_handed_pickings: 0 };
}

/**
 * The planting standing in another container.
 *
 * The whole of what moving a crop writes. `container_id` is the one column that
 * says where a plant lives, so every rule that reads the container reads it
 * through this field and nothing has to be told twice: the watering card states
 * a depth over the container the plant is in, the frost card names the container
 * it covers, `plantCountFor` divides the container's own ground between the
 * plantings standing in it, and the fill job is raised against the container a
 * crop is about to go into.
 *
 * **A move is not an ending and it is not destructive**, which is why nothing
 * else on the row moves with it. The plant is the same plant: it keeps its
 * status, its stage, the day it was sown, the day it was last watered, how far
 * its hardening-off run has come and everything the gardener has ever said about
 * it. Only where it is standing has changed, and it can be moved again.
 *
 * A move to the container it is already in hands the same planting back, which
 * is the rule every writer on this row keeps: an answer that changes nothing
 * writes nothing, so a replayed answer log and a request that landed twice both
 * cost nothing.
 *
 * @param planting - The planting being moved.
 * @param containerId - The container it now stands in.
 * @returns The planting, or the same one where it was already there.
 */
export function withContainer(planting: Planting, containerId: string): Planting {
  if (planting.container_id === containerId) return planting;
  return { ...planting, container_id: containerId };
}

export function withSupplyMark(
  planting: Planting,
  supply: SupplyKind,
  mark: ReadinessMark,
): Planting {
  if (readinessMarkFor(planting, supply) === mark) return planting;
  const others = planting.supply_marks.filter((row) => row.supply !== supply);
  return { ...planting, supply_marks: [...others, { supply, mark }] };
}

/**
 * The fields of a garden space, before the cross-field checks below run.
 *
 * Named apart from `gardenSpaceSchema` only so those checks have a type to
 * state. Nothing outside this file should read it.
 */
const spaceShapeSchema = z.strictObject({
  id: z.string().min(1),
  name: z.string().min(1),
  exposure: exposureSchema,
  placement: spacePlacementSchema,
  /**
   * What the gardener says the space is for.
   *
   * Optional, and absent means they have not said. Setting up stopped asking
   * the question on 5 September 2026, so a space that came through that flow
   * carries none, and a fixture written before the question existed does not
   * either; inventing an answer for one would be the product guessing at the
   * one thing the purpose screen calls "the one thing I cannot work out from
   * anywhere else".
   *
   * Nothing in the task engine reads it, deliberately. The design system puts
   * purpose on the onboarding shortlist, the crops offered at step 6, alongside
   * `crop_category`: "Purpose changes what, time changes how many". Every
   * generator rule is gated on a crop record's own curated fields and on this
   * space's physical facts, none of which a stated purpose can honestly change.
   */
  purpose: spacePurposeSchema.optional(),
  location: locationSchema,
  /** Compass bearing the space faces, in degrees clockwise from north. */
  aspect_degrees: z.number().min(0).max(DEGREES_IN_A_TURN).optional(),
  /**
   * Hours of direct sun a day somebody counted, or absent where nobody has.
   *
   * Optional for the reason `aspect_degrees` above it is: `not_sure` is one of
   * the answers question three offers, it means the gardener has not watched the
   * bed, and a column holding a figure for that gardener is the product stating
   * an observation nobody made. It held the assumed six until 12 September 2026,
   * and six clears the floor of thirty-two of the thirty-five curated records,
   * so the catalogue ticked Sunlight for exactly the gardener who had said they
   * did not know.
   *
   * Absent narrows nothing and claims nothing: the sunlight row on a card reads
   * `not_said`, and the bed's own settings state the band that was pressed.
   */
  sun_hours_estimate: z.number().min(0).max(MAX_PLAUSIBLE_SUN_HOURS).optional(),
  shade_level: shadeLevelSchema,
  grow_light: growLightSchema,
  greenhouse: greenhouseProfileSchema.optional(),
  greenhouse_readings: z.array(greenhouseReadingSchema).default([]),
  /**
   * The day the gardener rested this bed, or absent while they are tending it.
   *
   * The captain's decision of 24 August 2026: "a paused space generates nothing
   * and spends none of the weekly time budget". `garden-paused-space.html` calls
   * that resting, because a gardener rests a bed and a product pauses a record,
   * and it is emphatic about the three things resting is not: not archiving, not
   * deleting and not hiding. The bed is drawn everywhere a bed is drawn, the
   * plants in it go on growing, and the diary keeps everything that happened.
   * The only thing that stops is the product asking anything of it.
   *
   * One date and not a flag, so every surface reads one field and no two of them
   * can disagree about the state; the band on the bed states the day, which is
   * what a gardener who does not remember doing it needs. `generateCandidates`
   * is the one reader that matters: a resting space produces no candidate at
   * all rather than producing candidates that are then filtered, which is what
   * keeps it out of the weekly count without the count having to know about
   * resting.
   */
  resting_since: z.string().min(1).optional(),
  /**
   * The day the product last offered to rest this bed, or absent where it never
   * has.
   *
   * `scenario-offer-to-pause.html`: the offer is drawn on the first day the
   * condition is met and then not again, "in the same one-value-moving-one-way
   * shape the plan-moved line uses". A gardener who ignores it has answered *not
   * now*, and the offer comes back only after another whole stretch of silence
   * measured from this day.
   */
  rest_offered_on: z.string().min(1).optional(),
  /**
   * The day the gardener last said they are still tending this bed, or absent
   * where they never have.
   *
   * Stored because keeping a bed is an answer rather than the absence of one:
   * "a gardener who says they are still tending a bed and is asked again seven
   * days later has been told the product was not listening."
   */
  still_tending_said_on: z.string().min(1).optional(),
  /**
   * The day the product rested this bed itself, or absent where the rest is the
   * gardener's own.
   *
   * The captain asked for it on 25 August 2026: after a long enough absence the
   * product may rest a bed rather than go on planning against a garden nobody
   * has looked at, "and then you will need follow up questions after an unpause,
   * to make sure we leave off where the current state of the garden is".
   *
   * A rest the product chose and a rest the gardener chose are the same silence
   * and not the same answer, so this is what tells them apart on every surface
   * that draws one. It carries the second half too: while it is here the gardener
   * has not yet said what they came back to, so the day still owes them the
   * question. Answering it either way clears this and leaves `resting_since`
   * saying whatever the answer made true.
   *
   * `rest-while-away.ts` in the app is the whole of the rule, and
   * `0044_resting_one_container_and_coming_back.sql` is the column.
   */
  rested_while_away_on: z.string().min(1).optional(),
  containers: z.array(containerSchema).min(1),
  plantings: z.array(plantingSchema).default([]),
});

/** A parsed space as the cross-field checks below see it. */
type RefinedSpace = z.infer<typeof spaceShapeSchema>;

/**
 * A garden space: the unit tasks belong to and the unit the user manages.
 *
 * `exposure` is the field that gates which rules fire at all, so the three
 * exposures share one pipeline rather than forking it.
 */
export const gardenSpaceSchema = spaceShapeSchema.superRefine((space, ctx) => {
  checkGreenhouseProfilePresence(space, ctx);
  checkHeaterSetPoint(space, ctx);
  checkPlantingContainers(space, ctx);
});
export type GardenSpace = z.infer<typeof gardenSpaceSchema>;

/** A greenhouse space carries a profile, and only a greenhouse space may. */
function checkGreenhouseProfilePresence(space: RefinedSpace, ctx: z.RefinementCtx): void {
  if (space.exposure === 'greenhouse' && space.greenhouse === undefined) {
    ctx.addIssue({
      code: 'custom',
      path: ['greenhouse'],
      message:
        'A greenhouse space must carry a greenhouse profile. Without one the engine cannot tell whether a frost offset applies, and guessing is the failure that kills plants.',
    });
  }
  if (space.exposure !== 'greenhouse' && space.greenhouse !== undefined) {
    ctx.addIssue({
      code: 'custom',
      path: ['greenhouse'],
      message: 'Only a greenhouse space may carry a greenhouse profile.',
    });
  }
}

/** A heated greenhouse states the set point the frost rule reasons over. */
function checkHeaterSetPoint(space: RefinedSpace, ctx: z.RefinementCtx): void {
  if (
    space.greenhouse !== undefined &&
    space.greenhouse.heating !== 'none' &&
    space.greenhouse.heater_set_point_c === undefined
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['greenhouse', 'heater_set_point_c'],
      message:
        'A heated greenhouse must state the set point the user gave. The frost rule reasons over that number and has nothing else to reason over.',
    });
  }
}

/** Every planting sits in a container this space actually has. */
function checkPlantingContainers(space: RefinedSpace, ctx: z.RefinementCtx): void {
  const containerIds = new Set(space.containers.map((container) => container.id));
  for (const [index, planting] of space.plantings.entries()) {
    if (!containerIds.has(planting.container_id)) {
      ctx.addIssue({
        code: 'custom',
        path: ['plantings', index, 'container_id'],
        message: `No container "${planting.container_id}" in this space.`,
      });
    }
  }
}

// ---------------------------------------------------------------------------
// A bed at rest.
// ---------------------------------------------------------------------------

/**
 * Whether the product is planning anything for this bed.
 *
 * One reading of `resting_since`, so nothing anywhere else compares that field
 * against `undefined` for itself. The generator, the drawing, the card on the
 * garden overview and the offer all ask this.
 *
 * @param space - The garden space.
 * @returns True where the gardener has rested it.
 */
export function isResting(space: Pick<GardenSpace, 'resting_since'>): boolean {
  return space.resting_since !== undefined;
}

/**
 * The bed, rested from a day, or being tended again.
 *
 * Resting is the one answer on a space that really does move both ways, which
 * is why this takes the day rather than only ever moving forward like the two
 * below it: a gardener rests a bed in May, starts it again in June and may rest
 * it again in August, and each of those is the true answer at the time.
 *
 * @param space - The garden space.
 * @param on - The day it was rested, as `YYYY-MM-DD`, or null to tend it again.
 * @returns The space, or the same one where nothing moved.
 */
export function withResting<T extends GardenSpace>(space: T, on: string | null): T {
  const next = on ?? undefined;
  // The gardener has answered, so the rest is theirs whichever way they answered
  // it and the product's own mark goes with the answer. This is the device's
  // half of what `set_space_resting` does in one statement; see the migration.
  // Asked first rather than stripped unconditionally, because a bed with no mark
  // on it and no day to move has to be handed straight back: the same answer
  // arriving twice must change nothing at all, which is what stops a second send
  // rebuilding the whole season.
  const answered = wasRestedWhileAway(space) ? withoutTheKey(space, 'rested_while_away_on') : space;
  if (answered.resting_since === next) return answered;
  if (next === undefined) return withoutTheKey(answered, 'resting_since');
  return { ...answered, resting_since: next };
}

/**
 * Whether the product rested this bed itself and has not been told what the
 * gardener came back to.
 *
 * One reading of `rested_while_away_on`, and the only question any surface asks
 * of that field. It says two things at once and both of them are the same fact:
 * the rest was the product's rather than the gardener's, and the coming-back
 * question is still owed.
 *
 * @param space - The garden space.
 * @returns True where the product rested it and nobody has answered since.
 */
export function wasRestedWhileAway(space: Pick<GardenSpace, 'rested_while_away_on'>): boolean {
  return space.rested_while_away_on !== undefined;
}

/**
 * The bed, rested by the product on a day the gardener was not there.
 *
 * **A bed that is already resting is handed straight back**, which is the guard
 * that makes this safe to run on every launch and is the same guard
 * `record_rest_while_away` keeps: a bed the gardener rested in May keeps their
 * day and stays theirs, and a bed the product has already rested is not
 * re-dated by a second run.
 *
 * @param space - The garden space.
 * @param on - The day the product rested it, as `YYYY-MM-DD`.
 * @returns The bed, or the same one where it was already resting.
 */
export function withRestedWhileAway<T extends GardenSpace>(space: T, on: string): T {
  if (isResting(space)) return space;
  return { ...space, resting_since: on, rested_while_away_on: on };
}

/**
 * The same object with one optional key gone rather than set to nothing.
 *
 * Absent and `undefined` are two different things here: every garden shape is a
 * strict schema with `exactOptionalPropertyTypes` over it, so a key present and
 * holding nothing fails to parse where an absent one is simply unanswered.
 * Rebuilding the object is what removes it, because a destructured rest binding
 * leaves a name nothing reads and mutating the argument would be worse.
 *
 * @param held - The object.
 * @param key - The key to leave out.
 * @returns The object without it.
 */
function withoutTheKey<T extends object>(held: T, key: string): T {
  return Object.fromEntries(Object.entries(held).filter(([name]) => name !== key)) as T;
}

/**
 * The bed, with the day the product last offered to rest it.
 *
 * Forward only, for the reason `withShadeUp` is: the offer is said once and
 * comes back only after another whole stretch counted from this day, so an
 * earlier day arriving late must not pull the reckoning back and ask again.
 *
 * @param space - The garden space.
 * @param on - The day the offer was drawn, as `YYYY-MM-DD`.
 * @returns The space, or the same one where it already knew a later day.
 */
export function withRestOffered<T extends GardenSpace>(space: T, on: string): T {
  if (on <= (space.rest_offered_on ?? '')) return space;
  return { ...space, rest_offered_on: on };
}

/**
 * The bed, with the day the gardener last said they are still tending it.
 *
 * Forward only, for the same reason the day above is. Keeping a bed is an
 * answer rather than the absence of one, and this is what stops the offer coming
 * back next week to a gardener who has already said they are still there.
 *
 * @param space - The garden space.
 * @param on - The day they said so, as `YYYY-MM-DD`.
 * @returns The space, or the same one where it already knew a later day.
 */
export function withStillTending<T extends GardenSpace>(space: T, on: string): T {
  if (on <= (space.still_tending_said_on ?? '')) return space;
  return { ...space, still_tending_said_on: on };
}
