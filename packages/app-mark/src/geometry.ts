import { color, tokens } from '@trellis/design-tokens';

/**
 * Where the app mark comes from, and every number it is drawn with.
 *
 * The mark is a trellis with one leaf climbing it, and `foundations-app-mark.html`
 * is the card that states it. Nothing here is invented: the leaf is the icon
 * set's own `leaf` glyph, the colours are token roles, and the box is Android's.
 *
 * **This is a package rather than a tool because two things read it.**
 * `tools/brand` writes the launcher and splash files from it at build time, and
 * `apps/app/src/ui/app-mark.tsx` draws the leaf on the sign-in screen from the
 * same paths and the same transform. Nothing here touches a file or a raster,
 * so Metro can bundle all of it.
 *
 * **An icon is not an icon-set glyph blown up**, so three things did change,
 * and each one is written where it is made:
 *
 * 1. The leaf is filled rather than stroked. The plant glyphs are filled
 *    ellipses for the reason `garden-plant-glyphs.html` gives, that growth has
 *    to read as mass rather than as detail, and a launcher icon is read at a
 *    glance among thirty others.
 * 2. The trellis runs on the diagonal rather than square. A square grid of
 *    three uprights and two rails reads as a hash at 48 px; the crossed
 *    diagonal is what a garden trellis actually looks like. Measured against
 *    both, at 48, 96 and 384 px, on 2026-08-12.
 * 3. The frame is a ground rather than the mark. It fills the background layer,
 *    where Android says content may be clipped, and the leaf alone stands in
 *    the safe zone.
 */

/**
 * The unit box every drawing here is authored on.
 *
 * Android requires both adaptive icon layers to be this size: "Size all layers
 * to 108x108 dp"
 * (developer.android.com/develop/ui/views/launch/icon_design_adaptive).
 * Authoring on Android's own box makes the safe zone and the reserved margin
 * literal numbers in the drawing rather than fractions to be remembered, and
 * every other output is this same drawing at a different size or crop.
 */
export const BOX_UNITS = 108;

/** The centre of the box. Every shape below is placed from it. */
export const CENTRE_UNITS = BOX_UNITS / 2;

/**
 * What Android keeps for itself around the edge of a layer.
 *
 * "The outer 18 dp on each of the four sides of the layers is reserved for
 * masking and to create visual effects such as parallax or pulsing." What is
 * left is the masked viewport, and that is what a launcher shows.
 */
export const RESERVED_MARGIN_UNITS = 18;

/** The part of the layer a launcher shows, before it cuts a mask out of it. */
export const VIEWPORT_UNITS = BOX_UNITS - RESERVED_MARGIN_UNITS * 2;

/**
 * The size of a launcher icon on the home screen, in dp.
 *
 * Android's legacy baseline, and it is not a guess: Expo's prebuild writes the
 * legacy `ic_launcher` at exactly this, 48 px at mdpi rising to 192 px at
 * xxxhdpi, which was read off a local prebuild on 2026-08-12. A launcher draws
 * an adaptive icon at the same size as a legacy one, which is the whole reason
 * the adaptive layer is one and a half times it.
 */
export const LAUNCHER_ICON_DP = 48;

/**
 * How many dp of glass one unit of that box is, once a launcher has drawn it.
 *
 * The launcher shows the masked viewport and draws it at the icon size above,
 * so this is that size over that viewport: two thirds of a dp. Derived rather
 * than stated, so a change to the reserved margin moves it instead of leaving
 * it stale.
 *
 * Note that this is not the layer's own unit. Android authors the layer in dp,
 * where the box really is 108 dp; this is what one of those dp measures once the
 * icon is on the home screen, and it is the figure a drawing decision is made
 * against.
 */
export const UNIT_IN_DP = LAUNCHER_ICON_DP / VIEWPORT_UNITS;

/**
 * The diameter of the area no launcher mask may clip.
 *
 * Android: "It must not exceed 66x66 dp, because the inner 66x66 dp of the icon
 * appears within the masked viewport." Taken here as the inscribed circle
 * rather than as the square, because the masked viewport is 72 dp and OEM masks
 * include a circle: the corners of a 66 square sit 46.7 dp from the centre and
 * would be cut, while its inscribed circle cannot be. Designing to the circle
 * satisfies both readings at once.
 */
