import { ASK_BEFORE_THIS_SPACE_GOES, DELETE_SPACE_ROW, LAST_SPACE_ROW } from '../removal/copy';

/**
 * The last row of the block at the foot of a space, which is how a bed goes.
 *
 * `component-confirm-destructive.html` draws it: the last row of the block a
 * space's own settings assemble, under the heading the name and the purpose
 * already sit under, in the row shape the You tab publishes and with the
 * chevron on it, because "the same shape has to mean the same thing everywhere,
 * and a row that opens a screen carries a chevron whatever the screen does".
 *
 * The second line states the consequence rather than counting it. A gardener
 * reading *Delete this space* alone would have to open it to learn what that
 * costs; the counts belong on the screen, because a row that counted would be a
 * row whose words changed every time a plant was sown.
 */

/** What the removing row says, and what a screen reader is told of the press. */
export interface RemovalRow {
  readonly label: string;
  readonly caption: string;
  /**
   * What a screen reader says of it, and null where the press promises nothing.
   *
   * One field rather than a hint beside a flag, because a hint and the press it
   * describes are read together and the rest of this tab already carries them
   * that way: `NameRowView` and the purpose row both take their hint and their
   * handler together or take neither.
   *
   * Null on a gardener's only garden space, which is the one row here that keeps
   * its press without it. The press stays, because the confirmation is still
   * where the whole of the reason is said, and the act behind it is refused by
   * `theLastBedStays` in `removal/write.ts`: a season names at least one space,
   * which `spacesOf` in `day/season.ts` states as a type rather than as a check,
   * so the last one cannot be taken out on the device at all. The hint goes,
   * because `ASK_BEFORE_THIS_SPACE_GOES` promises the bed is then taken out and
   * this press never takes it out. The row keeps its place and says the reason
   * and the way out, which is the shape `garden-containers.html` publishes for
   * the last container in a bed: a row that vanishes teaches nothing, and a
   * gardener who came looking for it needs to be told where to go.
   */
  readonly hint: string | null;
}

/**
 * The removing row for the space the gardener is looking at.
 *
 * @param spaces - How many spaces the garden holds.
 * @returns The row.
 */
export function removalRow(spaces: number): RemovalRow {
  if (spaces <= 1) {
    return {
      label: LAST_SPACE_ROW.label,
      caption: LAST_SPACE_ROW.under,
      hint: null,
    };
  }
  return {
    label: DELETE_SPACE_ROW.label,
    caption: DELETE_SPACE_ROW.under,
    hint: ASK_BEFORE_THIS_SPACE_GOES,
  };
}
