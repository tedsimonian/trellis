import { tokens } from '@trellis/design-tokens';

/**
 * How far a row of a settings list stands from the edge of the list, and how far
 * the heading over a group of those rows stands from the same edge.
 *
 * A module of its own rather than two constants inside `./pick-row`, for the
 * reason `./working-mark` is one: `every-pick-sheet-label-fits-one-row.test.ts`
 * measures every label a sheet can hand a row against a track this inset partly
 * decides, and a `.tsx` file reaching React Native cannot be read by the pure
 * test project at all. So the drawing imports these and the claim is made where
 * it can be checked.
 *
 * Restating the figure in that guard is what this replaces, and the restatement
 * went stale the day the inset moved: the row's inset rose by six on 5 September
 * 2026 and the track the guard measured against stayed twelve dp wider than the
 * sheet it speaks for, which no label written so far was wide enough to expose.
 */

/**
 * How far a row's own words stand from the edge of the list, in dp.
 *
 * `.pickrow` in `ds-shared.css` states `padding: 8px 12px`, and 12 is what this
 * drew until 5 September 2026. The captain played a screen that stands a row of
 * this kind in one column with choice controls that day and read the row as out
 * of line with them, which the pictures agree with: `.btn-choice` is
 * `padding: 12px 16px` inside a `border: 2px`, so a choice starts its label 18
 * from the edge of the column and a row started its name 12 from the same edge,
 * and the six dp is visible down a column of settings.
 *
 * A row draws no boundary, so it pays the boundary's width itself: `space.md`
 * is the inset a bounded control keeps and `border.meaningful` is the boundary a
 * row does not have. That is the captain's own reading of the cause said as
 * arithmetic, and it is derived from the two figures the cards already publish
 * rather than chosen to match a picture.
 *
 * The departure is staged in
 * `docs/design-requests/2026-09-05-a-row-in-line-with-the-controls-beside-it.md`.
 */
export const PICK_ROW_INSET = tokens.space.md + tokens.border.meaningful;

/**
 * How far the heading over a group of rows stands from the same edge, in dp.
 *
 * The card draws the heading a little left of the names it labels, so it reads
 * as a division of the list rather than as the first row of it, and it draws
 * that step as four. Four is `space.2xs`, and the step is what the card states
 * rather than the two insets, so it is taken off the row's own figure and the
 * two move together.
 */
export const PICK_ROW_HEADING_INSET = PICK_ROW_INSET - tokens.space['2xs'];
