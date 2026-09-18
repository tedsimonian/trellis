import {
  MEASUREMENT_PROSE_PATTERN_SOURCE,
  MEASUREMENT_UNITS,
  withoutMeasurementPlaceholders,
} from '@trellis/domain';

import vocabulary from './unit-tokens.json' with { type: 'json' };

const HARDCODED_UNIT_PATTERN = new RegExp(vocabulary.patterns.join('|'), 'u');

const LEADING_SEPARATOR = /^[^A-Za-z°]+/u;

export function hardcodedUnitMessage(match: string): string {
  return `"${match}" is a hardcoded unit. Design system amendment A6: the gardener chooses whether they read millimetres or inches and Celsius or Fahrenheit, so write the measurement as a placeholder carrying the source's own figure and unit, such as {{21.1 C}} or {{12.7 mm}}, and let the conversion layer state it. The vocabulary is packages/crop-schema/src/unit-tokens.json.`;
}

export function findHardcodedUnit(text: string): string | null {
  const match = HARDCODED_UNIT_PATTERN.exec(withoutMeasurementPlaceholders(text))?.[0];
  return match === undefined ? null : match.replace(LEADING_SEPARATOR, '');
}

export function unreadableMeasurementMessage(unit: string): string {
  return `"${unit}" is not a unit the conversion layer can read, so the measurement could never be stated to the gardener. A placeholder carries one of ${MEASUREMENT_UNITS.join(', ')}, such as {{21.1 C}} or {{12.7 mm}}.`;
}

export function findUnreadableMeasurement(text: string): string | null {
  const readable: readonly string[] = MEASUREMENT_UNITS;
  for (const [, , unit] of text.matchAll(new RegExp(MEASUREMENT_PROSE_PATTERN_SOURCE, 'gu'))) {
    if (unit !== undefined && !readable.includes(unit)) return unit;
  }
  return null;
}
