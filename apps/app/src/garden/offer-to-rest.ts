import { addDays, formatIsoDate, isResting, parseIsoDate, type GardenSpace } from '@trellis/domain';

import type { AnswerLog } from '../record/answers';

const WEEKS_OF_SILENCE = 4;

const DAYS_IN_A_WEEK = 7;

const SILENCE_DAYS = WEEKS_OF_SILENCE * DAYS_IN_A_WEEK;

const SMALLEST_GARDEN_THE_OFFER_REACHES = 2;

export interface PlannedJob {
  readonly id: string;
  readonly garden_space_id: string;
}

export interface PlanDay {
  readonly date: string;
  readonly released: readonly PlannedJob[];
}

export interface RestOffer {
  readonly spaceId: string;
  readonly spaceName: string;
  readonly jobs: number;
  readonly since: string;
}

interface RestOfferInput {
  readonly space: GardenSpace;
  readonly spaces: number;
  readonly days: readonly PlanDay[];
  readonly log: AnswerLog;
  readonly today: string;
}

function lastSpokenDay(
  space: GardenSpace,
  answered: readonly string[],
  today: string,
): string | null {
  const spoke = [offeredBefore(space, today), space.still_tending_said_on, ...answered].filter(
    (day): day is string => day !== undefined,
  );
  return spoke.reduce<string | null>(
    (latest, day) => (latest === null || day > latest ? day : latest),
    null,
  );
}

function offeredBefore(space: GardenSpace, today: string): string | undefined {
  const offered = space.rest_offered_on;
  return offered === today ? undefined : offered;
}

function stretchOpensOn(spokeOn: string | null, jobDays: readonly string[], floor: string): string {
  if (spokeOn !== null) return formatIsoDate(addDays(parseIsoDate(spokeOn), 1));
  return jobDays.reduce<string>((earliest, day) => (day < earliest ? day : earliest), floor);
}

function jobDaysFor(plan: readonly PlanDay[], spaceId: string): readonly string[] {
  const days: string[] = [];
  for (const day of plan) {
    for (const candidate of day.released) {
      if (candidate.garden_space_id === spaceId) days.push(day.date);
    }
  }
  return days;
}

function answerDaysFor(
  plan: readonly PlanDay[],
  log: AnswerLog,
  spaceId: string,
): readonly string[] {
  const here = new Set<string>();
  for (const day of plan) {
    for (const candidate of day.released) {
      if (candidate.garden_space_id === spaceId) here.add(candidate.id);
    }
  }
  return log.filter((record) => here.has(record.taskId)).map((record) => record.answeredOn);
}

function workedEveryWeek(jobDays: readonly string[], today: string): boolean {
  const end = parseIsoDate(today);
  for (let week = 0; week < WEEKS_OF_SILENCE; week += 1) {
    const opens = formatIsoDate(addDays(end, -((week + 1) * DAYS_IN_A_WEEK) + 1));
    const closes = formatIsoDate(addDays(end, -week * DAYS_IN_A_WEEK));
    if (!jobDays.some((day) => day >= opens && day <= closes)) return false;
  }
  return true;
}

function restOffer(input: RestOfferInput): RestOffer | null {
  if (isResting(input.space)) return null;
  if (input.spaces < SMALLEST_GARDEN_THE_OFFER_REACHES) return null;

  const jobDays = jobDaysFor(input.days, input.space.id);
  const answered = answerDaysFor(input.days, input.log, input.space.id);
  const spokeOn = lastSpokenDay(input.space, answered, input.today);
  const floor = formatIsoDate(addDays(parseIsoDate(input.today), -(SILENCE_DAYS - 1)));
  if (spokeOn !== null && spokeOn >= floor) return null;
  if (!workedEveryWeek(jobDays, input.today)) return null;

  const since = stretchOpensOn(spokeOn, jobDays, floor);
  const jobs = jobDays.filter((day) => day >= since && day <= input.today).length;
  return { spaceId: input.space.id, spaceName: input.space.name, jobs, since };
}

export interface GardenOfferInput {
  readonly spaces: readonly GardenSpace[];
  readonly days: readonly PlanDay[];
  readonly log: AnswerLog;
  readonly today: string;
}

export function gardenRestOffer(input: GardenOfferInput): RestOffer | null {
  for (const space of input.spaces) {
    const offer = restOffer({
      space,
      spaces: input.spaces.length,
      days: input.days,
      log: input.log,
      today: input.today,
    });
    if (offer !== null) return offer;
  }
  return null;
}
