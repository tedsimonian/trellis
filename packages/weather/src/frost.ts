import {
  clampToUnitInterval,
  FROST_LIKELIHOOD_THRESHOLDS,
  FROST_THRESHOLD_C,
  positiveInt,
  type FrostLikelihood,
  type FrostProbabilityResolution,
  type PositiveInt,
  type UnitInterval,
} from '@trellis/domain';

export const MULTI_MODEL_MEMBERS: readonly string[] = [
  'gfs_seamless',
  'ecmwf_ifs025',
  'icon_seamless',
  'gem_seamless',
];

export interface FrostProbability {
  readonly probability: UnitInterval;
  readonly band: FrostLikelihood;
  readonly resolution: FrostProbabilityResolution;
  readonly memberCount: PositiveInt;
}

export function frostBandFor(
  probability: number,
  resolution: FrostProbabilityResolution,
): FrostLikelihood {
  const thresholds = FROST_LIKELIHOOD_THRESHOLDS[resolution];
  if (probability >= thresholds.high) return 'high';
  if (probability >= thresholds.elevated) return 'elevated';
  if (probability >= thresholds.watch) return 'watch';
  return 'none';
}

export interface FrostProbabilityProvider {
  readonly resolution: FrostProbabilityResolution;
  compute(memberMinimaC: readonly number[]): FrostProbability | null;
}

function frostFrom(
  memberMinimaC: readonly number[],
  resolution: FrostProbabilityResolution,
): FrostProbability | null {
  const members = memberMinimaC.length;
  if (members === 0) return null;
  const below = memberMinimaC.filter((value) => value <= FROST_THRESHOLD_C).length;
  const probability = clampToUnitInterval(below / members);
  return {
    probability,
    band: frostBandFor(probability, resolution),
    resolution,
    memberCount: positiveInt(members),
  };
}

export const multiModelProvider: FrostProbabilityProvider = {
  resolution: 'multi_model',
  compute(memberMinimaC) {
    return frostFrom(memberMinimaC, 'multi_model');
  },
};
