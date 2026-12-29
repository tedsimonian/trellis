import {
  addDays,
  type CalendarDay,
  calendarDay,
  formatIsoDate,
  lastUsableDate,
  parseIsoDate,
} from '@trellis/domain';

import { gardenWithPage, pageFor } from '../sample-journal.js';
import type { AnswerOutcome, StoredGarden, StoredTask } from '../stored-garden.js';
import { coversAskedBy, frostRows } from './covers.js';
import { type GardenChange, placeKey, type Scene } from './gardens.js';
import {
  type Breach,
  judgePage,
  judgePageOvertakenByAnAnswer,
  type Ledger,
  ledgerAfterDone,
} from './promise.js';
import type { Reading } from './readings.js';

const NOTHING_OWED: Ledger = { owed: new Map(), lastSaidFrost: new Set() };

export interface WalkPlan {
  readonly name: string;
  readonly scene: Scene;
  readonly nights: readonly CalendarDay[];
  readonly from: string;
  readonly to: string;
  readonly readings: readonly Reading[];
  readonly answers: readonly AnswerOutcome[];
  readonly checksADay: number;
  readonly answersADay: number;
  readonly changes?: readonly GardenChange[];
  readonly answersLandMidCheck?: true;
  readonly knownGaps: readonly Breach[];
}

interface Moment {
  readonly today: CalendarDay;
  readonly scene: Scene;
  readonly ledger: Ledger;
  readonly checksToday: number;
  readonly answersToday: number;
  readonly changed: boolean;
  readonly isDueAgain: boolean;
  readonly path: Path | null;
}

interface Path {
  readonly step: string;
  readonly before: Path | null;
}

interface Taken {
  readonly moment: Moment;
  readonly breaches: readonly Breach[];
}

export interface BreachFound {
  readonly breach: Breach;
  readonly path: readonly string[];
  times: number;
}

export interface WalkResult {
  readonly name: string;
  readonly states: number;
  readonly pages: number;
  readonly found: ReadonlyMap<Breach, BreachFound>;
}

function dayAfter(day: CalendarDay, days = 1): CalendarDay {
  return formatIsoDate(addDays(parseIsoDate(day), days));
}

function onlyFrost(garden: StoredGarden): StoredGarden {
  return { ...garden, tasks: [...frostRows(garden)] };
}

function candidateKey(row: StoredTask): string {
  const { candidate } = row;
  const covers = coversAskedBy(row).map(({ night, plant }) => `${night}/${plant}`);
  return [candidate.template_id, candidate.urgency, ...covers, row.withdrawn_reason].join('|');
}

function wordsSaidBefore(rows: readonly StoredTask[], today: CalendarDay): readonly string[] {
  const said = rows.filter((row) => row.local_date < today).map((row) => row.outcome ?? '');
  return [...new Set(said)].sort();
}

/** Keeps what a page can still read of one job: how it stands, and today's and yesterday's rows. */
function jobKey(rows: readonly StoredTask[], today: CalendarDay): unknown {
  const yesterday = dayAfter(today, -1);
  const latest = rows.at(-1);
  return [
    latest?.job_key,
    rows[0]?.local_date,
    latest === undefined ? '' : candidateKey(latest),
    wordsSaidBefore(rows, today),
    rows.some((row) => row.local_date === yesterday && row.outcome === null),
    rows
      .filter((row) => row.local_date === today)
      .map((row) => [row.asking, row.outcome, candidateKey(row)]),
  ];
}

function jobsKey(tasks: readonly StoredTask[], today: CalendarDay): readonly unknown[] {
  const inOrder = [...tasks].sort(
    (left, right) =>
      left.job_key.localeCompare(right.job_key) ||
      left.local_date.localeCompare(right.local_date) ||
      left.asking - right.asking,
  );
  const keys = [...new Set(inOrder.map((row) => row.job_key))];
  return keys.map((key) =>
    jobKey(
      inOrder.filter((row) => row.job_key === key),
      today,
    ),
  );
}

/**
 * Names a moment by everything a later page can depend on. The night's chance and low are left
 * out, because the page only repeats them.
 */
function momentKey(moment: Moment): string {
  const { scene, ledger } = moment;
  return JSON.stringify([
    moment.today,
    placeKey(scene),
    scene.garden.plantings.map((planting) => [planting.id, planting.container_id]),
    jobsKey(scene.garden.tasks, moment.today),
    [...ledger.owed.keys()].sort(),
    [...ledger.lastSaidFrost].filter((night) => night >= moment.today).sort(),
    moment.checksToday,
    moment.answersToday,
    moment.changed,
    moment.isDueAgain,
  ]);
}

function describeReading({ nights, climateWasRead, crops }: Reading): string {
  const forecast = nights === 'the_read_failed' ? 'the read failed' : JSON.stringify(nights);
  const others = [
    ...(climateWasRead ? [] : ['the climate read failed']),
    ...(crops === undefined ? [] : ['no crop record was read']),
  ];
  return [`forecast ${forecast}`, ...others].join(', ');
}

function stepped(moment: Moment, step: string, changes: Partial<Moment>): Moment {
  return {
    ...moment,
    ...changes,
    path: { step: `${moment.today}: ${step}`, before: moment.path },
  };
}

function plannedFor({ scene, today }: Moment, reading: Reading) {
  return pageFor(scene.garden, {
    today,
    nights: reading.nights,
    climate: reading.climateWasRead ? scene.climate : 'the_read_failed',
    ...(reading.crops === undefined ? {} : { crops: reading.crops }),
  });
}

