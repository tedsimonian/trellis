import {
  MEASUREMENT_PROSE_PATTERN_SOURCE,
  MEASUREMENT_UNITS,
  withoutMeasurementPlaceholders,
} from '@trellis/domain';

import vocabulary from './unit-tokens.json' with { type: 'json' };

const HARDCODED_UNIT_PATTERN = new RegExp(vocabulary.patterns.join('|'), 'u');

const LEADING_SEPARATOR = /^[^A-Za-z°]+/u;

const PLACEHOLDER_PATTERN = /\{\{[^}]*\}\}/gu;

const RENDERABLE_PLACEHOLDER = new RegExp(`^${MEASUREMENT_PROSE_PATTERN_SOURCE}$`, 'u');

export function hardcodedUnitMessage(match: string): string {
  return `"${match}" is a hardcoded unit. Design system amendment A6: the gardener chooses whether they read millimetres or inches and Celsius or Fahrenheit, so write the measurement as a placeholder carrying the source's own figure and unit, such as {{21.1 C}} or {{12.7 mm}}, and let the conversion layer state it. The vocabulary is packages/crop-schema/src/unit-tokens.json.`;
}

export function findHardcodedUnit(text: string): string | null {
  const match = HARDCODED_UNIT_PATTERN.exec(withoutMeasurementPlaceholders(text))?.[0];
  return match === undefined ? null : match.replace(LEADING_SEPARATOR, '');
}

export function unreadableMeasurementMessage(placeholder: string): string {
  return `"${placeholder}" is not a measurement the conversion layer can read, so it would reach the gardener with its braces showing. A placeholder carries a figure and one of ${MEASUREMENT_UNITS.join(', ')}, such as {{21.1 C}} or {{12.7 mm}}. A figure every gardener reads the same way, such as a count of days, is plain text and takes no placeholder.`;
}

export function findUnreadableMeasurement(text: string): string | null {
  const readable: readonly string[] = MEASUREMENT_UNITS;
  for (const [placeholder] of text.matchAll(PLACEHOLDER_PATTERN)) {
    const written = RENDERABLE_PLACEHOLDER.exec(placeholder);
    if (written !== null && readable.includes(written[2] ?? '')) continue;
    return placeholder;
  }
  return null;
}
