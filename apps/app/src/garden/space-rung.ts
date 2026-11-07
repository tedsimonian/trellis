const SPACES_MAKING_A_LARGE_INDEX = 12;

export type SpaceRung = 'single' | 'index' | 'largeIndex';

export function spaceRung(spaces: number): SpaceRung {
  if (spaces <= 1) return 'single';
  return spaces < SPACES_MAKING_A_LARGE_INDEX ? 'index' : 'largeIndex';
}
