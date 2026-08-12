import type { CropRecord } from '@trellis/crop-schema/pure';

/*
 * Curated crop prose, assembled into the slot values a template asks for.
 *
 * Nothing here writes a sentence. Every word it returns was curated in a crop
 * record with citations behind it, and all this does is put several of them in
 * one string, because a template slot is one string and the record states a
 * list. It sits apart from the rules so that the copy-length gate can measure
 * the same text the generator will produce, from the same records, rather than
 * measuring an invented stand-in.
 */

/** How the cues are laid out inside the uncapped instruction: one per line. */
const CUE_SEPARATOR = '\n';

/**
 * Several curated names as one phrase a sentence can carry.
 *
 * The names are curated with a capital, because a problem is titled on its own
 * card. Mid-sentence they are not titles, so the first letter is lowered, in
 * exactly the way the generator already lowers a common name.
 *
 * @param names - The curated names, in record order.
 * @returns The names joined, or an empty string when there are none.
 */
export function namePhrase(names: readonly string[]): string {
  const lowered = names.map((name) => name.charAt(0).toLowerCase() + name.slice(1));
  const last = lowered[lowered.length - 1] ?? '';
  if (lowered.length < 2) return last;
  return `${lowered.slice(0, -1).join(', ')} and ${last}`;
}

/**
 * What a ready one looks like on this crop, as the harvest instruction states it.
 *
 * The curated cues, then what leaving it past them costs where the record says
 * so. The cost is last because it is the consequence of the cues rather than
 * another cue, and it is absent on every crop no consulted source states one
 * for.
 *
 * @param crop - The curated record.
 * @returns The cues as one block of lines.
 */
export function ripenessDetail(crop: CropRecord): string {
  const lines = [...crop.harvest.ripeness_cues];
  const cost = crop.harvest.overripe_cost;
  if (cost !== undefined) lines.push(cost);
  return lines.join(CUE_SEPARATOR);
}

/**
 * The faults that are worth naming while this planting is at this stage.
 *
 * "At the right moment" is the whole value of the rule. Blossom end rot is a
 * fruiting-stage fault, so telling a gardener about it while the plant is a
 * seedling spends the one chance the product has to be believed about it. Which
 * stages a fault reaches is curated on the problem the fault names.
 *
 * @param crop - The curated record.
 * @param stageKey - The stage the planting is at.
 * @returns The phrase, or null when nothing the record names applies here.
 */
export function consistencyFaultPhraseAtStage(crop: CropRecord, stageKey: string): string | null {
  const applicable = crop.water.consistency_faults.filter((name) =>
    crop.problems.some(
      (problem) =>
        problem.name === name && problem.stages_affected.some((affected) => affected === stageKey),
    ),
  );
  return applicable.length === 0 ? null : namePhrase(applicable);
}
