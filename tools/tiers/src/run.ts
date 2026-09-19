import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { runArtefactCommand, type ArtefactCommand } from '@trellis/artefacts';
import { REPO_ROOT } from '@trellis/config';

import {
  appFaults,
  declarationFaults,
  layer,
  movements,
  tierMap,
  TIER_MAP_PATH,
  type Layering,
} from './tiers.js';
import { readWorkspace, type WorkspacePackage } from './workspace.js';

const GROUPS = ['apps', 'packages', 'tools'];

const TIERED_GROUPS = ['apps', 'packages'];

const COMMAND: ArtefactCommand = {
  writeWord: 'generate',
  usage: 'usage: tiers <generate|check>',
  agrees: () => 'TIERS.md matches the dependencies it is counted from.',
  stale: 'TIERS.md no longer matches the dependencies it is counted from:',
  regenerate: 'pnpm generate',
};

function layering(packages: readonly WorkspacePackage[]): Layering {
  const names = new Set(packages.map((pkg) => pkg.name));
  const edges = new Map(
    packages.map((pkg) => [pkg.name, pkg.declared.filter((name) => names.has(name))]),
  );
  return layer([...names], (name) => edges.get(name) ?? []);
}

function reportCycle(cycle: readonly string[]): void {
  console.error('The workspace has a dependency cycle, so its packages do not sit in tiers:\n');
  console.error(`  ${cycle.join(' → ')}`);
  console.error(
    '\nA package may only depend on a tier below its own. Break the cycle by moving what both ' +
      'packages need into a package below them both.',
  );
}

function report(heading: string, found: readonly string[], advice: string): void {
  console.error(`${heading}\n`);
  for (const fault of found) console.error(`  ${fault}`);
  console.error(`\n${advice}`);
}

async function written(): Promise<string> {
  try {
    return await readFile(path.join(REPO_ROOT, TIER_MAP_PATH), 'utf8');
  } catch {
    return '';
  }
}

export async function run(argv: readonly string[]): Promise<number> {
  const packages = await readWorkspace(GROUPS);

  const declarations = declarationFaults(packages);
  if (declarations.length > 0) {
    report(
      'The dependencies a package declares are not the ones its code has:',
      declarations,
      'The tier of a package is counted from what its package.json declares, so a declaration ' +
        'that does not match the imports counts the wrong tier. Declare what you import and ' +
        'drop what you do not.',
    );
    return 1;
  }

  const apps = appFaults(packages);
  if (apps.length > 0) {
    report(
      'An app is the top of the graph and nothing may depend on one:',
      apps,
      'Move what the two of them need into a package below them both. This is what keeps the ' +
        'app and the engine from seeing each other.',
    );
    return 1;
  }

  const derived = layering(packages);
  if (derived.cycle !== null) {
    reportCycle(derived.cycle);
    return 1;
  }

  const tiered = packages.filter((pkg) => TIERED_GROUPS.includes(pkg.group));

  return runArtefactCommand(argv, COMMAND, () =>
    Promise.resolve({
      artefacts: [tierMap(tiered, derived)],
      explain: async () => movements(tiered, derived, await written()),
      summary: `${String(tiered.length)} packages in ${String(new Set(tiered.map((pkg) => derived.tiers.get(pkg.name))).size)} tiers.`,
    }),
  );
}
