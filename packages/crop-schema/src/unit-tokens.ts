import { withoutMeasurementPlaceholders } from '@trellis/domain';

import vocabulary from './unit-tokens.json' with { type: 'json' };

/**
 * The hardcoded-unit gate.
 *
 * Design system amendment A6: no string in the product hardcodes a unit, because
 * the gardener chooses their own. A6 sits on top of A5 rather than replacing it,
 * so a dimension is still always a number with a unit; what changes is where the
 * unit comes from. Every measurement reaches a person through
 * `formatMeasurement` in `@trellis/domain`, and a measurement inside curated
 * prose is written `{{21.1 C}}` so that the same field reads correctly in either
 * system.
 *
 * This is the YAML half of the gate, sitting beside the folk-measure one and
 * running on `pnpm crops:validate`. The other half is a `no-restricted-syntax`
 * rule over the task-engine template catalogue and the phone app. Both read
 * `unit-tokens.json`, so the two can never drift apart.
 *
 * The vocabulary matches a bare unit rather than a number and a unit, because in
 * a template the number is a slot and in curated prose it is a placeholder:
 * neither leaves a digit next to the unit for a gate to find.
 */
const HARDCODED_UNIT_PATTERN = new RegExp(vocabulary.patterns.join('|'), 'u');

/** The space or brace the vocabulary requires in front of a unit, for the message. */
const LEADING_SEPARATOR = /^[^A-Za-z°]+/u;

/**
 * The rejection message, which names the offending token and the way out.
 *
 * Written for a curator looking at the source, because that is the only moment
 * the phrasing is cheap to fix.
 */
export function hardcodedUnitMessage(match: string): string {
  return `"${match}" is a hardcoded unit. Design system amendment A6: the gardener chooses whether they read millimetres or inches and Celsius or Fahrenheit, so write the measurement as a placeholder carrying the source's own figure and unit, such as {{21.1 C}} or {{12.7 mm}}, and let the conversion layer state it. The vocabulary is packages/crop-schema/src/unit-tokens.json.`;
}

/**
 * Finds the first hardcoded unit in a piece of gardener-facing prose.
 *
 * Measurement placeholders are taken out before the search, because a
 * placeholder is the correct way to state a measurement and must not trip the
 * gate that exists to force it.
 *
 * @param text - The prose to check.
 * @returns The offending token, or null when the prose names no unit.
 */
export function findHardcodedUnit(text: string): string | null {
  const match = HARDCODED_UNIT_PATTERN.exec(withoutMeasurementPlaceholders(text))?.[0];
  return match === undefined ? null : match.replace(LEADING_SEPARATOR, '');
}
