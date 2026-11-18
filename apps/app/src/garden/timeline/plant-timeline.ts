import type { CalendarDay, PlantingSource, StageKey, TaskFamily } from '@trellis/domain';

import type { DoneJob } from '../../model/planting-jobs';
import { startingStageFor } from '../setup/space-from-answers';
import {
  ALREADY_GROWING_ROW,
  FAMILY_LABEL,
  PLANTED,
  SEEDS_SOWN,
  stageLabel,
  stageName,
} from '../copy';

export interface TimelineRow {
  readonly label: string;
  readonly on: CalendarDay | null;
  readonly about: boolean;
}

export interface Timeline {
  readonly past: readonly TimelineRow[];
  readonly ahead: readonly TimelineRow[];
}

const SOWINGS: readonly TaskFamily[] = ['sow.direct', 'sow.indoor', 'sow.succession'];

const SEEN_STAGE: Readonly<Record<string, StageKey>> = {
  'observe.confirm.germinated': 'germinated',
  'observe.confirm.seedling': 'seedling',
  'observe.confirm.vegetative': 'vegetative',
  'observe.confirm.flowering': 'flowering',
  'observe.confirm.fruiting': 'fruiting',
  'observe.confirm.harvest': 'harvest',
};

const READY_STAGE: StageKey = 'harvest';

function labelOf(job: DoneJob): string | null {
  if (SOWINGS.includes(job.family)) return null;
  const stage = SEEN_STAGE[job.templateId];
  return stage === undefined ? (FAMILY_LABEL[job.family] ?? null) : stageLabel(stage);
}

export interface StageSetting {
  readonly stage: StageKey;
  readonly on: CalendarDay;
}

export interface PlantingStart {
  readonly source: PlantingSource;
  readonly alreadyGrowing: boolean;
  readonly startedOn: CalendarDay | null;
}

function sownLabel(start: PlantingStart): string {
  if (start.alreadyGrowing) return ALREADY_GROWING_ROW;
  return start.source === 'seedling' ? PLANTED : SEEDS_SOWN;
}

function sownRow(start: PlantingStart, on: CalendarDay | null): readonly TimelineRow[] {
  return on === null ? [] : [{ label: sownLabel(start), on, about: false }];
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

function isLater(spine: readonly StageKey[], stage: StageKey, than: StageKey): boolean {
  const at = spine.indexOf(stage);
  const standingAt = spine.indexOf(than);
  return at >= 0 && standingAt >= 0 && at > standingAt;
}

function predatesSetting(
  setting: StageSetting | null,
  spine: readonly StageKey[],
  job: DoneJob,
): boolean {
  const stage = SEEN_STAGE[job.templateId];
  if (setting === null || stage === undefined || job.on >= setting.on) return false;
  return stage === setting.stage || isLater(spine, stage, setting.stage);
}

function settingRow(setting: StageSetting): readonly TimelineRow[] {
  const name = stageName(setting.stage);
  return name === null ? [] : [{ label: name.label, on: setting.on, about: false }];
}

interface TimelineInput extends PlantingStart {
  readonly done: readonly DoneJob[];
  readonly spine: readonly StageKey[];
  readonly standing: StageKey | null;
  readonly setting: StageSetting | null;
  readonly stagesAhead: readonly StageKey[];
  readonly readyAbout: CalendarDay | null;
  readonly ended: boolean;
}

export function plantTimeline(input: TimelineInput): Timeline {
  const sowings = input.done.filter((job) => SOWINGS.includes(job.family)).map((job) => job.on);
  const sownOn = sowings.length > 0 ? sowings.reduce((a, b) => (a < b ? a : b)) : input.startedOn;
  const sown = sownRow(input, sownOn);
  const passed = (stage: StageKey | undefined): boolean =>
    stage === undefined || input.standing === null || !isLater(input.spine, stage, input.standing);
  const set: readonly TimelineRow[] =
    input.setting === null ||
    input.setting.stage === startingStageFor(input.source) ||
    !passed(input.setting.stage)
      ? []
      : settingRow(input.setting);
  const seen = input.done.flatMap((job) => {
    const label = labelOf(job);
    return label === null ||
      !passed(SEEN_STAGE[job.templateId]) ||
      predatesSetting(input.setting, input.spine, job)
      ? []
      : [{ label, on: job.on, about: false }];
  });
  const past = byDay([...sown, ...firstOfEach([...seen, ...set])]);
  if (input.ended) return { past, ahead: [] };
  const reached = new Set(past.map((row) => row.label));
  const ahead = input.stagesAhead.flatMap((stage) => {
    const name = stageName(stage);
    if (name === null || reached.has(name.label)) return [];
    const { label } = name;
    const on = stage === READY_STAGE ? input.readyAbout : null;
    return [{ label, on, about: on !== null }];
  });
  return { past, ahead };
}
