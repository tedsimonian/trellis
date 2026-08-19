import type { GardenSpace, Planting, SpacePurpose } from '@trellis/domain';

/**
 * The two answers a gardener changes about a garden they already have, and how
 * the app knows which of them the account has not heard yet.
 *
 * Every other write in this folder adds something: a garden, a bed, a plant.
 * These two change a row that is already there. What a bed is for is asked at
 * setting up and corrected on the row at the foot of the space, and how many
 * plants stand in one group is corrected on the counted field over it; see
 * `purpose.ts` and `group.ts`. Both are stored on the device the moment they are
 * pressed, and until `0022_changing_a_bed_and_its_plants.sql` neither reached
 * the account, so a reinstall lost both.
 *
 * **A change is a value that moved, never a value that appeared.** A bed or a
 * plant the app has not seen before was written whole by the flow that added it,
 * which is `add_space` or `add_planting`, so restating its answers here would be
 * a second write of something the account already holds. That is the whole of
 * why `editsOwed` says nothing about a space or a planting the record below has
 * never held.
 *
 * **What the account is known to hold is what was sent, not what was read.**
 * Nothing polls, and a change that could not be sent stays owed rather than
 * being marked as sent, so the next change to any answer carries it too.
 *
 * The identifiers here are the device's own throughout. Turning one into the row
 * the account holds is `identities.ts` and `space-identity.ts`, and it happens
 * in `publish-edit.ts` where the write is made.
 */

/** One answer that has moved since the account last heard it. */
export type GardenEdit =
  | {
      readonly kind: 'purpose';
      /** The space it is about, by the identifier the device knows it by. */
      readonly spaceId: string;
      readonly purpose: SpacePurpose;
    }
  | {
      readonly kind: 'count';
      /** The space the group stands in, which is what names the row. */
      readonly spaceId: string;
      /** The planting the count lives on, by the identifier the device knows it by. */
      readonly plantingId: string;
      readonly count: number;
    };

/** What the account is known to hold, by the device's own identifiers. */
export interface PublishedAnswers {
  /** What each space was last known to be for. */
  readonly purposes: Readonly<Record<string, SpacePurpose>>;
  /** How many plants each group was last known to hold. */
  readonly counts: Readonly<Record<string, number>>;
}

/** Nothing known, which is what a run that has never seen the garden starts with. */
export const NOTHING_PUBLISHED: PublishedAnswers = { purposes: {}, counts: {} };

/**
 * Every answer the garden gives now.
 *
 * A space that names no purpose is absent rather than carrying a value that
 * claims nothing, which is the same refusal `purposeRow` makes: a space
 * described before the question existed was never asked.
 *
 * @param spaces - The garden, as the device's own copy holds it.
 * @returns The answers.
 */
export function answersIn(spaces: readonly GardenSpace[]): PublishedAnswers {
  return {
    purposes: Object.fromEntries(
      spaces.flatMap((space) =>
        space.purpose === undefined ? [] : [[space.id, space.purpose] as const],
      ),
    ),
    counts: Object.fromEntries(
      spaces.flatMap((space) =>
        space.plantings.map((planting) => [planting.id, planting.quantity] as const),
      ),
    ),
  };
}

/**
 * The purpose this space owes the account, or nothing.
 *
 * @param space - The space.
 * @param known - What the account is known to hold.
 * @returns The edit, or null.
 */
function purposeOwed(space: GardenSpace, known: PublishedAnswers): GardenEdit | null {
  const held = known.purposes[space.id];
  // Unseen and unanswered are both silence rather than a change. See the note
  // above on why a bed that has just appeared owes nothing.
  if (held === undefined || space.purpose === undefined || held === space.purpose) return null;
  return { kind: 'purpose', spaceId: space.id, purpose: space.purpose };
}

/**
 * The count this group owes the account, or nothing.
 *
 * @param space - The space it stands in.
 * @param planting - The group, which is the record the count lives on.
 * @param known - What the account is known to hold.
 * @returns The edit, or null.
 */
function countOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedAnswers,
): GardenEdit | null {
  const held = known.counts[planting.id];
  if (held === undefined || held === planting.quantity) return null;
  return {
    kind: 'count',
    spaceId: space.id,
    plantingId: planting.id,
    count: planting.quantity,
  };
}

/** Whichever of the two a space owes, in the order a garden is read in. */
function owedBy(space: GardenSpace, known: PublishedAnswers): readonly (GardenEdit | null)[] {
  return [purposeOwed(space, known), ...space.plantings.map((one) => countOwed(space, one, known))];
}

/**
 * Every answer that has moved since the account last heard it.
 *
 * @param spaces - The garden, as the device's own copy holds it.
 * @param known - What the account is known to hold.
 * @returns The edits, in the order the garden is read in.
 */
export function editsOwed(
  spaces: readonly GardenSpace[],
  known: PublishedAnswers,
): readonly GardenEdit[] {
  return spaces
    .flatMap((space) => owedBy(space, known))
    .flatMap((edit) => (edit === null ? [] : [edit]));
}

/**
 * The same record with one edit's answer marked as the account's own.
 *
 * @param known - What the account was known to hold.
 * @param edit - The edit that landed.
 * @returns What the account is known to hold now.
 */
function withPublishedEdit(known: PublishedAnswers, edit: GardenEdit): PublishedAnswers {
  return edit.kind === 'purpose'
    ? { ...known, purposes: { ...known.purposes, [edit.spaceId]: edit.purpose } }
    : { ...known, counts: { ...known.counts, [edit.plantingId]: edit.count } };
}

/**
 * What the account is known to hold once one run has finished.
 *
 * Whatever was already known stands, so an answer that could not be sent is
 * still owed on the next run. Anything the record has never held takes the
 * garden's own answer without being sent, because a bed or a plant that has just
 * appeared was written whole by the flow that added it. Then each edit that
 * landed is marked.
 *
 * A space or a plant the garden no longer holds keeps its entry, which costs a
 * key and nothing else: nothing is ever sent for a row the garden cannot name.
 *
 * @param spaces - The garden, as the device's own copy holds it.
 * @param known - What the account was known to hold before the run.
 * @param sent - The edits that reached the account.
 * @returns What the account is known to hold now.
 */
export function knownAfter(
  spaces: readonly GardenSpace[],
  known: PublishedAnswers,
  sent: readonly GardenEdit[],
): PublishedAnswers {
  const now = answersIn(spaces);
  return sent.reduce(withPublishedEdit, {
    purposes: { ...now.purposes, ...known.purposes },
    counts: { ...now.counts, ...known.counts },
  });
}
