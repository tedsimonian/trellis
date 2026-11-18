import type {
  CalendarDay,
  Container,
  ContainerForm,
  GardenSpace,
  GreenhouseHeating,
  GreenhouseThermometer,
  GreenhouseVentilation,
  GrowLight,
  Location,
  PlantingStatus,
  ReadinessMark,
  SpacePurpose,
  StageKey,
  SupplyKind,
} from '@trellis/domain';

import type { ContainerSize } from '../../model/season-changes';
import type { SunAnswer } from '../shortlist/sun';
import type { GardenEdit } from '../../model/garden-edit';

interface GardenFields {
  readonly names: Readonly<Record<string, string>>;
  readonly places: Readonly<Record<string, Location>>;
  readonly filled: Readonly<Record<string, boolean>>;
  readonly counts: Readonly<Record<string, number>>;
  readonly containers: Readonly<Record<string, string>>;
  readonly covers: Readonly<Record<string, boolean>>;
  readonly sun: Readonly<Record<string, SunAnswer>>;
  readonly heaters: Readonly<Record<string, GreenhouseHeating>>;
  readonly thermometers: Readonly<Record<string, GreenhouseThermometer>>;
  readonly vents: Readonly<Record<string, GreenhouseVentilation>>;
  readonly growLights: Readonly<Record<string, GrowLight>>;
  readonly purposes: Readonly<Record<string, SpacePurpose | null>>;
  readonly containerTypes: Readonly<Record<string, ContainerForm | null>>;
  readonly containerSizes: Readonly<Record<string, ContainerSize>>;
  readonly containerCounts: Readonly<Record<string, number>>;
}

export interface RestingAnswer {
  readonly since: CalendarDay | null;
  readonly whileAway: CalendarDay | null;
}

interface PublishedStage {
  readonly stageKey: StageKey;
  readonly on: CalendarDay;
}

export interface PublishedFields extends GardenFields {
  readonly resting: Readonly<Record<string, RestingAnswer>>;
  readonly containerResting: Readonly<Record<string, string | null>>;
  readonly restOffered: Readonly<Record<string, string>>;
  readonly stillTending: Readonly<Record<string, string>>;
  readonly sown: Readonly<Record<string, string>>;
  readonly stages: Readonly<Record<string, PublishedStage>>;
  readonly marks: Readonly<Record<string, ReadinessMark>>;
  readonly jobsDone: Readonly<Record<string, string>>;
  readonly watered: Readonly<Record<string, string>>;
  readonly hardened: Readonly<Record<string, number>>;
  readonly shaded: Readonly<Record<string, string>>;
  readonly emptyHanded: Readonly<Record<string, number>>;
  readonly stillPicking: Readonly<Record<string, string>>;
  readonly endings: Readonly<Record<string, PlantingStatus>>;
  readonly awaitingAnswer: Readonly<Record<string, true>>;
  readonly resumed: Readonly<Record<string, string>>;
}

export const NOTHING_PUBLISHED: PublishedFields = {
  names: {},
  places: {},
  filled: {},
  counts: {},
  containers: {},
  covers: {},
  sun: {},
  heaters: {},
  thermometers: {},
  vents: {},
  growLights: {},
  purposes: {},
  containerTypes: {},
  containerSizes: {},
  containerCounts: {},
  resting: {},
  containerResting: {},
  restOffered: {},
  stillTending: {},
  sown: {},
  stages: {},
  marks: {},
  jobsDone: {},
  watered: {},
  hardened: {},
  shaded: {},
  emptyHanded: {},
  stillPicking: {},
  endings: {},
  awaitingAnswer: {},
  resumed: {},
};

export function orNull<TValue>(value: TValue | undefined): TValue | null {
  return value ?? null;
}

export function sizeOfContainer(container: Container): ContainerSize {
  return {
    depthCm: orNull(container.depth_cm),
    depthBand: orNull(container.depth_band),
    lengthCm: orNull(container.length_cm),
    lengthBand: orNull(container.length_band),
    widthCm: orNull(container.width_cm),
    widthBand: orNull(container.width_band),
    volumeL: orNull(container.volume_l),
  };
}

export function markKey(plantingId: string, supply: SupplyKind): string {
  return `${plantingId}:${supply}`;
}

export function jobDoneKey(plantingId: string, templateId: string): string {
  return `${plantingId}:${templateId}`;
}

export function isKnownPlanting(known: PublishedFields, plantingId: string): boolean {
  return known.counts[plantingId] !== undefined;
}

