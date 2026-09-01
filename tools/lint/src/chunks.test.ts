import { readdirSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { SOURCES_PER_CHUNK, chunksOf, lintChunks, unitsOf } from './chunks.js';
import { treeOf, type DirectoryEntry, type PathNode } from './tree.js';

/** A made-up tree, written as a directory path to its listing. */
type Listing = Record<string, readonly DirectoryEntry[]>;

/**
 * A reader over a made-up tree, so the partition is exercised without touching
 * the filesystem.
 *
 * @param listing - The tree.
 * @returns A reader the walk can take.
 */
function readerOver(listing: Listing) {
  return (path: string): readonly DirectoryEntry[] => listing[path] ?? [];
}

/**
 * Names one directory in a listing.
 *
 * @param name - Its name.
 * @returns The entry.
 */
function directory(name: string): DirectoryEntry {
  return { name, directory: true };
}

/**
 * Names one file in a listing.
 *
 * @param name - Its name.
 * @returns The entry.
 */
function file(name: string): DirectoryEntry {
  return { name, directory: false };
}

/**
 * A directory of numbered TypeScript files.
 *
 * @param count - How many.
 * @returns The listing entries.
 */
function sources(count: number): readonly DirectoryEntry[] {
  return Array.from({ length: count }, (_, index) => file(`file${String(index)}.ts`));
}

/**
 * Every file path the tree holds, which is what coverage is measured against.
 *
 * @param node - Any node.
 * @returns The paths of its leaves.
 */
function leavesOf(node: PathNode): readonly string[] {
  if (node.children.length === 0) return [node.path];
  return node.children.flatMap(leavesOf);
}

/**
 * The node at one path.
 *
 * @param node - Where to look from.
 * @param path - The path to find.
 * @returns The node, or undefined where the tree does not hold it.
 */
function nodeAt(node: PathNode, path: string): PathNode | undefined {
  if (node.path === path) return node;
  return node.children.reduce<PathNode | undefined>(
    (found, child) => found ?? nodeAt(child, path),
    undefined,
  );
}

/**
 * Every file beneath one unit or chunk path, which is how coverage is measured.
 *
 * @param tree - The tree the path came out of.
 * @param path - A unit or chunk path.
 * @returns The paths of the files under it.
 */
function leavesUnder(tree: PathNode, path: string): readonly string[] {
  const node = nodeAt(tree, path);
  if (node === undefined) throw new Error(`the tree holds no ${path}`);
  return leavesOf(node);
}

describe('the tree the partition walks', () => {
  it('sums a directory cost out of its children', () => {
    const tree = treeOf(
      readerOver({
        '.': [directory('a'), file('root.ts'), file('README.md')],
        a: sources(3),
      }),
      '.',
    );
    expect(tree.sources).toBe(4);
    expect(nodeAt(tree, 'a')?.sources).toBe(3);
  });

  it('counts only what looks like source, and counts nothing else', () => {
    const tree = treeOf(
      readerOver({ '.': [file('a.tsx'), file('b.mjs'), file('c.json'), file('d.md')] }),
      '.',
    );
    expect(tree.sources).toBe(2);
  });

  it('walks neither node_modules nor .git', () => {
    const tree = treeOf(
      readerOver({
        '.': [directory('node_modules'), directory('.git'), directory('src')],
        node_modules: sources(500),
        '.git': sources(500),
        src: sources(2),
      }),
      '.',
    );
    expect(tree.sources).toBe(2);
  });
});

describe('the units a chunk is packed out of', () => {
  it('keeps a directory whole where it fits the budget', () => {
    const tree = treeOf(readerOver({ '.': [directory('a')], a: sources(5) }), '.');
    expect(unitsOf(tree, 10).map((unit) => unit.path)).toEqual(['.']);
  });

  it('replaces a directory it cannot keep with all of its children', () => {
    const tree = treeOf(
      readerOver({
        '.': [directory('big'), directory('small'), file('loose.ts')],
        big: sources(9),
        small: sources(1),
      }),
      '.',
    );
    expect(
      unitsOf(tree, 5)
        .map((unit) => unit.path)
        .sort(),
    ).toEqual([
      'big/file0.ts',
      'big/file1.ts',
      'big/file2.ts',
      'big/file3.ts',
      'big/file4.ts',
      'big/file5.ts',
      'big/file6.ts',
      'big/file7.ts',
      'big/file8.ts',
      'loose.ts',
      'small',
    ]);
  });

  it('covers every file exactly once, at every budget', () => {
    const tree = treeOf(
      readerOver({
        '.': [directory('apps'), directory('packages'), file('config.mjs'), file('notes.md')],
        apps: [directory('phone'), directory('server')],
        'apps/phone': sources(40),
        'apps/server': sources(6),
        packages: [directory('domain')],
        'packages/domain': sources(9),
      }),
      '.',
    );
    const all = leavesOf(tree);
    for (const budget of [1, 2, 5, 9, 40, 55, 56, 1000]) {
      const covered = unitsOf(tree, budget).flatMap((unit) => leavesUnder(tree, unit.path));
      expect([...covered].sort()).toEqual([...all].sort());
    }
  });

  it('keeps a directory holding nothing it counts, rather than dropping it', () => {
    const tree = treeOf(
      readerOver({
        '.': [directory('docs'), directory('src')],
        docs: [file('a.md'), file('b.md')],
        src: sources(9),
      }),
      '.',
    );
    expect(unitsOf(tree, 4).map((unit) => unit.path)).toContain('docs');
  });
});

describe('packing units into chunks', () => {
  const unit = (path: string, count: number): PathNode => ({ path, sources: count, children: [] });

  it('holds every chunk to the budget', () => {
    const chunks = chunksOf([unit('a', 6), unit('b', 5), unit('c', 4), unit('d', 3)], 10);
    for (const chunk of chunks) expect(chunk.sources).toBeLessThanOrEqual(10);
  });

  it('puts every unit in exactly one chunk', () => {
    const units = [unit('a', 6), unit('b', 5), unit('c', 4), unit('d', 3), unit('e', 0)];
    const packed = chunksOf(units, 10).flatMap((chunk) => chunk.paths);
    expect([...packed].sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('packs the same way twice, whatever order it is given', () => {
    const units = [unit('a', 6), unit('b', 5), unit('c', 4), unit('d', 5)];
    const forwards = chunksOf(units, 10);
    const backwards = chunksOf([...units].reverse(), 10);
    expect(backwards).toEqual(forwards);
  });

  it('opens as few chunks as first fit decreasing manages', () => {
    expect(chunksOf([unit('a', 6), unit('b', 4), unit('c', 6), unit('d', 4)], 10)).toHaveLength(2);
  });
});

describe('the chunks this repository is really linted in', () => {
  const read = (path: string): readonly DirectoryEntry[] =>
    readdirSync(path, { withFileTypes: true }).map((entry) => ({
      name: entry.name,
      directory: entry.isDirectory(),
    }));
  const tree = treeOf(read, '.');
  const chunks = lintChunks(tree, SOURCES_PER_CHUNK);

  it('covers every file in the repository exactly once', () => {
    const covered = chunks
      .flatMap((chunk) => chunk.paths)
      .flatMap((path) => leavesUnder(tree, path));
    expect([...covered].sort()).toEqual([...leavesOf(tree)].sort());
  });

  it('holds every chunk to the budget', () => {
    for (const chunk of chunks) expect(chunk.sources).toBeLessThanOrEqual(SOURCES_PER_CHUNK);
  });

  it('runs in more than one process, which is the whole point', () => {
    expect(chunks.length).toBeGreaterThan(1);
  });
});
