import type { CropRecord } from '@trellis/crop-schema/pure';
import { defaultUnitPreferences, type ClimateCell, type UnitPreferences } from '@trellis/domain';
import type { ContainerFacts } from '@trellis/task-engine';
import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { lengthIn } from './bands';
import {
  GROWING_CONDITIONS,
  conditionsFor,
  firstUnmet,
  refusesGrowAnyway,
  refusingCondition,
  type ConditionReport,
  type GrowingCondition,
  type SpaceFacts,
} from './conditions';
import { struggleFor } from './shortlist';

/**
 * What the condition matrix answers, and the ladder it replaced.
 *
 * The captain's playtest of 11 September 2026 is what this measures: the
 * sentence on a catalogue card was "incorrect most of the time", and what they
 * asked for is a fixed list of conditions each ticked or crossed against this
 * garden. The defect was the shape rather than the wording, because the old
 * narrowing stopped at the first refusal it found and the gardener read one
 * true fact chosen out of an unknown number of them.
 *
 * So the claims below are about the whole set rather than about one row: every
 * condition is answered for every crop, two refusals are both reported, and the
 * ladder the rest of the product still reads is the same list read down to its
 * first cross.
 */

/** The real derived Minneapolis cell, which is the one the seeded season carries. */
const MINNEAPOLIS: ClimateCell = loadSeason().climate;

/** The account settings that place decides, which is imperial and Fahrenheit. */
const UNITS: UnitPreferences = defaultUnitPreferences('US');

/** One curated record by slug, so a catalogue that lost it fails loudly. */
function recordFor(slug: string): CropRecord {
  const crop = CROP_CATALOGUE[slug];
  if (crop === undefined) throw new Error(`No curated record for ${slug}.`);
  return crop;
}

/** A day inside the spring band of most of the catalogue here. */
const MAY = new Date('2027-05-10T00:00:00.000Z');

/**
 * The sun floor thirty-two of the thirty-five curated records state.
 *
 * The catalogue's own middle, and the figure a bed nobody had watched used to
 * be stored at, which is why a tick there reached almost every card.
 */
const SIX_HOURS = 6;

/** A garden made of whatever containers are named, sunny and outdoors. */
function gardenOf(containers: readonly ContainerFacts[], sunHours = 8): SpaceFacts {
  return {
    exposure: 'outdoor',
    containers,
    sunHours,
    climate: MINNEAPOLIS,
    today: MAY,
  };
}

/** The same garden with nobody having watched the sun, which is what `not_sure` writes. */
function unwatched(facts: SpaceFacts): SpaceFacts {
  return { ...facts, sunHours: undefined };
}

/** Everything the comparison needs beside the crop and the garden. */
function reportFor(crop: CropRecord, facts: SpaceFacts): ConditionReport {
  return conditionsFor({
    crop,
    facts,
    depthOf: (centimetres) => lengthIn(centimetres, UNITS),
    containerName: 'the bed',
  });
}

/** Which conditions this garden does not meet for this crop, in the report's order. */
function crossedIn(report: ConditionReport): readonly GrowingCondition[] {
  return report.verdicts.filter((verdict) => verdict.mark === 'unmet').map((v) => v.condition);
}

/** What one named condition answered. */
function markOf(report: ConditionReport, condition: GrowingCondition): string {
  const verdict = report.verdicts.find((found) => found.condition === condition);
  if (verdict === undefined) throw new Error(`No verdict for ${condition}.`);
  return verdict.mark;
}

describe('the set of conditions', () => {
  it('names each one once', () => {
    expect(new Set(GROWING_CONDITIONS).size).toBe(GROWING_CONDITIONS.length);
  });

  it('is answered whole for every curated crop, in its own order', () => {
    // The whole point of a matrix rather than a ladder: a card lists the same
    // rows for every plant there is, so a crop refused on its first row still
    // answers every row under it.
    const bed = gardenOf([{ kind: 'raised_bed', depthCm: 30 }]);
    for (const crop of Object.values(CROP_CATALOGUE)) {
      const report = reportFor(crop, bed);
      expect(report.verdicts.map((verdict) => verdict.condition)).toStrictEqual([
        ...GROWING_CONDITIONS,
      ]);
    }
  });

  it('carries a reason on every cross and on nothing else', () => {
    const tray = gardenOf([{ kind: 'windowsill_tray', depthCm: 4 }], 2);
    for (const crop of Object.values(CROP_CATALOGUE)) {
      for (const verdict of reportFor(crop, tray).verdicts) {
        if (verdict.mark === 'unmet') expect(verdict.struggle?.reason).toBeTruthy();
        else expect(verdict.struggle).toBeNull();
      }
    }
  });
});