function spaceFieldsIn(
  spaces: readonly GardenSpace[],
): Pick<GardenFields, 'names' | 'places' | 'sun' | 'growLights' | 'purposes'> {
  return {
    names: Object.fromEntries(
      spaces.flatMap((space) => [
        [space.id, space.name] as const,
        ...space.containers.map((container) => [container.id, container.label] as const),
      ]),
    ),
    places: Object.fromEntries(spaces.map((space) => [space.id, space.location] as const)),
    sun: Object.fromEntries(
      spaces.map(
        (space) =>
          [space.id, { hours: space.sun_hours_estimate, shade: space.shade_level }] as const,
      ),
    ),
    growLights: Object.fromEntries(
      spaces.flatMap((space) =>
        space.exposure === 'indoor' ? [[space.id, space.grow_light] as const] : [],
      ),
    ),
    purposes: Object.fromEntries(spaces.map((space) => [space.id, space.purpose ?? null] as const)),
  };
}

function greenhouseFieldsIn(
  spaces: readonly GardenSpace[],
): Pick<GardenFields, 'heaters' | 'thermometers' | 'vents'> {
  const greenhouses = spaces.flatMap((space) =>
    space.greenhouse === undefined ? [] : [[space.id, space.greenhouse] as const],
  );
  return {
    heaters: Object.fromEntries(
      greenhouses.map(([spaceId, glass]) => [spaceId, glass.heating] as const),
    ),
    thermometers: Object.fromEntries(
      greenhouses.map(([spaceId, glass]) => [spaceId, glass.thermometer] as const),
    ),
    vents: Object.fromEntries(
      greenhouses.map(([spaceId, glass]) => [spaceId, glass.ventilation] as const),
    ),
  };
}

function containerFieldsIn(
  spaces: readonly GardenSpace[],
): Pick<GardenFields, 'filled' | 'containerTypes' | 'containerSizes' | 'containerCounts'> {
  const containers = spaces.flatMap((space) => space.containers);
  return {
    filled: Object.fromEntries(
      containers.flatMap((container) =>
        container.already_filled === undefined
          ? []
          : [[container.id, container.already_filled] as const],
      ),
    ),
    containerTypes: Object.fromEntries(
      containers.map((container) => [container.id, container.type ?? null] as const),
    ),
    containerSizes: Object.fromEntries(
      containers.map((container) => [container.id, sizeOfContainer(container)] as const),
    ),
    containerCounts: Object.fromEntries(
      containers.map((container) => [container.id, container.quantity] as const),
    ),
  };
}

function plantingFieldsIn(
  spaces: readonly GardenSpace[],
): Pick<GardenFields, 'counts' | 'containers' | 'covers'> {
  const plantings = spaces.flatMap((space) => space.plantings);
  return {
    counts: Object.fromEntries(
      plantings.map((planting) => [planting.id, planting.quantity] as const),
    ),
    containers: Object.fromEntries(
      plantings.map((planting) => [planting.id, planting.container_id] as const),
    ),
    covers: Object.fromEntries(
      plantings.flatMap((planting) =>
        planting.raised_under_cover === undefined
          ? []
          : [[planting.id, planting.raised_under_cover] as const],
      ),
    ),
  };
}

function fieldsIn(spaces: readonly GardenSpace[]): GardenFields {
  return {
    ...spaceFieldsIn(spaces),
    ...greenhouseFieldsIn(spaces),
    ...containerFieldsIn(spaces),
    ...plantingFieldsIn(spaces),
  };
}

type PublishedChange = (known: PublishedFields) => PublishedFields;

function withoutKey(
  record: Readonly<Record<string, unknown>>,
  key: string,
): Readonly<Record<string, unknown>> {
  return Object.fromEntries(Object.entries(record).filter(([entryKey]) => entryKey !== key));
}

function recordedAt<Field extends keyof PublishedFields>(
  field: Field,
  key: string,
  value: PublishedFields[Field][string],
): PublishedChange {
  return (known) => ({ ...known, [field]: { ...known[field], [key]: value } });
}

function droppedAt(field: keyof PublishedFields, key: string): PublishedChange {
  return (known) => ({ ...known, [field]: withoutKey(known[field], key) });
}

function inTurn(...changes: readonly PublishedChange[]): PublishedChange {
  return (known) => changes.reduce((changed, change) => change(changed), known);
}

type Recorded<Kind extends GardenEdit['kind']> = (
  edit: Extract<GardenEdit, { kind: Kind }>,
) => PublishedChange;

