import { CROP_DIR } from '@trellis/config';
import { describe, expect, it } from 'vitest';

import { describeEntryCondition, formatLintIssues, lintCropSet, type LintIssue } from './lint.js';
import { loadCropRecords, parseCropRecord } from './load.js';
import type { CropRecord } from './schema.js';

async function records(): Promise<readonly CropRecord[]> {
  const { records: loaded, failures } = await loadCropRecords(CROP_DIR);
  expect(failures).toHaveLength(0);
  return loaded;
}

/** Deep-clones a record so a test can break one field without touching the file. */
function mutate(record: CropRecord, change: (draft: CropRecord) => void): CropRecord {
  const draft = structuredClone(record);
  change(draft);
  return draft;
}

/**
 * The six records the catalogue started from.
 *
 * The set is a floor rather than the whole list, because the catalogue grows and
 * a test that named every slug would have to be edited by every crop that lands.
 * What is worth holding is that none of the six ever quietly disappears and that
 * the whole set, however wide it gets, still passes every rule.
 */
const FOUNDING_SLUGS = [
  'basil',
  'cherry-tomato',
  'courgette',
  'cucumber',
  'radish',
  'squash',
] as const;

describe('the curated set', () => {
  it('loads every record and passes every rule', async () => {
    const all = await records();
    const slugs = all.map((record) => record.slug).sort();

    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs).toEqual(expect.arrayContaining([...FOUNDING_SLUGS]));
    expect(lintCropSet(all)).toEqual([]);
  });

  it('cites three independent references with at least one tier 1 on every group', async () => {
    for (const record of await records()) {
      const groups = [
        record.suitability,
        record.medium,
        record.sowing,
        record.water,
        record.harvest,
        ...(record.training === null ? [] : [record.training]),
        ...(record.heat === null ? [] : [record.heat]),
      ];
      for (const group of groups) {
        expect(group.sources.length).toBeGreaterThanOrEqual(3);
        expect(group.sources.some((source) => source.tier === 1)).toBe(true);
      }
    }
  });

  it('anchors every date-shaped field on a frost date or a temperature, never a month', async () => {
    for (const record of await records()) {
      const keys = Object.keys(record.sowing);
      expect(keys.some((key) => key.includes('month'))).toBe(false);
      expect(
        keys.some(
          (key) => key.includes('frost') || key.includes('soil_temp') || key.includes('transplant'),
        ),
      ).toBe(true);
    }
  });
});

describe('the flower sex field', () => {
  it('is answered by every record, because it is a fact about every plant', async () => {
    for (const record of await records()) {
      expect(record.flower_sexes.length).toBeGreaterThan(0);
    }
  });

  it('says perfect for the crops whose every flower can set fruit on its own', async () => {
    // A flower is either self-contained or it is not. Nothing carries a third
    // arrangement, and the perfect ones never list a single sex beside it.
    for (const record of await records()) {
      expect([['perfect'], ['male', 'female']]).toContainEqual(record.flower_sexes);
    }
    expect(
      (await records()).filter((record) => record.flower_sexes.includes('perfect')).length,
    ).toBeGreaterThan(0);
  });

  it('says male then female for every cucurbit, in the order they open', async () => {
    const cucurbits = (await records()).filter((record) => record.crop_family === 'cucurbit');

    expect(cucurbits.length).toBeGreaterThan(0);
    for (const record of cucurbits) {
      expect(record.flower_sexes).toStrictEqual(['male', 'female']);
    }
  });

  it('tells the gardener the first flowers falling is normal, on every crop that carries both', async () => {
    for (const record of await records()) {
      if (!record.flower_sexes.includes('male')) continue;
      const answer = record.problems.find(
        (problem) => problem.conditions_that_favour_it?.includes('nothing is wrong') === true,
      );

      expect(answer).toBeDefined();
      expect(answer?.stages_affected).toContain('flowering');
      expect(answer?.severity).toBe('low');
    }
  });

  it('refuses a perfect flower listed beside a single-sexed one', async () => {
    const radish = (await records()).find((row) => row.slug === 'radish');
    const broken = mutate(radish!, (draft) => {
      (draft as { flower_sexes: string[] }).flower_sexes = ['perfect', 'male'];
    });

    expect(lintCropSet([broken]).some((issue) => issue.rule === 'flower-sexes')).toBe(true);
  });

  it('refuses the same sex listed twice', async () => {
    const radish = (await records()).find((row) => row.slug === 'radish');
    const broken = mutate(radish!, (draft) => {
      (draft as { flower_sexes: string[] }).flower_sexes = ['perfect', 'perfect'];
    });

    expect(lintCropSet([broken]).some((issue) => issue.rule === 'flower-sexes')).toBe(true);
  });

  it('refuses a crop carrying both sexes whose record answers nothing at flowering', async () => {
    const cucumber = (await records()).find((row) => row.slug === 'cucumber');
    const broken = mutate(cucumber!, (draft) => {
      (draft as { problems: unknown[] }).problems = draft.problems.filter(
        (problem) => !problem.stages_affected.includes('flowering'),
      );
    });

    expect(lintCropSet([broken]).some((issue) => issue.rule === 'flower-sex-path')).toBe(true);
  });

  it('leaves a perfect-flowered crop free of that requirement', async () => {
    const radish = (await records()).find((row) => row.slug === 'radish');
    const broken = mutate(radish!, (draft) => {
      (draft as { problems: unknown[] }).problems = [];
    });

    expect(lintCropSet([broken]).some((issue) => issue.rule === 'flower-sex-path')).toBe(false);
  });

  it('refuses a record that does not answer the field at all', async () => {
    const radish = (await records()).find((row) => row.slug === 'radish');
    const broken = mutate(radish!, (draft) => {
      (draft as { flower_sexes?: unknown }).flower_sexes = undefined;
    });

    expect(parseCropRecord('radish.yaml', JSON.stringify(broken)).ok).toBe(false);
  });
});

