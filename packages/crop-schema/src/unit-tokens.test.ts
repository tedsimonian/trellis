import { describe, expect, it } from 'vitest';

import { problemSchema, stageEntryConditionSchema } from './schema.js';
import { findHardcodedUnit } from './unit-tokens.js';

/** The two instances the curated set carried before amendment A6 was answered. */
const AUDITED_INSTANCES = [
  'Nights above 70 F or days above 85 F, and nights below 55 F',
  'Is the shoulder of a root showing at the soil surface, and is it about 2.5 cm across?',
];

describe('the hardcoded-unit vocabulary', () => {
  it.each(AUDITED_INSTANCES)('catches the audited instance: %s', (instance) => {
    expect(findHardcodedUnit(instance)).not.toBeNull();
  });

  it('catches each metric unit a template or a record might state', () => {
    expect(findHardcodedUnit('Sow 13 mm deep')).toBe('mm');
    expect(findHardcodedUnit('Thin to 10 cm apart')).toBe('cm');
    expect(findHardcodedUnit('A bed 1.2 m long')).toBe('m');
    expect(findHardcodedUnit('Give it 13 litres')).toBe('litres');
    expect(findHardcodedUnit('over every square metre')).toBe('square metre');
  });

  it('catches both temperature scales, with or without the degree sign', () => {
    expect(findHardcodedUnit('a low around -2 C')).toBe('C');
    expect(findHardcodedUnit('a low around -2°C')).toBe('°C');
    expect(findHardcodedUnit('nights above 70°F')).toBe('°F');
  });

  it('catches the imperial words it can tell apart from English', () => {
    expect(findHardcodedUnit('a pot 12 inches deep')).toBe('inches');
    expect(findHardcodedUnit('a bed 4 feet long')).toBe('feet');
    expect(findHardcodedUnit('about 3 gallons')).toBe('gallons');
  });

  it('leaves a measurement placeholder alone, because that is the way out', () => {
    expect(findHardcodedUnit('Sow {{12.7 mm}} deep and thin to {{10.2 cm}} apart')).toBeNull();
    expect(findHardcodedUnit('Nights above {{21.1 C}} or days above {{29.4 C}}')).toBeNull();
  });

  it('leaves ordinary prose alone', () => {
    expect(findHardcodedUnit('Warm still weather and soft growth from heavy feeding')).toBeNull();
    expect(
      findHardcodedUnit('Water the soil at the base of the plants and not the leaves'),
    ).toBeNull();
    expect(findHardcodedUnit('Cover the plants with fleece before dusk')).toBeNull();
  });
});

describe('the curated prose gates', () => {
  it('rejects the Fahrenheit condition cherry-tomato.yaml carried', () => {
    const result = problemSchema.safeParse({
      kind: 'disorder',
      name: 'Blossom drop',
      stages_affected: ['flowering'],
      severity: 'moderate',
      symptoms: ['Flowers turn yellow at the base and fall without setting fruit'],
      conditions_that_favour_it: AUDITED_INSTANCES[0],
    });
    expect(result.success).toBe(false);
    expect(JSON.stringify(result.error?.issues)).toContain('amendment A6');
  });

  it('rejects a metric unit in an observation prompt just as readily', () => {
    const result = stageEntryConditionSchema.safeParse({
      kind: 'user_observation',
      prompt: AUDITED_INSTANCES[1],
    });
    expect(result.success).toBe(false);
    expect(JSON.stringify(result.error?.issues)).toContain('amendment A6');
  });
});
