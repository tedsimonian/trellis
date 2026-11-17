import {
  hasEnded,
  type CalendarDay,
  type Container,
  type ContainerForm,
  type GardenSpace,
  type GreenhouseHeating,
  type GreenhouseThermometer,
  type GreenhouseVentilation,
  type Location,
  type GrowLight,
  type Planting,
  type PlantingStatus,
  type ReadinessMark,
  type ShadeLevel,
  type SpacePurpose,
  type StageKey,
  type SupplyKind,
} from '@trellis/domain';

import type { ContainerSize } from '../../model/season-changes';
import type { SunAnswer } from '../shortlist/sun';

export type GardenEdit =
  | {
      readonly kind: 'name';
      readonly spaceId: string;
      readonly name: string;
    }
  | {
      readonly kind: 'label';
      readonly spaceId: string;
      readonly containerId: string;
      readonly label: string;
    }
  | {
      readonly kind: 'filled';
      readonly spaceId: string;
      readonly containerId: string;
      readonly filled: boolean;
    }
  | {
      readonly kind: 'count';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly count: number;
    }
  | {
      readonly kind: 'moved';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly containerId: string;
    }
  | {
      readonly kind: 'cover';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly raisedUnderCover: boolean;
    }
  | {
      readonly kind: 'sown';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'unsown';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly stageKey: StageKey;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'gone';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'resumed';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'awaitsAnswer';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly awaits: boolean;
    }
  | {
      readonly kind: 'unended';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'mark';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly supply: SupplyKind;
      readonly mark: ReadinessMark;
    }
  | {
      readonly kind: 'jobDone';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly templateId: string;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'jobUndone';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly templateId: string;
    }
  | {
      readonly kind: 'watered';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'wateredBack';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly on: CalendarDay | null;
    }
  | {
      readonly kind: 'hardened';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly days: number;
      readonly on: CalendarDay;
      readonly runDays: number | null;
      readonly hoursShown: number | null;
    }
  | {
      readonly kind: 'shaded';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly until: CalendarDay;
    }
  | {
      readonly kind: 'emptyHanded';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly run: number;
    }
  | {
      readonly kind: 'stillPicking';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'stage';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly stageKey: StageKey;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'ended';
      readonly spaceId: string;
      readonly plantingId: string;
      readonly status: PlantingStatus;
      readonly on: CalendarDay;
      readonly said: boolean;
      readonly frostNight: CalendarDay | null;
      readonly lastClearNight: CalendarDay | null;
    }
  | {
      readonly kind: 'resting';
      readonly spaceId: string;
      readonly since: CalendarDay | null;
    }
  | {
      readonly kind: 'containerResting';
      readonly spaceId: string;
      readonly containerId: string;
      readonly since: CalendarDay | null;
    }
  | {
      readonly kind: 'restedWhileAway';
      readonly spaceId: string;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'restOffered';
      readonly spaceId: string;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'stillTending';
      readonly spaceId: string;
      readonly on: CalendarDay;
    }
  | {
      readonly kind: 'sun';
      readonly spaceId: string;
      readonly hours: number | undefined;
      readonly shade: ShadeLevel;
    }
  | {
      readonly kind: 'heating';
      readonly spaceId: string;
      readonly heating: GreenhouseHeating;
    }
  | {
      readonly kind: 'thermometer';
      readonly spaceId: string;
      readonly thermometer: GreenhouseThermometer;
    }
  | {
      readonly kind: 'vents';
      readonly spaceId: string;
      readonly ventilation: GreenhouseVentilation;
    }
  | {
      readonly kind: 'place';
      readonly spaceId: string;
      readonly location: Location;
    }
  | {
      readonly kind: 'growLight';
      readonly spaceId: string;
      readonly growLight: GrowLight;
    }
  | {
      readonly kind: 'purpose';
      readonly spaceId: string;
      readonly purpose: SpacePurpose;
    }
  | {
      readonly kind: 'containerType';
      readonly spaceId: string;
      readonly containerId: string;
      readonly type: ContainerForm;
    }
  | {
      readonly kind: 'containerSize';
      readonly spaceId: string;
      readonly containerId: string;
      readonly size: ContainerSize;
    }
  | {
      readonly kind: 'containerCount';
      readonly spaceId: string;
      readonly containerId: string;
      readonly quantity: number;
    };