describe('the pollination path', () => {
  it('carries a pollinate action on every crop whose sexes sit in separate flowers', async () => {
    const separate = (await records()).filter((record) => record.flower_sexes.includes('female'));

    expect(separate.length).toBeGreaterThan(0);
    for (const record of separate) {
      const flowering = record.stages.find((stage) => stage.stage_key === 'flowering');
      expect(flowering?.actions).toContain('pollinate');
    }
  });

  it('carries none on a crop whose every flower can set fruit on its own', async () => {
    for (const record of await records()) {
      if (!record.flower_sexes.includes('perfect')) continue;
      for (const stage of record.stages) expect(stage.actions).not.toContain('pollinate');
    }
  });

  it('refuses a crop carrying both sexes with no pollinate action anywhere', async () => {
    const squash = (await records()).find((row) => row.slug === 'squash');
    const broken = mutate(squash!, (draft) => {
      for (const stage of draft.stages) {
        (stage as { actions: string[] }).actions = stage.actions.filter(
          (action) => action !== 'pollinate',
        );
      }
    });

    expect(lintCropSet([broken]).some((issue) => issue.rule === 'pollination-path')).toBe(true);
  });

  it('refuses a perfect-flowered crop that claims one, because that invents a worry', async () => {
    const tomato = (await records()).find((row) => row.slug === 'cherry-tomato');
    const broken = mutate(tomato!, (draft) => {
      const flowering = draft.stages.find((stage) => stage.stage_key === 'flowering');
      (flowering as { actions: string[] }).actions = [...(flowering?.actions ?? []), 'pollinate'];
    });

    expect(lintCropSet([broken]).some((issue) => issue.rule === 'pollination-path')).toBe(true);
  });
});

describe('the training group', () => {
  it('is present on exactly the crops some stage pinches', async () => {
    const trained = (await records())
      .filter((record) => record.training !== null)
      .map((record) => record.slug)
      .sort();

    expect(trained).toEqual(['basil', 'celosia', 'cherry-tomato', 'marigold', 'sweet-pea']);
  });

  it('states the opposite pinch on the two crops that are pinched', async () => {
    const all = await records();
    const tomato = all.find((row) => row.slug === 'cherry-tomato');
    const basil = all.find((row) => row.slug === 'basil');

    expect(tomato?.training?.pinch_style).toBe('side_shoot');
    expect(tomato?.training?.growth_habit).toBe('indeterminate');
    // A herb is neither determinate nor indeterminate, so the field is absent
    // rather than filled with the nearest value.
    expect(basil?.training?.pinch_style).toBe('growing_tip');
    expect(basil?.training?.growth_habit).toBeUndefined();
  });

  it('refuses a pinch action with no training group behind it', async () => {
    const tomato = (await records()).find((row) => row.slug === 'cherry-tomato');
    const broken = mutate(tomato!, (draft) => {
      (draft as { training: unknown }).training = null;
    });

    expect(lintCropSet([broken]).some((issue) => issue.rule === 'training-path')).toBe(true);
  });

  it('refuses a training group no stage ever reaches', async () => {
    const tomato = (await records()).find((row) => row.slug === 'cherry-tomato');
    const broken = mutate(tomato!, (draft) => {
      for (const stage of draft.stages) {
        (stage as { actions: string[] }).actions = stage.actions.filter(
          (action) => action !== 'pinch',
        );
      }
    });

    expect(lintCropSet([broken]).some((issue) => issue.rule === 'training-path')).toBe(true);
  });
});

describe('the watering faults', () => {
  it('names the two that look like diseases on the crop that gets them', async () => {
    const all = await records();
    const tomato = all.find((row) => row.slug === 'cherry-tomato');

    expect(tomato?.water.consistency_faults).toStrictEqual(['Blossom end rot', 'Fruit splitting']);
    // Both are fruiting-stage faults, which is what makes the watering task say
    // so at the moment the gardener can still act on it.
    for (const name of tomato?.water.consistency_faults ?? []) {
      const problem = tomato?.problems.find((row) => row.name === name);
      expect(problem?.kind).toBe('disorder');
      expect(problem?.stages_affected).toContain('fruiting');
    }
  });

  it('leaves a crop whose sources state no such fault naming none', async () => {
    const radish = (await records()).find((row) => row.slug === 'radish');

    expect(radish?.water.consistency_faults).toStrictEqual([]);
  });

  it('refuses a fault the record carries no problem for', async () => {
    const tomato = (await records()).find((row) => row.slug === 'cherry-tomato');
    const broken = mutate(tomato!, (draft) => {
      (draft.water as { consistency_faults: string[] }).consistency_faults = ['Sun scald'];
    });

    expect(lintCropSet([broken]).some((issue) => issue.rule === 'water-consistency-faults')).toBe(
      true,
    );
  });

  it('refuses a pest named as something uneven watering causes', async () => {
    const tomato = (await records()).find((row) => row.slug === 'cherry-tomato');
    const broken = mutate(tomato!, (draft) => {
      (draft.water as { consistency_faults: string[] }).consistency_faults = ['Tomato hornworm'];
    });

    expect(lintCropSet([broken]).some((issue) => issue.rule === 'water-consistency-faults')).toBe(
      true,
    );
  });
});

