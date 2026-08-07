import {
  FROST_BAND_THRESHOLDS,
  FROST_THRESHOLD_C,
  type FrostBand,
  type FrostProbabilityResolution,
} from '@trellis/domain';

/**
 * The national models the free multi-model path reads.
 *
 * Four independent national forecasts, each returned as its own series from one
 * request to the standard endpoint. The share of models below freezing is a
 * usable proxy for the share of ensemble members below freezing, and it costs
 * nothing.
 *
 * The honest limit, which is recorded here rather than in a comment somewhere
 * downstream: four members quantise probability to 0, 0.25, 0.5, 0.75 and 1,
 * while the 50 member ECMWF ensemble resolves about 0.02. Nothing sits between
 * 0 and 0.25, so the `watch` band is arithmetically unreachable on this path
 * and the mapping degrades to three bands. That is a real degradation and it is
 * survivable. It is the answer if the paid tier is unaffordable, not the
 * preferred design.
 */
export const MULTI_MODEL_MEMBERS: readonly string[] = [
  'gfs_seamless',
  'ecmwf_ifs025',
  'icon_seamless',
  'gem_seamless',
];

/** How many ensemble members the paid path reads. */
export const ENSEMBLE_MEMBER_COUNT = 51;

/** One day's frost probability, however it was computed. */
export interface FrostProbability {
  readonly probability: number;
  readonly band: FrostBand;
  readonly resolution: FrostProbabilityResolution;
  readonly memberCount: number;
}

/**
 * The band a probability falls in.
 *
 * The thresholds live in exactly one place, keyed by resolution, so switching
 * from the free multi-model path to the paid ensemble is a configuration change
 * and never a code change. Both sets of thresholds are visible side by side in
 * `packages/domain/src/constants.ts`, which is what makes the degradation
 * legible rather than buried.
 *
 * @param probability - Share of members or models below freezing, 0 to 1.
 * @param resolution - Which path produced it, which selects the thresholds.
 * @returns The band.
 */
export function frostBandFor(
  probability: number,
  resolution: FrostProbabilityResolution,
): FrostBand {
  const thresholds = FROST_BAND_THRESHOLDS[resolution];
  if (probability >= thresholds.high) return 'high';
  if (probability >= thresholds.elevated) return 'elevated';
  if (probability >= thresholds.watch) return 'watch';
  return 'none';
}

/**
 * The one interface both paths implement.
 *
 * A provider takes the per-member minimum temperatures for one day and returns
 * a probability with its band. Nothing downstream knows or cares which path
 * produced it, which is the whole point: the switch is a configuration change.
 */
export interface FrostProbabilityProvider {
  readonly resolution: FrostProbabilityResolution;
  /**
   * @param memberMinimaC - One minimum temperature per member, with members
   *                        the source did not supply already removed.
   * @returns The probability, its band, and how many members produced it.
   */
  compute(memberMinimaC: readonly number[]): FrostProbability;
}

function shareBelowFreezing(memberMinimaC: readonly number[]): number {
  if (memberMinimaC.length === 0) return 0;
  const below = memberMinimaC.filter((value) => value <= FROST_THRESHOLD_C).length;
  return below / memberMinimaC.length;
}

/**
 * The free path: count how many of four national models see a frost.
 *
 * The default, because the free tier is what the product runs on until it has
 * users. See docs/licensing.md for the constraint that comes with it.
 */
export const multiModelProvider: FrostProbabilityProvider = {
  resolution: 'multi_model',
  compute(memberMinimaC) {
    const probability = shareBelowFreezing(memberMinimaC);
    return {
      probability,
      band: frostBandFor(probability, 'multi_model'),
      resolution: 'multi_model',
      memberCount: Math.max(1, memberMinimaC.length),
    };
  },
};

/**
 * The paid path: count members of a 50 member ensemble.
 *
 * Built now and unused, so that switching to it later is a configuration change
 * rather than a rewrite. The share of ensemble members below zero is the
 * probability of frost, and a deterministic forecast reading 0.7 C with a third
 * of members below freezing produces no warning at all while a tender seedling
 * is about to die.
 */
export const ensembleProvider: FrostProbabilityProvider = {
  resolution: 'ensemble',
  compute(memberMinimaC) {
    const probability = shareBelowFreezing(memberMinimaC);
    return {
      probability,
      band: frostBandFor(probability, 'ensemble'),
      resolution: 'ensemble',
      memberCount: Math.max(1, memberMinimaC.length),
    };
  },
};

/**
 * Picks the provider named by configuration.
 *
 * @param name - The configured provider.
 * @returns The provider.
 */
export function frostProviderFor(name: 'multi_model' | 'ensemble'): FrostProbabilityProvider {
  return name === 'ensemble' ? ensembleProvider : multiModelProvider;
}
