import type { CalendarDay, GardenSpace, Planting, TaskCandidate } from '@trellis/domain';

import { dayAndShortMonth } from '../day/calendar';
import { jobKey } from '../day/day';
import { spaceIn, type Season } from '../day/season';
import { measured, type TableFigure } from '../figures';
import { settledTasks, type AnswerLog } from '../record/answers';

import {
  ACCOUNT_CLOSING,
  ACCOUNT_NAME,
  ASK_BY_KIND,
  BLOCK_HEADING,
  COULD_NOT,
  LAST_SPACE_ROW,
  PLACE_CLOSING,
  PLANT_CLOSING,
  ROW_NAME,
  WORDS_BY_KIND,
  stillHereSentence,
} from './copy';
import { isTheOnlySpace } from './gone';
import { typedNameFor, type TypedName } from './typed-name';

export type RemovalKind = 'account' | 'space' | 'container' | 'planting';

export type Removal =
  | { readonly kind: 'account' }
  | { readonly kind: 'space'; readonly spaceId: string }
  | { readonly kind: 'container'; readonly spaceId: string; readonly containerId: string }
  | { readonly kind: 'planting'; readonly spaceId: string; readonly plantingId: string };

export interface RemovalAsk {
  readonly ask: string;
  readonly heading: string;
  readonly rows: readonly TableFigure[];
  readonly closing: string;
  readonly act: string;
  readonly working: string;
  readonly wayBack: string;
  readonly failure: RemovalCardWords;
  readonly typedName: TypedName | null;
}

export interface RemovalCardWords {
  readonly heading: string;
  readonly sentence: string;
}

interface Subject {
  readonly name: string;
  readonly rows: readonly TableFigure[];
}

function countedRow(name: string, count: number): readonly TableFigure[] {
  if (count === 0) return [];
  return [{ name, answer: [measured(String(count))] }];
}

function jobsStillPlanned(
  season: Season,
  log: AnswerLog,
  today: CalendarDay,
  about: (candidate: TaskCandidate) => boolean,
): number {
  const settled = settledTasks(log);
  const jobs = new Set<string>();
  for (const day of season.days) {
    if (day.date < today) continue;
    for (const candidate of day.released) {
      if (settled.has(candidate.id) || !about(candidate)) continue;
      jobs.add(jobKey(candidate));
    }
  }
  return jobs.size;
}

function plantsIn(plantings: readonly Planting[]): number {
  return plantings.reduce((total, planting) => total + planting.quantity, 0);
}

function containersIn(space: GardenSpace): number {
  return space.containers.reduce((total, container) => total + container.quantity, 0);
}

function accountSubject(season: Season, entries: number): Subject {
  const plants = season.spaces.reduce((total, space) => total + plantsIn(space.plantings), 0);
  return {
    name: ACCOUNT_NAME,
    rows: [
      ...countedRow(ROW_NAME.spaces, season.spaces.length),
      ...countedRow(ROW_NAME.plants, plants),
      ...countedRow(ROW_NAME.entries, entries),
    ],
  };
}

function spaceSubject(
  season: Season,
  log: AnswerLog,
  today: CalendarDay,
  space: GardenSpace,
): Subject {
  const jobs = jobsStillPlanned(
    season,
    log,
    today,
    (candidate) => candidate.garden_space_id === space.id,
  );
  return {
    name: space.name,
    rows: [
      ...countedRow(ROW_NAME.containers, containersIn(space)),
      ...countedRow(ROW_NAME.standing, plantsIn(space.plantings)),
      ...countedRow(ROW_NAME.jobs, jobs),
    ],
  };
}

function containerSubject(
  season: Season,
  log: AnswerLog,
  today: CalendarDay,
  space: GardenSpace,
  containerId: string,
): Subject | null {
  const container = space.containers.find((row) => row.id === containerId);
  if (container === undefined) return null;
  const inside = space.plantings.filter((planting) => planting.container_id === containerId);
  const ids = new Set(inside.map((planting) => planting.id));
  const jobs = jobsStillPlanned(
    season,
    log,
    today,
    (candidate) => candidate.planting_id !== null && ids.has(candidate.planting_id),
  );
  return {
    name: container.label,
    rows: [...countedRow(ROW_NAME.standing, plantsIn(inside)), ...countedRow(ROW_NAME.jobs, jobs)],
  };
}

function plantingSubject(
  season: Season,
  log: AnswerLog,
  today: CalendarDay,
  space: GardenSpace,
  plantingId: string,
): Subject | null {
  const planting = space.plantings.find((row) => row.id === plantingId);
  if (planting === undefined) return null;
  const crop = season.crops.get(planting.crop_slug);
  if (crop === undefined) return null;
  const sown = planting.started_on;
  const jobs = jobsStillPlanned(
    season,
    log,
    today,
    (candidate) => candidate.planting_id === plantingId,
  );
  return {
    name: crop.common_name.toLowerCase(),
    rows: [...(sown === undefined ? [] : [sownRow(sown)]), ...countedRow(ROW_NAME.jobs, jobs)],
  };
}

function sownRow(sown: string): TableFigure {
  return { name: ROW_NAME.sown, answer: [measured(dayAndShortMonth(sown))] };
}

function failureFor(season: Season, removal: Removal, name: string): RemovalCardWords {
  if (removal.kind === 'space' && isTheOnlySpace(season.spaces)) {
    return { heading: COULD_NOT, sentence: LAST_SPACE_ROW.under };
  }
  return { heading: COULD_NOT, sentence: stillHereSentence(name) };
}

function closingFor(kind: RemovalKind): string {
  if (kind === 'account') return ACCOUNT_CLOSING;
  return kind === 'planting' ? PLANT_CLOSING : PLACE_CLOSING;
}

function subjectOf(
  season: Season,
  log: AnswerLog,
  today: CalendarDay,
  removal: Removal,
  entries: number,
): Subject | null {
  if (removal.kind === 'account') return accountSubject(season, entries);
  const space = spaceIn(season, removal.spaceId);
  if (space === null) return null;
  if (removal.kind === 'space') return spaceSubject(season, log, today, space);
  if (removal.kind === 'container') {
    return containerSubject(season, log, today, space, removal.containerId);
  }
  return plantingSubject(season, log, today, space, removal.plantingId);
}

export interface RemovalAskInput {
  readonly season: Season;
  readonly log: AnswerLog;
  readonly today: CalendarDay;
  readonly removal: Removal;
  readonly diaryEntries: number;
}

export function removalAsk(input: RemovalAskInput): RemovalAsk | null {
  const { removal } = input;
  const subject = subjectOf(input.season, input.log, input.today, removal, input.diaryEntries);
  if (subject === null) return null;
  const words = WORDS_BY_KIND[removal.kind];
  return {
    ask: ASK_BY_KIND[removal.kind](subject.name),
    heading: BLOCK_HEADING,
    rows: subject.rows,
    closing: closingFor(removal.kind),
    act: words.act,
    working: words.working,
    wayBack: words.wayBack,
    failure: failureFor(input.season, removal, subject.name),
    typedName: typedNameFor(removal.kind),
  };
}
