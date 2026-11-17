import { type TaskTemplate } from './task-template.js';

export const WEATHER_CLAUSE = '{connective_weather_clause}';

export function weatherClauseOr(
  fallback: string,
): Pick<TaskTemplate, 'clause_slots' | 'fallback_clauses'> {
  return {
    clause_slots: ['connective_weather_clause'],
    fallback_clauses: { connective_weather_clause: fallback },
  };
}
