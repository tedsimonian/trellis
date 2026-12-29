import { BREACH_WORDS } from './promise.js';
import { type BreachFound, walk, type WalkPlan, type WalkResult } from './walk.js';

const MILLISECONDS_PER_SECOND = 1000;

function tell({ breach, path, times }: BreachFound, { knownGaps }: WalkPlan): void {
  const standing = knownGaps.includes(breach) ? 'known gap' : 'BREACH';
  console.log(`\n  ${standing} ${breach} (${String(times)} times)`);
  console.log(`  ${BREACH_WORDS[breach]}. Shortest path:`);
  for (const step of path) console.log(`    ${step}`);
}

function surprisesIn({ knownGaps }: WalkPlan, { found }: WalkResult): readonly string[] {
  const known = new Set(knownGaps);
  return [
    ...[...found.keys()]
      .filter((breach) => !known.has(breach))
      .map((breach) => `found ${breach}, which is not a known gap`),
    ...knownGaps
      .filter((breach) => !found.has(breach))
      .map((breach) => `did not find ${breach}: if it is fixed, take it out of the known gaps`),
  ];
}

/**
 * Walks one plan and prints what it found.
 *
 * @returns where the breaches found differ from the plan's known gaps, empty when they match
 */
export function walkAndTell(plan: WalkPlan): readonly string[] {
  const startedAt = performance.now();
  const result = walk(plan);
  const seconds = Math.round((performance.now() - startedAt) / MILLISECONDS_PER_SECOND);
  const { states, pages, found } = result;
  console.log(
    `\n${plan.name}: ${String(pages)} pages over ${String(states)} states in ${String(seconds)}s`,
  );
  for (const breach of found.values()) tell(breach, plan);
  return surprisesIn(plan, result).map((surprise) => `${plan.name} ${surprise}`);
}