export const SAFE_DIAMETER_UNITS = 66;

/** Half of that, which is what a containment check compares against. */
export const SAFE_RADIUS_UNITS = SAFE_DIAMETER_UNITS / 2;

/**
 * Where a window cropped to the safe circle sits on the 108 unit box.
 *
 * Two surfaces show the leaf and nothing else, and both crop to this square:
 * the splash, because Android sizes a splash icon by the circle it fits in, and
 * the sign-in screen, because the captain settled that slot on the leaf alone on
 * 2026-08-12. Deriving the origin here rather than in each of them is what keeps
 * the two the same drawing.
 */
export const SAFE_CROP_ORIGIN_UNITS = (BOX_UNITS - SAFE_DIAMETER_UNITS) / 2;

/**
 * How far inside the safe circle the mark stops.
 *
 * One unit of this box, which is two thirds of a dp at launcher size. The leaf
 * is sized to touch this and no closer, so a rounding difference in one
 * launcher's mask cannot shave its tip.
 */
export const SAFE_MARGIN_UNITS = 1;

/**
 * How far apart the trellis battens run, measured perpendicular to them.
 *
 * 24 units is `space.md` at launcher size, by `UNIT_IN_DP` above: 24 * 2/3 is
 * 16 dp. The battens cross at right angles on the diagonal, so this is the
 * shortest distance between two parallel ones rather than the gap along an
 * edge.
 */
export const TRELLIS_PITCH_UNITS = 24;

/**
 * How wide one batten is drawn.
 *
 * 4 units, which is 2.7 dp at launcher size. This is a drawing stroke rather
 * than a border, so it belongs with the plant glyphs' own 1.4 to 3.4 range and
 * not on the hairline-meaningful-heavy border scale; `garden-plant-glyphs.html`
 * sets that range and its floor. The figure was read off renders at 48, 96 and
 * 384 px on 2026-08-12: under 4 the trellis disappears at launcher size, and
 * over 5 it competes with the leaf it is supposed to be holding up.
 */
export const TRELLIS_STROKE_UNITS = 4;

/**
 * How far the leaf is stood up from the angle the glyph is drawn at.
 *
 * The icon set draws `leaf` on a 45 degree axis, foot at the bottom left and
 * tip at the top right, which reads as a leaf lying on a page. Turning it 25
 * degrees anticlockwise puts that axis at 70 degrees, which reads as a leaf on
 * something it is climbing. Read off renders at 48 px on 2026-08-12: at 0 the
 * mark is a diagonal stripe across the square, and past about 30 the leaf
 * stops looking like a leaf and starts looking like a blade of grass.
 *
 * Turning it about its own bounding-box centre leaves every point the same
 * distance from the centre of the mark, so this angle cannot break containment.
 */
export const LEAF_TILT_DEGREES = -25;

/**
 * The icon set's `leaf` glyph, exactly as `foundations-iconography.html` draws
 * it, on its own 24 unit box.
 *
 * Two cubics: the blade out to the tip and back, and the midrib that keeps it a
 * leaf rather than a lozenge.
 */
export const LEAF_BLADE_PATH = 'M4.4 19.6C2.8 13.9 6 5.3 19.6 4.4 20 15 13.6 21.2 4.4 19.6z';

/** The same glyph's midrib. */
export const LEAF_MIDRIB_PATH = 'M4.4 19.6C8 15.5 12 12.4 16.6 10.4';

/**
 * What a luminance mask shows through, and what it holds back.
 *
 * Neither is a colour the design system has an opinion about. An SVG mask is
 * read as brightness, so white passes the pixel under it and black stops it, and
 * these two are the drawing's own machinery rather than paint. They are named
 * here because three surfaces cut the midrib out of the blade this way: the
 * themed icon, the splash, and the sign-in screen.
 */
export const MASK_SHOWS = '#FFFFFF';
export const MASK_HIDES = '#000000';

