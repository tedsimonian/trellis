import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { driftedArtefacts, formatArtefact, writeArtefact } from '@trellis/artefacts';
import type { GeneratedArtefact } from '@trellis/artefacts';
import { REPO_ROOT } from '@trellis/config';

import {
  brandAssets,
  drawnAssets,
  pngPath,
  README_PATH,
  svgPath,
  type BrandAsset,
  type Opacity,
} from './assets.js';
import { writePreviews } from './preview.js';
import { brandReadme } from './readme.js';
import { pixelDistance, rasterise, readPngHeader, type PngHeader } from './raster.js';

/**
 * `pnpm brand:generate` and `pnpm brand:check`.
 *
 * Every other generator in this repository is `runArtefactCommand` over a list
 * of text files, and this one deliberately is not, because half of what it
 * produces is binary. A raster cannot be compared byte for byte the way the
 * others are: two builds of the same rasteriser can differ in a compression
 * choice while drawing the same picture, and a gate that fails on that is a
 * gate people learn to switch off. So the drawings are compared as text,
 * exactly as everywhere else, and the rasters are redrawn and compared as
 * pixels.
 */

/** The word that writes, which is also what the command does by default. */
const WRITE_WORD = 'generate';

/** The word that refuses to agree the files on disk are what the source produces. */
const CHECK_WORD = 'check';

/** The word that photographs the mark, because no build can put it on a phone. */
const PREVIEW_WORD = 'preview';

/** Where previews go by default. `/shots/` is already out of git. */
const PREVIEW_DIRECTORY = 'shots/brand';

/** The exit code a word the command does not know produces. */
const USAGE_EXIT_CODE = 2;

/**
 * How far a committed raster may sit from a fresh one, as a mean absolute
 * difference over every channel of every pixel, out of 255.
 *
 * One unit absorbs the sub-pixel differences between two builds of the same
 * rasteriser on two operating systems, which is what a check has to tolerate to
 * be worth running in continuous integration: sharp ships a prebuilt libvips
 * for each platform, so the machine that generates a raster is rarely the
 * machine that checks it.
 *
 * What it costs is stated rather than assumed. `raster.test.ts` moves the leaf
 * by one unit of the 108 unit box, which is two thirds of a dp at launcher
 * size, and measures 2.15 on the foreground layer and 3.72 on the square icon,
 * at both 256 and 1024 px. A quarter of a unit scores 0.55 and 0.93 and is
 * therefore invisible to this gate. So the gate catches a change of about a
 * unit and does not catch a change of a quarter of one; measured 2026-08-12.
 */
const RASTER_TOLERANCE = 1;

/** The text half: every drawing, and the note that stands beside them. */
function textArtefacts(assets: readonly BrandAsset[]): readonly GeneratedArtefact[] {
  return [
    ...drawnAssets(assets).map((asset) => ({ path: svgPath(asset), contents: asset.svg })),
    { path: README_PATH, contents: brandReadme() },
  ];
}

/** Writes one raster, creating its directory the way `writeArtefact` does for text. */
async function writeRaster(file: string, bytes: Uint8Array): Promise<void> {
  const absolute = path.join(REPO_ROOT, file);
  await mkdir(path.dirname(absolute), { recursive: true });
  await writeFile(absolute, bytes);
}

/** Writes every drawing, note and raster over the copies in the repository. */
async function write(assets: readonly BrandAsset[]): Promise<number> {
  for (const artefact of await Promise.all(textArtefacts(assets).map(formatArtefact))) {
    await writeArtefact(artefact);
    console.log(`wrote ${artefact.path}`);
  }
  for (const asset of assets) {
    await writeRaster(pngPath(asset), await rasterise(asset.svg, asset.pixels, asset.opacity));
    console.log(`wrote ${pngPath(asset)} at ${String(asset.pixels)} px`);
  }
  return 0;
}

/** What one raster's dimensions get wrong, or null when they are right. */
function sizeFault(header: PngHeader, pixels: number): string | null {
  if (header.width === pixels && header.height === pixels) return null;
  const found = `${String(header.width)} by ${String(header.height)}`;
  return `is ${found}, not ${String(pixels)} square`;
}