describe('the ripeness cues', () => {
  it('are curated on every crop, because a date is not a ripeness cue', async () => {
    for (const record of await records()) {
      expect(record.harvest.ripeness_cues.length).toBeGreaterThan(0);
      for (const cue of record.harvest.ripeness_cues) expect(cue.length).toBeGreaterThan(0);
    }
  });

  it('say what going past them costs on the crops whose sources state a cost', async () => {
    const withoutCost = (await records())
      .filter((record) => record.harvest.overripe_cost === undefined)
      .map((record) => record.slug)
      .sort();

    // The exceptions are the stable half of this claim. Every record in this
    // list carries a conflict note saying why its sources state no cost:
    // nothing published says what a tomato left on the vine loses, what a
    // carrot, a parsnip, a turnip or a kohlrabi left in the ground loses, what
    // a cantaloupe left after it slips loses, what a kale or a mustard leaf
    // left on the plant loses, what a dull aubergine costs, or what a celosia
    // head left standing costs. Every other crop says what waiting costs.
    expect(withoutCost).toEqual([
      'aubergine',
      'cantaloupe',
      'carrot',
      'celosia',
      'cherry-tomato',
      'kale',
      'kohlrabi',
      'mustard',
      'parsnip',
      'turnip',
    ]);
  });

  it('refuses a cue written as a body-part comparison', async () => {
    const radish = (await records()).find((row) => row.slug === 'radish');
    const broken = mutate(radish!, (draft) => {
      (draft.harvest as { ripeness_cues: string[] }).ripeness_cues = [
        'The root is about the size of your thumb',
      ];
    });

    expect(parseCropRecord('radish.yaml', JSON.stringify(broken)).ok).toBe(false);
  });
});

describe('the succession habit', () => {
  it('is answered by every record, because a gap is not the same claim as a no', async () => {
    for (const record of await records()) {
      expect(['interval', 'single_sowing']).toContain(record.sowing.succession_habit);
    }
  });

  it('carries an interval only on the crop whose sources publish one', async () => {
    const repeated = (await records()).filter(
      (record) => record.sowing.succession_habit === 'interval',
    );

    expect(repeated.map((record) => record.slug)).toContain('radish');
    for (const record of repeated) {
      expect(record.sowing.succession_interval_days).toBeDefined();
    }
    // Utah State says 10 day intervals, Clemson seven to 10, Maryland every
    // five. The range covers all three and averages none of them.
    const radish = (await records()).find((record) => record.slug === 'radish');
    expect(radish?.sowing.succession_interval_days).toStrictEqual({ min: 5, max: 10 });
  });

  it('leaves no interval on a crop sown once a season', async () => {
    for (const record of await records()) {
      if (record.sowing.succession_habit === 'interval') continue;
      expect(record.sowing.succession_interval_days).toBeUndefined();
    }
  });

  it('refuses a crop that repeats and states no interval', async () => {
    const radish = (await records()).find((row) => row.slug === 'radish');
    const broken = mutate(radish!, (draft) => {
      delete (draft.sowing as { succession_interval_days?: unknown }).succession_interval_days;
    });

    expect(parseCropRecord('radish.yaml', JSON.stringify(broken)).ok).toBe(false);
  });

  it('refuses a crop sown once a season that states one anyway', async () => {
    const basil = (await records()).find((row) => row.slug === 'basil');
    const broken = mutate(basil!, (draft) => {
      (draft.sowing as { succession_interval_days?: unknown }).succession_interval_days = {
        min: 7,
        max: 7,
      };
    });

    expect(parseCropRecord('basil.yaml', JSON.stringify(broken)).ok).toBe(false);
  });

  it('refuses a succession crop the scheduler could never sow', async () => {
    // Cherry tomato is never direct sown, and a succession sowing is a direct
    // sowing, so declaring the habit on it would be declaring a habit nothing
    // acts on.
    const tomato = (await records()).find((row) => row.slug === 'cherry-tomato');
    const broken = mutate(tomato!, (draft) => {
      (draft.sowing as { succession_habit: string }).succession_habit = 'interval';
      (draft.sowing as { succession_interval_days?: unknown }).succession_interval_days = {
        min: 14,
        max: 14,
      };
    });

    const issues = lintCropSet([broken]).filter((issue) => issue.rule === 'succession-path');
    expect(issues.map((issue) => issue.path)).toContain('sowing.propagation_methods');
    expect(issues.map((issue) => issue.path)).toContain(
      'sowing.sow_outdoor_weeks_relative_to_last_frost',
    );
  });

  it('refuses a late sowing on a crop nothing could ever sow late', async () => {
    // Cherry tomato is never sown outdoors, so claiming a late outdoor sowing on
    // it is a claim the generator cannot act on: it reads as curated on the
    // record and behaves exactly as `none` does in the product.
    const tomato = (await records()).find((row) => row.slug === 'cherry-tomato');
    const broken = mutate(tomato!, (draft) => {
      (draft.sowing as { late_sowing_habit: string }).late_sowing_habit = 'counted_back_from_frost';
    });

    const issues = lintCropSet([broken]).filter((issue) => issue.rule === 'late-sowing-path');
    expect(issues.map((issue) => issue.path)).toContain('sowing.propagation_methods');
    expect(issues.map((issue) => issue.path)).toContain(
      'sowing.sow_outdoor_weeks_relative_to_last_frost',
    );
  });

  it('refuses a late sowing on a crop whose record gives it no span to count back', async () => {
    // The late window's closing date is days to maturity counted back from the
    // frost, so a record that publishes no span from sowing to picking cannot
    // date one. Kale is the real case behind this: it states the transplant path
    // alone and therefore states `none`.
    const radish = (await records()).find((row) => row.slug === 'radish');
    const broken = mutate(radish!, (draft) => {
      (draft.sowing as { days_to_maturity_basis: string }).days_to_maturity_basis = 'last_frost';
    });

    expect(
      lintCropSet([broken]).some(
        (issue) =>
          issue.rule === 'late-sowing-path' && issue.path === 'sowing.days_to_maturity_basis',
      ),
    ).toBe(true);
  });

  it('refuses an interval too long to fit twice inside the sowing window', async () => {
    const radish = (await records()).find((row) => row.slug === 'radish');
    const broken = mutate(radish!, (draft) => {
      // The window is 10 weeks wide, so 90 days never fits a second sowing in.
      (draft.sowing as { succession_interval_days?: unknown }).succession_interval_days = {
        min: 90,
        max: 90,
      };
    });

    expect(
      lintCropSet([broken]).some(
        (issue) =>
          issue.rule === 'succession-path' && issue.path === 'sowing.succession_interval_days',
      ),
    ).toBe(true);
  });

  it('refuses a basis that gives no span from sowing to harvest', async () => {
    const radish = (await records()).find((row) => row.slug === 'radish');
    const broken = mutate(radish!, (draft) => {
      (draft.sowing as { days_to_maturity_basis: string }).days_to_maturity_basis = 'last_frost';
    });

    expect(
      lintCropSet([broken]).some(
        (issue) =>
          issue.rule === 'succession-path' && issue.path === 'sowing.days_to_maturity_basis',
      ),
    ).toBe(true);
  });
});