/**
 * How wide the midrib is drawn, in the glyph's own 24 unit box.
 *
 * The icon set draws this glyph at `icon.stroke`, which is 2, and the midrib
 * keeps that width so the mark is the glyph rather than a redrawing of it. It
 * scales with the leaf like every other part of the path.
 */
export const LEAF_MIDRIB_STROKE_GLYPH_UNITS = tokens.icon.stroke;

/** The blade, as the two cubic segments the path string spells out. */
const LEAF_BLADE_CUBICS = [
  [
    [4.4, 19.6],
    [2.8, 13.9],
    [6, 5.3],
    [19.6, 4.4],
  ],
  [
    [19.6, 4.4],
    [20, 15],
    [13.6, 21.2],
    [4.4, 19.6],
  ],
] as const satisfies readonly (readonly (readonly [number, number])[])[];

/** The midrib, as the one cubic segment its path string spells out. */
const LEAF_MIDRIB_CUBIC = [
  [4.4, 19.6],
  [8, 15.5],
  [12, 12.4],
  [16.6, 10.4],
] as const satisfies readonly (readonly [number, number])[];

/**
 * How far the midrib's ink reaches past the line it is drawn along.
 *
 * Half its stroke, because a stroke is centred on its path and this one carries
 * `stroke-linecap="round"`, so its ends are half-discs rather than square butts.
 * It matters because the midrib starts on the blade's own base point, which is
 * the furthest point of the drawing from its centre: without this the leaf is
 * scaled as though that cap were not there and the drawing reaches past the
 * safe circle. Measured on 2026-08-12, before this was accounted for: the
 * foreground layer's ink reached 33.63 units of a 33 unit safe radius.
 */
const MIDRIB_CAP_GLYPH_UNITS = LEAF_MIDRIB_STROKE_GLYPH_UNITS / 2;

/**
 * How many points each cubic is sampled at when the blade is measured.
 *
 * 400 puts the samples about a twentieth of a glyph unit apart at this path's
 * length, which is two orders of magnitude finer than the margin the
 * containment check has to resolve.
 */
const BLADE_SAMPLES = 400;

/** One point on the blade, in the glyph's own 24 unit box. */
export interface Point {
  readonly x: number;
  readonly y: number;
}

/** One cubic evaluated at `t`. */
function cubicAt(cubic: readonly (readonly [number, number])[], t: number): Point {
  const [p0, p1, p2, p3] = cubic as readonly [
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
  ];
  const u = 1 - t;
  const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t] as const;
  return {
    x: w[0] * p0[0] + w[1] * p1[0] + w[2] * p2[0] + w[3] * p3[0],
    y: w[0] * p0[1] + w[1] * p1[1] + w[2] * p2[1] + w[3] * p3[1],
  };
}

/**
 * The blade, as points on its own 24 unit box.
 *
 * The drawing is two bezier segments, and nothing in this repository parses SVG
 * path data, so the two are spelled out once above and evaluated here. That is
 * what lets the scale below be derived from the shape rather than guessed at,
 * and what lets a test prove the mark stays inside Android's safe circle.
 *
 * @returns Every sampled point on the blade.
 */
function bladePoints(): readonly Point[] {
  const points: Point[] = [];
  for (const cubic of LEAF_BLADE_CUBICS) {
    for (let step = 0; step <= BLADE_SAMPLES; step += 1) {
      points.push(cubicAt(cubic, step / BLADE_SAMPLES));
    }
  }
  return points;
}

/**
 * The midrib, as points on the same 24 unit box.
 *
 * @returns Every sampled point along the midrib's own path.
 */
function midribPoints(): readonly Point[] {
  const points: Point[] = [];
  for (let step = 0; step <= BLADE_SAMPLES; step += 1) {
    points.push(cubicAt(LEAF_MIDRIB_CUBIC, step / BLADE_SAMPLES));
  }
  return points;
}

