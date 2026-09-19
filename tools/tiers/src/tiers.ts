import type { GeneratedArtefact } from '@trellis/artefacts';

import type { WorkspacePackage } from './workspace.js';

export const TIER_MAP_PATH = 'TIERS.md';

const HEADER = `<!-- GENERATED FILE. DO NOT EDIT. -->
<!-- Source of truth: the @trellis/* dependencies of every apps/* and packages/* package.json. -->
<!-- Regenerate with: pnpm generate -->

# Package tiers

Every package sits one tier above the highest tier it depends on, so a package can only
depend on a tier below its own. The tier is counted from the dependencies, never typed in
here, and \`pnpm generate:check\` fails when this file and the dependencies disagree. A
package that moves tier shows up as a diff in this file, which is where that move is
accepted or rejected.

Nothing may depend on an app, so the two apps are the top of the graph and cannot see each
other.
`;

export interface Layering {
  readonly tiers: ReadonlyMap<string, number>;
  readonly cycle: readonly string[] | null;
}

export function layer(
  names: readonly string[],
  edgesOf: (name: string) => readonly string[],
): Layering {
  const tiers = new Map<string, number>();
  const open: string[] = [];
  let cycle: readonly string[] | null = null;

  const remember = (name: string): number => {
    cycle ??= [...open.slice(open.indexOf(name)), name];
    return 0;
  };

  const count = (name: string): number => {
    open.push(name);
    const tier = edgesOf(name).reduce((highest, edge) => Math.max(highest, tierOf(edge) + 1), 0);
    open.pop();
    tiers.set(name, tier);
    return tier;
  };

  const tierOf = (name: string): number => {
    const settled = tiers.get(name);
    if (settled !== undefined) return settled;
    return open.includes(name) ? remember(name) : count(name);
  };

  for (const name of names) tierOf(name);
  return { tiers, cycle };
}

function undeclaredFaults(pkg: WorkspacePackage): readonly string[] {
  return pkg.imported
    .filter((name) => !pkg.declared.includes(name))
    .map(
      (name) =>
        `${pkg.directory} imports ${name} without declaring it, so its real tier is higher than its package.json says.`,
    );
}

function unimportedFaults(pkg: WorkspacePackage): readonly string[] {
  return pkg.declared
    .filter((name) => !pkg.imported.includes(name))
    .map(
      (name) =>
        `${pkg.directory} declares ${name} and imports nothing from it, so it claims an edge the code does not have.`,
    );
}

export function declarationFaults(packages: readonly WorkspacePackage[]): readonly string[] {
  return packages.flatMap((pkg) => [...undeclaredFaults(pkg), ...unimportedFaults(pkg)]);
}

export function appFaults(packages: readonly WorkspacePackage[]): readonly string[] {
  const apps = new Set(packages.filter((pkg) => pkg.group === 'apps').map((pkg) => pkg.name));
  return packages.flatMap((pkg) =>
    [...new Set([...pkg.declared, ...pkg.imported])]
      .filter((name) => apps.has(name))
      .map((name) => `${pkg.directory} depends on ${name}.`),
  );
}

const WRITTEN_TIER = /^## L(\d+)$|^- `(@trellis\/[^`]+)`/gm;

function writtenTiers(contents: string): ReadonlyMap<string, number> {
  const written = new Map<string, number>();
  let tier = 0;
  for (const [, heading, name] of contents.matchAll(WRITTEN_TIER)) {
    if (heading !== undefined) tier = Number(heading);
    else if (name !== undefined) written.set(name, tier);
  }
  return written;
}

export function movements(
  packages: readonly WorkspacePackage[],
  layering: Layering,
  contents: string,
): readonly string[] {
  const written = writtenTiers(contents);
  const moved = packages.flatMap((pkg) => {
    const now = layering.tiers.get(pkg.name) ?? 0;
    const before = written.get(pkg.name);
    if (before === now) return [];
    return [
      before === undefined
        ? `  ${pkg.name} is new, at L${String(now)}.`
        : `  ${pkg.name} moves from L${String(before)} to L${String(now)}.`,
    ];
  });
  const gone = [...written.keys()]
    .filter((name) => !packages.some((pkg) => pkg.name === name))
    .map((name) => `  ${name} is gone.`);
  return ['', ...moved, ...gone];
}

function line(pkg: WorkspacePackage): string {
  const edges = pkg.declared.map((name) => `\`${name}\``).join(', ');
  const below = edges === '' ? '' : ` → ${edges}`;
  return `- \`${pkg.name}\` (${pkg.directory})${below}`;
}

function section(tier: number, packages: readonly WorkspacePackage[]): string {
  return [`## L${String(tier)}\n`, ...packages.map(line), ''].join('\n');
}

export function tierMap(
  packages: readonly WorkspacePackage[],
  layering: Layering,
): GeneratedArtefact {
  const tierOf = (pkg: WorkspacePackage): number => layering.tiers.get(pkg.name) ?? 0;
  const tiers = [...new Set(packages.map(tierOf))].sort((a, b) => a - b);
  const sections = tiers.map((tier) =>
    section(
      tier,
      packages.filter((pkg) => tierOf(pkg) === tier),
    ),
  );
  return { path: TIER_MAP_PATH, contents: [HEADER, ...sections].join('\n') };
}
