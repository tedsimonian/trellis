import {
  FIND_A_SPACE,
  NOTHING_BY_THAT_NAME,
  NOTHING_BY_THAT_NAME_SENTENCE,
  foundSummary,
} from './copy';
import type { GardenIndex, SpaceRow } from './garden-index';
import type { SpaceRung } from './space-rung';

export interface IndexSearch {
  readonly typed: string;
  readonly label: string;
  readonly missingHeading: string | null;
  readonly missingSentence: string | null;
  readonly shownSummary: string | null;
}

export interface FoundIndex {
  readonly index: GardenIndex;
  readonly search: IndexSearch | null;
}

function drawsSearch(rung: SpaceRung): boolean {
  return rung === 'largeIndex';
}

function answersTo(row: SpaceRow, wanted: string): boolean {
  return row.name.toLowerCase().includes(wanted);
}

export function indexFound(rung: SpaceRung, index: GardenIndex, typed: string): FoundIndex {
  if (!drawsSearch(rung)) return { index, search: null };
  const wanted = typed.trim().toLowerCase();
  const found = wanted === '' ? index : narrowed(index, wanted);
  return { index: found, search: searchOf(typed, found) };
}

function rowsIn(index: GardenIndex): number {
  return index.asking.length + index.quiet.length + index.resting.length;
}

function narrowed(index: GardenIndex, wanted: string): GardenIndex {
  const asking = index.asking.filter((row) => answersTo(row, wanted));
  const quiet = index.quiet.filter((row) => answersTo(row, wanted));
  const resting = index.resting.filter((row) => answersTo(row, wanted));
  return { asking, quiet, resting, spaces: index.spaces };
}

function searchOf(typed: string, shown: GardenIndex): IndexSearch {
  const narrowing = typed.trim() !== '';
  const rows = rowsIn(shown);
  const missing = narrowing && rows === 0;
  return {
    typed,
    label: FIND_A_SPACE,
    missingHeading: missing ? NOTHING_BY_THAT_NAME : null,
    missingSentence: missing ? NOTHING_BY_THAT_NAME_SENTENCE : null,
    shownSummary: narrowing && rows > 0 ? foundSummary(rows, shown.spaces) : null,
  };
}
