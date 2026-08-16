import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import sharp from 'sharp';

import {
  adaptiveBackground,
  adaptiveForeground,
  adaptiveMonochrome,
  splashMark,
  squareIcon,
} from './drawings.js';
import { BOX_UNITS, LAUNCHER_ICON_DP, MARK_COLOURS, VIEWPORT_UNITS } from '@trellis/app-mark';
import { rasterise } from './raster.js';

/**
 * `pnpm brand:preview`, which is how the mark is judged without a phone.
 *
 * No build has put this on a launcher and none can until the Expo minutes reset
 * on 1 September 2026, so every claim about how it looks has to be reproduced
 * here instead. What this draws is the composition Android performs: the two
 * layers stacked, cropped to the masked viewport, cut to each mask shape a
 * launcher may apply, and put on a ground at the size a launcher draws it.
 *
 * It draws what the platform's own documented geometry says, which is not the
 * same as having seen it. Nothing here proves the phone agrees.
 */

/** The screen scales a preview is drawn at: 1x for truth, 4x for looking. */
const PREVIEW_SCALES = [1, 4] as const;

/** Which mask a preview was cut to. */
type MaskName = 'circle' | 'squircle' | 'rounded' | 'square' | 'teardrop';

/**
 * How far in from each corner a squircle's control points sit, as a share of
 * the side. A tenth is the conventional approximation of the shape launchers
 * cut.
 */
const SQUIRCLE_CONTROL_SHARE = 0.1;

/** A rounded square's corner radius, as a share of its side. */
const ROUNDED_CORNER_SHARE = 0.18;

/** How much of a teardrop's one square corner is itself rounded, as a share of the side. */
const TEARDROP_CORNER_SHARE = 0.16;

/**
 * The masks a launcher may cut an adaptive icon to.
 *
 * The first four are the set Android Studio's own Image Asset Studio previews.
 * The teardrop is not in that set and is drawn anyway, because OEM launchers
 * ship it and Android's rule is that the mask "can be any shape".
 *
 * Each path is written on a box the size of the masked viewport. Every share
 * above is a preview shape rather than a product one, so none of them names a
 * token: what a launcher cuts is the launcher's business.
 */
const MASKS: Readonly<Record<MaskName, (side: number) => string>> = {
  circle: (s) => `<circle cx="${String(s / 2)}" cy="${String(s / 2)}" r="${String(s / 2)}"/>`,
  squircle: (s) => squirclePath(s),
  rounded: (s) =>
    `<rect width="${String(s)}" height="${String(s)}" rx="${String(s * ROUNDED_CORNER_SHARE)}"/>`,
  square: (s) => `<rect width="${String(s)}" height="${String(s)}"/>`,
  teardrop: (s) => teardropPath(s),
};

/** A superellipse, drawn as four cubics. */
function squirclePath(side: number): string {
  const c = side * SQUIRCLE_CONTROL_SHARE;
  const h = side / 2;
  return [
    `<path d="M0 ${String(h)}`,
    ` C0 ${String(c)}, ${String(c)} 0, ${String(h)} 0`,
    ` C${String(side - c)} 0, ${String(side)} ${String(c)}, ${String(side)} ${String(h)}`,
    ` C${String(side)} ${String(side - c)}, ${String(side - c)} ${String(side)}, ${String(h)} ${String(side)}`,
    ` C${String(c)} ${String(side)}, 0 ${String(side - c)}, 0 ${String(h)} Z"/>`,
  ].join('');
}

/** A circle with one corner squared off, which is the teardrop several OEMs cut. */
function teardropPath(side: number): string {
  const r = side / 2;
  const corner = side * TEARDROP_CORNER_SHARE;
  return [
    `<path d="M${String(r)} 0`,
    ` a ${String(r)} ${String(r)} 0 1 1 ${String(-r)} ${String(r)}`,
    ` v ${String(-(r - corner))}`,
    ` a ${String(corner)} ${String(corner)} 0 0 1 ${String(corner)} ${String(-corner)} z"/>`,
  ].join('');
}

/** One preview file: what it is called, and its pixels. */
interface Preview {
  readonly name: string;
  readonly png: Uint8Array;
}

/** What one preview scale works out to, in pixels. */
interface Frame {
  /** The masked viewport, which is the icon a launcher actually draws. */
  readonly side: number;
  /** The whole 108 unit layer at the same scale. */
  readonly layerPixels: number;
  /** How far in from that layer's edge the viewport starts. */
  readonly inset: number;
}

