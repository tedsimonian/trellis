import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

import ts from 'typescript';

const SEARCHED = ['apps', 'packages'];

const NOT_SOURCE = new Set(['node_modules', 'dist', '.expo']);

const ENDINGS = ['.ts', '.tsx', '/index.ts', '/index.tsx'];

const NOTHING: readonly string[] = [];

const APP = 'apps/app/src';

const LAYER_ORDER: readonly (readonly string[])[] = [
  ['model', 'layout'],
  ['generated', 'device'],
  ['ui', 'backend', 'analytics'],
  ['crash', 'store'],
  ['account', 'entitlement', 'held'],
  ['answer-sync', 'sensors', 'notify'],
  ['day'],
  ['season'],
  ['garden'],
  ['diary', 'you'],
  ['removal'],
  ['screens'],
];

const RUNG_OF = new Map(
  LAYER_ORDER.flatMap((rung, height) => rung.map((name) => [name, height] as const)),
);

export interface UnresolvedImport {
  readonly file: string;
  readonly specifier: string;
}

export interface Reach {
  readonly file: string;
  readonly to: string;
}

export interface Reading {
  readonly cycles: readonly (readonly string[])[];
  readonly unresolved: readonly UnresolvedImport[];
  readonly againstTheOrder: readonly Reach[];
  readonly intoShell: readonly Reach[];
  readonly unplaced: readonly string[];
  readonly directories: number;
  readonly shell: readonly string[];
  readonly missing: readonly string[];
  readonly files: number;
}

type Name = (path: string) => string;

function partOf(named: string): string | null {
  if (!named.startsWith(`${APP}/`)) return null;
  const rest = named.slice(APP.length + 1);
  const cut = rest.indexOf('/');
  return cut === -1 ? null : rest.slice(0, cut);
}

function isShell(named: string): boolean {
  return named.startsWith(`${APP}/`) && partOf(named) === null;
}

function reachesIn(edges: ReadonlyMap<string, readonly string[]>, named: Name): Reach[] {
  return [...edges].flatMap(([from, onwards]) =>
    onwards.map((to) => ({ file: named(from), to: named(to) })),
  );
}

function intoShellIn(reaches: readonly Reach[]): Reach[] {
  return reaches.filter((reach) => partOf(reach.file) !== null && isShell(reach.to));
}

function rungOf(named: string): number | undefined {
  const part = partOf(named);
  return part === null ? undefined : RUNG_OF.get(part);
}

/**
 * Finds each import from one app directory into another that sits on the same rung of LAYER_ORDER
 * or a higher one. A directory imports only from rungs below its own, so the directories on one
 * rung never import each other and no loop of directories can form, however long. A directory
 * LAYER_ORDER does not name is reported as unplaced instead.
 */
function againstTheOrderIn(reaches: readonly Reach[]): Reach[] {
  return reaches.filter((reach) => {
    const [here, there] = [rungOf(reach.file), rungOf(reach.to)];
    const crosses = partOf(reach.file) !== partOf(reach.to);
    return crosses && here !== undefined && there !== undefined && there >= here;
  });
}

function directoriesIn(edges: ReadonlyMap<string, readonly string[]>, named: Name): Set<string> {
  const parts = [...edges.keys()].map((file) => partOf(named(file)));
  return new Set(parts.filter((part): part is string => part !== null));
}

function shellIn(edges: ReadonlyMap<string, readonly string[]>, named: Name): string[] {
  return [...edges.keys()].map(named).filter(isShell).sort();
}

function unplacedIn(directories: ReadonlySet<string>): string[] {
  return [...directories].filter((name) => !RUNG_OF.has(name)).sort();
}

function missingFrom(directories: ReadonlySet<string>): string[] {
  return [...RUNG_OF.keys()].filter((name) => !directories.has(name)).sort();
}

function isFile(path: string): boolean {
  return existsSync(path) && statSync(path).isFile();
}

function fileAt(path: string): string | null {
  if (isFile(path)) return path;
  const stem = path.replace(/\.[cm]?js$/, '');
  return ENDINGS.map((ending) => stem + ending).find(isFile) ?? null;
}

function isSource(name: string): boolean {
  return /\.tsx?$/.test(name) && !name.endsWith('.d.ts');
}

function sourceFilesIn(directory: string, found: string[]): string[] {
  const entries = readdirSync(directory, { withFileTypes: true });
  for (const entry of entries.filter((one) => !NOT_SOURCE.has(one.name))) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) sourceFilesIn(path, found);
    else if (isSource(entry.name)) found.push(path);
  }
  return found;
}

