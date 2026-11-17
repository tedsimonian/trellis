import type { PositiveInt, Task } from '@trellis/domain';

export const BEHAVIOUR_NAMES = [
  'diligent',
  'realistic',
  'absent',
  'reports_readings',
  'never_reports',
] as const;

export type BehaviourName = (typeof BEHAVIOUR_NAMES)[number];

const REALISTIC_COMPLETION_SHARE = 0.7;

const FNV_OFFSET_BASIS = 2_166_136_261;

const FNV_PRIME = 16_777_619;

const UINT32_RANGE = 4_294_967_296;

function shareFor(seed: string, key: string): number {
  let hash = FNV_OFFSET_BASIS;
  for (const character of `${seed}:${key}`) {
    hash ^= character.codePointAt(0) ?? 0;
    hash = Math.imul(hash, FNV_PRIME);
  }
  return (hash >>> 0) / UINT32_RANGE;
}

// `Date.getUTCDay` numbers Sunday 0 and Saturday 6.
const UTC_SUNDAY = 0;

const UTC_SATURDAY = 6;

const WEEKEND_DAYS: ReadonlySet<number> = new Set([UTC_SUNDAY, UTC_SATURDAY]);

function isWeekend(date: Date): boolean {
  return WEEKEND_DAYS.has(date.getUTCDay());
}

const READING_ANSWER_BY_PROFILE: Partial<Readonly<Record<BehaviourName, boolean>>> = {
  reports_readings: true,
  never_reports: false,
};

function alwaysAnswers(name: BehaviourName): boolean {
  return name === 'diligent';
}

function neverAnswers(name: BehaviourName): boolean {
  return name === 'absent';
}

export function willDo(name: BehaviourName, seed: string, task: Task): boolean {
  if (alwaysAnswers(name)) return true;
  if (neverAnswers(name)) return false;
  const reading = READING_ANSWER_BY_PROFILE[name];
  if (reading !== undefined && task.template_id.startsWith('greenhouse.read')) return reading;
  return shareFor(seed, task.id) < REALISTIC_COMPLETION_SHARE;
}

export function dayOffset(
  name: BehaviourName,
  seed: string,
  task: Task,
  windowDays: PositiveInt,
): number {
  if (alwaysAnswers(name)) return 0;
  return Math.floor(shareFor(seed, `when:${task.id}`) * windowDays);
}

export function skipsForTheWeekend(name: BehaviourName, task: Task, date: Date): boolean {
  if (alwaysAnswers(name) || neverAnswers(name)) return false;
  return task.template_id.startsWith('water.') && isWeekend(date);
}
