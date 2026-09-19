import type { Dirent } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';

const SOURCE_FILE = /\.(?:tsx?|mts|cts|jsx?|mjs|cjs)$/;

const WORKSPACE_SPECIFIER = /(?:from|import|require)\s*\(?\s*['"](@trellis\/[^'"]+)['"]/g;

export interface WorkspacePackage {
  readonly name: string;
  readonly group: string;
  readonly directory: string;
  readonly declared: readonly string[];
  readonly imported: readonly string[];
}

interface PackageManifest {
  readonly name?: string;
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly devDependencies?: Readonly<Record<string, string>>;
  readonly peerDependencies?: Readonly<Record<string, string>>;
}

function workspaceNames(manifest: PackageManifest): readonly string[] {
  const all = {
    ...manifest.dependencies,
    ...manifest.devDependencies,
    ...manifest.peerDependencies,
  };
  return Object.keys(all)
    .filter((name) => name.startsWith('@trellis/'))
    .sort();
}

function walkable(entry: Dirent): boolean {
  return entry.name !== 'node_modules' && !entry.name.startsWith('.');
}

async function sourceFiles(directory: string): Promise<readonly string[]> {
  const entries = (await readdir(directory, { withFileTypes: true })).filter(walkable);
  const nested = await Promise.all(
    entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => sourceFiles(path.join(directory, entry.name))),
  );
  const here = entries
    .filter((entry) => entry.isFile() && SOURCE_FILE.test(entry.name))
    .map((entry) => path.join(directory, entry.name));
  return [...here, ...nested.flat()];
}

function workspaceImports(source: string): readonly string[] {
  return [...source.matchAll(WORKSPACE_SPECIFIER)].map((match) =>
    (match[1] ?? '').split('/').slice(0, 2).join('/'),
  );
}

async function importedNames(directory: string, self: string): Promise<readonly string[]> {
  const names = new Set<string>();
  for (const file of await sourceFiles(directory)) {
    for (const name of workspaceImports(await readFile(file, 'utf8'))) names.add(name);
  }
  names.delete(self);
  return [...names].sort();
}

async function readManifest(file: string): Promise<PackageManifest | null> {
  try {
    return JSON.parse(await readFile(file, 'utf8')) as PackageManifest;
  } catch {
    return null;
  }
}

async function directories(group: string): Promise<readonly string[]> {
  const entries = await readdir(path.join(REPO_ROOT, group));
  return entries.sort().map((entry) => path.posix.join(group, entry));
}

async function readPackage(directory: string): Promise<WorkspacePackage | null> {
  const absolute = path.join(REPO_ROOT, directory);
  const manifest = await readManifest(path.join(absolute, 'package.json'));
  if (manifest?.name === undefined) return null;
  return {
    name: manifest.name,
    group: path.dirname(directory),
    directory,
    declared: workspaceNames(manifest),
    imported: await importedNames(absolute, manifest.name),
  };
}

export async function readWorkspace(
  groups: readonly string[],
): Promise<readonly WorkspacePackage[]> {
  const found = (await Promise.all(groups.map(directories))).flat();
  const packages = await Promise.all(found.map(readPackage));
  return packages.filter((pkg) => pkg !== null);
}
