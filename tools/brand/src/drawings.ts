import {
  BOX_UNITS,
  DARK_SCENE_OPACITY,
  RESERVED_MARGIN_UNITS,
  LEAF_BLADE_PATH,
  LEAF_MIDRIB_PATH,
  LEAF_MIDRIB_STROKE_GLYPH_UNITS,
  leafTransform,
  MASK_HIDES,
  MASK_SHOWS,
  MARK_COLOURS,
  round,
  SAFE_CROP_ORIGIN_UNITS,
  SAFE_DIAMETER_UNITS,
  TRELLIS_PITCH_UNITS,
  TRELLIS_STROKE_UNITS,
  VIEWPORT_UNITS,
} from '@trellis/app-mark';

/**
 * The six drawings the app icon and the splash are made of.
 *
 * Each one is a whole SVG document, because that is what a rasteriser takes and
 * what a person can open in a browser. They share their geometry rather than
 * their bytes: everything positional comes from `@trellis/app-mark`, so a change
 * to the safe zone or the pitch moves all six at once, and the sign-in screen's
 * own drawing of the leaf moves with them.
 */

/**
 * How far past the edge of the box each batten is drawn.
 *
 * A batten is a straight line with two ends, and an end that stops on the edge
 * of the layer reads as a cut rather than as a lattice running on. So every
 * line starts and finishes outside the document, which clips them at the edge
 * and leaves no visible end anywhere.
 *
 * Ten units is enough for that and no more; the figure is not load bearing,
 * because what actually covers the 18 dp Android reserves for masking and
 * parallax is the paper underneath, which fills the whole layer.
 */
const BATTEN_OVERRUN_UNITS = 10;

/** The colour a monochrome layer is drawn in before Android tints it. */
const MONOCHROME_INK = '#000000';

/** The identifier of the mask that cuts the midrib out of the blade. */
const MIDRIB_MASK_ID = 'midrib';

/** The glyph's own box, which the midrib mask is defined on. */
const GLYPH_BOX_UNITS = 24;

/**
 * The trellis, as one path of crossed diagonal battens.
 *
 * Both families run at 45 degrees and are spaced `TRELLIS_PITCH_UNITS` apart
 * measured perpendicular to themselves, so the offset between two adjacent
 * lines along the x axis is the pitch times root two. One line of each family
 * passes through the centre of the box, which is what makes the pattern
 * symmetrical about the mark rather than merely near it.
 *
 * @returns The battens, as an SVG `path` element.
 */
function trellisPath(): string {
  const step = TRELLIS_PITCH_UNITS * Math.SQRT2;
  const reach = BOX_UNITS + BATTEN_OVERRUN_UNITS;
  const start = -BATTEN_OVERRUN_UNITS;
  // A line of each family passes through the centre at offset zero, and every
  // other one is that line shifted along x. A shift wider than the drawn square
  // itself moves the whole line off it, so this is the last index that draws
  // anything: a more generous count writes path data that is never seen.
  const lines = Math.floor((reach - start) / step);
  const segments: string[] = [];
  for (let index = -lines; index <= lines; index += 1) {
    const offset = round(index * step);
    segments.push(
      `M${round(start + offset)} ${round(start)}L${round(reach + offset)} ${round(reach)}`,
    );
    segments.push(
      `M${round(start + offset)} ${round(reach)}L${round(reach + offset)} ${round(start)}`,
    );
  }
  return [
    `<path d="${segments.join('')}" fill="none"`,
    ` stroke="${MARK_COLOURS.batten}" stroke-width="${round(TRELLIS_STROKE_UNITS)}"/>`,
  ].join('');
}

/**
 * The leaf, with its midrib drawn as a line in a colour the caller names.
 *
 * Used wherever the drawing sits on a ground this file already knows: the flat
 * icon and the adaptive foreground both sit on the paper the background layer
 * carries, so the midrib is that paper.
 *
 * @param midribColour - What the midrib is drawn in.
 * @returns The leaf, as an SVG group.
 */
function leafOnGround(midribColour: string): string {
  return [
    `<g transform="${leafTransform()}">`,
    `<path d="${LEAF_BLADE_PATH}" fill="${MARK_COLOURS.leaf}"/>`,
    `<path d="${LEAF_MIDRIB_PATH}" fill="none" stroke="${midribColour}"`,
    ` stroke-width="${round(LEAF_MIDRIB_STROKE_GLYPH_UNITS)}" stroke-linecap="round"/>`,
    `</g>`,
  ].join('');
}

/**
 * The leaf with its midrib cut out of it rather than drawn over it.
 *
 * Two surfaces need this and for the same reason: they are laid on a ground
 * this file cannot name. A themed icon is tinted by Android onto a background
 * the phone chooses, and the splash is drawn on whichever of the two canvas
 * colours the phone's own dark mode selects. Cutting the midrib means whatever
 * is behind shows through it, so one drawing is right on every ground.
 *
 * @param fill - What the blade is filled with.
 * @returns The leaf, as an SVG group, with the mask it needs.
 */
