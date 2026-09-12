import { containerNoun, type Container, type GardenSpace } from '@trellis/domain';

import { askWhatYouCall, SPACE_NOUN } from '../onboarding/copy';

import { changeWhatYouCall, whatYouCall } from './copy';

/**
 * What a gardener calls a bed and what they call the thing the plants are in.
 *
 * A space and a container each carry a name, and the name is the gardener's own
 * word rather than anything the agent worked out. Setting up wrote the first one
 * and nothing in the product could change it: a gardener who mistyped a bed's
 * name lived with it, and every container in every garden kept the phrase the
 * flow derived from what was in the space, lowered, so a caption meant to read
 * `Bed one` reads `two raised beds` and the first name a gardener meets on the
 * Garden tab is a phrase written about them rather than by them.
 *
 * **A name is a space question, so it is changed on the space.** The design
 * system's naming card puts the rows in the block at the foot of the space that
 * already holds the purpose row, on the same argument that put purpose there:
 * "a space question is changed on the space, an account question is changed in
 * You". So the block grows and nothing new is built, and `purpose.ts` is the
 * sibling this file is modelled on down to the shape of its row.
 *
 * The pure half decides and `screens/naming-screen.tsx` draws, which is the
 * split every other surface in this app keeps.
 */

/**
 * The longest name a gardener may give one thing, in characters.
 *
 * Measured rather than chosen. The design system's naming card derives it from
 * the caption a name lands in, which is `bodyMedium` at 15 over 22 on the 372dp
 * a container caption is given on the 412dp screen this system draws: 28
 * capitals measure 362.38dp and fit, 29 measure 375.33dp and do not, and
 * ordinary mixed-case garden words fit 47 in the same line. So the cap holds for
 * any name at all.
 *
 * A card-local constant rather than a token, on the card's own instruction: it
 * is a render rule and belongs in `tokens.json` beside the other four caps, and
 * until the design system names it this is the figure. It was the same number as
 * `renderRule.kickerMaxChars` until that cap moved to 31, and that cap is 27 as
 * of token version 4.0.1, so the two have parted the other way. They were never
 * derived from one another; never fold them into one.
 */
export const NAME_MAX_CHARS = 28;

/**
 * The name a gardener has actually given, or nothing.
 *
 * Trimmed on the way out and never on the way in, which the naming card asks for
 * by name: trimming as the gardener types eats the space before the second word.
 * A field holding nothing but spaces is a field holding nothing, so it answers
 * null rather than a name, and the control the caller draws is shut.
 *
 * @param typed - Whatever stands in the field.
 * @returns The name, or null where nothing has been given.
 */
export function nameGiven(typed: string): string | null {
  const name = typed.trim();
  return name === '' ? null : name;
}

/** The one thing in a garden a row of the block is about. */
export type NameTarget =
  | { readonly thing: 'space'; readonly spaceId: string }
  /** A container, named by the space that holds it as well as by itself. */
  | { readonly thing: 'container'; readonly spaceId: string; readonly containerId: string };

/** One row of the block at the foot of a space, and the screen behind it. */
export interface NameRow {
  /** What the row is about, which is what the screen it opens writes to. */
  readonly target: NameTarget;
  /** The name that stands, which is the row's own heading. */
  readonly label: string;
  /** The question that name answers, under it. */
  readonly caption: string;
  /** What a screen reader hears about where the row leads. */
  readonly hint: string;
  /** The question the screen it opens asks, in the same voice as the caption. */
  readonly question: string;
}

/**
 * The row for the space itself, which is the first of the block.
 *
 * Exported because it is the only one of the two the space itself draws from 3
 * September 2026: a bed of fifteen containers put fifteen naming rows on one
 * screen, which is most of what the captain's playtest meant by too much shown
 * at once, so a container is named from its own settings screen instead. Every
 * one of them is still reached, through the door `garden-containers.html`
 * already draws, and `nameRows` below is unchanged because `nameRowFor` is what
 * the naming screen itself reads and it has to answer for either kind.
 *
 * @param space - The space being looked at.
 * @returns The row.
 */
export function spaceNameRow(space: GardenSpace): NameRow {
  return {
    target: { thing: 'space', spaceId: space.id },
    label: space.name,
    caption: whatYouCall(SPACE_NOUN),
    hint: changeWhatYouCall(SPACE_NOUN),
    question: askWhatYouCall(SPACE_NOUN),
  };
}

/**
 * How many container records a bed can hold before a plant says which it is in.
 *
 * One. On a bed of one record the container is the bed, so naming it under every
 * plant would repeat the screen's own heading once per row. It counts records
 * rather than containers, which is the same reading `nameRows` takes below: one
 * record carrying three grow bags is one name.
 */
