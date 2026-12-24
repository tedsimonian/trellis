import type { LocalAdviceLoadFailure } from './load.js';
import { loadValidatedLocalAdvicePlaces } from './validate.js';

const SUCCESS = 0;
const FAILURE = 1;

function writeFailure(failure: LocalAdviceLoadFailure): void {
  console.error(`${failure.file}:`);
  for (const line of failure.problem.split('\n')) console.error(`  ${line}`);
  console.error('');
}

function loadedLine(places: number, facts: number): string {
  const placeWord = places === 1 ? 'place' : 'places';
  const factWord = facts === 1 ? 'fact' : 'facts';
  return `Loaded ${String(places)} local advice ${placeWord} holding ${String(facts)} sourced ${factWord}.`;
}

export async function run(): Promise<number> {
  const { places, failures } = await loadValidatedLocalAdvicePlaces();
  for (const failure of failures) writeFailure(failure);
  const facts = places.reduce((count, place) => count + place.facts.length, 0);
  console.log(loadedLine(places.length, facts));
  return failures.length === 0 ? SUCCESS : FAILURE;
}
