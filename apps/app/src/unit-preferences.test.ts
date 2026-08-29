import { describe, expect, it } from 'vitest';

import {
  accountUnitPreferencesFrom,
  askingWasAnswered,
  deviceUnitPreferences,
  owedPressFrom,
  regionFromLocale,
  sameUnits,
  schemaHasNoUnitWritePath,
  unitPreferencesFrom,
  unitPreferencesSchema,
  unitWriteOutcomeFrom,
} from './unit-preferences';

/** What the amendment gives the United States and Canada. */
const IMPERIAL = { length: 'imperial', temperature: 'fahrenheit' } as const;

/** What it gives everywhere else. */
const METRIC = { length: 'metric', temperature: 'celsius' } as const;

describe('regionFromLocale', () => {
  it('reads the country out of the tags a phone actually reports', () => {
    expect(regionFromLocale('en-US')).toBe('US');
    expect(regionFromLocale('en-CA')).toBe('CA');
    expect(regionFromLocale('ko-KR')).toBe('KR');
  });

  it('skips the language and the script to find the region', () => {
    expect(regionFromLocale('zh-Hant-TW')).toBe('TW');
  });

  it('answers nothing when the tag names no region', () => {
    expect(regionFromLocale('en')).toBeNull();
    expect(regionFromLocale('')).toBeNull();
  });
});

describe('unitPreferencesFrom', () => {
  it('believes a stored choice, including a mixed one', () => {
    const mixed = { length: 'imperial', temperature: 'celsius' };
    expect(unitPreferencesFrom(JSON.stringify(mixed))).toEqual(mixed);
    expect(unitPreferencesFrom(JSON.stringify(METRIC))).toEqual(METRIC);
  });

  it('falls back rather than throwing on a value this version does not speak', () => {
    // Neither of these can come from the app itself. They can come from a hand
    // edited store or from a vocabulary value that has since been dropped, and a
    // settings row is not worth a crash on the first screen.
    expect(unitPreferencesFrom('{"length":"furlongs","temperature":"celsius"}')).toEqual(
      deviceUnitPreferences(),
    );
    expect(unitPreferencesFrom('not json at all')).toEqual(deviceUnitPreferences());
  });

  it('reads nothing stored as no choice made yet', () => {
    expect(unitPreferencesFrom(null)).toEqual(deviceUnitPreferences());
  });
});

describe('deviceUnitPreferences', () => {
  it('answers a pair the catalogue accepts, on whatever machine runs this', () => {
    // Deliberately not pinned to one answer. It reads the region the host
    // reports, so pinning it would pin the test machine's locale; what has to
    // hold is that every region produces a pair the vocabulary knows.
    expect(unitPreferencesSchema.safeParse(deviceUnitPreferences()).success).toBe(true);
    const both = deviceUnitPreferences();
    expect([IMPERIAL.length, METRIC.length]).toContain(both.length);
    expect([IMPERIAL.temperature, METRIC.temperature]).toContain(both.temperature);
  });
});

describe('unitPreferencesSchema', () => {
  it('rejects a stored shape missing one half, because both are required', () => {
    expect(unitPreferencesSchema.safeParse({ length: 'metric' }).success).toBe(false);
    expect(unitPreferencesSchema.safeParse(IMPERIAL).success).toBe(true);
  });
});

describe('accountUnitPreferencesFrom', () => {
  it('reads the choice the account holds', () => {
    expect(
      accountUnitPreferencesFrom({
        length_unit_system: 'imperial',
        temperature_unit: 'fahrenheit',
      }),
    ).toEqual(IMPERIAL);
    expect(
      accountUnitPreferencesFrom({ length_unit_system: 'metric', temperature_unit: 'celsius' }),
    ).toEqual(METRIC);
    expect(
      accountUnitPreferencesFrom({ length_unit_system: 'imperial', temperature_unit: 'celsius' }),
    ).toEqual({ length: 'imperial', temperature: 'celsius' });
  });

  it('answers nothing for an account nobody has been asked for', () => {
    // Both columns are null on a profile `ensure_profile` has just created,
    // which is what migration 0035 made them able to say. That is the one state
    // the phone may write its own default over.
    expect(
      accountUnitPreferencesFrom({ length_unit_system: null, temperature_unit: null }),
    ).toBeNull();
  });

  it('answers nothing for a row holding one half and not the other', () => {
    // `set_unit_preferences` takes both and refuses a null, so half an answer is
    // a shape this build does not speak rather than half of a gardener's choice.
    expect(
      accountUnitPreferencesFrom({ length_unit_system: 'imperial', temperature_unit: null }),
    ).toBeNull();
  });

  it('answers nothing rather than throwing on a shape it does not speak', () => {
    expect(accountUnitPreferencesFrom(null)).toBeNull();
    expect(accountUnitPreferencesFrom({ length_unit_system: 'furlongs' })).toBeNull();
  });
});

describe('schemaHasNoUnitWritePath', () => {
  it('says so for the one code PostgREST uses for a function it cannot find', () => {
    // Migration 0035 is what creates `set_unit_preferences`, so a project
    // without it answers this and the store makes the device copy the answer.
    expect(schemaHasNoUnitWritePath({ code: 'PGRST202' })).toBe(true);
  });

  it('says nothing of the sort for a network or a session failure', () => {
    // A refused connection, a timeout and an expired session are statements
    // about the network or the session rather than about the schema, so none of
    // them may make the phone hold an answer the account never sees.
    expect(schemaHasNoUnitWritePath({ code: 'PGRST301' })).toBe(false);
    expect(schemaHasNoUnitWritePath({ code: '42501' })).toBe(false);
    expect(schemaHasNoUnitWritePath({})).toBe(false);
    expect(schemaHasNoUnitWritePath(null)).toBe(false);
  });

  it('reads the code rather than the message, which is prose', () => {
    // The wording is a version of PostgREST's to change; the code is the
    // contract. A message naming the function with no code is not the signal.
    expect(
      schemaHasNoUnitWritePath({
        code: '42883',
        message: 'Could not find the function public.set_unit_preferences',
      } as { code: string }),
    ).toBe(false);
  });
});