export interface GardenFields {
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

function orNull<TValue>(value: TValue | undefined): TValue | null {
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

const EVERY_SIZE_FIELD: Readonly<Record<keyof ContainerSize, true>> = {
  depthCm: true,
  depthBand: true,
  lengthCm: true,
  lengthBand: true,
  widthCm: true,
  widthBand: true,
  volumeL: true,
};

const SIZE_FIELDS: readonly (keyof ContainerSize)[] = Object.keys(
  EVERY_SIZE_FIELD,
) as (keyof ContainerSize)[];

function sameSize(one: ContainerSize, other: ContainerSize): boolean {
  return SIZE_FIELDS.every((field) => one[field] === other[field]);
}

export interface RestingAnswer {
  readonly since: CalendarDay | null;
  readonly whileAway: CalendarDay | null;
}

export interface PublishedStage {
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

function markKey(plantingId: string, supply: SupplyKind): string {
  return `${plantingId}:${supply}`;
}

function jobDoneKey(plantingId: string, templateId: string): string {
  return `${plantingId}:${templateId}`;
}

function withoutKey<TValue>(
  record: Readonly<Record<string, TValue>>,
  key: string,
): Readonly<Record<string, TValue>> {
  return Object.fromEntries(Object.entries(record).filter(([entryKey]) => entryKey !== key));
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

function fieldsIn(spaces: readonly GardenSpace[]): GardenFields {
  return {
    names: Object.fromEntries(
      spaces.flatMap((space) => [
        [space.id, space.name] as const,
        ...space.containers.map((container) => [container.id, container.label] as const),
      ]),
    ),
    places: Object.fromEntries(spaces.map((space) => [space.id, space.location] as const)),
    filled: Object.fromEntries(
      spaces.flatMap((space) =>
        space.containers.flatMap((container) =>
          container.already_filled === undefined
            ? []
            : [[container.id, container.already_filled] as const],
        ),
      ),
    ),
    counts: Object.fromEntries(
      spaces.flatMap((space) =>
        space.plantings.map((planting) => [planting.id, planting.quantity] as const),
      ),
    ),
    containers: Object.fromEntries(
      spaces.flatMap((space) =>
        space.plantings.map((planting) => [planting.id, planting.container_id] as const),
      ),
    ),
    covers: Object.fromEntries(
      spaces.flatMap((space) =>
        space.plantings.flatMap((planting) =>
          planting.raised_under_cover === undefined
            ? []
            : [[planting.id, planting.raised_under_cover] as const],
        ),
      ),
    ),
    sun: Object.fromEntries(
      spaces.map(
        (space) =>
          [space.id, { hours: space.sun_hours_estimate, shade: space.shade_level }] as const,
      ),
    ),
    heaters: Object.fromEntries(
      spaces.flatMap((space) =>
        space.greenhouse === undefined ? [] : [[space.id, space.greenhouse.heating] as const],
      ),
    ),
    thermometers: Object.fromEntries(
      spaces.flatMap((space) =>
        space.greenhouse === undefined ? [] : [[space.id, space.greenhouse.thermometer] as const],
      ),
    ),
    vents: Object.fromEntries(
      spaces.flatMap((space) =>
        space.greenhouse === undefined ? [] : [[space.id, space.greenhouse.ventilation] as const],
      ),
    ),
    growLights: Object.fromEntries(
      spaces.flatMap((space) =>
        space.exposure === 'indoor' ? [[space.id, space.grow_light] as const] : [],
      ),
    ),
    purposes: Object.fromEntries(spaces.map((space) => [space.id, space.purpose ?? null] as const)),
    ...containerAnswersIn(spaces),
  };
}

function containerAnswersIn(
  spaces: readonly GardenSpace[],
): Pick<GardenFields, 'containerTypes' | 'containerSizes' | 'containerCounts'> {
  const containers = spaces.flatMap((space) => space.containers);
  return {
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

function isKnownPlanting(known: PublishedFields, plantingId: string): boolean {
  return known.counts[plantingId] !== undefined;
}

function nameOwed(space: GardenSpace, known: PublishedFields): GardenEdit | null {
  const published = known.names[space.id];
  if (published === undefined || published === space.name) return null;
  return { kind: 'name', spaceId: space.id, name: space.name };
}

function sameLocation(one: Location, other: Location): boolean {
  return (
    one.label === other.label &&
    one.latitude === other.latitude &&
    one.longitude === other.longitude &&
    one.timezone === other.timezone
  );
}

function placeOwed(space: GardenSpace, known: PublishedFields): GardenEdit | null {
  const published = known.places[space.id];
  if (published === undefined || sameLocation(published, space.location)) return null;
  return { kind: 'place', spaceId: space.id, location: space.location };
}

function labelOwed(
  space: GardenSpace,
  container: Container,
  known: PublishedFields,
): GardenEdit | null {
  const published = known.names[container.id];
  if (published === undefined || published === container.label) return null;
  return { kind: 'label', spaceId: space.id, containerId: container.id, label: container.label };
}

function filledOwed(
  space: GardenSpace,
  container: Container,
  known: PublishedFields,
): GardenEdit | null {
  const answer = container.already_filled;
  if (answer === undefined) return null;
  const published = known.filled[container.id];
  if (published === answer) return null;
  if (known.names[container.id] === undefined) return null;
  return { kind: 'filled', spaceId: space.id, containerId: container.id, filled: answer };
}

function countOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedFields,
): GardenEdit | null {
  const published = known.counts[planting.id];
  if (published === undefined || published === planting.quantity) return null;
  return {
    kind: 'count',
    spaceId: space.id,
    plantingId: planting.id,
    count: planting.quantity,
  };
}

function movedOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedFields,
): GardenEdit | null {
  const published = known.containers[planting.id];
  if (published === undefined || published === planting.container_id) return null;
  return {
    kind: 'moved',
    spaceId: space.id,
    plantingId: planting.id,
    containerId: planting.container_id,
  };
}

function sownOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedFields,
): GardenEdit | null {
  if (planting.status === 'planned' || planting.started_on === undefined) return null;
  if (known.sown[planting.id] !== undefined) return null;
  return { kind: 'sown', spaceId: space.id, plantingId: planting.id, on: planting.started_on };
}

function stageOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedFields,
): GardenEdit | null {
  if (planting.status !== 'active') return null;
  const published = known.stages[planting.id];
  if (
    published?.stageKey === planting.current_stage_key &&
    published.on === planting.stage_entered_on
  )
    return null;
  return {
    kind: 'stage',
    spaceId: space.id,
    plantingId: planting.id,
    stageKey: planting.current_stage_key,
    on: planting.stage_entered_on,
  };
}

function coverOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedFields,
): GardenEdit | null {
  if (!isKnownPlanting(known, planting.id)) return null;
  const answer = planting.raised_under_cover;
  if (answer === undefined || known.covers[planting.id] === answer) return null;
  return { kind: 'cover', spaceId: space.id, plantingId: planting.id, raisedUnderCover: answer };
}

function marksOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedFields,
): readonly (GardenEdit | null)[] {
  return planting.supply_marks.map((row) =>
    known.marks[markKey(planting.id, row.supply)] === row.mark
      ? null
      : {
          kind: 'mark' as const,
          spaceId: space.id,
          plantingId: planting.id,
          supply: row.supply,
          mark: row.mark,
        },
  );
}

function jobsDoneOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedFields,
): readonly (GardenEdit | null)[] {
  return planting.jobs_done.map((row) =>
    known.jobsDone[jobDoneKey(planting.id, row.template_id)] !== undefined
      ? null
      : {
          kind: 'jobDone' as const,
          spaceId: space.id,
          plantingId: planting.id,
          templateId: row.template_id,
          on: row.on,
        },
  );
}

function wateredOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedFields,
): GardenEdit | null {
  const on = planting.last_watered_on;
  if (on === undefined || known.watered[planting.id] === on) return null;
  return { kind: 'watered', spaceId: space.id, plantingId: planting.id, on };
}

function runShownBy(planting: Planting): { runDays: number | null; hoursShown: number | null } {
  return {
    runDays: planting.hardening_run_days ?? null,
    hoursShown: planting.hardening_hours_shown ?? null,
  };
}

function hardeningOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedFields,
): GardenEdit | null {
  const days = planting.hardening_off_days_done;
  const on = planting.last_hardened_off_on;
  if (days === 0 || on === undefined) return null;
  if (known.hardened[planting.id] === days) return null;
  return {
    kind: 'hardened',
    spaceId: space.id,
    plantingId: planting.id,
    days,
    on,
    ...runShownBy(planting),
  };
}

function shadedOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedFields,
): GardenEdit | null {
  const until = planting.shade_up_until;
  if (until === undefined || known.shaded[planting.id] === until) return null;
  return { kind: 'shaded', spaceId: space.id, plantingId: planting.id, until };
}

function emptyHandedOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedFields,
): GardenEdit | null {
  const run = planting.empty_handed_pickings;
  const published = known.emptyHanded[planting.id];
  if (published === undefined ? run === 0 : published === run) return null;
  return { kind: 'emptyHanded', spaceId: space.id, plantingId: planting.id, run };
}

function stillPickingOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedFields,
): GardenEdit | null {
  const on = planting.still_picking_said_on;
  if (on === undefined || known.stillPicking[planting.id] === on) return null;
  return { kind: 'stillPicking', spaceId: space.id, plantingId: planting.id, on };
}

function endedOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedFields,
): GardenEdit | null {
  if (!hasEnded(planting.status)) return null;
  if (known.endings[planting.id] !== undefined) return null;
  return {
    kind: 'ended',
    spaceId: space.id,
    plantingId: planting.id,
    status: planting.status,
    on: planting.ended_said_on ?? planting.stage_entered_on,
    said: planting.ended_said_on !== undefined,
    frostNight: orNull(planting.ended_on),
    lastClearNight: orNull(planting.last_clear_night),
  };
}

function resumedOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedFields,
): GardenEdit | null {
  const on = planting.kept_growing_on;
  if (on === undefined || planting.status !== 'active') return null;
  if (known.resumed[planting.id] === on) return null;
  return { kind: 'resumed', spaceId: space.id, plantingId: planting.id, on };
}

function awaitsAnswerOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedFields,
): GardenEdit | null {
  if (!hasEnded(planting.status)) return null;
  const awaits = planting.ending_awaits_answer === true;
  if (awaits === (known.awaitingAnswer[planting.id] === true)) return null;
  return { kind: 'awaitsAnswer', spaceId: space.id, plantingId: planting.id, awaits };
}

function plantOwes(
  space: GardenSpace,
  planting: Planting,
  known: PublishedFields,
): readonly (GardenEdit | null)[] {
  return [
    sownOwed(space, planting, known),
    coverOwed(space, planting, known),
    stageOwed(space, planting, known),
    countOwed(space, planting, known),
    movedOwed(space, planting, known),
    ...marksOwed(space, planting, known),
    ...jobsDoneOwed(space, planting, known),
    wateredOwed(space, planting, known),
    hardeningOwed(space, planting, known),
    shadedOwed(space, planting, known),
    emptyHandedOwed(space, planting, known),
    stillPickingOwed(space, planting, known),
    endedOwed(space, planting, known),
    awaitsAnswerOwed(space, planting, known),
    resumedOwed(space, planting, known),
  ];
}

function sunOwed(space: GardenSpace, known: PublishedFields): GardenEdit | null {
  const published = known.sun[space.id];
  if (published === undefined) return null;
  if (published.hours === space.sun_hours_estimate && published.shade === space.shade_level)
    return null;
  return {
    kind: 'sun',
    spaceId: space.id,
    hours: space.sun_hours_estimate,
    shade: space.shade_level,
  };
}

function owedIfChanged<Answer>(
  published: Answer | undefined,
  now: Answer,
  edit: GardenEdit,
): GardenEdit | null {
  return published === undefined || published === now ? null : edit;
}

function fittingsOwed(space: GardenSpace, known: PublishedFields): readonly (GardenEdit | null)[] {
  const glass = space.greenhouse;
  if (glass === undefined) return [];
  return [
    owedIfChanged(known.heaters[space.id], glass.heating, {
      kind: 'heating',
      spaceId: space.id,
      heating: glass.heating,
    }),
    owedIfChanged(known.thermometers[space.id], glass.thermometer, {
      kind: 'thermometer',
      spaceId: space.id,
      thermometer: glass.thermometer,
    }),
    owedIfChanged(known.vents[space.id], glass.ventilation, {
      kind: 'vents',
      spaceId: space.id,
      ventilation: glass.ventilation,
    }),
  ];
}

