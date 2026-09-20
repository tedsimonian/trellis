import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

import ts from 'typescript';

const SEARCHED = ['apps', 'packages'];

const NOT_SOURCE = new Set(['node_modules', 'dist', '.expo']);

const ENDINGS = ['.ts', '.tsx', '/index.ts', '/index.tsx'];

const NOTHING: readonly string[] = [];

const APP = 'apps/app/src';

const SHARED = new Set([
  'model',
  'ui',
  'layout',
  'device',
  'backend',
  'analytics',
  'store',
  'account',
  'crash',
  'generated',
]);

const COMPOSES = new Set(['screens']);

const LEAVES = [
  'model',
  'ui',
  'layout',
  'device',
  'backend',
  'crash',
  'analytics',
  'store',
  'generated',
];

export interface Wrong {
  readonly file: string;
  readonly specifier: string;
}

export interface Reach {
  readonly file: string;
  readonly to: string;
}

export interface BothWays {
  readonly one: string;
  readonly other: string;
  readonly reaches: readonly Reach[];
}

export interface Reading {
  readonly cycles: readonly (readonly string[])[];
  readonly unresolved: readonly Wrong[];
  readonly reaching: readonly Reach[];
  readonly bothWays: readonly BothWays[];
  readonly intoShell: readonly Reach[];
  readonly features: readonly string[];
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

function isFeature(part: string | null): part is string {
  return part !== null && !SHARED.has(part) && !COMPOSES.has(part);
}

function isShell(named: string): boolean {
  return named.startsWith(`${APP}/`) && partOf(named) === null;
}

type Between = ReadonlyMap<string, readonly Reach[]>;

const NO_REACHES: readonly Reach[] = [];

function endsOf(key: string): [string, string] {
  const [here = '', there = ''] = key.split('>');
  return [here, there];
}

function crosses(reach: Reach): boolean {
  const [here, there] = [partOf(reach.file), partOf(reach.to)];
  return here !== null && there !== null && here !== there;
}

function reachesIn(edges: ReadonlyMap<string, readonly string[]>, named: Name): Reach[] {
  return [...edges].flatMap(([from, onwards]) =>
    onwards.map((to) => ({ file: named(from), to: named(to) })),
  );
}

function intoShellIn(reaches: readonly Reach[]): Reach[] {
  return reaches.filter((reach) => partOf(reach.file) !== null && isShell(reach.to));
}

function crossingsIn(reaches: readonly Reach[]): Between {
  const between = new Map<string, readonly Reach[]>();
  for (const reach of reaches.filter(crosses)) {
    const key = `${String(partOf(reach.file))}>${String(partOf(reach.to))}`;
    between.set(key, [...(between.get(key) ?? NO_REACHES), reach]);
  }
  return between;
}

function reachingIn(between: Between): Reach[] {
  return [...between]
    .filter(([key]) => LEAVES.includes(endsOf(key)[0]) && isFeature(endsOf(key)[1]))
    .flatMap(([, reaches]) => reaches);
}

function isPair(key: string, between: Between): boolean {
  const [one, other] = endsOf(key);
  return isFeature(one) && isFeature(other) && between.has(`${other}>${one}`);
}

function pairedIn(between: Between): BothWays[] {
  const reaches = (key: string): readonly Reach[] => between.get(key) ?? NO_REACHES;
  const found = new Map<string, BothWays>();
  for (const key of [...between.keys()].filter((one) => isPair(one, between))) {
    const [one, other] = endsOf(key);
    const pair = [one, other].sort().join('>');
    found.set(pair, { one, other, reaches: [...reaches(key), ...reaches(`${other}>${one}`)] });
  }
  return [...found.values()];
}

function directoriesIn(edges: ReadonlyMap<string, readonly string[]>, named: Name): Set<string> {
  const parts = [...edges.keys()].map((file) => partOf(named(file)));
  return new Set(parts.filter((part): part is string => part !== null));
}

function shellIn(edges: ReadonlyMap<string, readonly string[]>, named: Name): string[] {
  return [...edges.keys()].map(named).filter(isShell).sort();
}

function missingFrom(directories: ReadonlySet<string>): string[] {
  const named = new Set([...SHARED, ...COMPOSES, ...LEAVES]);
  return [...named].filter((name) => !directories.has(name)).sort();
}

function isFile(path: string): boolean {
  return existsSync(path) && statSync(path).isFile();
}

function fileAt(path: string): string | null {
  if (isFile(path)) return path;
  // NodeNext writes a `.js` specifier for a file that is `.ts` on disk, so the ending on the
  // page is never the ending in the directory.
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
  unresolved: Wrong[],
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
  const unresolved: Wrong[] = [];
  const edges = new Map(
    files.map((file) => [
      file,
      edgesFrom(file, packages, unresolved).filter((to) => inRepo.has(to)),
    ]),
  );
  const named = (path: string): string => relative(root, path);
  const reaches = reachesIn(edges, named);
  const between = crossingsIn(reaches);
  const directories = directoriesIn(edges, named);
  return {
    reaching: reachingIn(between),
    bothWays: pairedIn(between),
    intoShell: intoShellIn(reaches),
    features: [...directories].filter(isFeature).sort(),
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
