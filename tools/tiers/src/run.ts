import { appFaults, declarationFaults, layer, type Layering } from './tiers.js';
import { readWorkspace, type WorkspacePackage } from './workspace.js';

const GROUPS = ['apps', 'packages', 'tools'];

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

export async function run(): Promise<number> {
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

  console.log(
    `${String(packages.length)} packages declare what they import, and none sits in a cycle.`,
  );
  return 0;
}