const CONTAINERS_WORTH_NAMING = 1;

/**
 * What a plant standing in this container is under, or null where saying so
 * would say nothing.
 *
 * The gardener's own word for the thing, which is the same word every naming row
 * carries, because a plant list that invented a second way of naming the bed's
 * parts would be a second thing to learn. Null where the bed holds one record,
 * and null where the container is not this bed's, which is a garden the read has
 * already refused rather than a case to guess at.
 *
 * @param space - The bed the plant stands in.
 * @param containerId - The container it stands in.
 * @returns The name, or null.
 */
export function containerNameUnder(space: GardenSpace, containerId: string): string | null {
  if (space.containers.length <= CONTAINERS_WORTH_NAMING) return null;
  return space.containers.find((container) => container.id === containerId)?.label ?? null;
}

/**
 * The name of the container a plant stands in, whatever else the bed holds.
 *
 * `containerNameUnder` above elides at one record, and its two readers are
 * lists: a bed's own plant list and the roll call on the screen that adds a
 * plant, each drawn under a heading that has already named the bed. A plant's
 * own screen is not a list and carries no such heading, so eliding there leaves
 * the one question that screen exists to answer unanswered, which is the
 * captain's playtest of 11 September 2026: "it is hard to read what container it
 * is in and what garden space it is apart of".
 *
 * A container with no name of its own is not a case this has to answer for,
 * because `containerSchema` requires a label of at least one character and
 * setting up derives it from the kind and the count, so the label already reads
 * `three grow bags` where the gardener typed nothing. Null means the bed does
 * not hold this container at all, which `gardenSpaceSchema` refuses at the read.
 *
 * @param space - The bed the plant stands in.
 * @param containerId - The container it stands in.
 * @returns The name, or null where the bed does not hold it.
 */
export function containerStoodIn(space: GardenSpace, containerId: string): string | null {
  return space.containers.find((container) => container.id === containerId)?.label ?? null;
}

/**
 * The row for one container, whose noun is the container's own kind.
 *
 * The kind word rather than a category word, because the naming card asks the
 * question in the word the garden cards already keep for that one thing: a bed
 * is a bed and a tray is a tray, which is why the purpose question beside it
 * reads *What is this bed for?*
 *
 * @param space - The space that holds it, which is what names the row.
 * @param container - The container.
 * @returns The row.
 */
function containerNameRow(space: GardenSpace, container: Container): NameRow {
  const noun = containerNoun(container.kind);
  return {
    target: { thing: 'container', spaceId: space.id, containerId: container.id },
    label: container.label,
    caption: whatYouCall(noun),
    hint: changeWhatYouCall(noun),
    question: askWhatYouCall(noun),
  };
}

/**
 * Every row of the block, in the order the naming card draws them.
 *
 * The space first and its containers under it, because the block reads outward
 * from the thing the screen is about. The purpose row follows all of them and is
 * built elsewhere, unchanged.
 *
 * One row per container and never one per bed inside it: a `containers` record
 * carries a quantity, so one record can stand for two beds or four pots and it
 * carries one name for all of them. That is what the bed's own container list
 * already names, and splitting them is adding a container rather than naming
 * one.
 *
 * @param space - The space being looked at.
 * @returns The rows.
 */
export function nameRows(space: GardenSpace): readonly NameRow[] {
  return [
    spaceNameRow(space),
    ...space.containers.map((container) => containerNameRow(space, container)),
  ];
}

/**
 * The row one target is about, or null where the garden no longer holds it.
 *
 * The screen is a route rather than a state inside the tab, so it can be
 * standing when the thing it names goes; that is the same question
 * `missing-answer.ts` answers for the purpose screen, and the answer is the same
 * shape: nothing is guessed at, and the caller draws what it draws for a space
 * that is not here any more.
 *
 * @param space - The space the target names, as the device's own copy holds it.
 * @param target - What the screen is about.
 * @returns The row, or null.
 */
export function nameRowFor(space: GardenSpace, target: NameTarget): NameRow | null {
  return nameRows(space).find((row) => sameTarget(row.target, target)) ?? null;
}

/**
 * Whether two targets name one thing.
 *
 * @param left - One target.
 * @param right - The other.
 * @returns Whether they are the same thing.
 */
function sameTarget(left: NameTarget, right: NameTarget): boolean {
  if (left.thing !== right.thing) return false;
  if (left.thing === 'space' || right.thing === 'space') return left.spaceId === right.spaceId;
  return left.containerId === right.containerId;
}
