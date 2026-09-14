import { color, tokens } from '@trellis/design-tokens';

/** Android requires both adaptive icon layers to be 108x108 dp. https://developer.android.com/develop/ui/views/launch/icon_design_adaptive */
export const BOX_UNITS = 108;

export const CENTRE_UNITS = BOX_UNITS / 2;

/** Android reserves the outer 18 dp of each side of a layer for masking and visual effects. */
export const RESERVED_MARGIN_UNITS = 18;

export const VIEWPORT_UNITS = BOX_UNITS - RESERVED_MARGIN_UNITS * 2;

/** A launcher draws an adaptive icon at the legacy launcher size, 48 dp at mdpi. */
export const LAUNCHER_ICON_DP = 48;

export const UNIT_IN_DP = LAUNCHER_ICON_DP / VIEWPORT_UNITS;

/** Android keeps the inner 66x66 dp of a layer within the masked viewport, so no mask may clip it. */
export const SAFE_DIAMETER_UNITS = 66;

export const SAFE_RADIUS_UNITS = SAFE_DIAMETER_UNITS / 2;

export const SAFE_CROP_ORIGIN_UNITS = (BOX_UNITS - SAFE_DIAMETER_UNITS) / 2;

export const SAFE_MARGIN_UNITS = 1;

export const TRELLIS_PITCH_UNITS = 24;

export const TRELLIS_STROKE_UNITS = 4;

export const LEAF_TILT_DEGREES = -25;

export const LEAF_BLADE_PATH = 'M4.4 19.6C2.8 13.9 6 5.3 19.6 4.4 20 15 13.6 21.2 4.4 19.6z';

export const LEAF_MIDRIB_PATH = 'M4.4 19.6C8 15.5 12 12.4 16.6 10.4';

/** An SVG luminance mask reads brightness, so white passes the pixel under it and black stops it. */
export const MASK_SHOWS = '#FFFFFF';
export const MASK_HIDES = '#000000';

export const LEAF_MIDRIB_STROKE_GLYPH_UNITS = tokens.icon.stroke;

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

const LEAF_MIDRIB_CUBIC = [
  [4.4, 19.6],
  [8, 15.5],
  [12, 12.4],
  [16.6, 10.4],
] as const satisfies readonly (readonly [number, number])[];

/** An SVG round linecap puts ink half a stroke past each end of the path. */
const MIDRIB_CAP_GLYPH_UNITS = LEAF_MIDRIB_STROKE_GLYPH_UNITS / 2;

const BLADE_SAMPLES = 400;

export interface Point {
  readonly x: number;
  readonly y: number;
}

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

function bladePoints(): readonly Point[] {
  const points: Point[] = [];
  for (const cubic of LEAF_BLADE_CUBICS) {
    for (let step = 0; step <= BLADE_SAMPLES; step += 1) {
      points.push(cubicAt(cubic, step / BLADE_SAMPLES));
    }
  }
  return points;
}

function midribPoints(): readonly Point[] {
  const points: Point[] = [];
  for (let step = 0; step <= BLADE_SAMPLES; step += 1) {
    points.push(cubicAt(LEAF_MIDRIB_CUBIC, step / BLADE_SAMPLES));
  }
  return points;
}

function bladeCentre(): Point {
  const points = bladePoints();
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  return {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
}

function reachFromCentre(points: readonly Point[]): number {
  const centre = bladeCentre();
  return Math.max(...points.map((p) => Math.hypot(p.x - centre.x, p.y - centre.y)));
}

export function bladeRadius(): number {
  return reachFromCentre(bladePoints());
}

export function inkRadius(): number {
  return Math.max(bladeRadius(), reachFromCentre(midribPoints()) + MIDRIB_CAP_GLYPH_UNITS);
}

export function leafScale(): number {
  return (SAFE_RADIUS_UNITS - SAFE_MARGIN_UNITS) / inkRadius();
}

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

// SVG applies a transform list left to right, so the order here is outermost first.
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

const COORDINATE_PLACES = 3;

export function round(value: number): number {
  return Number(value.toFixed(COORDINATE_PLACES));
}

export const MARK_COLOURS = {
  ground: color('bg.canvas', 'light'),
  groundDark: color('bg.canvas', 'dark'),
  batten: tokens.color.neutral['paper-300'],
  leaf: tokens.color.earth.leaf3,
} as const;

export const SCENE_OPACITY = {
  light: 1,
  dark: 0.88,
} as const;