function growLightOwed(space: GardenSpace, known: PublishedFields): GardenEdit | null {
  if (space.exposure !== 'indoor') return null;
  const published = known.growLights[space.id];
  if (published === undefined || published === space.grow_light) return null;
  return { kind: 'growLight', spaceId: space.id, growLight: space.grow_light };
}

function purposeOwed(space: GardenSpace, known: PublishedFields): GardenEdit | null {
  const published = known.purposes[space.id];
  if (published === undefined || space.purpose === undefined || published === space.purpose)
    return null;
  return { kind: 'purpose', spaceId: space.id, purpose: space.purpose };
}

function typeOwed(
  space: GardenSpace,
  container: Container,
  known: PublishedFields,
): GardenEdit | null {
  const published = known.containerTypes[container.id];
  if (published === undefined || container.type === undefined || published === container.type)
    return null;
  return {
    kind: 'containerType',
    spaceId: space.id,
    containerId: container.id,
    type: container.type,
  };
}

function containerOwes(
  space: GardenSpace,
  container: Container,
  known: PublishedFields,
): readonly (GardenEdit | null)[] {
  const known_size = known.containerSizes[container.id];
  const count = known.containerCounts[container.id];
  const size = sizeOfContainer(container);
  return [
    known_size === undefined || sameSize(known_size, size)
      ? null
      : { kind: 'containerSize', spaceId: space.id, containerId: container.id, size },
    count === undefined || count === container.quantity
      ? null
      : {
          kind: 'containerCount',
          spaceId: space.id,
          containerId: container.id,
          quantity: container.quantity,
        },
  ];
}

function restingAnswerOf(space: GardenSpace): RestingAnswer {
  return {
    since: space.resting_since ?? null,
    whileAway: space.rested_while_away_on ?? null,
  };
}

const ACCOUNT_HOLDS_IT_TENDED: RestingAnswer = { since: null, whileAway: null };

function restingIsPublished(published: RestingAnswer | undefined, answer: RestingAnswer): boolean {
  const account = published ?? ACCOUNT_HOLDS_IT_TENDED;
  return account.since === answer.since && account.whileAway === answer.whileAway;
}

function restingOwed(space: GardenSpace, known: PublishedFields): GardenEdit | null {
  const answer = restingAnswerOf(space);
  if (restingIsPublished(known.resting[space.id], answer)) return null;
  return answer.whileAway === null
    ? { kind: 'resting', spaceId: space.id, since: answer.since }
    : { kind: 'restedWhileAway', spaceId: space.id, on: answer.whileAway };
}

function containerRestingOwed(
  space: GardenSpace,
  container: Container,
  known: PublishedFields,
): GardenEdit | null {
  const since = container.resting_since ?? null;
  const published = known.containerResting[container.id] ?? null;
  if (published === since) return null;
  return { kind: 'containerResting', spaceId: space.id, containerId: container.id, since };
}

function offerDatesOwed(
  space: GardenSpace,
  known: PublishedFields,
): readonly (GardenEdit | null)[] {
  const offered = space.rest_offered_on;
  const tending = space.still_tending_said_on;
  const publishedOffer = known.restOffered[space.id];
  const publishedTending = known.stillTending[space.id];
  return [
    offered === undefined || (publishedOffer !== undefined && publishedOffer >= offered)
      ? null
      : { kind: 'restOffered', spaceId: space.id, on: offered },
    tending === undefined || (publishedTending !== undefined && publishedTending >= tending)
      ? null
      : { kind: 'stillTending', spaceId: space.id, on: tending },
  ];
}

function owedBy(space: GardenSpace, known: PublishedFields): readonly (GardenEdit | null)[] {
  return [
    nameOwed(space, known),
    placeOwed(space, known),
    ...space.containers.flatMap((one) => [
      labelOwed(space, one, known),
      filledOwed(space, one, known),
      typeOwed(space, one, known),
      ...containerOwes(space, one, known),
      containerRestingOwed(space, one, known),
    ]),
    sunOwed(space, known),
    ...fittingsOwed(space, known),
    growLightOwed(space, known),
    purposeOwed(space, known),
    ...space.plantings.flatMap((one) => plantOwes(space, one, known)),
    restingOwed(space, known),
    ...offerDatesOwed(space, known),
  ];
}

