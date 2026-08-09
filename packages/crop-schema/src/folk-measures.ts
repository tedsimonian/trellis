import vocabulary from './folk-measures.json' with { type: 'json' };

/**
 * The folk-measure gate.
 *
 * Design system amendment A5, hardened on 2026-08-09: every dimension the
 * product states is a number with a unit. A folk measure is a quantity given as
 * a comparison to a body part or a household object, and it fails because a
 * coin, a mug and a hand span are all different sizes in different countries.
 * The corollary matters as much: never ask the gardener for a dimension the
 * product can infer, and where it must ask, offer banded choices or a
 * photograph and state the precise number back.
 *
 * The captain settled the same day that A5 governs every string the product
 * writes for a gardener, not only the design cards, which is why this gate sits
 * on the curated `prompt` field rather than living in the design workspace.
 *
 * The vocabulary is `folk-measures.json`, shared with the ESLint rule that
 * guards the task-engine templates, so the two gates can never drift apart.
 */
const FOLK_MEASURE_PATTERN = new RegExp(vocabulary.patterns.join('|'), 'iu');

/**
 * The rejection message, which names the offending phrase and the way out.
 *
 * Written for a curator looking at the source, because that is the only moment
 * the phrasing is cheap to fix.
 */
export function folkMeasureMessage(match: string): string {
  return `"${match}" is a folk measure. Design system amendment A5: state the dimension as a number with a unit, or offer banded choices or a photograph and state the precise number back. A coin, a mug and a hand span are not the same size in two countries.`;
}

/**
 * Finds the first folk measure in a piece of gardener-facing prose.
 *
 * @param text - The prose to check.
 * @returns The offending phrase, or null when the prose is clean.
 */
export function findFolkMeasure(text: string): string | null {
  return FOLK_MEASURE_PATTERN.exec(text)?.[0] ?? null;
}