interface PageMoments {
  readonly planned: Moment;
  readonly stored: Moment;
}

/**
 * Plans a page from one moment and stores it in another, which differ only when an answer lands
 * between the two. The database's own write takes the place of the store step here.
 */
function afterCheck({ planned, stored }: PageMoments, reading: Reading, plan: WalkPlan): Taken {
  const { scene, today, ledger } = stored;
  const after = onlyFrost(gardenWithPage(scene.garden, plannedFor(planned, reading), today));
  const isOvertaken = planned !== stored;
  const judge = isOvertaken ? judgePageOvertakenByAnAnswer : judgePage;
  const judged = judge({
    today,
    nights: plan.nights,
    reading,
    reach: scene.reach,
    before: scene.garden,
    after,
    ledger,
  });
  const landed = isOvertaken ? ' (the answer above landed while this page was planned)' : '';
  return {
    breaches: judged.breaches,
    moment: stepped(stored, `${describeReading(reading)}${landed}`, {
      scene: { ...scene, garden: after },
      ledger: judged.ledger,
      checksToday: stored.checksToday + (isOvertaken ? 0 : 1),
      isDueAgain: isOvertaken,
    }),
  };
}

/** Lists the rows a phone may still show: today's and yesterday's, even one since withdrawn. */
function rowsAPhoneMayShow({ scene, today }: Moment): readonly StoredTask[] {
  const yesterday = dayAfter(today, -1);
  return scene.garden.tasks.filter((row) => row.outcome === null && row.local_date >= yesterday);
}

function afterAnswer(moment: Moment, row: StoredTask, outcome: AnswerOutcome): Moment {
  const { garden } = moment.scene;
  const tasks = garden.tasks.map((task) => (task === row ? { ...task, outcome } : task));
  const night = lastUsableDate(row.candidate);
  const words = `${outcome} on the ${row.local_date} page for the night of ${night}`;
  return stepped(moment, words, {
    scene: { ...moment.scene, garden: { ...garden, tasks } },
    ledger: outcome === 'done' ? ledgerAfterDone(moment.ledger, coversAskedBy(row)) : moment.ledger,
    answersToday: moment.answersToday + 1,
  });
}

function answers(moment: Moment, plan: WalkPlan): readonly Moment[] {
  if (moment.answersToday === plan.answersADay) return [];
  return rowsAPhoneMayShow(moment).flatMap((row) =>
    plan.answers.map((outcome) => afterAnswer(moment, row, outcome)),
  );
}

function checks(moment: Moment, plan: WalkPlan): readonly Taken[] {
  if (moment.checksToday >= plan.checksADay && !moment.isDueAgain) return [];
  const mayBeOvertaken = plan.answersLandMidCheck === true && !moment.isDueAgain;
  const answeredMeanwhile = mayBeOvertaken ? answers(moment, plan) : [];
  return [moment, ...answeredMeanwhile].flatMap((stored) =>
    plan.readings.map((reading) => afterCheck({ planned: moment, stored }, reading, plan)),
  );
}

function gardenChanges(moment: Moment, { changes = [] }: WalkPlan): readonly Moment[] {
  if (moment.changed) return [];
  return changes.map(({ name, make }) => {
    const scene = make(moment.scene);
    const samePlace = placeKey(scene) === placeKey(moment.scene);
    const ledger = samePlace ? moment.ledger : NOTHING_OWED;
    return stepped(moment, name, { scene, ledger, changed: true });
  });
}

function nextDay(moment: Moment, plan: WalkPlan): readonly Moment[] {
  if (moment.today === plan.to || moment.isDueAgain) return [];
  const next = { today: dayAfter(moment.today), checksToday: 0, answersToday: 0 };
  return [stepped(moment, 'the day ends', next)];
}

function everyNextStep(moment: Moment, plan: WalkPlan): readonly Taken[] {
  const quiet = [
    ...answers(moment, plan),
    ...gardenChanges(moment, plan),
    ...nextDay(moment, plan),
  ];
  return [...checks(moment, plan), ...quiet.map((next) => ({ moment: next, breaches: [] }))];
}

function stepsOf(path: Path | null): readonly string[] {
  return path === null ? [] : [...stepsOf(path.before), path.step];
}

function record(found: Map<Breach, BreachFound>, { moment, breaches }: Taken): void {
  for (const breach of new Set(breaches)) {
    const known = found.get(breach);
    if (known === undefined) found.set(breach, { breach, path: stepsOf(moment.path), times: 1 });
    else known.times += 1;
  }
}

function startOf(plan: WalkPlan): Moment {
  return {
    today: calendarDay(plan.from),
    scene: plan.scene,
    ledger: NOTHING_OWED,
    checksToday: 0,
    answersToday: 0,
    changed: false,
    isDueAgain: false,
    path: null,
  };
}

/** Walks every order of steps, shortest first, so the path kept for a breach is a shortest one. */
export function walk(plan: WalkPlan): WalkResult {
  const start = startOf(plan);
  const seen = new Set([momentKey(start)]);
  const found = new Map<Breach, BreachFound>();
  let pages = 0;
  let frontier: readonly Moment[] = [start];
  while (frontier.length > 0) {
    const next: Moment[] = [];
    for (const moment of frontier) {
      for (const taken of everyNextStep(moment, plan)) {
        if (taken.moment.checksToday > moment.checksToday) pages += 1;
        record(found, taken);
        const key = momentKey(taken.moment);
        if (seen.has(key)) continue;
        seen.add(key);
        next.push(taken.moment);
      }
    }
    frontier = next;
  }
  return { name: plan.name, states: seen.size, pages, found };
}
