export function firstBy<TItem>(
  items: readonly TItem[],
  compare: (left: TItem, right: TItem) => number,
): TItem | null {
  return [...items].sort(compare)[0] ?? null;
}