function leafCutMidrib(fill: string): string {
  return [
    `<defs><mask id="${MIDRIB_MASK_ID}" maskUnits="userSpaceOnUse"`,
    ` x="0" y="0" width="${String(GLYPH_BOX_UNITS)}" height="${String(GLYPH_BOX_UNITS)}">`,
    `<rect x="0" y="0" width="${String(GLYPH_BOX_UNITS)}" height="${String(GLYPH_BOX_UNITS)}" fill="${MASK_SHOWS}"/>`,
    `<path d="${LEAF_MIDRIB_PATH}" fill="none" stroke="${MASK_HIDES}"`,
    ` stroke-width="${round(LEAF_MIDRIB_STROKE_GLYPH_UNITS)}" stroke-linecap="round"/>`,
    `</mask></defs>`,
    `<g transform="${leafTransform()}">`,
    `<path d="${LEAF_BLADE_PATH}" fill="${fill}" mask="url(#${MIDRIB_MASK_ID})"/>`,
    `</g>`,
  ].join('');
}

/**
 * One SVG document, on a square window onto the mark's own 108 unit box.
 *
 * The window is what makes a cropped drawing the same drawing rather than a
 * second one: the shapes are always placed on the 108 box, and a document that
 * shows less of it moves its own origin instead of moving them.
 *
 * @param sizeUnits - How much of the box this document shows.
 * @param originUnits - Where its top left corner sits on that box.
 * @param body - The shapes.
 * @returns The whole document.
 */
function svgDocument(sizeUnits: number, originUnits: number, body: string): string {
  const size = round(sizeUnits);
  const origin = round(originUnits);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${String(size)}" height="${String(size)}"`,
    ` viewBox="${String(origin)} ${String(origin)} ${String(size)} ${String(size)}">`,
    body,
    `</svg>\n`,
  ].join('');
}

/** The paper the mark stands on, covering the whole 108 unit box. */
function ground(colour: string): string {
  return `<rect x="0" y="0" width="${String(BOX_UNITS)}" height="${String(BOX_UNITS)}" fill="${colour}"/>`;
}

/**
 * The square app icon: the mark on its own paper, edge to edge.
 *
 * This is what iOS shows, after its own rounding, and what Android draws on
 * versions too old for the layered icon. It is cropped to the masked viewport
 * rather than showing the whole layer, so the mark is the same size on an
 * iPhone as it is on a launcher that cuts a circle: the alternative is one app
 * whose leaf is a third smaller on one of the two platforms.
 *
 * It carries no transparency and no corner rounding of its own, because both
 * platforms apply their own and a second rounding inside the first is the
 * classic way an icon ends up with a pale halo around its corners.
 *
 * @returns The SVG document.
 */
export function squareIcon(): string {
  return svgDocument(
    VIEWPORT_UNITS,
    RESERVED_MARGIN_UNITS,
    ground(MARK_COLOURS.ground) + trellisPath() + leafOnGround(MARK_COLOURS.ground),
  );
}

/**
 * The adaptive icon's background layer: paper and the trellis, and nothing else.
 *
 * Everything on this layer is allowed to be clipped, which is exactly what
 * Android asks of a background: "the content outside of the safe zone should
 * not be essential". It is also the layer the launcher slides under the
 * foreground, so the leaf appears to move against the trellis as the home
 * screen scrolls.
 *
 * @returns The SVG document.
 */
export function adaptiveBackground(): string {
  return svgDocument(BOX_UNITS, 0, ground(MARK_COLOURS.ground) + trellisPath());
}

/**
 * The adaptive icon's foreground layer: the leaf alone, inside the safe circle.
 *
 * @returns The SVG document.
 */
export function adaptiveForeground(): string {
  return svgDocument(BOX_UNITS, 0, leafOnGround(MARK_COLOURS.ground));
}

/**
 * The themed icon: the leaf alone, in one flat colour for Android to tint.
 *
 * The trellis is deliberately absent. A themed icon is drawn in a single tint
 * on a background of the same hue, so a batten and the leaf it holds would be
 * the same colour with only a hairline of ground between them, which is a cage
 * rather than a trellis. What survives one colour is the plant, so the plant is
 * what this layer carries.
 *
 * @returns The SVG document.
 */
export function adaptiveMonochrome(): string {
  return svgDocument(BOX_UNITS, 0, leafCutMidrib(MONOCHROME_INK));
}

/**
 * The splash mark, on a box cropped to the safe circle.
 *
 * The box is the safe circle's own bounding square rather than the 108 unit
 * layer, because Android sizes a splash icon by its own rule: without an icon
 * background it "must be 288x288 dp, and fit within a circle 192 dp in
 * diameter". Cropping here means the splash configuration can name 192 and get
 * exactly that circle, instead of a figure worked back through two boxes.
 *
 * @param scheme - Which palette the phone is drawing.
 * @returns The SVG document.
 */
export function splashMark(scheme: 'light' | 'dark'): string {
  const leaf = leafCutMidrib(MARK_COLOURS.leaf);
  const dimmed = scheme === 'dark' ? `<g opacity="${round(DARK_SCENE_OPACITY)}">${leaf}</g>` : leaf;
  return svgDocument(SAFE_DIAMETER_UNITS, SAFE_CROP_ORIGIN_UNITS, dimmed);
}
