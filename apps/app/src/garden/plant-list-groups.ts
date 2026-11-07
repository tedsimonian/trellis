import type { Shortlist, ShortlistRow } from './shortlist/shortlist';

export interface PlantListGroups {
  readonly ticked: readonly ShortlistRow[];
  readonly fits: readonly ShortlistRow[];
  readonly struggles: readonly ShortlistRow[];
}

function everyRow(shortlist: Shortlist): readonly ShortlistRow[] {
  const offered = new Set(shortlist.offered.map((row) => row.crop.slug));
  return [
    ...shortlist.offered,
    ...shortlist.fits.filter((row) => !offered.has(row.crop.slug)),
    ...shortlist.struggles,
  ];
}

function tickedRows(shortlist: Shortlist, picks: readonly string[]): readonly ShortlistRow[] {
  const ticked = new Set(picks);
  return everyRow(shortlist).filter((row) => ticked.has(row.crop.slug));
}

export function plantListGroups(shortlist: Shortlist, picks: readonly string[]): PlantListGroups {
  const ticked = new Set(picks);
  return {
    ticked: tickedRows(shortlist, picks),
    fits: shortlist.fits.filter((row) => !ticked.has(row.crop.slug)),
    struggles: shortlist.struggles.filter((row) => !ticked.has(row.crop.slug)),
  };
}

export function shortlistRows(
  shortlist: Shortlist,
  picks: readonly string[],
): readonly ShortlistRow[] {
  const offered = new Set(shortlist.offered.map((row) => row.crop.slug));
  const carried = tickedRows(shortlist, picks).filter((row) => !offered.has(row.crop.slug));
  return [...shortlist.offered, ...carried];
}