/**
 * The pixel sizes one preview scale works out to.
 *
 * Both preview passes need the same three numbers, and they have to agree: the
 * themed icon is the same drawing as the coloured one and has to come out the
 * same size beside it.
 *
 * @param scale - The screen scale being drawn.
 * @returns The three sizes.
 */
function frameAt(scale: number): Frame {
  const side = LAUNCHER_ICON_DP * scale;
  const layerPixels = Math.round((side * BOX_UNITS) / VIEWPORT_UNITS);
  return { side, layerPixels, inset: Math.round((layerPixels - side) / 2) };
}

/** The two layers, stacked, at the given pixel size for the whole 108 unit box. */
async function stackedLayers(pixels: number): Promise<Uint8Array> {
  const background = await rasterise(adaptiveBackground(), pixels, 'opaque');
  const foreground = await rasterise(adaptiveForeground(), pixels, 'transparent');
  return await sharp(background)
    .composite([{ input: Buffer.from(foreground) }])
    .png()
    .toBuffer();
}

/** Cuts a square raster to one mask shape. */
async function cutTo(square: Uint8Array, side: number, shape: string): Promise<Uint8Array> {
  const document = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${String(side)}" height="${String(side)}"`,
    ` viewBox="0 0 ${String(side)} ${String(side)}" fill="#FFFFFF">${shape}</svg>`,
  ].join('');
  const mask = await sharp(Buffer.from(document)).png().toBuffer();
  return await sharp(square)
    .composite([{ input: mask, blend: 'dest-in' }])
    .png()
    .toBuffer();
}

/** Puts one icon on a launcher-like ground with a margin around it. */
async function onGround(icon: Uint8Array, side: number, ground: string): Promise<Uint8Array> {
  const margin = Math.round(side / 3);
  const canvas = side + margin * 2;
  return await sharp({ create: { width: canvas, height: canvas, channels: 4, background: ground } })
    .composite([{ input: Buffer.from(icon), left: margin, top: margin }])
    .png()
    .toBuffer();
}

/**
 * The launcher previews: every mask, at every scale, on both grounds.
 *
 * The stack is rasterised at the size the whole layer would be if its viewport
 * were one launcher icon, then cropped to the viewport, so the icon comes out at
 * exactly the size a launcher draws one.
 */
async function launcherPreviews(): Promise<readonly Preview[]> {
  const previews: Preview[] = [];
  for (const scale of PREVIEW_SCALES) {
    const { side, layerPixels, inset } = frameAt(scale);
    const stacked = await stackedLayers(layerPixels);
    const viewport = await sharp(stacked)
      .extract({ left: inset, top: inset, width: side, height: side })
      .png()
      .toBuffer();
    for (const [maskName, shape] of Object.entries(MASKS)) {
      const cut = await cutTo(viewport, side, shape(side));
      for (const [groundName, ground] of Object.entries(LAUNCHER_GROUNDS)) {
        previews.push({
          name: `launcher-${maskName}-${groundName}-${String(scale)}x.png`,
          png: await onGround(cut, side, ground),
        });
      }
    }
  }
  return previews;
}

/**
 * The two grounds a launcher icon is seen against.
 *
 * A wallpaper is a photograph and cannot be reproduced here, so these are the
 * two extremes it runs between: a bright one and a near-black one. They are
 * preview furniture and name no token, because the product does not draw them.
 */
const LAUNCHER_GROUNDS: Readonly<Record<'light' | 'dark', string>> = {
  light: '#D8DCE0',
  dark: '#101215',
};

/**
 * The themed-icon previews.
 *
 * Android tints the monochrome layer and puts it on a background it derives
 * from the wallpaper, so both colours here are the phone's rather than the
 * product's. Two plausible pairs are drawn, one from each palette.
 */
const THEMED_PAIRS = [
  { name: 'light', ink: '#3B4A2E', ground: '#DCE4CE' },
  { name: 'dark', ink: '#C3D4B0', ground: '#232A1C' },
] as const;

/**
 * Repaints a monochrome layer in one colour, keeping its shape.
 *
 * The layer is drawn in black for Android to tint, and a multiply tint leaves
 * black black, so the colour is laid over a solid square and cut back to the
 * layer's own alpha. That is what Android does with it, and it is the only way
 * to see a themed icon in a light tint.
 */
async function recolour(layer: Uint8Array, pixels: number, ink: string): Promise<Uint8Array> {
  const flat = await sharp({
    create: { width: pixels, height: pixels, channels: 4, background: ink },
  })
    .png()
    .toBuffer();
  return await sharp(flat)
    .composite([{ input: Buffer.from(layer), blend: 'dest-in' }])
    .png()
    .toBuffer();
}