describe('the citation gate', () => {
  it('rejects a group with fewer than three references', async () => {
    const [record] = await records();
    const broken = mutate(record!, (draft) => {
      (draft.water as { sources: unknown[] }).sources = draft.water.sources.slice(0, 2);
    });
    const result = parseCropRecord('radish.yaml', JSON.stringify(broken));
    expect(result.ok).toBe(false);
  });
});

describe('bounds checking', () => {
  it('catches a Fahrenheit figure recorded in a Celsius field', async () => {
    const radish = (await records()).find((row) => row.slug === 'radish');
    const broken = mutate(radish!, (draft) => {
      (draft.sowing as { soil_temp_germination_min_c?: number }).soil_temp_germination_min_c = 55;
    });
    const issues = lintCropSet([broken]);
    expect(issues.some((issue) => issue.message.includes('Fahrenheit'))).toBe(true);
  });

  it('catches a sowing depth that does not scale with the seed', async () => {
    const basil = (await records()).find((row) => row.slug === 'basil');
    const broken = mutate(basil!, (draft) => {
      (draft.sowing.sow_depth_mm as { max: number }).max = 60;
    });
    const issues = lintCropSet([broken]);
    expect(
      issues.some((issue) => issue.rule === 'bounds' && issue.path.includes('sow_depth_mm')),
    ).toBe(true);
  });

  it('catches a sowing gap recorded in inches rather than centimetres', async () => {
    const radish = (await records()).find((row) => row.slug === 'radish');
    const broken = mutate(radish!, (draft) => {
      // 400 is past the ceiling on a row spacing however the figure was meant.
      (draft.sowing as { sow_spacing_cm?: { min: number; max: number } }).sow_spacing_cm = {
        min: 400,
        max: 400,
      };
    });
    const issues = lintCropSet([broken]);
    expect(
      issues.some((issue) => issue.rule === 'bounds' && issue.path.includes('sow_spacing_cm')),
    ).toBe(true);
  });

  it('catches a percentage typed into the pH field', async () => {
    const basil = (await records()).find((row) => row.slug === 'basil');
    const broken = mutate(basil!, (draft) => {
      (draft.medium as { ph?: { min: number; max: number } }).ph = { min: 65, max: 65 };
    });
    const issues = lintCropSet([broken]);
    expect(
      issues.some((issue) => issue.rule === 'bounds' && issue.path.includes('medium.ph')),
    ).toBe(true);
  });
});

