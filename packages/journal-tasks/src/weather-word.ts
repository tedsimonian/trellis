export type WeatherWord = 'sunny' | 'overcast' | 'foggy' | 'rainy' | 'snowy';

interface CodeRange {
  readonly from: number;
  readonly to: number;
  readonly word: WeatherWord;
}

const WMO_CODE_RANGES: readonly CodeRange[] = [
  { from: 0, to: 1, word: 'sunny' },
  { from: 2, to: 3, word: 'overcast' },
  { from: 45, to: 48, word: 'foggy' },
  { from: 51, to: 67, word: 'rainy' },
  { from: 71, to: 77, word: 'snowy' },
  { from: 80, to: 82, word: 'rainy' },
  { from: 85, to: 86, word: 'snowy' },
  { from: 95, to: 99, word: 'rainy' },
];

/**
 * Names a day's weather in one full word from the World Meteorological Organization code.
 *
 * @returns null when the forecast gave no code or one this list does not know
 */
export function weatherWordFor(wmoCode: number | null): WeatherWord | null {
  if (wmoCode === null) return null;
  return WMO_CODE_RANGES.find(({ from, to }) => wmoCode >= from && wmoCode <= to)?.word ?? null;
}
