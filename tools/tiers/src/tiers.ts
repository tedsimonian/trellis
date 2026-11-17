import type { WorkspacePackage } from './workspace.js';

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
