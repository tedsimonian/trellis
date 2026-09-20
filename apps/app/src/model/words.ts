const SMALL_NUMBER_WORDS = [
  'nothing',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
] as const;

export function countWord(count: number): string {
  return SMALL_NUMBER_WORDS[count] ?? String(count);
}