export function editsOwed(
  spaces: readonly GardenSpace[],
  known: PublishedFields,
): readonly GardenEdit[] {
  return spaces
    .flatMap((space) => owedBy(space, known))
    .flatMap((edit) => (edit === null ? [] : [edit]));
}

type Recorded<K extends GardenEdit['kind']> = (
  known: PublishedFields,
  edit: Extract<GardenEdit, { kind: K }>,
) => PublishedFields;

const RECORDED_BY_KIND: { readonly [K in GardenEdit['kind']]: Recorded<K> } = {
  name: (known, edit) => ({ ...known, names: { ...known.names, [edit.spaceId]: edit.name } }),
  place: (known, edit) => ({
    ...known,
    places: { ...known.places, [edit.spaceId]: edit.location },
  }),
  label: (known, edit) => ({ ...known, names: { ...known.names, [edit.containerId]: edit.label } }),
  filled: (known, edit) => ({
    ...known,
    filled: { ...known.filled, [edit.containerId]: edit.filled },
  }),
  count: (known, edit) => ({
    ...known,
    counts: { ...known.counts, [edit.plantingId]: edit.count },
  }),
  moved: (known, edit) => ({
    ...known,
    containers: { ...known.containers, [edit.plantingId]: edit.containerId },
  }),
  cover: (known, edit) => ({
    ...known,
    covers: { ...known.covers, [edit.plantingId]: edit.raisedUnderCover },
  }),
  sown: (known, edit) => ({ ...known, sown: { ...known.sown, [edit.plantingId]: edit.on } }),
  unsown: (known, edit) => ({
    ...known,
    sown: withoutKey(known.sown, edit.plantingId),
    stages: { ...known.stages, [edit.plantingId]: { stageKey: edit.stageKey, on: edit.on } },
  }),
  gone: (known, edit) => ({
    ...known,
    counts: withoutKey(known.counts, edit.plantingId),
    containers: withoutKey(known.containers, edit.plantingId),
    sown: withoutKey(known.sown, edit.plantingId),
  }),
  resumed: (known, edit) => ({
    ...known,
    endings: withoutKey(known.endings, edit.plantingId),
    awaitingAnswer: withoutKey(known.awaitingAnswer, edit.plantingId),
    resumed: { ...known.resumed, [edit.plantingId]: edit.on },
  }),
  awaitsAnswer: (known, edit) => ({
    ...known,
    awaitingAnswer: edit.awaits
      ? { ...known.awaitingAnswer, [edit.plantingId]: true }
      : withoutKey(known.awaitingAnswer, edit.plantingId),
  }),
  unended: (known, edit) => ({
    ...known,
    endings: withoutKey(known.endings, edit.plantingId),
  }),
  stage: (known, edit) => ({
    ...known,
    stages: { ...known.stages, [edit.plantingId]: { stageKey: edit.stageKey, on: edit.on } },
  }),
  mark: (known, edit) => ({
    ...known,
    marks: { ...known.marks, [markKey(edit.plantingId, edit.supply)]: edit.mark },
  }),
  jobDone: (known, edit) => ({
    ...known,
    jobsDone: {
      ...known.jobsDone,
      [jobDoneKey(edit.plantingId, edit.templateId)]: edit.on,
    },
  }),
  jobUndone: (known, edit) => ({
    ...known,
    jobsDone: withoutKey(known.jobsDone, jobDoneKey(edit.plantingId, edit.templateId)),
  }),
  watered: (known, edit) => ({
    ...known,
    watered: { ...known.watered, [edit.plantingId]: edit.on },
  }),
  wateredBack: (known, edit) => ({
    ...known,
    watered:
      edit.on === null
        ? withoutKey(known.watered, edit.plantingId)
        : { ...known.watered, [edit.plantingId]: edit.on },
  }),
  emptyHanded: (known, edit) => ({
    ...known,
    emptyHanded: { ...known.emptyHanded, [edit.plantingId]: edit.run },
  }),
  stillPicking: (known, edit) => ({
    ...known,
    stillPicking: { ...known.stillPicking, [edit.plantingId]: edit.on },
  }),
  hardened: (known, edit) => ({
    ...known,
    hardened: { ...known.hardened, [edit.plantingId]: edit.days },
  }),
  shaded: (known, edit) => ({
    ...known,
    shaded: { ...known.shaded, [edit.plantingId]: edit.until },
  }),
  ended: (known, edit) => ({
    ...known,
    endings: { ...known.endings, [edit.plantingId]: edit.status },
  }),
  resting: (known, edit) => ({
    ...known,
    resting: { ...known.resting, [edit.spaceId]: { since: edit.since, whileAway: null } },
  }),
  restedWhileAway: (known, edit) => ({
    ...known,
    resting: { ...known.resting, [edit.spaceId]: { since: edit.on, whileAway: edit.on } },
  }),
  containerResting: (known, edit) => ({
    ...known,
    containerResting: { ...known.containerResting, [edit.containerId]: edit.since },
  }),
  restOffered: (known, edit) => ({
    ...known,
    restOffered: { ...known.restOffered, [edit.spaceId]: edit.on },
  }),
  stillTending: (known, edit) => ({
    ...known,
    stillTending: { ...known.stillTending, [edit.spaceId]: edit.on },
  }),
  sun: (known, edit) => ({
    ...known,
    sun: { ...known.sun, [edit.spaceId]: { hours: edit.hours, shade: edit.shade } },
  }),
  heating: (known, edit) => ({
    ...known,
    heaters: { ...known.heaters, [edit.spaceId]: edit.heating },
  }),
  thermometer: (known, edit) => ({
    ...known,
    thermometers: { ...known.thermometers, [edit.spaceId]: edit.thermometer },
  }),
  vents: (known, edit) => ({
    ...known,
    vents: { ...known.vents, [edit.spaceId]: edit.ventilation },
  }),
  growLight: (known, edit) => ({
    ...known,
    growLights: { ...known.growLights, [edit.spaceId]: edit.growLight },
  }),
  purpose: (known, edit) => ({
    ...known,
    purposes: { ...known.purposes, [edit.spaceId]: edit.purpose },
  }),
  containerType: (known, edit) => ({
    ...known,
    containerTypes: { ...known.containerTypes, [edit.containerId]: edit.type },
  }),
  containerSize: (known, edit) => ({
    ...known,
    containerSizes: { ...known.containerSizes, [edit.containerId]: edit.size },
  }),
  containerCount: (known, edit) => ({
    ...known,
    containerCounts: { ...known.containerCounts, [edit.containerId]: edit.quantity },
  }),
};

