import { tokens, type TypeToken } from '@trellis/design-tokens';

/**
 * How wide a line of text is drawn, before it is drawn.
 *
 * A surface that has to decide what it can say needs the answer while it is
 * still deciding, and React Native measures text only after it has laid it out.
 * So this is the same arithmetic the text engine does: the face's own advance
 * for each character, at the step's own size, plus the step's own tracking.
 * There is no estimate and no character count in it, because a character count
 * cannot tell `mm` from `il` and both of those really are in a crop name.
 *
 * **It answers for the text family and for nothing else.** The text steps of
 * the type scale declare no family and take the platform sans, which on Android
 * is Roboto; the display steps are the bundled serif and their advances are not
 * these. The type is what holds that: only a text step is accepted.
 *
 * It is a decision rather than a drawing, so it lives here with the rest of
 * `layout/`, beside `width.ts`, and has no React in it.
 */

/**
 * The face these advances were read from.
 *
 * `tools/visual-harness/assets/fonts/Roboto[wdth,wght].ttf`, the variable cut of
 * Roboto 3.015 that the visual harness pins, read out of its own `hmtx` table at
 * the default instance, which is weight 400 and width 100. Roboto is what a text
 * step resolves to on an Android handset, which is why the harness pins it and
 * why the figures below are the ones the product actually draws with.
 *
 * Confirmed against headless Chrome drawing the same file on 21 August 2026:
 * over 69,091 candidate garden index lines the sum below ran between 0.38dp
 * under and 1.94dp over what Chrome laid out at `bodyMedium`, and at the two
 * heavier text steps it ran up to 0.89dp under, because a bolder weight of a
 * variable face advances a little further than its default instance does.
 * `DRAWN_TEXT_ALLOWANCE_DP` is that band.
 *
 * iOS draws San Francisco instead and is deferred, per plan section 2.5. The
 * first surface that has to decide what it can say on an iPhone needs that
 * face's own advances beside these.
 */
const FACE_UNITS_PER_EM = 2048;

/**
 * Every advance the face publishes for the characters the product writes with,
 * in font units, with the characters drawn at each.
 *
 * Grouped by the figure rather than listed per character, because that is how
 * the font itself is: Roboto draws all ten digits at one width, and `b`, `g` and
 * `p` at another. Read from the file rather than typed out.
 */
const ADVANCE_UNITS: readonly (readonly [number, string])[] = [
  [358, "'"],
  [403, ','],
  [490, 'j'],
  [498, 'il'],
  [508, ' '],
  [535, '·'],
  [540, '.'],
  [557, 'I'],
  [566, '-'],
  [670, 't'],
  [694, 'r'],
  [712, 'f'],
  [969, 'y'],
  [992, 'v'],
  [1016, 'xz'],
  [1038, 'k'],
  [1057, 's'],
  [1072, 'c'],
  [1086, 'e'],
  [1103, 'L'],
  [1114, 'a'],
  [1128, 'h'],
  [1129, 'u'],
  [1130, 'J'],
  [1131, 'n'],
  [1132, 'F'],
  [1150, 'bgp'],
  [1151, '0123456789'],
  [1155, 'd'],
  [1164, 'qE'],
  [1168, 'o'],
  [1216, 'S'],
  [1222, 'T'],
  [1227, 'Z'],
  [1230, 'Y'],
  [1262, 'R'],
  [1276, 'B'],
  [1284, 'X'],
  [1285, 'K'],
  [1292, 'P'],
  [1304, 'V'],
  [1328, 'U'],
  [1333, 'C'],
  [1336, 'A'],
  [1344, 'D'],
  [1395, 'G'],
  [1409, 'OQ'],
  [1461, 'HN'],
  [1539, 'w'],
  [1788, 'M'],
  [1796, 'm'],
  [1817, 'W'],
];

/**
 * What a character the table does not carry is counted as.
 *
 * The widest advance in the table, which is `W`. A gardener types a container's
 * own name and a curated catalogue could gain a crop with an accent in it, so
 * the table cannot be closed; counting an unknown character as the widest one
 * means the answer is never optimistic, which is the direction that matters when
 * what is being decided is whether a word fits.
 */
const WIDEST_ADVANCE_UNITS = 1817;

/** The table above, turned round: one entry per character. */
function advanceLookup(): ReadonlyMap<string, number> {
  const table = new Map<string, number>();
  for (const [units, characters] of ADVANCE_UNITS) {
    for (const character of characters) table.set(character, units);
  }
  return table;
}

/** The table above, as one lookup. Built once, at module load. */
const ADVANCE_BY_CHARACTER: ReadonlyMap<string, number> = advanceLookup();

/**
 * How far a drawn line can stand past what the advances add up to, in dp.
 *
 * One density-independent pixel, which covers the whole band measured against
 * Chrome: the sum runs at most 0.89dp short at the two heavier text steps and
 * at most 0.38dp short at `bodyMedium`. Added rather than subtracted, so that
 * the answer is an upper bound on what will be drawn and a caller that asks
 * "does this fit" is never told yes about a line that does not.
 */
const DRAWN_TEXT_ALLOWANCE_DP = 1;

/** Every step of the type scale drawn in the platform sans rather than the serif. */
export type TextStep = {
  [Step in TypeToken]: (typeof tokens.type.scale)[Step]['family'] extends 'text' ? Step : never;
}[TypeToken];

/**
 * The characters a step actually draws, which is not always the ones it was
 * given.
 *
 * `uppercase` is the only transform the type scale publishes, so carrying the
 * step's own transform is enough to know which way it shouts. The same test
 * `textStyle` makes.
 */
function drawnCharacters(text: string, step: TextStep): string {
  return 'transform' in tokens.type.scale[step] ? text.toUpperCase() : text;
}

/**
 * How wide a line of text is drawn at one step of the type scale, in dp.
 *
 * An upper bound rather than an exact figure: see `DRAWN_TEXT_ALLOWANCE_DP`.
 * The step's own tracking is counted once per character, which is what both
 * React Native and the browser do, so a step that tracks its letters apart is
 * measured as it is drawn.
 *
 * @param text - The line, as it would be handed to a `Text`.
 * @param step - The step of the type scale it is drawn at.
 * @returns The width in density-independent pixels.
 */
export function drawnTextWidth(text: string, step: TextStep): number {
  const metrics = tokens.type.scale[step];
  let units = 0;
  let characters = 0;
  for (const character of drawnCharacters(text, step)) {
    units += ADVANCE_BY_CHARACTER.get(character) ?? WIDEST_ADVANCE_UNITS;
    characters += 1;
  }
  const advance = (units / FACE_UNITS_PER_EM) * metrics.size;
  return advance + metrics.letterSpacing * characters + DRAWN_TEXT_ALLOWANCE_DP;
}
