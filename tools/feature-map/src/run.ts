import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';

import { FEATURE_MAP_PATH, parsedMap, type FeatureMap } from './map.js';
import { proofFault, type ProofSources } from './proofs.js';
import {
  adminViewsIn,
  apiRoutesIn,
  journalRoutesIn,
  ROUTE_SOURCES,
  type NamedRoute,
} from './routes.js';

function trackedFiles(): readonly string[] {
  const listed = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: Number.POSITIVE_INFINITY,
  });
  return listed.split('\n').filter((file) => file !== '');
}

async function read(file: string): Promise<string> {
  return readFile(path.join(REPO_ROOT, file), 'utf8');
}

async function declaredRoutes(): Promise<readonly NamedRoute[]> {
  const [journal, handler, signed, admin] = await Promise.all([
    read(ROUTE_SOURCES.journal),
    read(ROUTE_SOURCES.apiHandler),
    read(ROUTE_SOURCES.apiSigned),
    read(ROUTE_SOURCES.adminNav),
  ]);
  return [...journalRoutesIn(journal), ...apiRoutesIn(handler, signed), ...adminViewsIn(admin)];
}

async function scriptNames(): Promise<ReadonlySet<string>> {
  const manifest = JSON.parse(await read('package.json')) as { scripts?: Record<string, string> };
  return new Set(Object.keys(manifest.scripts ?? {}));
}

function namingFaults(
  map: FeatureMap,
  routes: readonly NamedRoute[],
  tracked: readonly string[],
): readonly string[] {
  const ids = new Set(map.nodes.map((node) => node.id));
  const journalBoxes = new Set(
    routes
      .filter((route) => !route.box.startsWith('api_') && !route.box.startsWith('admin_'))
      .map((route) => route.box),
  );
  return [
    ...routes
      .filter((route) => !ids.has(route.box))
      .map((route) => `The route ${route.id} has no box ${route.box}.`),
    ...[...journalBoxes]
      .filter((box) => !map.screens.has(box))
      .map((box) => `The journal route box ${box} has no click line.`),
    ...[...map.screens]
      .filter(([id, file]) => !tracked.includes(file) || !ids.has(id))
      .map(
        ([id, file]) => `The click line for ${id} names ${file}, and one of them does not exist.`,
      ),
    ...map.nodes
      .filter((node) => node.proofs === null)
      .map((node) => `The box ${node.id} says neither ✓ nor ✗ unproven.`),
    ...map.nodes
      .filter((node) => (node.proofs?.length === 0) !== node.markedUnproven)
      .map((node) => `The box ${node.id} must end in :::unproven exactly when it says ✗ unproven.`),
  ];
}

async function proofFaults(map: FeatureMap, sources: ProofSources): Promise<readonly string[]> {
  const checks = map.nodes.flatMap((node) =>
    (node.proofs ?? []).map(async (proof) => {
      const fault = await proofFault(proof, sources);
      return fault === null ? null : `The box ${node.id} names ${proof}: ${fault}`;
    }),
  );
  return (await Promise.all(checks)).filter((fault) => fault !== null);
}

export async function run(): Promise<number> {
  const tracked = trackedFiles();
  const map = parsedMap(await read(FEATURE_MAP_PATH));
  const sources = { tracked, scripts: await scriptNames(), read };
  const faults = [
    ...namingFaults(map, await declaredRoutes(), tracked),
    ...(await proofFaults(map, sources)),
  ];
  if (faults.length === 0) {
    console.log(
      `${FEATURE_MAP_PATH} names every journal route, product API route and admin view, and every proof it names exists.`,
    );
    return 0;
  }
  console.error(
    `${FEATURE_MAP_PATH} no longer matches the journal, the product API or the admin dashboard:\n`,
  );
  for (const fault of faults) console.error(`  ${fault}`);
  console.error(
    `\nAdd the feature to ${FEATURE_MAP_PATH}, with how a gardener or a staff member reaches it and its proof.`,
  );
  return 1;
}
