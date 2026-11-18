import {
  type CalendarDay,
  type GardenSpace,
  type Task,
  type UnitPreferences,
} from '@trellis/domain';

import { calendarDayAndShortMonth, instantOn } from '../model/calendar';
import { jobsOn } from '../day/day';
import type { Season } from '../model/season';
import type { AnswerLog } from '../model/answer-log';
import { needsByPlanting, type Need } from './attention';
import {
  EXPOSURE_WORDS,
  groupCaption,
  NOTHING_GROWING_NOW,
  NOTHING_GROWING_YET,
  plantCountLabel,
  READY_NOW,
  readyOnDay,
  heatedWord,
  spaceMeta,
} from './copy';
import { indexFound, type IndexSearch } from './index-found';
import { spaceOf, type Garden } from './garden';
import type { CropLook } from './crop-icon';
import { hasEnded, plantGroups } from './group';
import { plantCount } from '../model/plant-count';
import { spaceNameRow, type NameRow } from './naming';
import { plantTally } from './planting';
import { objectNoun } from './containers/container-names';
import { restingCallout, type RestingCallout } from './rest/resting-model';
import { setupCallFor, type SetupCall } from './space-setup';
import { gardenIndex, type GardenIndex, type SpaceTasks } from './garden-index';
import { spaceRung, type SpaceRung } from './space-rung';
import { isReadyToPick, type StageBar } from './stage/stage-bar';
import { readyAbout } from '../model/planting-jobs';
import { nextDayBySpace } from './timeline/coming-up';

export interface PlantRow {
  readonly plantingId: string;
  readonly look: CropLook;
  readonly label: string;
  readonly count: number | null;
  readonly where: string | null;
  readonly bar: StageBar | null;
  readonly need: Need | null;
  readonly ready: string | null;
  readonly ended: boolean;
}

export interface ContainerSection {
  readonly containerId: string;
  readonly label: string;
  readonly caption: string;
  readonly plants: readonly PlantRow[];
}

export interface SpaceView {
  readonly spaceId: string;
  readonly name: string;
  readonly meta: string;
  readonly sections: readonly ContainerSection[];
  readonly empty: boolean;
  readonly nameRow: NameRow;
  readonly resting: RestingCallout | null;
  readonly setup: SetupCall | null;
}

export interface GardenScreenModel {
  readonly at: Date;
  readonly rung: SpaceRung;
  readonly index: GardenIndex | null;
  readonly search: IndexSearch | null;
  readonly space: SpaceView | null;
}

export interface GardenInput {
  readonly garden: Garden;
  readonly season: Season;
  readonly today: CalendarDay;
  readonly clock: Date;
  readonly units: UnitPreferences;
  readonly openSpaceId: string | null;
  readonly atIndex: boolean;
  readonly log: AnswerLog;
  readonly trackWidth: number;
  readonly finding: string;
}

function tasksIn(tasks: readonly Task[], space: GardenSpace): readonly Task[] {
  return tasks.filter((task) => task.garden_space_id === space.id);
}

function plantRows(
  space: GardenSpace,
  garden: Garden,
  tasks: readonly Task[],
  context: {
    readonly at: Date;
    readonly shown: CalendarDay;
    readonly season: Season;
  },
): readonly PlantRow[] {
  const needs = needsByPlanting(tasks, context.at);
  return plantGroups(space, garden.crops, garden.climate, context.shown).map((group) => {
    const need = needs.get(group.plantingId) ?? null;
    return {
      plantingId: group.plantingId,
      look: group.look,
      label: group.label,
      count: group.shownCount,
      where: null,
      bar: group.bar,
      need,
      ready: need === null ? readyWord(group.bar, group.plantingId, context) : null,
      ended: hasEnded(group),
    };
  });
}

function readyWord(
  bar: StageBar | null,
  plantingId: string,
  context: { readonly shown: CalendarDay; readonly season: Season },
): string | null {
  if (bar === null) return null;
  if (isReadyToPick(bar)) return READY_NOW;
  const on = readyAbout(context.season, plantingId, context.shown);
  return on === null ? null : readyOnDay(calendarDayAndShortMonth(on));
}

const MANY_CONTAINERS_FROM = 2;

function captionFor(
  container: GardenSpace['containers'][number],
  plantingCount: number,
  count: number,
): string {
  if (count === 0) return plantingCount === 0 ? NOTHING_GROWING_YET : NOTHING_GROWING_NOW;
  const plants = plantCountLabel(count);
  if (container.quantity < MANY_CONTAINERS_FROM) return plants;
  return groupCaption(
    `${String(container.quantity)} ${objectNoun(container.kind, container.type ?? null, container.quantity)}`,
    plants,
  );
}

function endedLast(rows: readonly PlantRow[]): readonly PlantRow[] {
  return [...rows.filter((row) => !row.ended), ...rows.filter((row) => row.ended)];
}

function containerSections(
  space: GardenSpace,
  rows: readonly PlantRow[],
): readonly ContainerSection[] {
  return space.containers.map((container) => {
    const plantings = space.plantings.filter((planting) => planting.container_id === container.id);
    const plantingIds = new Set(plantings.map((planting) => planting.id));
    const plants = endedLast(rows.filter((row) => plantingIds.has(row.plantingId)));
    const count = plantCount(plantings);
    return {
      containerId: container.id,
      label: container.label,
      caption: captionFor(container, plantings.length, count),
      plants,
    };
  });
}

function spaceView(
  space: GardenSpace,
  garden: Garden,
  tasks: readonly Task[],
  context: {
    readonly at: Date;
    readonly shown: CalendarDay;
    readonly units: UnitPreferences;
    readonly season: Season;
  },
): SpaceView {
  const tally = plantTally(space, garden.crops);

  return {
    spaceId: space.id,
    name: space.name,
    meta: spaceMeta(
      EXPOSURE_WORDS[space.exposure],
      heatedWord(space.greenhouse),
      space.sun_hours_estimate,
    ),
    sections: containerSections(space, plantRows(space, garden, tasks, context)),
    empty: tally.planted === 0 && tally.planned === 0,
    nameRow: spaceNameRow(space),
    resting: restingCallout(space),
    setup: setupCallFor(space, garden.crops, context.units),
  };
}

function spaceTasks(garden: Garden, jobs: readonly Task[]): readonly SpaceTasks[] {
  return garden.spaces.map((space) => ({ space, tasks: tasksIn(jobs, space) }));
}

function opensOnIndex(rung: SpaceRung, input: GardenInput): boolean {
  if (rung === 'single') return input.atIndex;
  return input.atIndex || input.openSpaceId === null;
}

export function gardenScreenModel(input: GardenInput): GardenScreenModel {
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
      at,
      nextDayBySpace(input.season, shown),
      input.trackWidth,
    );
    const { index, search } = indexFound(rung, whole, input.finding);
    return { at, rung, index, search, space: null };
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
      season: input.season,
    }),
  };
}
