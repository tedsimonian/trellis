import { color, tokens } from '@trellis/design-tokens';

export const ADAPTIVE_ICON_LAYER_UNITS = 108;

export const CENTRE_UNITS = ADAPTIVE_ICON_LAYER_UNITS / 2;

export const SAFE_DIAMETER_UNITS = 66;

export const SAFE_RADIUS_UNITS = SAFE_DIAMETER_UNITS / 2;

export const SAFE_CROP_ORIGIN_UNITS = (ADAPTIVE_ICON_LAYER_UNITS - SAFE_DIAMETER_UNITS) / 2;

export const SAFE_MARGIN_UNITS = 1;

export const LEAF_TILT_DEGREES = -25;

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

type Cubic = readonly (readonly [number, number])[];

function pathOf(cubics: readonly Cubic[], closed = false): string {
  const start = cubics[0]?.[0];
  if (start === undefined) return '';
  const controlPoints = cubics.flatMap((cubic) => cubic.slice(1).map(([x, y]) => `${x} ${y}`));
  return `M${start[0]} ${start[1]}C${controlPoints.join(' ')}${closed ? 'z' : ''}`;
}

export const LEAF_BLADE_PATH = pathOf(LEAF_BLADE_CUBICS, true);

export const LEAF_MIDRIB_PATH = pathOf([LEAF_MIDRIB_CUBIC]);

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

/**
 * Scales the leaf so its ink, plus a margin, fits the 66 dp circle at the centre of an adaptive
 * icon layer, which Android keeps clear of every mask.
 */
export function leafScale(): number {
  return (SAFE_RADIUS_UNITS - SAFE_MARGIN_UNITS) / inkRadius();
}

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
