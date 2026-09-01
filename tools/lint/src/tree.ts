/**
 * The repository as a tree of paths, with a cost proxy on every node.
 *
 * The partition in `chunks.ts` is pure over this shape, so it can be walked
 * over a made-up tree in a test rather than over the real repository.
 */

/** One entry of a directory listing, as much of it as this tool reads. */
export interface DirectoryEntry {
  readonly name: string;
  readonly directory: boolean;
}

/** Lists one directory. Taken as an argument, so the walk has no I/O in it. */
export type ReadDirectory = (path: string) => readonly DirectoryEntry[];

/** One path in the repository, and everything the partition needs to know about it. */
export interface PathNode {
  /** The path as ESLint will be given it, relative to the repository root. */
  readonly path: string;
  /** Source-looking files at or beneath this path. See SOURCE_SUFFIXES. */
  readonly sources: number;
  /** Empty for a file, and for a directory holding nothing this tool walks. */
  readonly children: readonly PathNode[];
}

/**
 * Never walked, because neither holds anything ESLint is asked about and both
 * are large enough to make the walk cost something.
 */
const NEVER_WALKED = new Set(['node_modules', '.git']);

/**
 * What counts towards a path's cost.
 *
 * This list is a **cost proxy and never a coverage decision**. A directory that
 * matches none of these still becomes a unit and is still handed to ESLint; it
 * simply weighs nothing when the units are packed. So a suffix this list has
 * never heard of, added to the ESLint configuration tomorrow, makes a chunk
 * slightly heavier than the packer thought and cannot make a file go unlinted.
 */
const SOURCE_SUFFIXES = ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'];

/**
 * Whether a filename counts towards its directory's cost.
 *
 * @param name - The filename.
 * @returns True where the name ends in one of SOURCE_SUFFIXES.
 */
function isSource(name: string): boolean {
  return SOURCE_SUFFIXES.some((suffix) => name.endsWith(suffix));
}

/**
 * The node for one file.
 *
 * @param path - The file's path relative to the repository root.
 * @param name - The filename, which is what the cost proxy reads.
 * @returns A leaf node.
 */
function fileNode(path: string, name: string): PathNode {
  return { path, sources: Number(isSource(name)), children: [] };
}

/**
 * The node for one entry of a listing, which is a file or a subtree.
 *
 * @param read - The directory reader.
 * @param path - The entry's path relative to the repository root.
 * @param entry - The listing entry.
 * @returns The node for it.
 */
function nodeFor(read: ReadDirectory, path: string, entry: DirectoryEntry): PathNode {
  return entry.directory ? treeOf(read, path) : fileNode(path, entry.name);
}

/**
 * Walks one directory into a node, children and all.
 *
 * @param read - The directory reader.
 * @param path - The directory's path relative to the repository root, or `.`.
 * @returns The node for it, whose `sources` is the sum of its children's.
 */
export function treeOf(read: ReadDirectory, path: string): PathNode {
  const children = read(path)
    .filter((entry) => !NEVER_WALKED.has(entry.name))
    .map((entry) => nodeFor(read, joined(path, entry.name), entry));
  return {
    path,
    children,
    sources: children.reduce((total, child) => total + child.sources, 0),
  };
}

/**
 * Joins a parent path to a child name, keeping the repository root implicit.
 *
 * `.` is the root ESLint is given today, and a unit path of `./apps` would be
 * the same directory written a second way, so the root contributes nothing.
 *
 * @param path - The parent path.
 * @param name - The child's name.
 * @returns The child's path.
 */
function joined(path: string, name: string): string {
  return path === '.' ? name : `${path}/${name}`;
}
