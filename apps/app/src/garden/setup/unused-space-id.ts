export function unusedSpaceId(at: Date, takenIds: readonly string[]): string {
  const taken = new Set(takenIds);
  let milliseconds = at.getTime();
  while (taken.has(spaceIdAt(milliseconds))) milliseconds += 1;
  return spaceIdAt(milliseconds);
}

function spaceIdAt(milliseconds: number): string {
  return `space-${String(milliseconds)}`;
}
