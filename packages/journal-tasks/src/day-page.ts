import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  type CalendarDay,
  type ClimateCell,
  type ForecastReading,
  type GardenSpace,
  hasEnded,
  lastUsableDate,
  parseIsoDate,
  type TaskCandidate,
} from '@trellis/domain';
import { isTemplateId, orderForDay, type RecordedNight, settledSpace } from '@trellis/task-engine';

import { spaceAfterThePast } from './answered-garden.js';
import { isFrostFree } from './frost-free.js';
import {
  frostJobAsToldToday,
  frostMovedTo,
  type FrostView,
  isCoveredBy,
  judgeFrostJob,
} from './frost-jobs.js';
import { cropAsNamedIn, describeGarden, withheld, type WithheldPlanting } from './garden-spaces.js';
import {
  askingToday,
  isFrostJob,
  isSettled,
  isWaiting,
  jobsShown,
  type ShownJob,
  waitsUntilTomorrow,
  wasDone,
} from './job-history.js';
import { canBeAnsweredOnThePage, runSpaceDay, thinsAYoungPlant } from './new-jobs.js';
import { type GardenPlace, placeOf, type StoredGarden } from './stored-garden.js';
import { type PageTask, pageTaskFrom, type Reader, readerOf, writtenFor } from './written-task.js';

export interface PlaceClimate {
  readonly stored: ClimateCell;
  readonly guarded: ClimateCell;
}

export interface PageRequest {
  readonly garden: StoredGarden;
  readonly today: CalendarDay;
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly cellKey: string;
  readonly climate: PlaceClimate | null;
  readonly forecast: ForecastReading | null;
  readonly coldNights: readonly RecordedNight[];
}

export interface DayPage {
  readonly tasks: readonly PageTask[];
  readonly withheld: readonly WithheldPlanting[];
}

type WithdrawnReason = string;

interface StandingGarden {
  readonly spaces: readonly GardenSpace[];
  readonly withheld: readonly WithheldPlanting[];
}

interface PageDraft extends PageRequest {
  readonly place: GardenPlace;
  readonly reader: Reader;
  readonly jobs: readonly ShownJob[];
  readonly standing: StandingGarden;
}

interface NewJobs {
  readonly candidates: readonly TaskCandidate[];
  readonly takenBack: ReadonlySet<string>;
}

const EMPTY_PAGE: DayPage = { tasks: [], withheld: [] };

const ALREADY_ANSWERED: WithdrawnReason = 'it_was_already_answered';

const NOTHING_NEW: NewJobs = { candidates: [], takenBack: new Set() };

function isInTheCatalogue(job: ShownJob): boolean {
  return isTemplateId(job.candidate.template_id);
}

/** Names the plants a hard frost stopped the jobs for, so the page can say so rather than go quiet. */
function endedByTheCold(
  garden: StoredGarden,
  spaces: readonly GardenSpace[],
): readonly WithheldPlanting[] {
  const ended = new Set(
    spaces
      .flatMap((space) => space.plantings)
      .filter((planting) => planting.ended_on_seen === true)
      .map((planting) => planting.id),
  );
  return garden.plantings
    .filter((stored) => ended.has(stored.id))
    .map((stored) => withheld(stored, 'a_hard_frost_came'));
}

function standingToday(
  request: PageRequest,
  place: GardenPlace,
  jobs: readonly ShownJob[],
): StandingGarden {
  const { climate, coldNights, crops, garden, today, forecast } = request;
  if (climate === null) return { spaces: [], withheld: [] };
  const facts = { crops, climate: climate.guarded };
  const described = describeGarden({ garden, place, ...facts });
  const answered = described.spaces.map((space) =>
    spaceAfterThePast(space, facts, { jobs, coldNights }),
  );
  const heldBack = [...described.withheld, ...endedByTheCold(garden, answered)];
  if (forecast === null) return { spaces: answered, withheld: heldBack };
  const season = {
    climate: climate.guarded,
    weather: forecast.days,
    forecastFrom: today,
    awaySince: null,
  };
  return {
    spaces: answered.map((space) => settledSpace(space, crops, season, today)),
    withheld: heldBack,
  };
}