/** What one raster's alpha channel gets wrong, or null when it is right. */
function alphaFault(header: PngHeader, opacity: Opacity): string | null {
  if (header.hasAlpha === (opacity === 'transparent')) return null;
  return `carries the wrong alpha channel for an ${opacity} layer`;
}

/** What one raster's header gets wrong, or null when it is right. */
function headerFault(asset: BrandAsset, bytes: Uint8Array): string | null {
  const header = readPngHeader(bytes);
  if (header === null) return 'is not a PNG';
  return sizeFault(header, asset.pixels) ?? alphaFault(header, asset.opacity);
}

/** What the gap between two rasters says, or null when it says nothing. */
async function distanceFault(committed: Uint8Array, fresh: Uint8Array): Promise<string | null> {
  const distance = await pixelDistance(committed, fresh);
  if (distance === null) return 'decodes to a different shape';
  if (distance <= RASTER_TOLERANCE) return null;
  return `is no longer the drawing beside it, by ${distance.toFixed(2)} of 255`;
}

/** One file, or null where there is none. A missing raster is a fault, not a throw. */
async function readIfPresent(absolute: string): Promise<Uint8Array | null> {
  try {
    return await readFile(absolute);
  } catch {
    return null;
  }
}

/** What one raster on disk gets wrong, or null when it is the drawing beside it. */
async function rasterFault(asset: BrandAsset): Promise<string | null> {
  const committed = await readIfPresent(path.join(REPO_ROOT, pngPath(asset)));
  if (committed === null) return 'is missing';
  const header = headerFault(asset, committed);
  if (header !== null) return header;
  const fresh = await rasterise(asset.svg, asset.pixels, asset.opacity);
  return await distanceFault(committed, fresh);
}

/** Every drawing and every raster the generator would not produce today. */
async function faultsIn(
  assets: readonly BrandAsset[],
  artefacts: readonly GeneratedArtefact[],
): Promise<readonly string[]> {
  const stale = (await driftedArtefacts(artefacts)).map((file) => `${file} is stale`);
  const rasters = await Promise.all(
    assets.map(async (asset) => {
      const fault = await rasterFault(asset);
      return fault === null ? null : `${pngPath(asset)} ${fault}`;
    }),
  );
  return [...stale, ...rasters.filter((fault) => fault !== null)];
}

/** Reports every file on disk that the generator would not produce today. */
async function check(assets: readonly BrandAsset[]): Promise<number> {
  const artefacts = await Promise.all(textArtefacts(assets).map(formatArtefact));
  const faults = await faultsIn(assets, artefacts);
  if (faults.length === 0) {
    const drawings = String(artefacts.length);
    console.log(
      `The mark is what the source draws: ${drawings} files and ${String(assets.length)} rasters.`,
    );
    return 0;
  }
  console.error('The committed mark is not what the source draws:\n');
  for (const fault of faults) console.error(`  ${fault}`);
  console.error('\nRun `pnpm brand:generate` and commit the result.');
  return 1;
}

/** Photographs the mark under every mask, tint and palette a phone may apply. */
async function preview(directory: string): Promise<number> {
  const written = await writePreviews(directory);
  console.log(`wrote ${String(written)} previews to ${directory}`);
  console.log("These are drawn from the platforms' documented geometry, not observed on a phone.");
  return 0;
}

/**
 * What each word does, given whatever followed it.
 *
 * A table rather than a chain of comparisons, so the usage line below is the
 * words themselves and cannot drift away from what the command accepts.
 */
const WORDS: Readonly<Record<string, (rest: readonly string[]) => Promise<number>>> = {
  [WRITE_WORD]: async () => await write(brandAssets()),
  [CHECK_WORD]: async () => await check(brandAssets()),
  [PREVIEW_WORD]: async (rest) => await preview(rest[0] ?? PREVIEW_DIRECTORY),
};

/**
 * Runs the brand command.
 *
 * @param argv - The process argument vector, injected so this is testable.
 * @returns The exit code.
 */
export async function run(argv: readonly string[]): Promise<number> {
  const word = WORDS[argv[2] ?? WRITE_WORD];
  if (word === undefined) {
    console.error(`usage: brand <${Object.keys(WORDS).join('|')}> [directory]`);
    return USAGE_EXIT_CODE;
  }
  return await word(argv.slice(3));
}
