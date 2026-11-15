import type { CropRecord } from '@trellis/crop-schema/pure';

const CUE_SEPARATOR = '\n';

export function namePhrase(names: readonly string[]): string {
  const lowered = names.map((name) => name.charAt(0).toLowerCase() + name.slice(1));
  const last = lowered[lowered.length - 1] ?? '';
  if (lowered.length < 2) return last;
  return `${lowered.slice(0, -1).join(', ')} and ${last}`;
}

const MOST_CROPS_NAMED = 4;

export function namesWithOthers(names: readonly string[], shown: number): string {
  return `${names.slice(0, shown).join(', ')} and ${String(names.length - shown)} more`;
}

function namesWithOthersWithin(names: readonly string[], maxChars: number): string | null {
  const mostShown = Math.min(MOST_CROPS_NAMED, names.length - 1);
  const shownCounts = Array.from(
    { length: Math.max(mostShown, 0) },
    (_, index) => mostShown - index,
  );
  return (
    shownCounts
      .map((shown) => namesWithOthers(names, shown))
      .find((phrase) => phrase.length <= maxChars) ?? null
  );
}

export function shortNamePhrase(names: readonly string[], maxChars: number): string | null {
  const every = namePhrase(names);
  const everyFits = names.length <= MOST_CROPS_NAMED && every.length <= maxChars;
  return everyFits ? every : namesWithOthersWithin(names, maxChars);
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
