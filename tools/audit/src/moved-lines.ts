const HUNK_HEADER = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;
const MIN_MOVED_ALPHANUMERIC = 20;

interface Hunk {
  readonly oldStart: number;
  readonly newStart: number;
  readonly removed: readonly string[];
  readonly added: readonly string[];
}

interface FileDiff {
  readonly header: readonly string[];
  readonly hunks: readonly Hunk[];
}

interface Position {
  readonly block: number;
  readonly offset: number;
}

const alphanumericCount = (lines: readonly string[]) =>
  lines.join('').replace(/[^\p{L}\p{N}]/gu, '').length;

const parseHunk = (header: string, body: readonly string[]): Hunk | undefined => {
  const match = HUNK_HEADER.exec(header);
  if (match === null) return undefined;
  return {
    oldStart: Number(match[1]),
    newStart: Number(match[2]),
    removed: body.filter((line) => line.startsWith('-')).map((line) => line.slice(1)),
    added: body.filter((line) => line.startsWith('+')).map((line) => line.slice(1)),
  };
};

const parseFile = (lines: readonly string[]): FileDiff => {
  const firstHunk = lines.findIndex((line) => line.startsWith('@@ '));
  if (firstHunk === -1) return { header: lines, hunks: [] };
  const hunks: Hunk[] = [];
  let start = firstHunk;
  for (let index = firstHunk + 1; index <= lines.length; index += 1) {
    if (index === lines.length || lines[index]?.startsWith('@@ ')) {
      const hunk = parseHunk(lines[start] ?? '', lines.slice(start + 1, index));
      if (hunk !== undefined) hunks.push(hunk);
      start = index;
    }
  }
  return { header: lines.slice(0, firstHunk), hunks };
};

const splitFiles = (diff: string): string[][] => {
  const files: string[][] = [];
  for (const line of diff
    .split('\n')
    .filter((line, index, all) => index < all.length - 1 || line !== '')) {
    if (line.startsWith('diff --git ')) files.push([line]);
    else files.at(-1)?.push(line);
  }
  return files;
};

const indexRemoved = (removedBlocks: readonly (readonly string[])[]) => {
  const positions = new Map<string, Position[]>();
  removedBlocks.forEach((block, blockIndex) => {
    block.forEach((line, offset) => {
      positions.set(line, [...(positions.get(line) ?? []), { block: blockIndex, offset }]);
    });
  });
  return positions;
};

const matchLength = (
  added: readonly string[],
  from: number,
  block: readonly string[],
  offset: number,
) => {
  let length = 0;
  while (
    from + length < added.length &&
    offset + length < block.length &&
    added[from + length] === block[offset + length]
  ) {
    length += 1;
  }
  return length;
};

const longestMovedRun = (
  added: readonly string[],
  from: number,
  removedBlocks: readonly (readonly string[])[],
  positions: ReadonlyMap<string, readonly Position[]>,
) => {
  const candidates = positions.get(added[from] ?? '') ?? [];
  return candidates.reduce((longest, { block, offset }) => {
    const length = matchLength(added, from, removedBlocks[block] ?? [], offset);
    return length > longest ? length : longest;
  }, 0);
};

const movedFlags = (
  added: readonly string[],
  removedBlocks: readonly (readonly string[])[],
  positions: ReadonlyMap<string, readonly Position[]>,
) => {
  const moved = added.map(() => false);
  let index = 0;
  while (index < added.length) {
    const length = longestMovedRun(added, index, removedBlocks, positions);
    if (
      length > 0 &&
      alphanumericCount(added.slice(index, index + length)) >= MIN_MOVED_ALPHANUMERIC
    ) {
      moved.fill(true, index, index + length);
      index += length;
    } else {
      index += 1;
    }
  }
  return moved;
};

const unmovedRuns = (added: readonly string[], moved: readonly boolean[]) => {
  const runs: { readonly offset: number; readonly lines: string[] }[] = [];
  added.forEach((line, index) => {
    if (moved[index] === true) return;
    const last = runs.at(-1);
    if (last !== undefined && last.offset + last.lines.length === index) last.lines.push(line);
    else runs.push({ offset: index, lines: [line] });
  });
  return runs;
};

const renderHunks = (hunk: Hunk, moved: readonly boolean[]) => {
  const removedPart =
    hunk.removed.length === 0
      ? []
      : [
          `@@ -${hunk.oldStart},${hunk.removed.length} +${hunk.newStart},0 @@`,
          ...hunk.removed.map((line) => `-${line}`),
        ];
  const addedParts = unmovedRuns(hunk.added, moved).flatMap(({ offset, lines }) => [
    `@@ -${hunk.oldStart},0 +${hunk.newStart + offset},${lines.length} @@`,
    ...lines.map((line) => `+${line}`),
  ]);
  return [...removedPart, ...addedParts];
};

export const withoutMovedLines = (diff: string): string => {
  const files = splitFiles(diff).map(parseFile);
  const removedBlocks = files.flatMap((file) =>
    file.hunks.map((hunk) => hunk.removed).filter((block) => block.length > 0),
  );
  const positions = indexRemoved(removedBlocks);
  return files
    .map((file) =>
      [
        ...file.header,
        ...file.hunks.flatMap((hunk) =>
          renderHunks(hunk, movedFlags(hunk.added, removedBlocks, positions)),
        ),
      ].join('\n'),
    )
    .map((file) => `${file}\n`)
    .join('');
};
