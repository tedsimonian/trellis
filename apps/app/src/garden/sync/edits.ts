import {
  hasEnded,
  type Container,
  type GardenSpace,
  type Location,
  type Planting,
} from '@trellis/domain';

import type { ContainerSize } from '../../model/season-changes';
import type { GardenEdit } from '../../model/garden-edit';
import {
  isKnownPlanting,
  jobDoneKey,
  markKey,
  orNull,
  sizeOfContainer,
  type PublishedFields,
  type RestingAnswer,
} from './published-fields';

type WithoutSpaceId<Edit extends GardenEdit> = Edit extends GardenEdit
  ? Omit<Edit, 'spaceId'>
  : never;

type EditWithinSpace = WithoutSpaceId<GardenEdit>;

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

function nameOwed(space: GardenSpace, known: PublishedFields): EditWithinSpace | null {
  const published = known.names[space.id];
  if (published === undefined || published === space.name) return null;
  return { kind: 'name', name: space.name };
}

function sameLocation(one: Location, other: Location): boolean {
  return (
    one.label === other.label &&
    one.latitude === other.latitude &&
    one.longitude === other.longitude &&
    one.timezone === other.timezone
  );
}

function placeOwed(space: GardenSpace, known: PublishedFields): EditWithinSpace | null {
  const published = known.places[space.id];
  if (published === undefined || sameLocation(published, space.location)) return null;
  return { kind: 'place', location: space.location };
}

function labelOwed(container: Container, known: PublishedFields): EditWithinSpace | null {
  const published = known.names[container.id];
  if (published === undefined || published === container.label) return null;
  return { kind: 'label', containerId: container.id, label: container.label };
}

function filledOwed(container: Container, known: PublishedFields): EditWithinSpace | null {
  const answer = container.already_filled;
  if (answer === undefined) return null;
  const published = known.filled[container.id];
  if (published === answer) return null;
  if (known.names[container.id] === undefined) return null;
  return { kind: 'filled', containerId: container.id, filled: answer };
}

function typeOwed(container: Container, known: PublishedFields): EditWithinSpace | null {
  const published = known.containerTypes[container.id];
  if (published === undefined || container.type === undefined || published === container.type)
    return null;
  return { kind: 'containerType', containerId: container.id, type: container.type };
}

function containerSizeOwed(container: Container, known: PublishedFields): EditWithinSpace | null {
  const published = known.containerSizes[container.id];
  const size = sizeOfContainer(container);
  if (published === undefined || sameSize(published, size)) return null;
  return { kind: 'containerSize', containerId: container.id, size };
}

function containerCountOwed(container: Container, known: PublishedFields): EditWithinSpace | null {
  const published = known.containerCounts[container.id];
  if (published === undefined || published === container.quantity) return null;
  return { kind: 'containerCount', containerId: container.id, quantity: container.quantity };
}

function containerRestingOwed(
  container: Container,
  known: PublishedFields,
): EditWithinSpace | null {
  const since = container.resting_since ?? null;
  const published = known.containerResting[container.id] ?? null;
  if (published === since) return null;
  return { kind: 'containerResting', containerId: container.id, since };
}

function owedByContainer(
  container: Container,
  known: PublishedFields,
): readonly (EditWithinSpace | null)[] {
  return [
    labelOwed(container, known),
    filledOwed(container, known),
    typeOwed(container, known),
    containerSizeOwed(container, known),
    containerCountOwed(container, known),
    containerRestingOwed(container, known),
  ];
}

function countOwed(planting: Planting, known: PublishedFields): EditWithinSpace | null {
  const published = known.counts[planting.id];
  if (published === undefined || published === planting.quantity) return null;
  return { kind: 'count', plantingId: planting.id, count: planting.quantity };
}

function movedOwed(planting: Planting, known: PublishedFields): EditWithinSpace | null {
  const published = known.containers[planting.id];
  if (published === undefined || published === planting.container_id) return null;
  return { kind: 'moved', plantingId: planting.id, containerId: planting.container_id };
}

function sownOwed(planting: Planting, known: PublishedFields): EditWithinSpace | null {
  if (planting.status === 'planned' || planting.started_on === undefined) return null;
  if (known.sown[planting.id] !== undefined) return null;
  return { kind: 'sown', plantingId: planting.id, on: planting.started_on };
}