function entryPointsOf(directory: string): [string, string][] {
  const manifest = join(directory, 'package.json');
  if (!isFile(manifest)) return [];
  const read = JSON.parse(readFileSync(manifest, 'utf8')) as {
    readonly name?: string;
    readonly exports?: Readonly<Record<string, string>>;
  };
  const name = read.name;
  if (name === undefined) return [];
  return Object.entries(read.exports ?? {}).map(([subpath, target]) => [
    subpath === '.' ? name : `${name}${subpath.slice(1)}`,
    join(directory, target),
  ]);
}

function workspacePackages(root: string): ReadonlyMap<string, string> {
  const directories = SEARCHED.flatMap((group) =>
    readdirSync(join(root, group)).map((name) => join(root, group, name)),
  );
  return new Map(directories.flatMap(entryPointsOf));
}

function isModuleCall(node: ts.Node): node is ts.CallExpression {
  if (!ts.isCallExpression(node)) return false;
  const called = node.expression;
  return (
    called.kind === ts.SyntaxKind.ImportKeyword ||
    (ts.isIdentifier(called) && called.text === 'require')
  );
}

const SPECIFIERS: readonly ((node: ts.Node) => ts.Node | undefined)[] = [
  (node) => (ts.isImportDeclaration(node) ? node.moduleSpecifier : undefined),
  (node) => (ts.isExportDeclaration(node) ? node.moduleSpecifier : undefined),
  (node) =>
    ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)
      ? node.moduleReference.expression
      : undefined,
  (node) =>
    ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)
      ? node.argument.literal
      : undefined,
  (node) => (isModuleCall(node) ? node.arguments[0] : undefined),
];

function specifierOf(node: ts.Node): string | null {
  const named = SPECIFIERS.map((read) => read(node)).find((one) => one !== undefined);
  return named !== undefined && ts.isStringLiteral(named) ? named.text : null;
}

function specifiersIn(path: string): readonly string[] {
  const kind = path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const page = ts.createSourceFile(
    path,
    readFileSync(path, 'utf8'),
    ts.ScriptTarget.Latest,
    false,
    kind,
  );
  const found: string[] = [];
  const walk = (node: ts.Node): void => {
    const specifier = specifierOf(node);
    if (specifier !== null) found.push(specifier);
    ts.forEachChild(node, walk);
  };
  walk(page);
  return found;
}

function isOurs(specifier: string): boolean {
  return specifier.startsWith('.') || specifier.startsWith('@trellis/');
}

function targetOf(
  file: string,
  specifier: string,
  packages: ReadonlyMap<string, string>,
): string | null {
  if (specifier.startsWith('.')) return fileAt(resolve(dirname(file), specifier));
  const entryPoint = packages.get(specifier);
  return entryPoint === undefined ? null : fileAt(entryPoint);
}

function edgesFrom(
  file: string,
  packages: ReadonlyMap<string, string>,
  unresolved: UnresolvedImport[],
): string[] {
  const onwards: string[] = [];
  for (const specifier of specifiersIn(file).filter(isOurs)) {
    const target = targetOf(file, specifier, packages);
    if (target === null) unresolved.push({ file, specifier });
    else onwards.push(target);
  }
  return [...new Set(onwards)];
}

function loops(edges: ReadonlyMap<string, readonly string[]>): (readonly string[])[] {
  const open: string[] = [];
  const settled = new Set<string>();
  const found: (readonly string[])[] = [];
  const onwardsOf = (at: string): readonly string[] => edges.get(at) ?? NOTHING;
  const walk = (at: string): void => {
    open.push(at);
    for (const next of onwardsOf(at)) {
      const wayBack = open.indexOf(next);
      if (wayBack >= 0) found.push([...open.slice(wayBack), next]);
      else if (!settled.has(next)) walk(next);
    }
    open.pop();
    settled.add(at);
  };
  for (const file of edges.keys()) if (!settled.has(file)) walk(file);
  return found;
}

export function readImports(root: string): Reading {
  const files = SEARCHED.flatMap((group) => sourceFilesIn(join(root, group), []));
  const inRepo = new Set(files);
  const packages = workspacePackages(root);
  const unresolved: UnresolvedImport[] = [];
  const edges = new Map(
    files.map((file) => [
      file,
      edgesFrom(file, packages, unresolved).filter((to) => inRepo.has(to)),
    ]),
  );
  const named = (path: string): string => relative(root, path);
  const reaches = reachesIn(edges, named);
  const directories = directoriesIn(edges, named);
  return {
    againstTheOrder: againstTheOrderIn(reaches),
    intoShell: intoShellIn(reaches),
    unplaced: unplacedIn(directories),
    directories: directories.size,
    shell: shellIn(edges, named),
    missing: missingFrom(directories),
    cycles: loops(edges).map((loop) => loop.map(named)),
    unresolved: unresolved.map((wrong) => ({
      file: named(wrong.file),
      specifier: wrong.specifier,
    })),
    files: files.length,
  };
}
