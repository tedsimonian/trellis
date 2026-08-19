import type { GardenSpace, Planting, SpacePurpose } from '@trellis/domain';

/**
 * Everything about a garden the gardener already has that the account has not
 * heard yet, and how the app knows which of it that is.
 *
 * Every other write in this folder adds something: a garden, a bed, a plant.
 * These change a row that is already there. Two of them are answers the gardener
 * corrects: what a bed is for is asked at
 * setting up and corrected on the row at the foot of the space, and how many
 * plants stand in one group is corrected on the counted field over it; see
 * `purpose.ts` and `group.ts`. Both are stored on the device the moment they are
 * pressed, and until `0022_changing_a_bed_and_its_plants.sql` neither reached
 * the account, so a reinstall lost both.
 *
 * A seed going into the ground is the third, and it arrived by a different road.
 * It is not something the gardener corrects: it is what answering a sowing job
 * Done means, derived from the append-only answer log by `season/sown.ts` and
 * folded into the season the moment the answer is given. All this module sees is
 * the planting standing `active` where it stood `planned`.
 *
 * **A change is a value that moved, never a value that appeared.** A bed or a
 * plant the app has not seen before was written whole by the flow that added it,
 * which is `add_space` or `add_planting`, so restating its answers here would be
 * a second write of something the account already holds. That is the whole of
 * why `editsOwed` says nothing about a space or a planting the record below has
 * never held.
 *
 * **A seed in the ground is the one answer that is never taken as read**, and
 * the reason is the sentence above. Every planting is written into the account
 * `planned`, whichever flow wrote it, because that is the status it carries at
 * the moment it is written. So the account holding one as `active` is something
 * only a send can establish, and `knownAfter` never seeds it from the garden.
 *
 * That costs one request per plant in the ground on each run that has never
 * sent one, which is each launch, and it is worth every one of them. What it
 * buys is that no answer is ever lost: a gardener who answers a sowing job with
 * no signal and then closes the app still has it in the append-only log and in
 * the season the app draws, and the next launch is what carries it to the
 * account rather than quietly deciding it has already been carried. The request
 * itself writes nothing where the account already holds the plant in the
 * ground, because `set_planting_sown` moves a `planned` planting and leaves any
 * other exactly as it is, and a run with no signal stops at the first one
 * rather than paying for the rest. It also heals a garden the two copies had
 * already drifted apart on, which every garden a phone answered before this
 * existed has.
 *
 * **What the account is known to hold is what was sent, not what was read.**
 * Nothing polls, and a change that could not be sent stays owed rather than
 * being marked as sent, so the next change to any answer carries it too.
 *
 * The identifiers here are the device's own throughout. Turning one into the row
 * the account holds is `identities.ts` and `space-identity.ts`, and it happens
 * in `publish-edit.ts` where the write is made.
 */

/** One thing about a garden that has changed since the account last heard it. */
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
    }
  | {
      readonly kind: 'sown';
      /** The space the plant stands in, which is what names the row. */
      readonly spaceId: string;
      /** The planting that went in, by the identifier the device knows it by. */
      readonly plantingId: string;
      /**
       * The day the seed went in, as `YYYY-MM-DD`.
       *
       * The gardener's own answer and never the day they gave it, which is the
       * day `season/sown.ts` already put on the planting.
       */
      readonly on: string;
    };

/** The answers a garden states about itself, which a row is written whole with. */
export interface GardenAnswers {
  /** What each space was last known to be for. */
  readonly purposes: Readonly<Record<string, SpacePurpose>>;
  /** How many plants each group was last known to hold. */
  readonly counts: Readonly<Record<string, number>>;
}

/** What the account is known to hold, by the device's own identifiers. */
export interface PublishedAnswers extends GardenAnswers {
  /**
   * The day each plant is known to have gone into the ground, where one has.
   *
   * Never taken from the garden, only from a send that landed; see the note at
   * the top of this file.
   */
  readonly sown: Readonly<Record<string, string>>;
}

/** Nothing known, which is what a run that has never seen the garden starts with. */
export const NOTHING_PUBLISHED: PublishedAnswers = { purposes: {}, counts: {}, sown: {} };

/**
 * Every answer the garden states about itself.
 *
 * A space that names no purpose is absent rather than carrying a value that
 * claims nothing, which is the same refusal `purposeRow` makes: a space
 * described before the question existed was never asked.
 *
 * @param spaces - The garden, as the device's own copy holds it.
 * @returns The answers.
 */
export function answersIn(spaces: readonly GardenSpace[]): GardenAnswers {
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

/**
 * The seed in the ground this plant owes the account, or nothing.
 *
 * A planting the account has never been told about is owed, unlike the two
 * answers above: `active` is never the status a planting is written with, so
 * nothing but a send can put it there. See the note at the top of this file.
 *
 * A planting still standing `planned` owes nothing, and neither does one whose
 * day the account already holds.
 *
 * @param space - The space it stands in.
 * @param planting - The plant.
 * @param known - What the account is known to hold.
 * @returns The edit, or null.
 */
function sownOwed(
  space: GardenSpace,
  planting: Planting,
  known: PublishedAnswers,
): GardenEdit | null {
  if (planting.status !== 'active' || planting.started_on === undefined) return null;
  if (known.sown[planting.id] !== undefined) return null;
  return { kind: 'sown', spaceId: space.id, plantingId: planting.id, on: planting.started_on };
}

/**
 * What one plant owes the account, which is the seed going in and then the count.
 *
 * The seed first, because it is the thing that happened and a count is a
 * correction to it. Two answers about one plant reach the account in the order
 * they are listed here, and the order they are listed in is the order they
 * happened in.
 *
 * @param space - The space it stands in.
 * @param planting - The plant.
 * @param known - What the account is known to hold.
 * @returns The edits, or nothing.
 */
function plantOwes(
  space: GardenSpace,
  planting: Planting,
  known: PublishedAnswers,
): readonly (GardenEdit | null)[] {
  return [sownOwed(space, planting, known), countOwed(space, planting, known)];
}

/** Whichever of the three a space owes, in the order a garden is read in. */
function owedBy(space: GardenSpace, known: PublishedAnswers): readonly (GardenEdit | null)[] {
  return [
    purposeOwed(space, known),
    ...space.plantings.flatMap((one) => plantOwes(space, one, known)),
  ];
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
  switch (edit.kind) {
    case 'purpose':
      return { ...known, purposes: { ...known.purposes, [edit.spaceId]: edit.purpose } };
    case 'count':
      return { ...known, counts: { ...known.counts, [edit.plantingId]: edit.count } };
    case 'sown':
      return { ...known, sown: { ...known.sown, [edit.plantingId]: edit.on } };
  }
}

/**
 * What the account is known to hold once one run has finished.
 *
 * Whatever was already known stands, so an answer that could not be sent is
 * still owed on the next run. Anything the record has never held takes the
 * garden's own answer without being sent, because a bed or a plant that has just
 * appeared was written whole by the flow that added it. A seed in the ground is
 * the exception and never arrives that way, for the reason at the top of this
 * file. Then each edit that landed is marked.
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
    // Never seeded from the garden, only from a send that landed. A plant is
    // written into the account `planned` whichever flow wrote it, so the
    // account holding a seed in the ground is something only a send says.
    sown: known.sown,
  });
}
