import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';

const ROUTE_FILE = 'native/shared/src/commonMain/kotlin/app/trellis/Route.kt';

const ROUTE_CONST = /const val ROUTE_\w+ = "([^"]+)"/g;

/** Lists the journal route ids declared in Route.kt. */
export async function journalRouteIds(): Promise<readonly string[]> {
  const source = await readFile(path.join(REPO_ROOT, ROUTE_FILE), 'utf8');
  return [...source.matchAll(ROUTE_CONST)].map((match) => match[1] ?? '').filter((id) => id !== '');
}

/** Writes the journal routes the charts stand for, so a missing native route fails the check. */
export function journalRouteSection(routeIds: readonly string[]): readonly string[] {
  return [
    '',
    '## Journal routes',
    '',
    `These ids come from \`${ROUTE_FILE}\`. FEATURE-MAP.md shows how a gardener reaches each one. \`pnpm statechart:check\` fails when a route here is missing from this file.`,
    '',
    ...routeIds.map((id) => `- \`${id}\``),
  ];
}

/** Lists journal routes that STATECHART.md does not name. */
export function missingRouteFaults(
  document: string,
  routeIds: readonly string[],
): readonly string[] {
  return routeIds
    .filter((id) => !document.includes(`\`${id}\``))
    .map((id) => `STATECHART.md has no journal route \`${id}\`.`);
}