function draftFor(request: PageRequest, place: GardenPlace): PageDraft {
  const crops = new Map(
    [...request.crops].map(([slug, crop]) => [slug, cropAsNamedIn(crop, place.country)]),
  );
  const named = { ...request, crops };
  const jobs = jobsShown(request.garden.tasks, request.today).filter(isInTheCatalogue);
  return {
    ...named,
    place,
    jobs,
    reader: readerOf(request.garden, place.country),
    standing: standingToday(named, place, jobs),
  };
}

function frostPlaceOf(climate: PlaceClimate | null): FrostView['place'] {
  return climate !== null && isFrostFree(climate.stored) ? 'frost_free' : 'same_place';
}

function frostViewOf(draft: PageDraft): FrostView {
  return {
    today: draft.today,
    cellKey: draft.cellKey,
    place: frostPlaceOf(draft.climate),
    garden: draft.garden,
    spaces: draft.standing.spaces,
    forecast: draft.forecast,
  };
}

/**
 * Judges the frost jobs still waiting, before the engine looks at the day, so its own rules for
 * weather cards never take one back.
 *
 * @returns why each job leaves the page, by job key; a frost job that is not in it stays
 */
function frostJobsDropped(draft: PageDraft): ReadonlyMap<string, WithdrawnReason> {
  const view = frostViewOf(draft);
  const done = draft.jobs.filter(wasDone);
  const waiting = draft.jobs.filter(
    (job) => isFrostJob(job.candidate) && isWaiting(job, draft.today),
  );
  return new Map(
    waiting.flatMap((job): [string, WithdrawnReason][] => {
      if (isCoveredBy(job.candidate, done)) return [[job.key, ALREADY_ANSWERED]];
      const { verdict, because } = judgeFrostJob(job, view);
      return verdict === 'drop' ? [[job.key, because]] : [];
    }),
  );
}

function withdrawnToday(
  draft: PageDraft,
  dropped: ReadonlyMap<string, WithdrawnReason>,
): ReadonlySet<string> {
  const earlier = draft.jobs.filter((job) => job.withdrawnOn === draft.today);
  return new Set([...earlier.map((job) => job.key), ...dropped.keys()]);
}

function isStandingOrDone(job: ShownJob, dropped: ReadonlyMap<string, WithdrawnReason>): boolean {
  return wasDone(job) || (job.withdrawnOn === null && !dropped.has(job.key));
}

function newJobsFor(draft: PageDraft, dropped: ReadonlyMap<string, WithdrawnReason>): NewJobs {
  const { climate, forecast, jobs } = draft;
  if (climate === null || forecast === null) return NOTHING_NEW;
  const leftAlone = new Set(
    jobs.filter((job) => isFrostJob(job.candidate) && !dropped.has(job.key)).map((job) => job.key),
  );
  const asked = {
    ...draft,
    climate: climate.guarded,
    forecast,
    leftAlone,
    withdrawnToday: withdrawnToday(draft, dropped),
  };
  const told = jobs.filter((job) => isStandingOrDone(job, dropped));
  const frostFree = frostPlaceOf(climate) === 'frost_free';
  const mayAsk = (candidate: TaskCandidate) =>
    !isFrostJob(candidate) || !(frostFree || isCoveredBy(candidate, told));
  const outcomes = draft.standing.spaces.map((space) => runSpaceDay(space, asked));
  return {
    candidates: outcomes
      .flatMap((outcome) => outcome.released)
      .filter(canBeAnsweredOnThePage)
      .filter((candidate) => !thinsAYoungPlant(candidate, draft.garden))
      .filter(mayAsk),
    takenBack: new Set(
      outcomes.flatMap(({ superseded, withdrawn }) =>
        [...superseded, ...withdrawn].map((task) => task.id),
      ),
    ),
  };
}

function plantStillGrows(job: ShownJob, draft: PageDraft): boolean {
  if (draft.climate === null || draft.forecast === null) return true;
  const { planting_id: plantingId } = job.candidate;
  if (plantingId === null) return true;
  return draft.standing.spaces
    .flatMap((space) => space.plantings)
    .some((planting) => planting.id === plantingId && !hasEnded(planting.status));
}

function reasonOrdinaryJobLeaves(
  job: ShownJob,
  draft: PageDraft,
  fresh: NewJobs,
): WithdrawnReason | null {
  if (fresh.takenBack.has(job.key)) return 'the_weather_changed';
  return plantStillGrows(job, draft) ? null : 'the_plant_is_gone';
}