describe('the drawn shape against the crop category', () => {
  it('lets a crop harvested below ground be a root or a tuber, because the category cannot tell', async () => {
    const radish = (await records()).find((row) => row.slug === 'radish');

    for (const archetype of ['root', 'tuber'] as const) {
      const drawn = mutate(radish!, (draft) => {
        (draft.appearance as { archetype: string }).archetype = archetype;
      });
      expect(lintCropSet([drawn]).some((issue) => issue.rule === 'appearance-category')).toBe(
        false,
      );
    }
  });

  it('still refuses a root crop drawn as something that grows above ground', async () => {
    const radish = (await records()).find((row) => row.slug === 'radish');
    const broken = mutate(radish!, (draft) => {
      (draft.appearance as { archetype: string }).archetype = 'tree';
    });

    expect(lintCropSet([broken]).some((issue) => issue.rule === 'appearance-category')).toBe(true);
  });

  it('refuses tree fruit drawn as anything but a tree, which is the one shape it can be', async () => {
    const radish = (await records()).find((row) => row.slug === 'radish');
    const broken = mutate(radish!, (draft) => {
      (draft as { crop_category: string }).crop_category = 'tree_fruit';
    });

    expect(lintCropSet([broken]).some((issue) => issue.rule === 'appearance-category')).toBe(true);
  });
});