function stageOwed(planting: Planting, known: PublishedFields): EditWithinSpace | null {
  if (planting.status !== 'active') return null;
  const published = known.stages[planting.id];
  if (
    published?.stageKey === planting.current_stage_key &&
    published.on === planting.stage_entered_on
  )
    return null;
  return {
    kind: 'stage',
    plantingId: planting.id,
    stageKey: planting.current_stage_key,
    on: planting.stage_entered_on,
  };
}

function coverOwed(planting: Planting, known: PublishedFields): EditWithinSpace | null {
  if (!isKnownPlanting(known, planting.id)) return null;
  const answer = planting.raised_under_cover;
  if (answer === undefined || known.covers[planting.id] === answer) return null;
  return { kind: 'cover', plantingId: planting.id, raisedUnderCover: answer };
}

function marksOwed(
  planting: Planting,
  known: PublishedFields,
): readonly (EditWithinSpace | null)[] {
  return planting.supply_marks.map((row) =>
    known.marks[markKey(planting.id, row.supply)] === row.mark
      ? null
      : { kind: 'mark' as const, plantingId: planting.id, supply: row.supply, mark: row.mark },
  );
}

function jobsDoneOwed(
  planting: Planting,
  known: PublishedFields,
): readonly (EditWithinSpace | null)[] {
  return planting.jobs_done.map((row) =>
    known.jobsDone[jobDoneKey(planting.id, row.template_id)] !== undefined
      ? null
      : {
          kind: 'jobDone' as const,
          plantingId: planting.id,
          templateId: row.template_id,
          on: row.on,
        },
  );
}

function wateredOwed(planting: Planting, known: PublishedFields): EditWithinSpace | null {
  const on = planting.last_watered_on;
  if (on === undefined || known.watered[planting.id] === on) return null;
  return { kind: 'watered', plantingId: planting.id, on };
}

function runShownBy(planting: Planting): { runDays: number | null; hoursShown: number | null } {
  return {
    runDays: planting.hardening_run_days ?? null,
    hoursShown: planting.hardening_hours_shown ?? null,
  };
}

function hardeningOwed(planting: Planting, known: PublishedFields): EditWithinSpace | null {
  const days = planting.hardening_off_days_done;
  const on = planting.last_hardened_off_on;
  if (days === 0 || on === undefined) return null;
  if (known.hardened[planting.id] === days) return null;
  return { kind: 'hardened', plantingId: planting.id, days, on, ...runShownBy(planting) };
}

function shadedOwed(planting: Planting, known: PublishedFields): EditWithinSpace | null {
  const until = planting.shade_up_until;
  if (until === undefined || known.shaded[planting.id] === until) return null;
  return { kind: 'shaded', plantingId: planting.id, until };
}

function emptyHandedOwed(planting: Planting, known: PublishedFields): EditWithinSpace | null {
  const run = planting.empty_handed_pickings;
  const published = known.emptyHanded[planting.id];
  if (published === undefined ? run === 0 : published === run) return null;
  return { kind: 'emptyHanded', plantingId: planting.id, run };
}

function stillPickingOwed(planting: Planting, known: PublishedFields): EditWithinSpace | null {
  const on = planting.still_picking_said_on;
  if (on === undefined || known.stillPicking[planting.id] === on) return null;
  return { kind: 'stillPicking', plantingId: planting.id, on };
}

function endedOwed(planting: Planting, known: PublishedFields): EditWithinSpace | null {
  if (!hasEnded(planting.status)) return null;
  if (known.endings[planting.id] !== undefined) return null;
  return {
    kind: 'ended',
    plantingId: planting.id,
    status: planting.status,
    on: planting.ended_said_on ?? planting.stage_entered_on,
    said: planting.ended_said_on !== undefined,
    frostNight: orNull(planting.ended_on),
    frostSeen: planting.ended_on_seen === true,
    lastClearNight: orNull(planting.last_clear_night),
  };
}

function resumedOwed(planting: Planting, known: PublishedFields): EditWithinSpace | null {
  const on = planting.kept_growing_on;
  if (on === undefined || planting.status !== 'active') return null;
  if (known.resumed[planting.id] === on) return null;
  return { kind: 'resumed', plantingId: planting.id, on };
}

function awaitsAnswerOwed(planting: Planting, known: PublishedFields): EditWithinSpace | null {
  if (!hasEnded(planting.status)) return null;
  const awaits = planting.ending_awaits_answer === true;
  if (awaits === (known.awaitingAnswer[planting.id] === true)) return null;
  return { kind: 'awaitsAnswer', plantingId: planting.id, awaits };
}