/** One themed icon: the tinted layer on the phone's own background, cut to a circle. */
async function themedIcon(
  mono: Uint8Array,
  frame: Frame,
  pair: (typeof THEMED_PAIRS)[number],
): Promise<Uint8Array> {
  const { side, layerPixels, inset } = frame;
  const tinted = await sharp(await recolour(mono, layerPixels, pair.ink))
    .extract({ left: inset, top: inset, width: side, height: side })
    .png()
    .toBuffer();
  const filled = await sharp({
    create: { width: side, height: side, channels: 4, background: pair.ground },
  })
    .composite([{ input: tinted }])
    .png()
    .toBuffer();
  return await cutTo(filled, side, MASKS.circle(side));
}

/** The themed icon, tinted and masked to a circle the way a launcher does. */
async function themedPreviews(): Promise<readonly Preview[]> {
  const previews: Preview[] = [];
  for (const scale of PREVIEW_SCALES) {
    const frame = frameAt(scale);
    const mono = await rasterise(adaptiveMonochrome(), frame.layerPixels, 'transparent');
    for (const pair of THEMED_PAIRS) {
      const icon = await themedIcon(mono, frame, pair);
      previews.push({
        name: `themed-${pair.name}-${String(scale)}x.png`,
        png: await onGround(icon, frame.side, LAUNCHER_GROUNDS[pair.name]),
      });
    }
  }
  return previews;
}

/**
 * The phone the splash is drawn on, in dp.
 *
 * The size the visual harness uses, so it follows `DEVICE_HEIGHT` in
 * `tools/visual-harness/src/device.ts` rather than being chosen here. Both read
 * 760 until 2026-08-16, when the design system's own drawn phone moved to
 * `.screen.tall`.
 */
const PHONE_DP = { width: 412, height: 812 } as const;

/**
 * How wide the splash mark is drawn, in dp.
 *
 * Android's own rule for a splash icon without an icon background: it "must be
 * 288x288 dp, and fit within a circle 192 dp in diameter". The splash drawing
 * is cropped to that safe circle, so naming 192 here puts it exactly on the
 * circle Android reserves.
 */
const SPLASH_MARK_DP = 192;

/** The splash, as a whole phone screen, in both palettes. */
async function splashPreviews(): Promise<readonly Preview[]> {
  const previews: Preview[] = [];
  for (const scale of PREVIEW_SCALES) {
    for (const scheme of ['light', 'dark'] as const) {
      const ground = scheme === 'light' ? MARK_COLOURS.ground : MARK_COLOURS.groundDark;
      const mark = await rasterise(splashMark(scheme), SPLASH_MARK_DP * scale, 'transparent');
      const width = PHONE_DP.width * scale;
      const height = PHONE_DP.height * scale;
      previews.push({
        name: `splash-${scheme}-${String(scale)}x.png`,
        png: await sharp({ create: { width, height, channels: 4, background: ground } })
          .composite([{ input: Buffer.from(mark), gravity: 'centre' }])
          .png()
          .toBuffer(),
      });
    }
  }
  return previews;
}

/** How wide an iOS home screen icon is, in points. */
const IOS_ICON_DP = 60;

/**
 * An iOS icon's corner radius, as a share of its side.
 *
 * 22.37 per cent, which is the figure Apple's own icon grid is built on. It is
 * a preview of somebody else's rounding, so it names no token here either.
 */
const IOS_CORNER_SHARE = 0.2237;

/** The iOS home screen icon: the square icon under the corner radius iOS applies. */
async function iosPreviews(): Promise<readonly Preview[]> {
  const previews: Preview[] = [];
  for (const scale of PREVIEW_SCALES) {
    const side = IOS_ICON_DP * scale;
    const square = await rasterise(squareIcon(), side, 'opaque');
    const rounded = `<rect width="${String(side)}" height="${String(side)}" rx="${String(side * IOS_CORNER_SHARE)}"/>`;
    for (const [groundName, ground] of Object.entries(LAUNCHER_GROUNDS)) {
      previews.push({
        name: `ios-${groundName}-${String(scale)}x.png`,
        png: await onGround(await cutTo(square, side, rounded), side, ground),
      });
    }
  }
  return previews;
}

/**
 * Writes every preview.
 *
 * @param directory - Where to write, relative to wherever the command was run.
 * @returns How many files were written.
 */
export async function writePreviews(directory: string): Promise<number> {
  await mkdir(directory, { recursive: true });
  const previews = [
    ...(await launcherPreviews()),
    ...(await themedPreviews()),
    ...(await splashPreviews()),
    ...(await iosPreviews()),
  ];
  for (const preview of previews) {
    await writeFile(path.join(directory, preview.name), preview.png);
  }
  return previews.length;
}
