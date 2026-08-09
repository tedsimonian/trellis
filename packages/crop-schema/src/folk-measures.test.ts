import { describe, expect, it } from 'vitest';

import { findFolkMeasure } from './folk-measures.js';
import { problemSchema, stageEntryConditionSchema } from './schema.js';

/** The three strings the design system audit found on 2026-08-09. */
const AUDITED_INSTANCES = [
  'Is the shoulder of a root showing at the soil surface, about as wide as a coin?',
  'Give the bed about 25 mm of water, which is roughly a full can over a square metre.',
  'Push the stake in about 45 cm deep and a hand span away from the stem, so you do not go through the roots.',
];

describe('the folk-measure vocabulary', () => {
  it.each(AUDITED_INSTANCES)('catches the audited instance: %s', (instance) => {
    expect(findFolkMeasure(instance)).not.toBeNull();
  });

  it('catches a folk measure whatever the case', () => {
    expect(findFolkMeasure('About as wide as a COIN')).toBe('COIN');
  });

  it('leaves a dimension stated as a number with a unit alone', () => {
    expect(findFolkMeasure('Is the root about 2.5 cm across?')).toBeNull();
    expect(findFolkMeasure('Sow about 6.4 mm deep and thin to 2.5 cm apart.')).toBeNull();
  });

  it('does not fire on an enum value that shares a word with the vocabulary', () => {
    // `prune.pinch` and the `pinch` stage action are closed vocabulary, not
    // prose, which is why the ban is on "a pinch" and "a pinch of" rather than
    // on the bare word. A blanket word ban would reject both.
    expect(findFolkMeasure('pinch')).toBeNull();
    expect(findFolkMeasure('prune.pinch')).toBeNull();
    expect(findFolkMeasure('a pinch of seed')).toBe('a pinch');
  });

  it('leaves the modal verb alone and still catches the vessel', () => {
    expect(findFolkMeasure('A radish can be lifted as soon as it is ready.')).toBeNull();
    expect(findFolkMeasure('roughly a full can over a square metre')).toBe('a full can');
  });
});

describe('the crop-record observation prompt', () => {
  it('rejects the prompt the audit found in radish.yaml', () => {
    const result = stageEntryConditionSchema.safeParse({
      kind: 'user_observation',
      prompt: AUDITED_INSTANCES[0],
    });
    expect(result.success).toBe(false);
    expect(JSON.stringify(result.error?.issues)).toContain('amendment A5');
  });

  it('accepts the reworded prompt, which still asks for the same observation', () => {
    // The dimension is a placeholder rather than text, per amendment A6, so the
    // gardener reads it in their own units. Stating `2.5 cm` here instead would
    // pass this gate and fail the hardcoded-unit one.
    expect(
      stageEntryConditionSchema.safeParse({
        kind: 'user_observation',
        prompt:
          'Is the shoulder of a root showing at the soil surface, and is it about {{2.5 cm}} across?',
      }).success,
    ).toBe(true);
  });
});

describe('the crop-record problem prose', () => {
  const problem = {
    kind: 'disorder',
    name: 'Blossom end rot',
    stages_affected: ['fruiting'],
    severity: 'moderate',
  };

  it('rejects a folk measure in a symptom, which the gardener reads to match a problem', () => {
    const result = problemSchema.safeParse({
      ...problem,
      symptoms: ['A sunken brown patch about as wide as a coin on the bottom of the fruit'],
    });
    expect(result.success).toBe(false);
    expect(JSON.stringify(result.error?.issues)).toContain('amendment A5');
  });

  it('accepts the same symptom stated as a measurement the gardener can read', () => {
    expect(
      problemSchema.safeParse({
        ...problem,
        symptoms: ['A sunken brown patch {{20 mm}} or more across on the bottom of the fruit'],
      }).success,
    ).toBe(true);
  });
});
