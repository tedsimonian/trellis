import type { PlantRecord } from './schema.js';

export interface AdviceDecision {
  readonly plant_id: string;
  readonly listed: true;
  readonly advice_withheld: boolean;
}

/**
 * Withholds advice until the record holds a sourced start, place needs, and jobs. A listed plant
 * may omit those groups; a missing figure stays absent and is never filled in.
 */
export function adviceFor(record: PlantRecord): AdviceDecision {
  return {
    plant_id: record.id,
    listed: true,
    advice_withheld: !recordCanSupportAdvice(record),
  };
}

function recordCanSupportAdvice(record: PlantRecord): boolean {
  return record.started_as !== null && record.place_needs !== null && record.jobs !== null;
}