describe('the consistency linter', () => {
  it('catches a container-suitable crop whose fill would leave a pot empty', async () => {
    const radish = (await records()).find((row) => row.slug === 'radish');
    const broken = mutate(radish!, (draft) => {
      (draft.medium as { media: string[] }).media = ['garden_soil'];
    });
    const issues = lintCropSet([broken]);
    expect(issues.some((issue) => issue.rule === 'medium-coherence')).toBe(true);
    expect(issues.some((issue) => issue.message.includes('allows a pot'))).toBe(true);
  });

  it('catches a fill no place the crop grows could hold', async () => {
    const basil = (await records()).find((row) => row.slug === 'basil');
    const broken = mutate(basil!, (draft) => {
      (draft.suitability as { container_kinds: string[] }).container_kinds = ['pot'];
    });
    const issues = lintCropSet([broken]);
    expect(issues.some((issue) => issue.message.includes('garden_soil, and no place'))).toBe(true);
  });

  it('catches the two spacings entered the wrong way round', async () => {
    const radish = (await records()).find((row) => row.slug === 'radish');
    const broken = mutate(radish!, (draft) => {
      // The record's own two figures, swapped. Both are plausible spacings on
      // their own, so nothing but this rule would notice.
      const sown = draft.sowing.sow_spacing_cm;
      const standing = draft.sowing.spacing_in_row_cm;
      (draft.sowing as { sow_spacing_cm?: typeof standing }).sow_spacing_cm = standing;
      (draft.sowing as { spacing_in_row_cm?: typeof sown }).spacing_in_row_cm = sown;
    });
    const issues = lintCropSet([broken]);
    expect(issues.some((issue) => issue.rule === 'spacing-path')).toBe(true);
    expect(issues.some((issue) => issue.message.includes('wrong way round'))).toBe(true);
  });

  it('catches a sowing gap on a crop that is only ever started under cover', async () => {
    const tomato = (await records()).find((row) => row.slug === 'cherry-tomato');
    const broken = mutate(tomato!, (draft) => {
      (draft.sowing as { sow_spacing_cm?: { min: number; max: number } }).sow_spacing_cm = {
        min: 45.7,
        max: 45.7,
      };
    });
    const issues = lintCropSet([broken]);
    expect(issues.some((issue) => issue.rule === 'spacing-path')).toBe(true);
    expect(issues.some((issue) => issue.message.includes('cannot be direct sown'))).toBe(true);
  });

  it('leaves the record alone where the sowing gap is honestly absent', async () => {
    const basil = (await records()).find((row) => row.slug === 'basil');
    expect(basil?.sowing.sow_spacing_cm).toBeUndefined();
    expect(lintCropSet([basil!]).some((issue) => issue.rule === 'spacing-path')).toBe(false);
  });

  it('catches a sun band that disagrees with the hours beside it', async () => {
    const radish = (await records()).find((row) => row.slug === 'radish');
    const broken = mutate(radish!, (draft) => {
      (draft.suitability as { sun_hours_min: number }).sun_hours_min = 2;
    });
    expect(lintCropSet([broken]).some((issue) => issue.rule === 'sun-band-agreement')).toBe(true);
  });

  it('catches a very tender crop sown before the last frost', async () => {
    const basil = (await records()).find((row) => row.slug === 'basil');
    const broken = mutate(basil!, (draft) => {
      (
        draft.sowing as { sow_outdoor_weeks_relative_to_last_frost?: { min: number; max: number } }
      ).sow_outdoor_weeks_relative_to_last_frost = { min: -3, max: 0 };
    });
    expect(lintCropSet([broken]).some((issue) => issue.rule === 'frost-safety')).toBe(true);
  });

  it('catches a heat group pointing at a stage the record does not have', async () => {
    // A stage key off the spine would silence the interrupt everywhere without
    // saying so, which is the failure mode worth a rule.
    const radish = (await records()).find((row) => row.slug === 'radish');
    const broken = mutate(radish!, (draft) => {
      draft.heat?.stages_at_risk.push('fruiting');
    });
    expect(lintCropSet([broken]).some((issue) => issue.rule === 'heat-stages')).toBe(true);
  });

  it('catches a heat group whose two temperature bands are the wrong way round', async () => {
    const tomato = (await records()).find((row) => row.slug === 'cherry-tomato');
    const broken = mutate(tomato!, (draft) => {
      if (draft.heat?.night_min_temp_c === undefined) return;
      draft.heat.night_min_temp_c = { min: 40, max: 40 };
    });
    expect(lintCropSet([broken]).some((issue) => issue.rule === 'heat-night-band')).toBe(true);
  });

  it('catches a heat onset the crop would already be over on the day it is sown', async () => {
    const radish = (await records()).find((row) => row.slug === 'radish');
    const broken = mutate(radish!, (draft) => {
      if (draft.heat === null) return;
      draft.heat.day_max_temp_c = { min: 3, max: 3 };
    });
    const issues = lintCropSet([broken]);
    expect(issues.some((issue) => issue.rule === 'heat-above-germination')).toBe(true);
    // And the bounds table catches it too, because a heat onset that low is a
    // germination figure in the wrong field.
    expect(issues.some((issue) => issue.rule === 'bounds' && issue.path.includes('heat'))).toBe(
      true,
    );
  });

  it('leaves a crop with no curated heat group alone', async () => {
    const basil = (await records()).find((row) => row.slug === 'basil');

    expect(basil?.heat).toBeNull();
    expect(lintCropSet([basil!]).some((issue) => issue.rule.startsWith('heat-'))).toBe(false);
  });

  it('catches stage durations that cannot produce the stated days to maturity', async () => {
    const radish = (await records()).find((row) => row.slug === 'radish');
    const broken = mutate(radish!, (draft) => {
      for (const stage of draft.stages) {
        if (stage.typical_duration_days === undefined) continue;
        stage.typical_duration_days.min = 100;
        stage.typical_duration_days.max = 120;
      }
    });
    expect(lintCropSet([broken]).some((issue) => issue.rule === 'stage-duration-sum')).toBe(true);
  });

  it('catches a greenhouse group that leaves a reachable stage silent', async () => {
    const tomato = (await records()).find((row) => row.slug === 'cherry-tomato');
    const broken = mutate(tomato!, (draft) => {
      (draft.greenhouse as { targets: unknown[] }).targets = draft.greenhouse.targets.slice(0, 3);
    });
    expect(lintCropSet([broken]).some((issue) => issue.rule === 'greenhouse-coverage')).toBe(true);
  });

  it('catches a ventilation trigger that is not the top of the stage day band', async () => {
    const tomato = (await records()).find((row) => row.slug === 'cherry-tomato');
    const broken = mutate(tomato!, (draft) => {
      const target = draft.greenhouse.targets[0];
      if (target !== undefined)
        (target as { ventilation_trigger_temp_c: number }).ventilation_trigger_temp_c = 40;
    });
    expect(lintCropSet([broken]).some((issue) => issue.rule === 'ventilation-trigger')).toBe(true);
  });

  it('catches an annual carrying a perennial group', async () => {
    const radish = (await records()).find((row) => row.slug === 'radish');
    const broken = mutate(radish!, (draft) => {
      (draft as { perennial: unknown }).perennial = {
        years_to_first_harvest: { min: 2, max: 3 },
        confidence: 'high',
        sources: [],
      };
    });
    expect(lintCropSet([broken]).some((issue) => issue.rule === 'lifecycle-perennial')).toBe(true);
  });

  it('catches a support requirement with no stage that installs it', async () => {
    const tomato = (await records()).find((row) => row.slug === 'cherry-tomato');
    const broken = mutate(tomato!, (draft) => {
      for (const stage of draft.stages) {
        (stage as { actions: string[] }).actions = stage.actions.filter(
          (action) => action !== 'support',
        );
      }
    });
    expect(lintCropSet([broken]).some((issue) => issue.rule === 'support-path')).toBe(true);
  });

  it('catches two records claiming the same species', async () => {
    const all = await records();
    const twin = mutate(all[0]!, (draft) => {
      (draft as { slug: string }).slug = 'radish-twin';
    });
    expect(lintCropSet([...all, twin]).some((issue) => issue.rule === 'unique-species')).toBe(true);
  });

  it('catches one reference recorded at two different tiers', async () => {
    const all = await records();
    const broken = mutate(all[0]!, (draft) => {
      (draft as { slug: string }).slug = 'radish-variant';
      (draft as { scientific_name: string }).scientific_name =
        'Raphanus sativus var. longipinnatus';
      const source = draft.water.sources[0];
      if (source !== undefined) (source as { tier: number }).tier = 3;
    });
    expect(lintCropSet([...all, broken]).some((issue) => issue.rule === 'source-identity')).toBe(
      true,
    );
  });

  it('catches two crops on one silhouette that would be the same drawing', async () => {
    const all = await records();
    const courgette = all.find((row) => row.slug === 'courgette');
    const twin = mutate(
      all.find((row) => row.slug === 'cucumber')!,
      (draft) => {
        (draft.appearance as { leaf: string }).leaf = courgette!.appearance.leaf;
        (draft.appearance as { crop_part: string }).crop_part = courgette!.appearance.crop_part;
      },
    );
    expect(
      lintCropSet([courgette!, twin]).some((issue) => issue.rule === 'shared-silhouette'),
    ).toBe(true);
  });

  it('lets two crops share a silhouette once either colour differs', async () => {
    const all = await records();
    const courgette = all.find((row) => row.slug === 'courgette');
    const twin = mutate(
      all.find((row) => row.slug === 'cucumber')!,
      (draft) => {
        (draft.appearance as { crop_part: string }).crop_part = courgette!.appearance.crop_part;
      },
    );
    expect(
      lintCropSet([courgette!, twin]).some((issue) => issue.rule === 'shared-silhouette'),
    ).toBe(false);
  });

  it('catches a value used in a record that the enumeration marks reserved', async () => {
    const radish = (await records()).find((row) => row.slug === 'radish');
    // `rosaceae` is declared for the post-v1 fruit pass and no record carries it
    // yet, which is what `reserved` means in `data/enums/crop_family.yaml`.
    const broken = mutate(radish!, (draft) => {
      (draft as { crop_family: string }).crop_family = 'rosaceae';
    });
    expect(lintCropSet([broken]).some((issue) => issue.rule === 'enum-reserved')).toBe(true);
  });
});