function owedByPlanting(
  planting: Planting,
  known: PublishedFields,
): readonly (EditWithinSpace | null)[] {
  return [
    sownOwed(planting, known),
    coverOwed(planting, known),
    stageOwed(planting, known),
    countOwed(planting, known),
    movedOwed(planting, known),
    ...marksOwed(planting, known),
    ...jobsDoneOwed(planting, known),
    wateredOwed(planting, known),
    hardeningOwed(planting, known),
    shadedOwed(planting, known),
    emptyHandedOwed(planting, known),
    stillPickingOwed(planting, known),
    endedOwed(planting, known),
    awaitsAnswerOwed(planting, known),
    resumedOwed(planting, known),
  ];
}

function sunOwed(space: GardenSpace, known: PublishedFields): EditWithinSpace | null {
  const published = known.sun[space.id];
  if (published === undefined) return null;
  if (published.hours === space.sun_hours_estimate && published.shade === space.shade_level)
    return null;
  return { kind: 'sun', hours: space.sun_hours_estimate, shade: space.shade_level };
}

function owedIfChanged<Answer>(
  published: Answer | undefined,
  now: Answer,
  edit: EditWithinSpace,
): EditWithinSpace | null {
  return published === undefined || published === now ? null : edit;
}

function fittingsOwed(
  space: GardenSpace,
  known: PublishedFields,
): readonly (EditWithinSpace | null)[] {
  const glass = space.greenhouse;
  if (glass === undefined) return [];
  return [
    owedIfChanged(known.heaters[space.id], glass.heating, {
      kind: 'heating',
      heating: glass.heating,
    }),
    owedIfChanged(known.thermometers[space.id], glass.thermometer, {
      kind: 'thermometer',
      thermometer: glass.thermometer,
    }),
    owedIfChanged(known.vents[space.id], glass.ventilation, {
      kind: 'vents',
      ventilation: glass.ventilation,
    }),
  ];
}

function growLightOwed(space: GardenSpace, known: PublishedFields): EditWithinSpace | null {
  if (space.exposure !== 'indoor') return null;
  const published = known.growLights[space.id];
  if (published === undefined || published === space.grow_light) return null;
  return { kind: 'growLight', growLight: space.grow_light };
}

function purposeOwed(space: GardenSpace, known: PublishedFields): EditWithinSpace | null {
  const published = known.purposes[space.id];
  if (published === undefined || space.purpose === undefined || published === space.purpose)
    return null;
  return { kind: 'purpose', purpose: space.purpose };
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

function restingOwed(space: GardenSpace, known: PublishedFields): EditWithinSpace | null {
  const answer = restingAnswerOf(space);
  if (restingIsPublished(known.resting[space.id], answer)) return null;
  return answer.whileAway === null
    ? { kind: 'resting', since: answer.since }
    : { kind: 'restedWhileAway', on: answer.whileAway };
}

function offerDatesOwed(
  space: GardenSpace,
  known: PublishedFields,
): readonly (EditWithinSpace | null)[] {
  const offered = space.rest_offered_on;
  const tending = space.still_tending_said_on;
  const publishedOffer = known.restOffered[space.id];
  const publishedTending = known.stillTending[space.id];
  return [
    offered === undefined || (publishedOffer !== undefined && publishedOffer >= offered)
      ? null
      : { kind: 'restOffered', on: offered },
    tending === undefined || (publishedTending !== undefined && publishedTending >= tending)
      ? null
      : { kind: 'stillTending', on: tending },
  ];
}

function owedWithin(
  space: GardenSpace,
  known: PublishedFields,
): readonly (EditWithinSpace | null)[] {
  return [
    nameOwed(space, known),
    placeOwed(space, known),
    ...space.containers.flatMap((container) => owedByContainer(container, known)),
    sunOwed(space, known),
    ...fittingsOwed(space, known),
    growLightOwed(space, known),
    purposeOwed(space, known),
    ...space.plantings.flatMap((planting) => owedByPlanting(planting, known)),
    restingOwed(space, known),
    ...offerDatesOwed(space, known),
  ];
}

function owedBy(space: GardenSpace, known: PublishedFields): readonly GardenEdit[] {
  return owedWithin(space, known).flatMap((edit) =>
    edit === null ? [] : [{ ...edit, spaceId: space.id }],
  );
}

export function editsOwed(
  spaces: readonly GardenSpace[],
  known: PublishedFields,
): readonly GardenEdit[] {
  return spaces.flatMap((space) => owedBy(space, known));
}
