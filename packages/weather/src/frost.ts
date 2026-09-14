import {
  clampToUnitInterval,
  FROST_BAND_THRESHOLDS,
  FROST_THRESHOLD_C,
  positiveInt,
  type FrostBand,
  type FrostProbabilityResolution,
  type PositiveInt,
  type UnitInterval,
} from '@trellis/domain';

/** Four models quantise the probability to 0, 0.25, 0.5, 0.75 and 1, so the watch band is unreachable on this path. */
export const MULTI_MODEL_MEMBERS: readonly string[] = [
  'gfs_seamless',
  'ecmwf_ifs025',
  'icon_seamless',
  'gem_seamless',
];

/** The ECMWF ensemble is 50 perturbed members plus the control run. https://open-meteo.com/en/docs/ensemble-api */
export const ENSEMBLE_MEMBER_COUNT = 51;

export interface FrostProbability {
  readonly probability: UnitInterval;
  readonly band: FrostBand;
  readonly resolution: FrostProbabilityResolution;
  readonly memberCount: PositiveInt;
}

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

/** Open-Meteo's free tier is non-commercial use only. https://open-meteo.com/en/terms */
export const multiModelProvider: FrostProbabilityProvider = {
  resolution: 'multi_model',
  compute(memberMinimaC) {
    return frostFrom(memberMinimaC, 'multi_model');
  },
};

export const ensembleProvider: FrostProbabilityProvider = {
  resolution: 'ensemble',
  compute(memberMinimaC) {
    return frostFrom(memberMinimaC, 'ensemble');
  },
};

export function frostProviderFor(name: 'multi_model' | 'ensemble'): FrostProbabilityProvider {
  return name === 'ensemble' ? ensembleProvider : multiModelProvider;
}
