import { tokens } from '@trellis/design-tokens';

/**
 * How far a listed body stands from each edge of the screen `PushedScreen`
 * draws it in.
 *
 * The screen gutter, which is what that frame pads every body it draws at, list
 * or not. So a list inside a pushed screen is inset by the screen rather than by
 * the list, and its rows have that much less room for words than a row on a list
 * that pads itself.
 *
 * **It belongs to the frame rather than to settings, which is what this module
 * exists to say.** It sat in `./settings-list-inset` under the name
 * `PUSHED_LIST_INSET` until 6 September 2026, so a figure governing every listed
 * body that frame draws was named and filed for one kind of list. Four of the
 * screens it governs are not settings at all: `naming-screen.tsx`,
 * `space-setup-screen.tsx`, `add-planting-screen.tsx` and `plant-screen.tsx`. A
 * change made for a settings reason would have moved all four, and nothing about
 * the old name said so.
 *
 * A module of its own rather than a figure inside the drawing, for the reason
 * `./pick-row-inset` is one: `every-settings-row-fits-one-line.test.ts` measures
 * a bed's own settings rows and a container's against a track this figure
 * decides, and the title over the list of containers a bed holds against a
 * second one, which is the whole body this figure insets. A `.tsx` file
 * reaching React Native cannot be read by the pure test project at all, so the
 * drawing imports it and the guard reads the same constant, which is the drift
 * protection either of them restating it would lose.
 */
export const PUSHED_LISTED_BODY_INSET = tokens.layout.screenGutter;
