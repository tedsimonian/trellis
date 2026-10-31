import type { CropRecord } from '@trellis/crop-schema/pure';

const CUE_SEPARATOR = '\n';

export function namePhrase(names: readonly string[]): string {
  const lowered = names.map((name) => name.charAt(0).toLowerCase() + name.slice(1));
  const last = lowered[lowered.length - 1] ?? '';
  if (lowered.length < 2) return last;
  return `${lowered.slice(0, -1).join(', ')} and ${last}`;
}

export function endWithStop(line: string): string {
  return /[.!?]$/.test(line) ? line : `${line}.`;
}

export function firstRipenessCue(crop: CropRecord): string {
  const [cue] = crop.harvest.ripeness_cues;
  return cue === undefined ? '' : endWithStop(cue);
}

export function ripenessDetail(crop: CropRecord): string {
  const lines = [...crop.harvest.ripeness_cues];
  const cost = crop.harvest.overripe_cost;
  if (cost !== undefined) lines.push(cost);
  return lines.map(endWithStop).join(CUE_SEPARATOR);
}

export function consistencyFaultsAtStage(crop: CropRecord, stageKey: string): readonly string[] {
  return crop.water.consistency_faults.filter((name) =>
    crop.problems.some(
      (problem) =>
        problem.name === name && problem.stages_affected.some((affected) => affected === stageKey),
    ),
  );
}

export function consistencyFaultPhraseAtStage(crop: CropRecord, stageKey: string): string | null {
  const applicable = consistencyFaultsAtStage(crop, stageKey);
  return applicable.length === 0 ? null : namePhrase(applicable);
}