describe('askingWasAnswered', () => {
  it('says no for a request the client answered itself', () => {
    // The Supabase client is built without `throwOnError`, so it catches a
    // dropped request and answers a reply of its own at status 0. Nothing in it
    // came from the server, so nothing in it can say what the schema holds.
    expect(askingWasAnswered({ error: { code: '' }, status: 0 })).toBe(false);
    // And a code on such a reply is still not the function answering, because
    // the status says the request never got as far as one.
    expect(askingWasAnswered({ error: { code: 'PGRST202' }, status: 0 })).toBe(false);
  });

  it('says no for an answer carrying no code, whatever its status', () => {
    // A body PostgREST did not write, such as a proxy's own page, parses as
    // nothing and is reported as a message with no code beside it.
    expect(askingWasAnswered({ error: { code: '' }, status: 502 })).toBe(false);
    expect(askingWasAnswered({ error: {}, status: 502 })).toBe(false);
    expect(askingWasAnswered({ error: { code: '' }, status: 400 })).toBe(false);
  });

  it('says no for PostgREST answering in front of its own schema', () => {
    // A 5xx is the connection layer rather than the function: `PGRST003` is a
    // pooled connection timing out and `PGRST002` is the schema cache not
    // loaded, and both carry a real code, so a reader that checked only for a
    // code would take "I cannot see the schema" for "the schema does not hold
    // this" and let an un-migrated project's column defaults be read.
    expect(askingWasAnswered({ error: { code: 'PGRST003' }, status: 503 })).toBe(false);
    expect(askingWasAnswered({ error: { code: 'PGRST003' }, status: 504 })).toBe(false);
    expect(askingWasAnswered({ error: { code: 'PGRST002' }, status: 503 })).toBe(false);
  });

  it('says no for a session stopped at the door, which carries a code too', () => {
    expect(askingWasAnswered({ error: { code: 'PGRST301' }, status: 401 })).toBe(false);
    expect(askingWasAnswered({ error: { code: '42501' }, status: 403 })).toBe(false);
  });

  it('says yes for the function itself answering, refusal included', () => {
    expect(askingWasAnswered({ error: { code: 'PGRST202' }, status: 404 })).toBe(true);
    expect(askingWasAnswered({ error: { code: 'P0001' }, status: 400 })).toBe(true);
    expect(askingWasAnswered({ error: null, status: 204 })).toBe(true);
  });
});

describe('unitWriteOutcomeFrom', () => {
  it('says stored where the write went through', () => {
    expect(unitWriteOutcomeFrom({ error: null, status: 204 })).toEqual({ kind: 'stored' });
  });

  it('says refused where the function itself judged the press', () => {
    // The two shapes that are the function answering: a project without the
    // write path at all, and one that has it and would not take this. Both are
    // worth telling the gardener about, once.
    expect(
      unitWriteOutcomeFrom({ error: { code: 'PGRST202', message: 'no' }, status: 404 }),
    ).toEqual({ kind: 'refused', reason: 'no' });
    expect(unitWriteOutcomeFrom({ error: { code: 'P0001', message: 'no' }, status: 400 })).toEqual({
      kind: 'refused',
      reason: 'no',
    });
  });

  it('says unreachable for everything that replied in front of the function', () => {
    // A phone in a garden, a session that has expired, and PostgREST's own
    // connection layer. None of them is a judgement about the press, so none of
    // them is said to the gardener and the press simply stays owed.
    for (const reply of [
      { error: { code: '', message: 'no signal' }, status: 0 },
      { error: { code: 'PGRST301', message: 'no signal' }, status: 401 },
      { error: { code: '42501', message: 'no signal' }, status: 403 },
      { error: { code: 'PGRST003', message: 'no signal' }, status: 503 },
      { error: { message: 'no signal' }, status: 502 },
    ]) {
      expect(unitWriteOutcomeFrom(reply)).toEqual({ kind: 'unreachable', reason: 'no signal' });
    }
  });

  it('carries a reason even where the reply left no message', () => {
    // The reason goes to the log and nowhere else, and a line saying nothing is
    // worse than a line saying the account did not explain itself.
    const outcome = unitWriteOutcomeFrom({ error: { code: 'P0001' }, status: 400 });
    expect(outcome.kind).toBe('refused');
    expect(outcome.kind === 'stored' ? '' : outcome.reason).not.toBe('');
  });
});

describe('owedPressFrom', () => {
  it('reads back a press this phone kept', () => {
    expect(owedPressFrom(JSON.stringify(METRIC))).toEqual(METRIC);
  });

  it('says nothing is owed where nothing was kept', () => {
    expect(owedPressFrom(null)).toBeNull();
  });

  it('says nothing is owed rather than raising over a value it cannot read', () => {
    // The gardener cannot press anything about this and there is nothing to
    // draw, so a value that will not parse is treated as no press at all rather
    // than as a reason to fail the launch.
    expect(owedPressFrom('{')).toBeNull();
    expect(owedPressFrom('{"length":"furlongs"}')).toBeNull();
  });
});

describe('sameUnits', () => {
  it('is what decides whether a press is still owed', () => {
    expect(sameUnits(METRIC, { ...METRIC })).toBe(true);
    expect(sameUnits(METRIC, IMPERIAL)).toBe(false);
    expect(sameUnits(METRIC, { ...METRIC, temperature: 'fahrenheit' })).toBe(false);
  });
});