/** The centre of the blade's bounding box, which is what the leaf is turned about. */
function bladeCentre(): Point {
  const points = bladePoints();
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  return {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
}

/** How far the furthest of a set of points sits from the blade's own centre. */
function reachFromCentre(points: readonly Point[]): number {
  const centre = bladeCentre();
  return Math.max(...points.map((p) => Math.hypot(p.x - centre.x, p.y - centre.y)));
}

/** How far the furthest point of the blade sits from that centre, at scale 1. */
export function bladeRadius(): number {
  return reachFromCentre(bladePoints());
}

/**
 * How far the whole leaf's ink reaches from that centre, at scale 1.
 *
 * Every mark the drawing makes, not only its outline: the midrib is a stroke
 * with a round cap and it starts on the blade's base point, so it is the ink
 * that reaches furthest rather than the blade it is drawn on.
 *
 * @returns The radius of the smallest circle the drawn leaf fits inside.
 */
export function inkRadius(): number {
  return Math.max(bladeRadius(), reachFromCentre(midribPoints()) + MIDRIB_CAP_GLYPH_UNITS);
}

/**
 * How much the glyph is enlarged to become the mark.
 *
 * Derived rather than chosen: the leaf's ink fills the safe circle less the
 * margin, so the mark is as large as Android allows it to be and no larger.
 * Changing the safe zone or the margin moves this on its own.
 *
 * @returns The scale factor from the glyph's 24 unit box to this 108 unit one.
 */
export function leafScale(): number {
  return (SAFE_RADIUS_UNITS - SAFE_MARGIN_UNITS) / inkRadius();
}

/**
 * Where the leaf's points land on the 108 unit box.
 *
 * @returns Every sampled blade point, placed, tilted and centred.
 */
export function placedBladePoints(): readonly Point[] {
  const scale = leafScale();
  const centre = bladeCentre();
  const radians = (LEAF_TILT_DEGREES * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return bladePoints().map((point) => {
    const x = (point.x - centre.x) * scale;
    const y = (point.y - centre.y) * scale;
    return { x: CENTRE_UNITS + x * cos - y * sin, y: CENTRE_UNITS + x * sin + y * cos };
  });
}

/**
 * The SVG transform that puts the glyph on this box: turned about its own
 * bounding-box centre, scaled, and centred on the mark.
 *
 * Written in the order SVG applies it, outermost first.
 *
 * @returns The value of a `transform` attribute.
 */
export function leafTransform(): string {
  const scale = leafScale();
  const centre = bladeCentre();
  return [
    `translate(${round(CENTRE_UNITS)} ${round(CENTRE_UNITS)})`,
    `rotate(${round(LEAF_TILT_DEGREES)})`,
    `scale(${round(scale)})`,
    `translate(${round(-centre.x)} ${round(-centre.y)})`,
  ].join(' ');
}

/**
 * How many decimal places a coordinate is written to in the generated SVG.
 *
 * Three is a thousandth of a unit, which is a fifteen-thousandth of a dp at
 * launcher size and far below anything a rasteriser resolves. It exists to keep
 * a derived scale from writing seventeen digits into a file a person has to
 * read.
 */
const COORDINATE_PLACES = 3;

/** One number, as the generated SVG writes it. */
export function round(value: number): number {
  return Number(value.toFixed(COORDINATE_PLACES));
}

/**
 * The three colours the mark is made of, each one a token.
 *
 * The ground and the battens are the paper ramp one step apart, so the trellis
 * is made of the same paper the product is drawn on rather than of a new
 * material. The leaf is the earth ramp's `leaf3`, which is the green
 * `garden-plant-glyphs.html` gives a growing plant's own foliage, rather than
 * `status.growth.base`: this is a drawing of a plant and not a statement about
 * a task.
 */
export const MARK_COLOURS = {
  ground: color('bg.canvas', 'light'),
  groundDark: color('bg.canvas', 'dark'),
  batten: tokens.color.neutral['paper-300'],
  leaf: tokens.color.earth.leaf3,
} as const;

/**
 * How much a drawing is dimmed in the dark palette.
 *
 * `foundations-dark-theme.html`: "A garden is a picture, so it is dimmed rather
 * than repainted... What changes is one opacity." The splash mark is a drawing
 * and takes the same carve-out.
 */
export const DARK_SCENE_OPACITY = tokens.theme.sceneOpacity.dark;
