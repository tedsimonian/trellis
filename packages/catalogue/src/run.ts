import { adviceFor } from './advice.js';
import { catalogueSetProblems } from './lint.js';
import { loadCatalogue, type CatalogueLoadFailure } from './load.js';
import type { PlantRecord } from './schema.js';

const SUCCESS = 0;
const FAILURE = 1;

function reportLoadFailures(failures: readonly CatalogueLoadFailure[]): void {
  for (const failure of failures) {
    console.error(`${failure.file}:`);
    console.error(failure.problem.replace(/^/gm, '  '));
    console.error('');
  }
}

function reportSetProblems(problems: readonly string[]): void {
  for (const problem of problems) {
    console.error(problem);
  }
}

function advisedCount(records: readonly PlantRecord[]): number {
  return records.filter((record) => !adviceFor(record).advice_withheld).length;
}

function reportCounts(records: readonly PlantRecord[]): void {
  console.log(
    `Loaded ${String(records.length)} catalogue records. ${String(advisedCount(records))} have sourced advice.`,
  );
}

function exitStatus(status: { readonly loadFailed: boolean; readonly setFailed: boolean }): number {
  if (status.loadFailed || status.setFailed) return FAILURE;
  return SUCCESS;
}

export async function run(): Promise<number> {
  const { records, failures } = await loadCatalogue();
  reportLoadFailures(failures);
  const setProblems = catalogueSetProblems(records);
  reportSetProblems(setProblems);
  reportCounts(records);
  return exitStatus({
    loadFailed: failures.length > 0,
    setFailed: setProblems.length > 0,
  });
}