describe('what a crop claiming it can be sown in place has to publish', () => {
  it('refuses a direct sowing with no standing spacing', async () => {
    // The silence this rule closes. `spacing` is a required slot on both direct
    // sowing templates and both state it twice, so a record omitting the figure
    // produced a candidate the validator dropped: the crop was chosen, no card
    // was ever offered for it, and there was no Done to press.
    const radish = (await records()).find((row) => row.slug === 'radish');
    const broken = mutate(radish!, (draft) => {
      (draft.sowing as { spacing_in_row_cm?: unknown }).spacing_in_row_cm = undefined;
    });
    const issues = lintCropSet([broken]).filter(
      (issue) => issue.path === 'sowing.spacing_in_row_cm',
    );

    expect(issues).toHaveLength(1);
    expect(issues[0]?.rule).toBe('propagation-completeness');
    expect(issues[0]?.message).toContain('chosen and never sown');
  });

  it('leaves a crop that is only ever started under cover alone', async () => {
    // The figure is asked for because the crop claims a row of seed in the
    // ground. Sweet pepper claims none, so no direct sowing card could ever
    // state a spacing for it.
    const pepper = (await records()).find((row) => row.slug === 'sweet-pepper');
    const broken = mutate(pepper!, (draft) => {
      (draft.sowing as { spacing_in_row_cm?: unknown }).spacing_in_row_cm = undefined;
    });

    expect(
      lintCropSet([broken]).filter((issue) => issue.rule === 'propagation-completeness'),
    ).toHaveLength(0);
  });
});

describe('the route a plant sown in place can walk', () => {
  it('catches a stage a plant sown in place could never leave', async () => {
    // The fault pull request 212 named. Broccoli publishes both routes and gates
    // `vegetative` on a completed planting-out job, which a plant standing where
    // it was sown is never offered.
    const broccoli = (await records()).find((row) => row.slug === 'broccoli');
    const broken = mutate(broccoli!, (draft) => {
      for (const stage of draft.stages) {
        (stage as { entry_condition_direct_sown?: unknown }).entry_condition_direct_sown =
          undefined;
      }
    });
    const issues = lintCropSet([broken]);
    expect(issues.some((issue) => issue.rule === 'direct-sown-route')).toBe(true);
    expect(issues.some((issue) => issue.message.includes('stand at the stage before it'))).toBe(
      true,
    );
  });

  it('leaves a crop that is only ever started under cover alone', async () => {
    // Cherry tomato gates `vegetative` on the same job and publishes only the
    // one route, so the gate is the whole truth about it.
    const tomato = (await records()).find((row) => row.slug === 'cherry-tomato');
    expect(
      lintCropSet([tomato!]).filter((issue) => issue.rule === 'direct-sown-route'),
    ).toHaveLength(0);
  });

  it('catches a second condition on a crop that cannot be sown in place', async () => {
    const tomato = (await records()).find((row) => row.slug === 'cherry-tomato');
    const broken = mutate(tomato!, (draft) => {
      const stage = draft.stages.find((one) => one.stage_key === 'vegetative');
      (stage as { entry_condition_direct_sown?: unknown }).entry_condition_direct_sown = {
        kind: 'user_observation',
        prompt: 'Has the plant made a bush of proper leaves?',
      };
    });
    const issues = lintCropSet([broken]);
    expect(issues.some((issue) => issue.message.includes('would ever read this condition'))).toBe(
      true,
    );
  });

  it('catches a second condition that is the same job written twice', async () => {
    const broccoli = (await records()).find((row) => row.slug === 'broccoli');
    const broken = mutate(broccoli!, (draft) => {
      const stage = draft.stages.find((one) => one.stage_key === 'vegetative');
      (stage as { entry_condition_direct_sown?: unknown }).entry_condition_direct_sown = {
        kind: 'task_completed',
        family: 'transplant',
      };
    });
    const issues = lintCropSet([broken]);
    expect(issues.some((issue) => issue.message.includes('never offered this job'))).toBe(true);
  });
});

