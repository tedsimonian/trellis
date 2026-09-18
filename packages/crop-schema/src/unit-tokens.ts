import {
  MEASUREMENT_PROSE_PATTERN_SOURCE,
  MEASUREMENT_UNITS,
  withoutMeasurementPlaceholders,
} from '@trellis/domain';

import vocabulary from './unit-tokens.json' with { type: 'json' };

const HARDCODED_UNIT_PATTERN = new RegExp(vocabulary.patterns.join('|'), 'u');

const LEADING_SEPARATOR = /^[^A-Za-z°]+/u;

const STRAY_BRACES = /\{\{[^}]*\}\}|[{}]+[^\s{}]*/u;

export function hardcodedUnitMessage(match: string): string {
  return `"${match}" is a hardcoded unit. Design system amendment A6: the gardener chooses whether they read millimetres or inches and Celsius or Fahrenheit, so write the measurement as a placeholder carrying the source's own figure and unit, such as {{21.1 C}} or {{12.7 mm}}, and let the conversion layer state it. The vocabulary is packages/crop-schema/src/unit-tokens.json.`;
}

export function findHardcodedUnit(text: string): string | null {
  const match = HARDCODED_UNIT_PATTERN.exec(withoutMeasurementPlaceholders(text))?.[0];
  return match === undefined ? null : match.replace(LEADING_SEPARATOR, '');
}

export function unrenderablePlaceholderMessage(found: string): string {
  return `"${found}" is not a placeholder the conversion layer will render, so it would reach the gardener with its braces showing. A measurement is written as a figure and one of ${MEASUREMENT_UNITS.join(', ')}, such as {{21.1 C}} or {{12.7 mm}}, and every brace in curated prose belongs to one. A figure every gardener reads the same way, such as a count of days, is plain text and takes no braces.`;
}

function withoutRenderablePlaceholders(text: string): string {
  const readable: readonly string[] = MEASUREMENT_UNITS;
  return text.replace(
    new RegExp(MEASUREMENT_PROSE_PATTERN_SOURCE, 'gu'),
    (placeholder: string, _figure: string, unit: string) =>
      readable.includes(unit) ? ' ' : placeholder,
  );
}

export function findUnrenderablePlaceholder(text: string): string | null {
  return STRAY_BRACES.exec(withoutRenderablePlaceholders(text))?.[0] ?? null;
}