describe('a garden that fails a crop more than one way', () => {
  it('crosses every row it fails rather than the first', () => {
    // A shallow tray, of a kind the carrot's record does not name, in two hours
    // of sun. The ladder reported the container and stopped, so a gardener who
    // went and got a deeper one met the sun refusal for the first time.
    const report = reportFor(
      recordFor('carrot'),
      gardenOf([{ kind: 'windowsill_tray', depthCm: 4 }], 2),
    );
    expect(crossedIn(report)).toStrictEqual(['container_kind', 'rooting_depth', 'sunlight']);
  });

  it('is the same list the ladder walks, read down to its first cross', () => {
    // `struggleFor` is `firstUnmet` of this report and not a walk of its own, so
    // every surface that still takes one struggle reads the row the matrix put
    // first. Swept over the whole catalogue and four gardens rather than
    // asserted on one crop.
    const gardens = [
      gardenOf([{ kind: 'raised_bed', depthCm: 30 }]),
      gardenOf([{ kind: 'windowsill_tray', depthCm: 4 }], 2),
      gardenOf([{ kind: 'pot', depthCm: 20 }], 5),
      gardenOf([{ kind: 'grow_bag', depthCm: 40 }], 8),
    ];
    for (const facts of gardens) {
      for (const crop of Object.values(CROP_CATALOGUE)) {
        expect(
          struggleFor(crop, facts, (centimetres) => lengthIn(centimetres, UNITS), 'the bed'),
        ).toStrictEqual(firstUnmet(reportFor(crop, facts)));
      }
    }
  });
});

describe('depth and the kind of container', () => {
  it('is measured against the containers the crop is grown in', () => {
    // A carrot is grown in every kind of container there is except a windowsill
    // tray, so the tray is the one thing a space can hold that it can never
    // stand in. Two spaces hold one of each, the right kind deep in the first
    // and shallow in the second, because a crop stands in one container:
    // measuring the deepest thing in the space regardless would tick the depth
    // row off the tray and let the second garden through as fitting.
    const carrot = recordFor('carrot');
    const mixed = gardenOf([
      { kind: 'windowsill_tray', depthCm: 4 },
      { kind: 'raised_bed', depthCm: 60 },
    ]);
    expect(carrot.suitability.container_kinds).not.toContain('windowsill_tray');
    expect(crossedIn(reportFor(carrot, mixed))).not.toContain('rooting_depth');

    const shallowOfTheRightKind = gardenOf([
      { kind: 'raised_bed', depthCm: 4 },
      { kind: 'windowsill_tray', depthCm: 60 },
    ]);
    expect(crossedIn(reportFor(carrot, shallowOfTheRightKind))).toStrictEqual(['rooting_depth']);
  });
});

describe('the fill of a container', () => {
  /** Celosia is the one record that grows in the ground and in nothing else. */
  const CELOSIA = recordFor('celosia');

  it('is unanswered where the gardener has not been asked', () => {
    // Setting up never asks what is in the bed, so every garden it writes leaves
    // this row unanswered. Reading that silence as a wrong fill would put a
    // cross on every crop in the catalogue.
    const report = reportFor(CELOSIA, gardenOf([{ kind: 'raised_bed', depthCm: 30 }]));
    expect(markOf(report, 'growing_medium')).toBe('not_said');
    expect(crossedIn(report)).not.toContain('growing_medium');
  });

  it('is crossed where what the gardener said is in it is not a fill the crop grows in', () => {
    expect(CELOSIA.medium.media).toStrictEqual(['garden_soil']);
    const potted = gardenOf([
      { kind: 'raised_bed', depthCm: 30, growingMedium: 'soilless_potting_mix' },
    ]);
    expect(crossedIn(reportFor(CELOSIA, potted))).toContain('growing_medium');
  });

  it('is met where any container the gardener has answered holds a fill it grows in', () => {
    const both = gardenOf([
      { kind: 'raised_bed', depthCm: 30, growingMedium: 'soilless_potting_mix' },
      { kind: 'raised_bed', depthCm: 30, growingMedium: 'garden_soil' },
    ]);
    expect(markOf(reportFor(CELOSIA, both), 'growing_medium')).toBe('met');
  });
});

