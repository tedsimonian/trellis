import { withoutMeasurementPlaceholders } from '@trellis/domain';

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
