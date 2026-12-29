import {
  dateOrderOf,
  defaultUnitPreferences,
  parseIsoDate,
  type CalendarDay,
  type Task,
  type TaskCandidate,
  temperatureUnitSchema,
  type UnitPreferences,
  unitSystemSchema,
} from '@trellis/domain';
import { synthesise, templateIdOf } from '@trellis/task-engine';

import { actionNameFor } from './action-name.js';
import type { StoredGarden, StoredPlanting } from './stored-garden.js';

export interface PageTask {
  readonly job_key: string;
  readonly asking: number;
  readonly plant_id: string | null;
  readonly catalogue_version: string | null;
  readonly wording: string;
  readonly action_name: string;
  readonly card_body: string;
  readonly instructions: string;
  readonly success_criterion: string;
  readonly candidate: TaskCandidate;
  readonly withdrawn_reason: string | null;
}

export interface Reader {
  readonly units: UnitPreferences;
  readonly locale: string;
}

const LANGUAGE_WRITTEN = 'en';

/** Reads the units and date order a gardener is written to in: their own choice, else their country's. */
export function readerOf(
  garden: Pick<StoredGarden, 'length_unit' | 'temperature_unit'>,
  country: string,
): Reader {
  const usual = defaultUnitPreferences(country);
  const length = unitSystemSchema.safeParse(garden.length_unit);
  const temperature = temperatureUnitSchema.safeParse(garden.temperature_unit);
  return {
    units: {
      length: length.success ? length.data : usual.length,
      temperature: temperature.success ? temperature.data : usual.temperature,
    },
    locale: `${LANGUAGE_WRITTEN}-${country.toUpperCase()}`,
  };
}

export function writtenFor(reader: Reader, candidate: TaskCandidate, on: CalendarDay): Task {
  const dateOrder = dateOrderOf(reader.locale);
  return synthesise(candidate, parseIsoDate(on), { units: reader.units, dateOrder });
}

export interface TaskToWrite {
  readonly key: string;
  readonly asking: number;
  readonly candidate: TaskCandidate;
  readonly task: Task;
  readonly planting: StoredPlanting | undefined;
  readonly withdrawnReason: string | null;
}

function plantNamedIn(
  planting: StoredPlanting | undefined,
): Pick<PageTask, 'plant_id' | 'catalogue_version'> {
  if (planting === undefined) return { plant_id: null, catalogue_version: null };
  return { plant_id: planting.plant_id, catalogue_version: planting.catalogue_version };
}

export function pageTaskFrom(row: TaskToWrite): PageTask {
  const { key, asking, candidate, task, planting, withdrawnReason } = row;
  return {
    job_key: key,
    asking,
    ...plantNamedIn(planting),
    wording: task.headline,
    action_name: actionNameFor(templateIdOf(task)),
    card_body: task.card_body,
    instructions: task.instructions,
    success_criterion: task.success_criterion,
    candidate,
    withdrawn_reason: withdrawnReason,
  };
}