function reasonFrostJobLeaves(
  job: ShownJob,
  dropped: ReadonlyMap<string, WithdrawnReason>,
  fresh: NewJobs,
): WithdrawnReason | null {
  const reason = dropped.get(job.key) ?? null;
  return reason === 'the_night_is_clear' && frostMovedTo(job.candidate, fresh.candidates)
    ? 'the_frost_moved'
    : reason;
}

interface PlannedJob {
  readonly key: string;
  readonly asking: number;
  readonly candidate: TaskCandidate;
  readonly leaves: WithdrawnReason | null;
}

function plannedFromHistory(
  draft: PageDraft,
  dropped: ReadonlyMap<string, WithdrawnReason>,
  fresh: NewJobs,
): readonly PlannedJob[] {
  const { today, forecast } = draft;
  const remade = new Set(fresh.candidates.map((candidate) => candidate.id));
  return draft.jobs
    .filter((job) => isWaiting(job, today) && !remade.has(job.key))
    .filter((job) => !waitsUntilTomorrow(job, today) || dropped.has(job.key))
    .map((job) => {
      const frost = isFrostJob(job.candidate);
      return {
        key: job.key,
        asking: askingToday(job, today),
        candidate: frost ? frostJobAsToldToday(job.candidate, today, forecast) : job.candidate,
        leaves: frost
          ? reasonFrostJobLeaves(job, dropped, fresh)
          : reasonOrdinaryJobLeaves(job, draft, fresh),
      };
    });
}

/** Takes today's row off the page when the same job was answered on another day's page. */
function settledElsewhere(draft: PageDraft): readonly PlannedJob[] {
  return draft.jobs
    .filter((job) => isSettled(job) && job.hasUnansweredRowToday)
    .map((job) => ({
      key: job.key,
      asking: askingToday(job, draft.today),
      candidate: job.candidate,
      leaves: ALREADY_ANSWERED,
    }));
}

function plannedFresh(draft: PageDraft, fresh: NewJobs): readonly PlannedJob[] {
  const byKey = new Map(draft.jobs.map((job) => [job.key, job]));
  return fresh.candidates.map((candidate) => {
    const before = byKey.get(candidate.id);
    const asking = before === undefined ? 1 : askingToday(before, draft.today);
    return { key: candidate.id, asking, candidate, leaves: null };
  });
}

function bySoonestNight(left: PlannedJob, right: PlannedJob): number {
  return lastUsableDate(left.candidate).localeCompare(lastUsableDate(right.candidate));
}

/** Puts frost first, soonest night first, then the engine's own order for a day. */
function inPageOrder(planned: readonly PlannedJob[], draft: PageDraft): readonly PlannedJob[] {
  const frost = planned.filter((job) => isFrostJob(job.candidate)).sort(bySoonestNight);
  const others = planned.filter((job) => !isFrostJob(job.candidate));
  const byKey = new Map(others.map((job) => [job.candidate.id, job]));
  const tasks = others.map((job) => writtenFor(draft.reader, job.candidate, draft.today));
  const ordered = orderForDay(tasks, parseIsoDate(draft.today));
  return [...frost, ...ordered.flatMap((task) => byKey.get(task.id) ?? [])];
}

function writtenOn(draft: PageDraft, job: PlannedJob): PageTask {
  return pageTaskFrom({
    key: job.key,
    asking: job.asking,
    candidate: job.candidate,
    task: writtenFor(draft.reader, job.candidate, draft.today),
    planting: draft.garden.plantings.find((planting) => planting.id === job.candidate.planting_id),
    withdrawnReason: job.leaves,
  });
}

/**
 * Plans the page for one gardener's day: the jobs already shown that still stand, the ones that
 * leave and why, and the new ones the records and the forecast call for, in reading order.
 *
 * @param request - its `climate` or `forecast` is null when that read failed; the jobs already
 * shown then stay and nothing new is asked, because silence is not an answer about the weather
 */
export function planDayPage(request: PageRequest): DayPage {
  const place = placeOf(request.garden);
  if (place === null) return EMPTY_PAGE;
  const draft = draftFor(request, place);
  const dropped = frostJobsDropped(draft);
  const fresh = newJobsFor(draft, dropped);
  const planned = [
    ...plannedFromHistory(draft, dropped, fresh),
    ...settledElsewhere(draft),
    ...plannedFresh(draft, fresh),
  ];
  return {
    tasks: inPageOrder(planned, draft).map((job) => writtenOn(draft, job)),
    withheld: draft.standing.withheld,
  };
}