describe('the route a plant raised under cover has to walk', () => {
  it('catches a record that hardens a plant off and never plants it out', async () => {
    // Finding 1 of MVP walkthrough 7, as a rule. Courgette listed `harden_off`
    // among its `seedling` actions, stated a fortnight of it, and gated
    // `vegetative` on a look. So the run had nothing to lead to: no rule could
    // offer the move into the ground, the run stopped the moment the stage
    // question carried the plant off `seedling`, and the season went on picking
    // from a plant the record still said was in a tray.
    const courgette = (await records()).find((row) => row.slug === 'courgette');
    const broken = mutate(courgette!, (draft) => {
      const stage = draft.stages.find((one) => one.stage_key === 'vegetative');
      if (stage?.entry_condition_direct_sown === undefined) throw new Error('no second condition');
      (stage as { entry_condition: unknown }).entry_condition = stage.entry_condition_direct_sown;
      (stage as { entry_condition_direct_sown?: unknown }).entry_condition_direct_sown = undefined;
    });
    const issues = lintCropSet([broken]).filter((issue) => issue.rule === 'planting-out-route');

    expect(issues).toHaveLength(1);
    expect(issues[0]?.message).toContain('can never be planted out');
  });

  it('catches a record that states a run no stage ever asks for', async () => {
    // The other half, and mustard was it. `propagation-completeness` already
    // insists a crop raised under cover states a hardening-off period, and
    // `ruleHardenOff` reads the stage the plant stands at, so a period no stage
    // asks for is a run the plants can never earn a day of and a planting out
    // held on it every morning until the season ends.
    const courgette = (await records()).find((row) => row.slug === 'courgette');
    const broken = mutate(courgette!, (draft) => {
      for (const stage of draft.stages) {
        (stage as { actions: string[] }).actions = stage.actions.filter(
          (action) => action !== 'harden_off',
        );
      }
    });
    const issues = lintCropSet([broken]).filter((issue) => issue.rule === 'planting-out-route');

    expect(issues).toHaveLength(1);
    expect(issues[0]?.message).toContain('no stage asks for hardening off');
  });

  it('leaves a crop that is only ever sown where it will grow alone', async () => {
    // Radish states one route and it is the bed itself, so there is no tray for
    // a plant to leave and neither half of the rule has anything to say.
    const radish = (await records()).find((row) => row.slug === 'radish');

    expect(
      lintCropSet([radish!]).filter((issue) => issue.rule === 'planting-out-route'),
    ).toHaveLength(0);
  });

  it('passes every curated record as the catalogue stands', async () => {
    expect(
      lintCropSet(await records()).filter((issue) => issue.rule === 'planting-out-route'),
    ).toHaveLength(0);
  });
});

describe('the record loader', () => {
  it('refuses a record whose slug and filename disagree', async () => {
    const radish = (await records()).find((row) => row.slug === 'radish');
    const result = parseCropRecord('turnip.yaml', JSON.stringify(radish));
    expect(result.ok).toBe(false);
    expect(result.ok ? '' : result.error.problem).toContain('must agree');
  });

  it('reports a malformed file without throwing', () => {
    const result = parseCropRecord('broken.yaml', 'slug: [unclosed');
    expect(result.ok).toBe(false);
  });
});

describe('the issue report', () => {
  const issue = (crop: string, rule: string): LintIssue => ({
    rule,
    crop,
    path: 'suitability.sun_hours_min',
    message: 'A message the curator has to be able to act on.',
  });

  it('says so plainly when there is nothing to report', () => {
    expect(formatLintIssues([])).toBe('No consistency issues.');
  });

  it('groups by crop so a curator works through one file at a time', () => {
    const report = formatLintIssues([
      issue('radish', 'bounds'),
      issue('basil', 'sun-band-agreement'),
      issue('radish', 'stage-spine'),
    ]);
    const lines = report.split('\n').filter((line) => line.endsWith(':'));

    expect(lines).toStrictEqual(['radish:', 'basil:']);
    expect(report).toContain('3 issues.');
  });

  it('counts one issue in the singular', () => {
    expect(formatLintIssues([issue('radish', 'bounds')])).toContain('1 issue.');
  });
});

describe('the entry condition description', () => {
  it('describes every kind the schema allows', () => {
    expect(describeEntryCondition({ kind: 'task_completed', family: 'sow.direct' })).toContain(
      'sow.direct',
    );
    expect(describeEntryCondition({ kind: 'user_observation', prompt: 'Any leaves?' })).toContain(
      'Any leaves?',
    );
    expect(describeEntryCondition({ kind: 'elapsed_days', days: 7 })).toContain('7 days');
    expect(describeEntryCondition({ kind: 'soil_temp_reached', soil_temp_c: 10 })).toContain('10');
    expect(describeEntryCondition({ kind: 'photoperiod_reached', daylight_hours: 14 })).toContain(
      '14',
    );
  });

  it('names the frost the weeks are counted from, since both anchors exist', () => {
    expect(
      describeEntryCondition({ kind: 'date_relative_to_frost', weeks_after_last_frost: 2 }),
    ).toContain('last spring frost');
    expect(
      describeEntryCondition({ kind: 'date_relative_to_frost', weeks_after_first_frost: -3 }),
    ).toContain('first autumn frost');
  });
});