function withPublishedEdit(known: PublishedFields, edit: GardenEdit): PublishedFields {
  const record = RECORDED_BY_KIND[edit.kind] as Recorded<GardenEdit['kind']>;
  return record(known, edit);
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
  return sent.reduce(withPublishedEdit, {
    names: { ...now.names, ...known.names },
    places: { ...now.places, ...known.places },
    filled: { ...now.filled, ...known.filled },
    counts: { ...now.counts, ...known.counts },
    containers: { ...now.containers, ...known.containers },
    covers: { ...coversOfUnseenPlants(now, known), ...known.covers },
    sun: { ...now.sun, ...known.sun },
    heaters: { ...now.heaters, ...known.heaters },
    thermometers: { ...now.thermometers, ...known.thermometers },
    vents: { ...now.vents, ...known.vents },
    growLights: { ...now.growLights, ...known.growLights },
    purposes: { ...now.purposes, ...known.purposes },
    containerTypes: { ...now.containerTypes, ...known.containerTypes },
    containerSizes: { ...now.containerSizes, ...known.containerSizes },
    containerCounts: { ...now.containerCounts, ...known.containerCounts },
    resting: known.resting,
    containerResting: known.containerResting,
    restOffered: known.restOffered,
    stillTending: known.stillTending,
    sown: known.sown,
    stages: known.stages,
    marks: known.marks,
    jobsDone: known.jobsDone,
    watered: known.watered,
    hardened: known.hardened,
    shaded: known.shaded,
    emptyHanded: known.emptyHanded,
    stillPicking: known.stillPicking,
    endings: known.endings,
    awaitingAnswer: known.awaitingAnswer,
    resumed: known.resumed,
  });
}
