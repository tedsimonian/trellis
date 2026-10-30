import type {
  CalendarDay,
  PlantingSource,
  StageKey,
  TaskCandidate,
  TaskFamily,
} from '@trellis/domain';

import type { AnswerLog } from '../model/answer-log';
import { candidatesById, type Season } from '../model/season';

export interface TimelineRow {
  readonly label: string;
  readonly on: CalendarDay | null;
  readonly about: boolean;
}

export interface Timeline {
  readonly past: readonly TimelineRow[];
  readonly ahead: readonly TimelineRow[];
}

export interface DoneJob {
  readonly family: TaskFamily;
  readonly templateId: string;
  readonly on: CalendarDay;
}

const SOWINGS: readonly TaskFamily[] = ['sow.direct', 'sow.indoor', 'sow.succession'];

const SEEN_LABEL: Readonly<Record<string, string>> = {
  'observe.confirm.germinated': 'Came up',
  'observe.confirm.seedling': 'Seedling leaves',
  'observe.confirm.vegetative': 'Growing',
  'observe.confirm.flowering': 'Flowered',
  'observe.confirm.fruiting': 'Fruit set',
  'observe.confirm.harvest': 'Ready to pick',
};

const FAMILY_LABEL: Readonly<Partial<Record<TaskFamily, string>>> = {
  transplant: 'Planted out',
  thin: 'Thinned',
  harvest: 'First pick',
};

const AHEAD_LABEL: Readonly<Partial<Record<StageKey, string>>> = {
  germinated: 'Comes up',
  seedling: 'Seedling leaves',
  vegetative: 'Growing',
  flowering: 'Flowers',
  fruiting: 'Fruit sets',
  harvest: 'Ready to pick',
};

const READY_STAGE: StageKey = 'harvest';

function labelOf(job: DoneJob): string | null {
  if (SOWINGS.includes(job.family)) return null;
  return SEEN_LABEL[job.templateId] ?? FAMILY_LABEL[job.family] ?? null;
}

function sownLabel(source: PlantingSource): string {
  return source === 'seedling' ? 'Planted' : 'Seeds sown';
}

function byDay(rows: readonly TimelineRow[]): readonly TimelineRow[] {
  return [...rows].sort((a, b) => (a.on ?? '').localeCompare(b.on ?? ''));
}

function firstOfEach(rows: readonly TimelineRow[]): readonly TimelineRow[] {
  const labels = new Set<string>();
  return byDay(rows).filter((row) => {
    if (labels.has(row.label)) return false;
    labels.add(row.label);
    return true;
  });
}

export function plantTimeline(input: {
  readonly source: PlantingSource;
  readonly startedOn: CalendarDay | null;
  readonly done: readonly DoneJob[];
  readonly stagesAhead: readonly StageKey[];
  readonly readyAbout: CalendarDay | null;
  readonly ended: boolean;
}): Timeline {
  const sowings = input.done.filter((job) => SOWINGS.includes(job.family)).map((job) => job.on);
  const sownOn = sowings.length > 0 ? sowings.reduce((a, b) => (a < b ? a : b)) : input.startedOn;
  const sown: readonly TimelineRow[] =
    sownOn === null ? [] : [{ label: sownLabel(input.source), on: sownOn, about: false }];
  const seen = input.done.flatMap((job) => {
    const label = labelOf(job);
    return label === null ? [] : [{ label, on: job.on, about: false }];
  });
  const past = byDay([...sown, ...firstOfEach(seen)]);
  if (input.ended) return { past, ahead: [] };
  const reached = new Set(past.map((row) => row.label));
  const ahead = input.stagesAhead.flatMap((stage) => {
    const label = AHEAD_LABEL[stage];
    if (label === undefined || reached.has(label)) return [];
    const on = stage === READY_STAGE ? input.readyAbout : null;
    return [{ label, on, about: on !== null }];
  });
  return { past, ahead };
}

export function doneJobsFor(
  season: Season,
  log: AnswerLog,
  plantingId: string,
): readonly DoneJob[] {
  const candidates = candidatesById(season);
  return log.flatMap((record) => {
    if (record.answer !== 'done') return [];
    const candidate: TaskCandidate | undefined = candidates.get(record.taskId);
    if (candidate?.planting_id !== plantingId) return [];
    return [
      { family: candidate.family, templateId: candidate.template_id, on: record.effectiveOn },
    ];
  });
}

export function readyAbout(
  season: Season,
  plantingId: string,
  after: CalendarDay,
): CalendarDay | null {
  for (const day of season.days) {
    if (day.date <= after) continue;
    const ready = day.released.some(
      (candidate) =>
        candidate.planting_id === plantingId &&
        (candidate.family === 'harvest' || candidate.template_id === 'observe.confirm.harvest'),
    );
    if (ready) return day.date;
  }
  return null;
}
