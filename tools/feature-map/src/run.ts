import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';

import { FEATURE_MAP_PATH, parsedMap, type FeatureMap } from './map.js';
import { proofFault, type ProofSources } from './proofs.js';
import { routesIn } from './routes.js';

const SCREEN_FILE = /^apps\/app\/src\/screens\/.+-screen\.tsx$/;

const APP_SOURCE = /^apps\/app\/src\/.+\.tsx$/;

const ROUTE_HINT = '.Screen';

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

async function appRoutes(tracked: readonly string[]): Promise<readonly string[]> {
  const routes: string[] = [];
  for (const file of tracked.filter((name) => APP_SOURCE.test(name))) {
    const source = await read(file);
    if (source.includes(ROUTE_HINT)) routes.push(...routesIn(file, source));
  }
  return [...new Set(routes)];
}

async function scriptNames(): Promise<ReadonlySet<string>> {
  const manifest = JSON.parse(await read('package.json')) as { scripts?: Record<string, string> };
  return new Set(Object.keys(manifest.scripts ?? {}));
}

function namingFaults(
  map: FeatureMap,
  routes: readonly string[],
  tracked: readonly string[],
): readonly string[] {
  const ids = new Set(map.nodes.map((node) => node.id));
  return [
    ...routes.filter((route) => !ids.has(route)).map((route) => `The route ${route} has no box.`),
    ...tracked
      .filter((file) => SCREEN_FILE.test(file) && !map.screens.has(file))
      .map((file) => `The screen ${file} has no click line.`),
    ...[...map.screens]
      .filter(([file, id]) => !tracked.includes(file) || !ids.has(id))
      .map(
        ([file, id]) => `The click line for ${id} names ${file}, and one of them does not exist.`,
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
    ...namingFaults(map, await appRoutes(tracked), tracked),
    ...(await proofFaults(map, sources)),
  ];
  if (faults.length === 0) {
    console.log(
      `${FEATURE_MAP_PATH} names every route and screen, and every proof it names exists.`,
    );
    return 0;
  }
  console.error(`${FEATURE_MAP_PATH} no longer matches the app:\n`);
  for (const fault of faults) console.error(`  ${fault}`);
  console.error(
    `\nAdd the feature to ${FEATURE_MAP_PATH}, with how a gardener reaches it and its proof.`,
  );
  return 1;
}
