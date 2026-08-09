import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';
import { describe, expect, it } from 'vitest';

import { SUNLIGHT_JSON_PATH } from './generate.js';
import { loadSunlightSource, schemeCeilings, sunlightResultsSchema } from './sunlight-results.js';

/** The committed measurements, which are what the app's switching rule reads. */
const COMMITTED_SUNLIGHT = path.join(REPO_ROOT, SUNLIGHT_JSON_PATH);

/** Two pairs per palette, which is enough to prove the minimum is what wins. */
function measurements(): Record<string, unknown> {
  return {
    ceilings: [
      { id: 'light-primary-on-canvas', role: 'body', gateFloor: 2.6, failsAboveLux: 37_500 },
      { id: 'light-rest-ink-on-surface', role: 'body', gateFloor: 2.6, failsAboveLux: 28_000 },
      { id: 'dark-muted-on-canvas', role: 'large', gateFloor: 2.2, failsAboveLux: 13_000 },
      { id: 'dark-rest-base-on-canvas', role: 'statusMark', gateFloor: 1.8, failsAboveLux: 12_250 },
    ],
  };
}

describe('the results document', () => {
  it('accepts groups it has never seen, because the design system owns the document', () => {
    const document = { ...measurements(), separation: [{ scheme: 'light' }] };
    expect(sunlightResultsSchema.parse(document)).toMatchObject({
      separation: [{ scheme: 'light' }],
    });
  });

  it('refuses a document with no measured pair at all', () => {
    expect(() => sunlightResultsSchema.parse({ ceilings: [] })).toThrow();
  });

  it('refuses a ceiling whose illuminance stopped being a number', () => {
    const document = measurements();
    document['ceilings'] = [
      {
        id: 'dark-rest-base-on-canvas',
        role: 'statusMark',
        gateFloor: 1.8,
        failsAboveLux: '12250',
      },
    ];
    expect(() => sunlightResultsSchema.parse(document)).toThrow();
  });
});

describe('the ceiling each palette gives out at', () => {
  it('is the weakest pair, not the average of them', () => {
    const ceilings = schemeCeilings(sunlightResultsSchema.parse(measurements()));
    expect(ceilings.light).toStrictEqual({
      lux: 28_000,
      pair: 'rest-ink-on-surface',
      role: 'body',
      floor: 2.6,
    });
    expect(ceilings.dark).toStrictEqual({
      lux: 12_250,
      pair: 'rest-base-on-canvas',
      role: 'statusMark',
      floor: 1.8,
    });
  });

  it('refuses a palette the measurements say nothing about', () => {
    const document = sunlightResultsSchema.parse({
      ceilings: [
        { id: 'light-rest-ink-on-surface', role: 'body', gateFloor: 2.6, failsAboveLux: 28_000 },
      ],
    });
    expect(() => schemeCeilings(document)).toThrow('dark palette');
  });

  // The two figures `foundations-sunlight.html` prints in its own tables. They
  // are here so that a results file that stopped agreeing with the card fails
  // in this repository rather than being noticed on a phone in a garden.
  it('reproduces the figures the design system publishes', async () => {
    const ceilings = schemeCeilings((await loadSunlightSource(COMMITTED_SUNLIGHT)).results);
    expect(ceilings.light.lux).toBe(28_000);
    expect(ceilings.dark.lux).toBe(12_250);
  });

  it('puts the dark ceiling below the light one, which is the whole dark theme argument', async () => {
    const ceilings = schemeCeilings((await loadSunlightSource(COMMITTED_SUNLIGHT)).results);
    expect(ceilings.dark.lux).toBeLessThan(ceilings.light.lux);
  });
});
