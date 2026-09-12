import { describe, expect, it } from 'vitest';

import {
  bandNamed,
  bandsFor,
  figureFor,
  figureOf,
  figuresFrom,
  redrawn,
  sizeAnswerFor,
  unitAsked,
  type Band,
  type SizeDimension,
} from './container-size.js';
import { bedVolumeLitres, containerSchema, type Container } from './garden.js';
import {
  CONTAINER_DEPTH_BAND_VALUES,
  CONTAINER_LENGTH_BAND_VALUES,
  type ContainerDepthBand,
  type ContainerLengthBand,
  type UnitSystem,
} from './generated/enums.js';

/**
 * What a container says about its own size, and what a figure of it is worth.
 *
 * The claim this file argues for is the one the whole of 12 September 2026 is
 * about: the band the gardener pressed is the source of truth, the centimetre
 * figure beside it is derived, and storing only the derivation is the same error
 * as hardcoding a value that could have been read. So the derivation is proved
 * twice over, once forwards and once through a rule change.
 */
describe('what a container says about its own size', () => {
  /** Both systems, because a table is written once per system and neither is the default. */
  const BOTH_SYSTEMS: readonly UnitSystem[] = ['metric', 'imperial'];

  /** All three questions, because the length and the width share a table and the depth does not. */
  const EVERY_DIMENSION: readonly SizeDimension[] = ['length', 'width', 'depth'];

  /** A raised bed, with whatever this test says about its size. */
  function boxOf(size: Record<string, unknown>): Container {
    return containerSchema.parse({
      id: 'bed',
      kind: 'raised_bed',
      label: 'a raised bed',
      depth_cm: 30,
      quantity: 1,
      ...size,
    });
  }

  /** Every band of every table, with the question it answers and the table it is in. */
  function everyBand(): readonly {
    dimension: SizeDimension;
    system: UnitSystem;
    table: readonly Band[];
    band: Band;
  }[] {
    return EVERY_DIMENSION.flatMap((dimension) =>
      BOTH_SYSTEMS.flatMap((system) => {
        const table = bandsFor(dimension, system);
        return table.map((band) => ({ dimension, system, table, band }));
      }),
    );
  }

  /** The three columns one dimension is answered by, as a container carries them. */
  function answered(dimension: SizeDimension, band: Band, cm: number): Record<string, unknown> {
    return dimension === 'depth'
      ? { depth_cm: cm, depth_band: band.id }
      : { [`${dimension}_cm`]: cm, [`${dimension}_band`]: band.id };
  }

  it('everyBandInATableSharesItsUnit', () => {
    // `unitAsked` reads the question's unit off the first band of the table
    // rather than off a second list beside it, which is only sound while a table
    // states both of every band's ends in one unit. A band added in centimetres
    // to a table asked in metres would make a length read as `150 m`.
    for (const dimension of EVERY_DIMENSION) {
      for (const system of BOTH_SYSTEMS) {
        const unit = unitAsked(dimension, system);
        for (const band of bandsFor(dimension, system)) {
          expect([band.from.unit, band.to?.unit ?? unit]).toEqual([unit, unit]);
        }
      }
    }
  });

  it('asks how long and how wide out of one table, because they are one question', () => {
    for (const system of BOTH_SYSTEMS) {
      expect(bandsFor('width', system)).toEqual(bandsFor('length', system));
    }
  });

  it('names every band once across every vocabulary, which a stored answer relies on', () => {
    // `bandNamed` searches both systems, because a gardener who has changed
    // their units since pressing the band still has to be able to read their own
    // answer back. That is only unambiguous while no two tables share an id.
    // Length and width are one vocabulary, so the sweep names it once.
    const ids = (['length', 'depth'] as const).flatMap((dimension) =>
      BOTH_SYSTEMS.flatMap((system) => bandsFor(dimension, system).map((band) => band.id)),
    );
    expect(new Set(ids).size).toBe(ids.length);
  });

  /**
   * Every label the enumeration catalogue declares, beside the question it answers.
   *
   * Width is not swept on its own because it reads the length table, which is
   * what the assertion above this one holds true.
   */
  const DECLARED_BANDS: readonly {
    dimension: SizeDimension;
    ids: readonly (ContainerDepthBand | ContainerLengthBand)[];
  }[] = [
    { dimension: 'depth', ids: CONTAINER_DEPTH_BAND_VALUES },
    { dimension: 'length', ids: CONTAINER_LENGTH_BAND_VALUES },
  ];

  it('holds a band for every label the catalogue declares, in exactly one table', () => {
    // The sweep above walks the tables and asks whether any two share an id.
    // This one walks `data/enums/*.yaml` through the values it generates and
    // asks whether every label has a band at all, which is the direction the
    // type system cannot check: `DepthBand.id` refuses a table entry outside the
    // vocabulary, and nothing refuses a vocabulary entry outside the table. So a
    // label added through `docs/enum-extension.md` with no band beside it passes
    // `pnpm enums:check` and the whole gate, and the first container carrying it
    // makes `bandNamed` throw inside `redrawn`, where `readStored` swallows it
    // and the gardener's whole stored season is discarded without a word.
    for (const { dimension, ids } of DECLARED_BANDS) {
      const inTables = BOTH_SYSTEMS.flatMap((system) =>
        bandsFor(dimension, system).map((band) => band.id),
      );

      expect(inTables.toSorted()).toEqual([...ids].toSorted());
      for (const id of ids) {
        expect(bandNamed(dimension, id).id).toBe(id);
      }
    }
  });

  it('re-derives the figure the app shows from every band there is', () => {
    for (const { dimension, band } of everyBand()) {
      const container = boxOf(answered(dimension, band, figureOf(band)));
      const answer = sizeAnswerFor(container, dimension);

      expect(answer).toEqual({ kind: 'band', band: bandNamed(dimension, band.id) });
      expect(answer === null ? null : figureFor(answer)).toBe(figureOf(band));
    }
  });

  it('keeps a typed measurement as the measurement it is, and reports no band for it', () => {
    // Which is every garden in `data/fixtures` and every container a gardener
    // states a figure for. The row used to read a band back off the figure, so a
    // bed somebody measured at 45 cm was reported as `30 cm to 60 cm`, a
    // sentence nobody had said.
    const container = boxOf({ depth_cm: 45, length_cm: 150, width_cm: 50, volume_l: 337.5 });

    for (const dimension of EVERY_DIMENSION) {
      expect(sizeAnswerFor(container, dimension)?.kind).toBe('measured');
    }
    expect(figuresFrom(container)).toEqual({
      depthCm: 45,
      lengthCm: 150,
      widthCm: 50,
      volumeL: bedVolumeLitres(150, 50, 45),
    });
    expect(redrawn(container)).toEqual(container);
  });

  it('says nothing at all about a dimension nobody was asked', () => {
    // A pot is never asked how long it is, and neither was any container
    // described before 24 August 2026. That is an absent answer rather than an
    // answer of nought, which is why `sizeAnswerFor` has no third member.
    const pot = boxOf({ kind: 'pot', label: 'a pot', depth_cm: 25, volume_l: 15 });

    expect(sizeAnswerFor(pot, 'length')).toBeNull();
    expect(sizeAnswerFor(pot, 'width')).toBeNull();
    expect(figuresFrom(pot)).toEqual({ depthCm: 25, lengthCm: null, widthCm: null, volumeL: null });
    expect(redrawn(pot).volume_l).toBe(15);
  });

  /**
   * How a bottom band's top end relates to the middle the product plans with.
   *
   * Two, because a band that begins at nothing has its middle exactly halfway to
   * its top: `Under 10 cm` is nought to ten, the figure today is five, and the
   * figure the rule before it gave is ten.
   */
  const A_BOTTOM_BAND_IS_TWICE_ITS_MIDDLE = 2;

  /**
   * The figure a band was planned at before 12 September 2026.
   *
   * The bottom band of every table was open at the bottom that morning, so it
   * had no middle to take and was taken at its one boundary, which is its top.
   * Every other band is unmoved, which is what makes this a rule change rather
   * than a different vocabulary.
   *
   * @param band - The band.
   * @param table - The table it belongs to, for which band is the bottom one.
   * @returns The figure a row written that morning carries.
   */
  function theRuleBeforeTheChange(band: Band, table: readonly Band[]): number {
    const isTheBottomBand = table[0]?.id === band.id;
    return isTheBottomBand ? figureOf(band) * A_BOTTOM_BAND_IS_TWICE_ITS_MIDDLE : figureOf(band);
  }

  it('moves every stored figure when the derivation changes, and moves no answer', () => {
    // **This is the whole of why the band is stored.** Each container below
    // carries the figure the rule of 11 September 2026 gave it, which is what
    // every row written before the change really holds. Re-deriving moves every
    // one of them onto today's rule, and nothing has to work out which band an
    // old number came from: the migration that could not be written on 12
    // September 2026 is one call to `redrawn` per row from here on.
    const moved: string[] = [];

    for (const { dimension, band, table } of everyBand()) {
      const stale = boxOf(answered(dimension, band, theRuleBeforeTheChange(band, table)));
      const fresh = redrawn(stale);

      expect(figuresFrom(fresh)).toEqual(
        figuresFrom(boxOf(answered(dimension, band, figureOf(band)))),
      );
      expect(sizeAnswerFor(fresh, dimension)).toEqual(sizeAnswerFor(stale, dimension));
      if (theRuleBeforeTheChange(band, table) !== figureOf(band)) moved.push(band.id);
    }

    // The bottom band of each table, twice over for the one the length and the
    // width share, and nothing else: a rule change that moved no figure at all
    // would pass every assertion above while proving nothing.
    expect(moved).toEqual([
      'under-1m',
      'under-3ft',
      'under-1m',
      'under-3ft',
      'under-10cm',
      'under-4in',
    ]);
  });

  it('carries a rule change through to the volume a bed is planned with', () => {
    // The volume is a derivation of three derivations, so a bed whose sides came
    // from bands has to move with them rather than keeping a figure multiplied
    // out under the old rule.
    const stale = boxOf({
      depth_cm: 10,
      depth_band: 'under-10cm',
      length_cm: 100,
      length_band: 'under-1m',
      width_cm: 100,
      width_band: 'under-1m',
      volume_l: bedVolumeLitres(100, 100, 10),
    });

    expect(redrawn(stale)).toEqual(
      boxOf({
        depth_cm: 5,
        depth_band: 'under-10cm',
        length_cm: 50,
        length_band: 'under-1m',
        width_cm: 50,
        width_band: 'under-1m',
        volume_l: bedVolumeLitres(50, 50, 5),
      }),
    );
  });
});
