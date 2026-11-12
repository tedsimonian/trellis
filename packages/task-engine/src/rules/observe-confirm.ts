import { type CropRecord } from '@trellis/crop-schema/pure';
import {
  addDays,
  lastUsableDate,
  parseIsoDate,
  type Planting,
  type StageKey,
  type Task,
  type Urgency,
} from '@trellis/domain';
import { type ConfirmationRequest, confirmationsDue } from '../confirm.js';
import { type GenerationContext, passDay, type ResolvedPlanting } from '../context.js';
import {
  ASSUMPTION_TEMPLATE_BY_STAGE,
  OBSERVATION_TEMPLATE_BY_STAGE,
  type ObservationRequest,
  observationsDue,
} from '../observe.js';
import { isUnderCover, standingOn } from '../stage.js';
import { windowFor } from '../window-band.js';
import { type Builder, containerLabel, push } from './builder.js';

const OBSERVATION_URGENCY: Urgency = 3;

const ASSUMPTION_NOTICE_DAYS = 7;

const SEEDLING_TRAY = 'your tray';

export function ruleConfirm(builder: Builder, over: ReadonlyMap<string, Date>): void {
  const { context } = builder;
  for (const request of confirmationsDue(context)) {
    if (request.missed.planting_id !== null && over.has(request.missed.planting_id)) continue;
    pushConfirmation(builder, request);
  }
}

function plantingAndCrop(
  context: GenerationContext,
  plantingId: string | null,
): { planting: Planting; crop: CropRecord } | null {
  const planting = context.space.plantings.find((row) => row.id === plantingId);
  const crop = planting === undefined ? undefined : context.crops.get(planting.crop_slug);
  return planting === undefined || crop === undefined ? null : { planting, crop };
}

function pushConfirmation(builder: Builder, request: ConfirmationRequest): void {
  const { context } = builder;
  const { missed, job } = request;
  const found = plantingAndCrop(context, missed.planting_id);
  if (found === null) return;
  const { planting, crop } = found;

  const bounds = windowFor('observe.confirm', passDay(context), request.windowDays);

  push(
    builder,
    {
      planting_id: planting.id,
      subject_task_id: missed.id,
      family: 'observe.confirm',
      rule_id: 'observe.confirm.missed_job',
      template_id: 'observe.confirm.missed_job',
      slot_values: {
        job,
        plant_name: crop.common_name.toLowerCase(),
        container_label: containerLabel(context, planting.container_id),
        closed_on: lastUsableDate(missed),
      },
      weather_dependent: false,
      window_start: bounds.start,
      window_end: bounds.end,
      justification: {
        crop_fields: [],
        crop_version: missed.crop_version ?? 0,
        weather_rows: [],
        observations: [],
        precondition: `nothing has been said about the ${missed.template_id} job whose window closed on ${lastUsableDate(missed)}`,
      },
    },
    `:${missed.id}`,
  );
}

export function ruleObserveStage(builder: Builder, items: readonly ResolvedPlanting[]): void {
  const pass = observationsDue(builder.context, items, builder.candidates);
  for (const skipped of pass.held) {
    builder.held.push({
      family: 'observe.confirm',
      crop_slug: skipped.planting.crop_slug,
      planting_id: skipped.planting.id,
      reason: skipped.reason,
      note: null,
      said: null,
      about_day: null,
    });
  }
  const first = pass.due[0];
  if (first !== undefined) pushObservation(builder, first);
}

function cardsFor(
  context: GenerationContext,
  plantingId: string,
  templateId: string,
): readonly Task[] {
  return [...context.openTasks, ...context.recentlyReleased].filter(
    (task) => task.planting_id === plantingId && task.template_id === templateId,
  );
}

function lookWentUnseen(
  context: GenerationContext,
  plantingId: string,
  stageKey: StageKey,
): boolean {
  const lookId = OBSERVATION_TEMPLATE_BY_STAGE[stageKey];
  if (lookId === undefined) return false;
  const looks = cardsFor(context, plantingId, lookId);
  return (
    looks.length > 0 &&
    looks.every((look) => !context.answered.has(look.id) || context.notYet?.has(look.id) === true)
  );
}

export function ruleAssumedStage(builder: Builder, items: readonly ResolvedPlanting[]): void {
  const { context } = builder;
  for (const { planting, crop } of items) {
    const standing = standingOn(crop, planting, context.today);
    const templateId = ASSUMPTION_TEMPLATE_BY_STAGE[standing.stageKey];
    if (templateId === undefined) continue;
    const noticeEnds = addDays(parseIsoDate(standing.enteredOn), ASSUMPTION_NOTICE_DAYS);
    if (passDay(context) >= noticeEnds) continue;
    if (!lookWentUnseen(context, planting.id, standing.stageKey)) continue;
    if (cardsFor(context, planting.id, templateId).length > 0) continue;
    push(
      builder,
      {
        planting_id: planting.id,
        family: 'observe.confirm',
        rule_id: templateId,
        template_id: templateId,
        slot_values: {
          plant_name: crop.common_name.toLowerCase(),
          container_label: containerLabel(context, planting.container_id),
        },
        weather_dependent: false,
        window_start: passDay(context),
        window_end: noticeEnds,
        justification: {
          crop_fields: [],
          crop_version: crop.version,
          weather_rows: [],
          observations: [],
          precondition: `nobody has said whether the ${crop.slug} reached ${standing.stageKey}, and its longest typical stay is over`,
        },
      },
      '.assumed',
    );
  }
}

function stillInTheTray({ crop, planting }: ObservationRequest): boolean {
  return isUnderCover(crop, planting);
}

function pushObservation(builder: Builder, request: ObservationRequest): void {
  const { context } = builder;
  const { planting, crop } = request;
  const bounds = windowFor('observe.confirm', passDay(context), request.windowDays);

  push(
    builder,
    {
      planting_id: planting.id,
      family: 'observe.confirm',
      urgency: OBSERVATION_URGENCY,
      rule_id: request.templateId,
      template_id: request.templateId,
      slot_values: {
        plant_name: crop.common_name.toLowerCase(),
        container_label: stillInTheTray(request)
          ? SEEDLING_TRAY
          : containerLabel(context, planting.container_id),
        observation: request.prompt,
      },
      weather_dependent: false,
      window_start: bounds.start,
      window_end: bounds.end,
      justification: {
        crop_fields: [],
        crop_version: crop.version,
        weather_rows: [],
        observations: [],
        precondition: `the ${crop.slug} is still standing on ${request.standingOnStage}`,
      },
    },
    '.stage',
  );
}