const RECORDED_BY_KIND: { readonly [Kind in GardenEdit['kind']]: Recorded<Kind> } = {
  name: (edit) => recordedAt('names', edit.spaceId, edit.name),
  place: (edit) => recordedAt('places', edit.spaceId, edit.location),
  label: (edit) => recordedAt('names', edit.containerId, edit.label),
  filled: (edit) => recordedAt('filled', edit.containerId, edit.filled),
  count: (edit) => recordedAt('counts', edit.plantingId, edit.count),
  moved: (edit) => recordedAt('containers', edit.plantingId, edit.containerId),
  cover: (edit) => recordedAt('covers', edit.plantingId, edit.raisedUnderCover),
  sown: (edit) => recordedAt('sown', edit.plantingId, edit.on),
  unsown: (edit) =>
    inTurn(
      droppedAt('sown', edit.plantingId),
      recordedAt('stages', edit.plantingId, { stageKey: edit.stageKey, on: edit.on }),
    ),
  gone: (edit) =>
    inTurn(
      droppedAt('counts', edit.plantingId),
      droppedAt('containers', edit.plantingId),
      droppedAt('sown', edit.plantingId),
    ),
  resumed: (edit) =>
    inTurn(
      droppedAt('endings', edit.plantingId),
      droppedAt('awaitingAnswer', edit.plantingId),
      recordedAt('resumed', edit.plantingId, edit.on),
    ),
  awaitsAnswer: (edit) =>
    edit.awaits
      ? recordedAt('awaitingAnswer', edit.plantingId, true)
      : droppedAt('awaitingAnswer', edit.plantingId),
  unended: (edit) => droppedAt('endings', edit.plantingId),
  stage: (edit) => recordedAt('stages', edit.plantingId, { stageKey: edit.stageKey, on: edit.on }),
  mark: (edit) => recordedAt('marks', markKey(edit.plantingId, edit.supply), edit.mark),
  jobDone: (edit) => recordedAt('jobsDone', jobDoneKey(edit.plantingId, edit.templateId), edit.on),
  jobUndone: (edit) => droppedAt('jobsDone', jobDoneKey(edit.plantingId, edit.templateId)),
  watered: (edit) => recordedAt('watered', edit.plantingId, edit.on),
  wateredBack: (edit) =>
    edit.on === null
      ? droppedAt('watered', edit.plantingId)
      : recordedAt('watered', edit.plantingId, edit.on),
  emptyHanded: (edit) => recordedAt('emptyHanded', edit.plantingId, edit.run),
  stillPicking: (edit) => recordedAt('stillPicking', edit.plantingId, edit.on),
  hardened: (edit) => recordedAt('hardened', edit.plantingId, edit.days),
  shaded: (edit) => recordedAt('shaded', edit.plantingId, edit.until),
  ended: (edit) => recordedAt('endings', edit.plantingId, edit.status),
  resting: (edit) => recordedAt('resting', edit.spaceId, { since: edit.since, whileAway: null }),
  restedWhileAway: (edit) =>
    recordedAt('resting', edit.spaceId, { since: edit.on, whileAway: edit.on }),
  containerResting: (edit) => recordedAt('containerResting', edit.containerId, edit.since),
  restOffered: (edit) => recordedAt('restOffered', edit.spaceId, edit.on),
  stillTending: (edit) => recordedAt('stillTending', edit.spaceId, edit.on),
  sun: (edit) => recordedAt('sun', edit.spaceId, { hours: edit.hours, shade: edit.shade }),
  heating: (edit) => recordedAt('heaters', edit.spaceId, edit.heating),
  thermometer: (edit) => recordedAt('thermometers', edit.spaceId, edit.thermometer),
  vents: (edit) => recordedAt('vents', edit.spaceId, edit.ventilation),
  growLight: (edit) => recordedAt('growLights', edit.spaceId, edit.growLight),
  purpose: (edit) => recordedAt('purposes', edit.spaceId, edit.purpose),
  containerType: (edit) => recordedAt('containerTypes', edit.containerId, edit.type),
  containerSize: (edit) => recordedAt('containerSizes', edit.containerId, edit.size),
  containerCount: (edit) => recordedAt('containerCounts', edit.containerId, edit.quantity),
};

function withPublishedEdit(known: PublishedFields, edit: GardenEdit): PublishedFields {
  const recorded = RECORDED_BY_KIND[edit.kind] as Recorded<GardenEdit['kind']>;
  return recorded(edit)(known);
}

function withShownFieldsFilledIn(known: PublishedFields, now: GardenFields): PublishedFields {
  const filledIn = Object.entries(now).map(
    ([field, shown]) => [field, { ...shown, ...known[field as keyof GardenFields] }] as const,
  );
  return { ...known, ...Object.fromEntries(filledIn) };
}

function coversOfUnseenPlants(now: GardenFields, known: PublishedFields): Record<string, boolean> {
  return Object.fromEntries(
    Object.entries(now.covers).filter(([plantingId]) => !isKnownPlanting(known, plantingId)),
  );
}

export function knownAfter(
  spaces: readonly GardenSpace[],
  known: PublishedFields,
  sent: readonly GardenEdit[],
): PublishedFields {
  const now = fieldsIn(spaces);
  const filledIn: PublishedFields = {
    ...withShownFieldsFilledIn(known, now),
    covers: { ...coversOfUnseenPlants(now, known), ...known.covers },
  };
  return sent.reduce(withPublishedEdit, filledIn);
}