describe('what the verdicts add up to', () => {
  const BED = gardenOf([{ kind: 'raised_bed', depthCm: 30 }]);

  it('fits here where nothing is crossed', () => {
    const report = reportFor(recordFor('radish'), BED);
    expect(crossedIn(report)).toStrictEqual([]);
    expect(report.status).toBe('fits_here');
  });

  it('will struggle where the gardener could disagree with the refusal', () => {
    const report = reportFor(recordFor('carrot'), gardenOf([{ kind: 'raised_bed', depthCm: 4 }]));
    expect(crossedIn(report)).toStrictEqual(['rooting_depth']);
    expect(report.status).toBe('will_struggle');
    expect(refusesGrowAnyway(firstUnmet(report))).toBe(false);
  });

  it('cannot grow here where the product has no plan it could build', () => {
    // Nasturtium's sowing figures are curated low confidence here in May, so
    // there is no window to name and no job any rule could ever release. The
    // shortlist answered that by dropping the crop from every list it drew, and
    // a catalogue that lists every plant there is cannot.
    const report = reportFor(recordFor('nasturtium'), BED);
    expect(crossedIn(report)).toStrictEqual(['sowing_window']);
    expect(report.status).toBe('cannot_grow_here');
    expect(refusesGrowAnyway(firstUnmet(report))).toBe(true);
  });
});

describe('a bed nobody has watched', () => {
  /** The bed with no figure on it at all, which is what `not_sure` writes. */
  const UNWATCHED = (): SpaceFacts => unwatched(gardenOf([{ kind: 'raised_bed', depthCm: 30 }]));

  it('answers the sunlight row not said rather than ticking it', () => {
    // Until 12 September 2026 the vague answer was stored as six hours, and six
    // clears the floor of thirty-two of the thirty-five curated records, so the
    // gardener who had told the product they did not know read a tick against
    // Sunlight on almost every card in the catalogue.
    const wanting = Object.values(CROP_CATALOGUE).filter(
      (crop) => crop.suitability.sun_hours_min === SIX_HOURS,
    );
    expect(wanting.length).toBeGreaterThan(Object.values(CROP_CATALOGUE).length / 2);

    for (const crop of wanting) {
      expect(markOf(reportFor(crop, UNWATCHED()), 'sunlight')).toBe('not_said');
    }
  });

  it('crosses nothing on the sun either, because nothing measured it', () => {
    // The other half of the same rule. A cross claims the bed does not get the
    // sun, and no source supplies that about an unwatched bed any more than it
    // supplies the tick. Celosia is the one curated record that asks for more
    // than six hours, so it is the case a figure of six used to cross.
    const report = reportFor(recordFor('celosia'), UNWATCHED());

    expect(markOf(report, 'sunlight')).toBe('not_said');
    expect(crossedIn(report)).not.toContain('sunlight');
  });

  it('still answers every other row off the facts the gardener did give', () => {
    // `not_said` never moves the status, so the bed is judged on its depth, its
    // container and its calendar exactly as a watched bed of the same shape is.
    const shallow = reportFor(
      recordFor('carrot'),
      unwatched(gardenOf([{ kind: 'pot', depthCm: 8 }])),
    );

    expect(crossedIn(shallow)).toContain('rooting_depth');
  });
});

describe('which refusal a catalogue card hands the press', () => {
  /**
   * A crop the product can build no sowing for, in a container it is not grown
   * in, at two hours of sun.
   *
   * Four rows crossed, and the order matters: the container is crossed first
   * and the gardener is entitled to disagree with it, while the sowing is
   * crossed last and is the product saying it has no plan at all.
   */
  const REFUSED = () =>
    reportFor(recordFor('nasturtium'), gardenOf([{ kind: 'windowsill_tray', depthCm: 4 }], 2));

  it('is the row the status was decided on, and not the first one crossed', () => {
    const report = REFUSED();
    expect(crossedIn(report)).toStrictEqual([
      'container_kind',
      'rooting_depth',
      'sunlight',
      'sowing_window',
    ]);
    expect(report.status).toBe('cannot_grow_here');

    expect(firstUnmet(report)?.kind).toBe('wrong_container');
    expect(refusingCondition(report)?.kind).toBe('no_sowing_to_stand_behind');
  });

  it('refuses the press that the first crossed row would have let through', () => {
    // A card is coded by its status, so the struggle it hands over has to be the
    // one the status was decided on. Handing `firstUnmet` over instead would
    // have let a gardener through on a card drawn as `cannot_grow_here`, into a
    // planting no rule could ever release a job for.
    const report = REFUSED();
    expect(refusesGrowAnyway(firstUnmet(report))).toBe(false);
    expect(refusesGrowAnyway(refusingCondition(report))).toBe(true);
  });

  it('answers nothing for a crop this garden really can grow', () => {
    const report = reportFor(recordFor('radish'), gardenOf([{ kind: 'raised_bed', depthCm: 30 }]));
    expect(refusingCondition(report)).toBeNull();
  });

  it('answers nothing for a crop the gardener is entitled to insist on', () => {
    const report = reportFor(recordFor('carrot'), gardenOf([{ kind: 'raised_bed', depthCm: 4 }]));
    expect(report.status).toBe('will_struggle');
    expect(refusingCondition(report)).toBeNull();
  });
});
