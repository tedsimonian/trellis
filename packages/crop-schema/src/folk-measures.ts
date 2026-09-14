import vocabulary from './folk-measures.json' with { type: 'json' };

const FOLK_MEASURE_PATTERN = new RegExp(vocabulary.patterns.join('|'), 'iu');

export function folkMeasureMessage(match: string): string {
  return `"${match}" is a folk measure. Design system amendment A5: state the dimension as a number with a unit, or offer banded choices or a photograph and state the precise number back. A coin, a mug and a hand span are not the same size in two countries.`;
}

export function findFolkMeasure(text: string): string | null {
  return FOLK_MEASURE_PATTERN.exec(text)?.[0] ?? null;
}
