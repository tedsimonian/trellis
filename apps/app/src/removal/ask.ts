import type { CalendarDay, GardenSpace, Planting, TaskCandidate } from '@trellis/domain';

import { calendarDayAndShortMonth } from '../model/calendar';
import { pastPlantCount, plantCount } from '../model/plant-count';
import { sentenceCase } from '../model/words';
import { jobKey } from '../model/job-key';
import { spaceIn, type Season } from '../model/season';
import { measured, type TableFigure } from '../ui/figures';
import { settledTasks, type AnswerLog } from '../model/answer-log';

import {
  ACCOUNT_CLOSING,
  ACCOUNT_NAME,
  ASK_BY_ENDING,
  ASK_BY_KIND,
  BLOCK_HEADING,
  COULD_NOT,
  DONE_BY_ENDING,
  DONE_BY_KIND,
  ENDING_CLOSING,
  ENDING_HEADING,
  PLACE_CLOSING,
  PLANT_CLOSING,
  ROW_NAME,
  START_OVER_ASK,
  START_OVER_CLOSING,
  START_OVER_WORDS,
  WORDS_BY_ENDING,
  WORDS_BY_KIND,
  stillHereSentence,
} from './copy';
import { isTheOnlySpace } from '../model/containers';
import { typedNameFor, type TypedName } from './typed-name';
import type { PlantEnding, Removal, RemovalKind } from '../model/what-goes';

export interface RemovalAsk {
  readonly ask: string;
  readonly heading: string | null;
  readonly rows: readonly TableFigure[];
  readonly closing: string;
  readonly done: string;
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

function plantRows(plantings: readonly Planting[]): readonly TableFigure[] {
  return [
    ...countedRow(ROW_NAME.plants, plantCount(plantings)),
    ...countedRow(ROW_NAME.pastPlants, pastPlantCount(plantings)),
  ];
}

function containersIn(space: GardenSpace): number {
  return space.containers.reduce((total, container) => total + container.quantity, 0);
}

function accountSubject(
  season: Season,
  log: AnswerLog,
  today: CalendarDay,
  entries: number,
): Subject {
  const plantings = season.spaces.flatMap((space) => space.plantings);
  const containers = season.spaces.reduce((total, space) => total + containersIn(space), 0);
  const jobs = jobsStillPlanned(season, log, today, () => true);
  return {
    name: ACCOUNT_NAME,
    rows: [
      ...countedRow(ROW_NAME.spaces, season.spaces.length),
      ...countedRow(ROW_NAME.containers, containers),
      ...plantRows(plantings),
      ...countedRow(ROW_NAME.jobs, jobs),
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
      ...plantRows(space.plantings),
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
    rows: [...plantRows(inside), ...countedRow(ROW_NAME.jobs, jobs)],
  };
}

function plantingSubject(
  season: Season,
  log: AnswerLog,
  today: CalendarDay,
  space: GardenSpace,
  plantingId: string,
  ended: boolean,
): Subject | null {
  const planting = space.plantings.find((row) => row.id === plantingId);
  if (planting === undefined) return null;
  const crop = season.crops.get(planting.crop_slug);
  if (crop === undefined) return null;
  const sown = ended ? undefined : planting.started_on;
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
  return { name: ROW_NAME.sown, answer: [measured(calendarDayAndShortMonth(sown))] };
}

function failureFor(name: string): RemovalCardWords {
  return { heading: COULD_NOT, sentence: stillHereSentence(name) };
}

function doneSentence(removal: Removal, name: string): string {
  const said = sentenceCase(name);
  if (removal.kind === 'account') return said;
  const ending = endingOf(removal);
  return ending === null ? DONE_BY_KIND[removal.kind](said) : DONE_BY_ENDING[ending](said);
}

function startsOver(season: Season, removal: Removal): boolean {
  return removal.kind === 'space' && isTheOnlySpace(season.spaces);
}

function typedNameIf(confirmed: boolean, phrase: string): TypedName | null {
  return confirmed ? typedNameFor(phrase) : null;
}

function askFor(kind: RemovalKind, over: boolean, name: string): string {
  return over ? START_OVER_ASK : ASK_BY_KIND[kind](name);
}

function closingFor(kind: RemovalKind, over: boolean): string {
  if (kind === 'account') return ACCOUNT_CLOSING;
  if (over) return START_OVER_CLOSING;
  return kind === 'planting' ? PLANT_CLOSING : PLACE_CLOSING;
}

interface Wording {
  readonly ask: (name: string) => string;
  readonly heading: string;
  readonly closing: string;
  readonly words: { readonly act: string; readonly working: string; readonly wayBack: string };
}

function endingOf(removal: Removal): PlantEnding | null {
  return removal.kind === 'planting' ? (removal.ending ?? null) : null;
}

function wordingFor(removal: Removal, over: boolean): Wording {
  const ending = endingOf(removal);
  if (ending === null) {
    return {
      ask: (name) => askFor(removal.kind, over, name),
      heading: BLOCK_HEADING,
      closing: closingFor(removal.kind, over),
      words: over ? START_OVER_WORDS : WORDS_BY_KIND[removal.kind],
    };
  }
  return {
    ask: ASK_BY_ENDING[ending],
    heading: ENDING_HEADING,
    closing: ENDING_CLOSING,
    words: WORDS_BY_ENDING[ending],
  };
}

function subjectOf(
  season: Season,
  log: AnswerLog,
  today: CalendarDay,
  removal: Removal,
  entries: number,
): Subject | null {
  if (removal.kind === 'account') return accountSubject(season, log, today, entries);
  const space = spaceIn(season, removal.spaceId);
  if (space === null) return null;
  if (removal.kind === 'space') return spaceSubject(season, log, today, space);
  if (removal.kind === 'container') {
    return containerSubject(season, log, today, space, removal.containerId);
  }
  return plantingSubject(season, log, today, space, removal.plantingId, endingOf(removal) !== null);
}

function headingOf(
  heading: string,
  rows: readonly TableFigure[],
  removal: Removal,
): string | null {
  return rows.length === 0 && endingOf(removal) === null ? null : heading;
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
  const over = startsOver(input.season, removal);
  const wording = wordingFor(removal, over);
  const words = wording.words;
  return {
    ask: wording.ask(subject.name),
    heading: headingOf(wording.heading, subject.rows, removal),
    rows: subject.rows,
    closing: wording.closing,
    done: doneSentence(removal, subject.name),
    act: words.act,
    working: words.working,
    wayBack: words.wayBack,
    failure: failureFor(subject.name),
    typedName: typedNameIf(removal.kind === 'account' || over, words.act),
  };
}
