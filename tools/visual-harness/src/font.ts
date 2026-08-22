/**
 * A 5 by 7 bitmap face, so that a contact sheet can label its own panels.
 *
 * A contact sheet is opened on its own as often as it is opened from the report
 * beside it, and three unlabelled rectangles in a row do not say which of them
 * is the drawing. Drawing the words needs a face, and nothing in this repository
 * can rasterise one: the app's bundled serif is a font file for the phone, and a
 * shaping library would be a dependency carried for eleven words.
 *
 * So the face is here, as data. Each glyph is seven rows of five, written out
 * rather than packed into hex, because a reviewer has to be able to see that the
 * letter S is an S.
 */

/** How wide one glyph is, in bitmap pixels. */
export const GLYPH_WIDTH = 5;

/** How tall one glyph is, in bitmap pixels. */
export const GLYPH_HEIGHT = 7;

/** The gap between two glyphs, in bitmap pixels. */
const GLYPH_GAP = 1;

/** How far the pen moves for one character, in bitmap pixels. */
export const GLYPH_ADVANCE = GLYPH_WIDTH + GLYPH_GAP;

/** The mark that means a lit pixel in the rows below. */
const LIT = '#';

/**
 * Every character the sheets draw with.
 *
 * Upper case only, and a handful of marks. A surface name is upper cased on the
 * way in, which reads better on a label than it costs in glyphs.
 */
const FACE: Readonly<Record<string, readonly string[]>> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  J: ['....#', '....#', '....#', '....#', '#...#', '#...#', '.###.'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#...#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['#####', '...#.', '..#..', '...#.', '....#', '#...#', '.###.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
  '%': ['##..#', '##..#', '...#.', '..#..', '.#...', '#..##', '#..##'],
  '/': ['....#', '...#.', '...#.', '..#..', '.#...', '.#...', '#....'],
  '(': ['..##.', '.#...', '#....', '#....', '#....', '.#...', '..##.'],
  ')': ['.##..', '...#.', '....#', '....#', '....#', '...#.', '.##..'],
};

/** What an unknown character is drawn as, so a label never disappears. */
const UNKNOWN = FACE['-'] ?? [];

/**
 * The rows of one character.
 *
 * @param character - The character, already upper cased.
 * @returns Its seven rows.
 */
function glyphOf(character: string): readonly string[] {
  return FACE[character] ?? UNKNOWN;
}

/**
 * Whether one bitmap pixel of a character is lit.
 *
 * @param character - The character, already upper cased.
 * @param x - Which of the five columns.
 * @param y - Which of the seven rows.
 * @returns Whether to paint it.
 */
export function glyphPixel(character: string, x: number, y: number): boolean {
  return (glyphOf(character)[y] ?? '')[x] === LIT;
}

/**
 * How wide a label is, in bitmap pixels, before it is scaled.
 *
 * @param text - The label.
 * @returns Its width.
 */
export function textWidth(text: string): number {
  return text.length === 0 ? 0 : text.length * GLYPH_ADVANCE - GLYPH_GAP;
}

/**
 * The characters this face can draw, for the test that proves it can draw them.
 *
 * @returns Every character in the face.
 */
export function faceCharacters(): readonly string[] {
  return Object.keys(FACE);
}
