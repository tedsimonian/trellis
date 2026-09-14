import type { Confidence } from '@trellis/domain';
import { fieldConfidence, type CropRecord } from '@trellis/crop-schema/pure';

type CitedGroup = Parameters<typeof fieldConfidence>[0];

const CITED_GROUPS: Readonly<Record<string, (crop: CropRecord) => CitedGroup | null>> = {
  suitability: (crop) => crop.suitability,
  sowing: (crop) => crop.sowing,
  medium: (crop) => crop.medium,
  water: (crop) => crop.water,
  harvest: (crop) => crop.harvest,
  training: (crop) => crop.training,
  heat: (crop) => crop.heat,
};

function confidenceOfField(crop: CropRecord, path: string): Confidence | null {
  const [group = '', ...rest] = path.split('.');
  const field = rest.join('.');

  const cited = CITED_GROUPS[group]?.(crop);
  if (cited !== undefined) return cited === null ? null : fieldConfidence(cited, field);
  if (group === 'greenhouse') return greenhouseTargetConfidence(crop, rest);
  if (group === 'stages') return stageFieldConfidence(crop, field);
  return null;
}

function greenhouseTargetConfidence(crop: CropRecord, rest: readonly string[]): Confidence | null {
  const stageKey = rest[rest.length - 1];
  const target = crop.greenhouse.targets.find((row) => row.stage_key === stageKey);
  return target?.confidence ?? null;
}

function stageFieldConfidence(crop: CropRecord, field: string): Confidence | null {
  if (field.endsWith('water_mm_per_week')) return fieldConfidence(crop.water, 'water_mm_per_week');
  if (field.endsWith('frost_tolerance_at_stage'))
    return fieldConfidence(crop.suitability, 'frost_tolerance');
  return crop.suitability.confidence;
}

export function silencingField(crop: CropRecord, paths: readonly string[]): string | null {
  return paths.find((path) => confidenceOfField(crop, path) === 'low') ?? null;
}
