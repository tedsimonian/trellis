import { describe, expect, it } from 'vitest';

import { noticesModule } from './module.js';
import { byNameAndVersion, type Notice } from './notice.js';

/** One notice, with everything a caller does not care about already answered. */
function notice(over: Partial<Notice>): Notice {
  return {
    id: null,
    name: 'a-package',
    version: '1.0.0',
    terms: 'MIT',
    origin: null,
    copyright: null,
    text: null,
    ...over,
  };
}

describe('the generated module', () => {
  it('stores one licence text once however many packages quote it', () => {
    const shared = 'The MIT Licence.';
    const module = noticesModule(
      [
        notice({ name: 'one', text: shared }),
        notice({ name: 'two', text: shared }),
        notice({ name: 'three', text: 'A different licence.' }),
      ],
      [],
    );

    expect(module).toContain(`export const NOTICE_TEXTS: readonly string[] = [\n  "${shared}",`);
    // Two texts for three packages, which is the whole reason the notices point
    // at them rather than carrying them.
    expect(module.split('"textIndex": 0').length - 1).toBe(2);
    expect(module).toContain('"textIndex": 1');
  });

  it('leaves a package that publishes no licence text pointing at nothing', () => {
    const module = noticesModule([notice({ name: 'quiet' })], []);

    expect(module).toContain('"textIndex": null');
    expect(module).toContain('export const NOTICE_TEXTS: readonly string[] = [];');
  });

  it('declares the bundled identifiers as a union, sorted so the file cannot churn', () => {
    const module = noticesModule([], ['source-serif-4', 'google-mark']);

    expect(module).toContain("export type BundledNoticeId = 'google-mark' | 'source-serif-4';");
  });

  it('states how much it holds in its own banner, so a diff says what moved', () => {
    const module = noticesModule([notice({ text: 'Terms.' })], ['google-mark']);

    expect(module).toContain('// 1 notices and 1 distinct licence texts.');
  });
});

describe('the order the notices are written in', () => {
  it('sorts by name whatever case the names are in', () => {
    const sorted = [
      notice({ name: 'zod' }),
      notice({ name: 'Ajv' }),
      notice({ name: '@babel/core' }),
    ].sort(byNameAndVersion);

    expect(sorted.map((entry) => entry.name)).toStrictEqual(['@babel/core', 'Ajv', 'zod']);
  });

  it('sorts two copies of one package by version', () => {
    const sorted = [
      notice({ name: 'lru-cache', version: '11.2.2' }),
      notice({ name: 'lru-cache', version: '10.4.3' }),
    ].sort(byNameAndVersion);

    expect(sorted.map((entry) => entry.version)).toStrictEqual(['10.4.3', '11.2.2']);
  });

  it('puts a thing with no version before the same name with one', () => {
    const sorted = [
      notice({ name: 'one', version: '1.0.0' }),
      notice({ name: 'one', version: null }),
    ].sort(byNameAndVersion);

    expect(sorted.map((entry) => entry.version)).toStrictEqual([null, '1.0.0']);
  });
});
