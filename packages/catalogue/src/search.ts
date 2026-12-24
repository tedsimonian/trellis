import { adviceFor } from './advice.js';
import type { PlantRecord } from './schema.js';

export interface CatalogueHit {
  readonly id: string;
  readonly name: string;
  readonly advice_withheld: boolean;
}

function nameMatches(record: PlantRecord, query: string): boolean {
  if (query === '') return true;
  return record.names.en.toLowerCase().includes(query) || record.id.includes(query);
}

export function searchCatalogue(
  records: readonly PlantRecord[],
  query: string,
): readonly CatalogueHit[] {
  const needle = query.trim().toLowerCase();
  return records
    .filter((record) => nameMatches(record, needle))
    .map((record) => {
      const advice = adviceFor(record);
      return {
        id: record.id,
        name: record.names.en,
        advice_withheld: advice.advice_withheld,
      };
    });
}

export function plantIn(records: readonly PlantRecord[], plantId: string): PlantRecord | undefined {
  return records.find((record) => record.id === plantId);
}
