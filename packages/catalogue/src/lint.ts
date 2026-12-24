import type { PlantRecord } from './schema.js';

interface SeenName {
  readonly seen: Map<string, string>;
  readonly key: string;
  readonly id: string;
  readonly message: (other: string) => string;
}

function remember(claim: SeenName): string | null {
  const other = claim.seen.get(claim.key);
  if (other !== undefined) return claim.message(other);
  claim.seen.set(claim.key, claim.id);
  return null;
}

function genericProblem(record: PlantRecord): string | null {
  if (record.identity.kind === 'generic') return null;
  return `${record.id} is listed as ${record.identity.kind}, not as a generic plant.`;
}

function cultivarProblem(record: PlantRecord): string | null {
  if (record.identity.cultivar === null) return null;
  return `${record.id} names a cultivar. The catalogue lists generic plants.`;
}

function nameProblem(record: PlantRecord, byName: Map<string, string>): string | null {
  return remember({
    seen: byName,
    key: record.names.en.toLowerCase(),
    id: record.id,
    message: (other) => `${record.id} and ${other} share the English name "${record.names.en}".`,
  });
}

function speciesProblem(record: PlantRecord, bySpecies: Map<string, string>): string | null {
  const species = record.identity.species;
  if (species === null) return null;
  return remember({
    seen: bySpecies,
    key: species.toLowerCase(),
    id: record.id,
    message: (other) =>
      `${record.id} and ${other} share the species ${species}. Cultivars belong in one record.`,
  });
}

function collect(problems: string[], problem: string | null): void {
  if (problem === null) return;
  problems.push(problem);
}

/**
 * Names the catalogue-set problems a single record cannot show: a repeated English name, a
 * cultivar, or two records that claim the same species.
 */
export function catalogueSetProblems(records: readonly PlantRecord[]): readonly string[] {
  const problems: string[] = [];
  const byName = new Map<string, string>();
  const bySpecies = new Map<string, string>();

  for (const record of records) {
    collect(problems, genericProblem(record));
    collect(problems, cultivarProblem(record));
    collect(problems, nameProblem(record, byName));
    collect(problems, speciesProblem(record, bySpecies));
  }

  return problems;
}
