import type { PathNode } from './tree.js';

/**
 * One ESLint process's worth of paths.
 *
 * A chunk is handed to ESLint exactly as `.` is handed to it today, so every
 * rule, every ignore and every file's own configuration are resolved the same
 * way. The only thing that changes is how many of them one process holds at
 * once.
 */
export interface Chunk {
  /** The paths this process is given, in the order they were packed. */
  readonly paths: readonly string[];
  /** What the packer thought this chunk weighs. See SOURCE_SUFFIXES. */
  readonly sources: number;
}

/**
 * How many source-looking files one ESLint process is given.
 *
 * Measured on 1 September 2026 against this repository, on a four-core machine
 * with the heap capped at the 2048 MB a GitHub-hosted runner's Node chooses for
 * itself:
 *
 * - the whole repository in one process, 1118 files: **out of memory**, which is
 *   what run 33388117870 died of;
 * - `apps/app` alone, 624 files: 1.72 GiB peak resident, 39 s, and it still
 *   passes with the heap capped at 1024 MB, so it has about twice the headroom
 *   the runner gives it;
 * - everything else, 494 files: 1.71 GiB peak resident, 30 s.
 *
 * So this sits just above `apps/app`, which is the largest single TypeScript
 * project here and 56 per cent of the repository, and every chunk it produces
 * today is one of the two that were measured. `apps/app` therefore neither
 * shares a chunk nor gets split: adding another project's 13 files to it was
 * measured and cost 256 MB of headroom, which is a bad trade for 13 files.
 *
 * A project that grows past this is split across chunks rather than refused,
 * which costs its TypeScript program a second load and nothing else, and that
 * is what keeps the peak flat as the repository grows. See the README.
 */
export const SOURCES_PER_CHUNK = 630;

/**
 * The units a chunk is packed out of.
 *
 * A node is kept whole where it fits the budget, and replaced by **all** of its
 * children where it does not. That is the whole of the coverage argument: a
 * directory is only ever swapped for its own complete listing, so the union of
 * the units is the tree the walk started from, whatever the budget is and
 * however the repository is laid out.
 *
 * @param node - The node to divide.
 * @param budget - SOURCES_PER_CHUNK, or a smaller figure in a test.
 * @returns Units, each weighing at most the budget unless it is a single file.
 */
export function unitsOf(node: PathNode, budget: number): readonly PathNode[] {
  if (node.sources <= budget || node.children.length === 0) return [node];
  return node.children.flatMap((child) => unitsOf(child, budget));
}

/**
 * Orders units heaviest first, and by path where two weigh the same, so the
 * packing is the same on two machines and in two runs.
 *
 * @param first - One unit.
 * @param second - The other.
 * @returns The comparison.
 */
function heaviestFirst(first: PathNode, second: PathNode): number {
  return second.sources - first.sources || first.path.localeCompare(second.path);
}

/** A chunk while it is still being filled. */
interface OpenChunk {
  room: number;
  readonly paths: string[];
  sources: number;
}

/**
 * Opens a chunk at the back of the run.
 *
 * @param chunks - The chunks so far, which this appends to.
 * @param budget - The room a fresh chunk has.
 * @returns The new chunk.
 */
function opened(chunks: OpenChunk[], budget: number): OpenChunk {
  const chunk: OpenChunk = { room: budget, paths: [], sources: 0 };
  chunks.push(chunk);
  return chunk;
}

/**
 * Packs units into as few chunks as first-fit-decreasing manages.
 *
 * A unit weighing nothing, which is every directory holding no source-looking
 * file, fits anywhere and costs nothing, so it rides along in the first chunk
 * rather than being dropped. Dropping it would make the cost proxy above into a
 * coverage decision.
 *
 * @param units - The units, in any order.
 * @param budget - SOURCES_PER_CHUNK, or a smaller figure in a test.
 * @returns One chunk per ESLint process, in the order they will be run.
 */
export function chunksOf(units: readonly PathNode[], budget: number): readonly Chunk[] {
  const chunks: OpenChunk[] = [];
  for (const unit of [...units].sort(heaviestFirst)) {
    const chunk = chunks.find((open) => open.room >= unit.sources) ?? opened(chunks, budget);
    chunk.room -= unit.sources;
    chunk.sources += unit.sources;
    chunk.paths.push(unit.path);
  }
  return chunks.map((chunk) => ({ paths: chunk.paths, sources: chunk.sources }));
}

/**
 * The whole partition: one tree in, the run of ESLint processes out.
 *
 * @param node - The repository root, walked by `treeOf`.
 * @param budget - SOURCES_PER_CHUNK, or a smaller figure in a test.
 * @returns The chunks, which together cover exactly what `node` covers.
 */
export function lintChunks(node: PathNode, budget: number): readonly Chunk[] {
  return chunksOf(unitsOf(node, budget), budget);
}
