import { brandAssets, pngPath, svgPath, type BrandAsset } from './assets.js';
import {
  BOX_UNITS,
  LEAF_TILT_DEGREES,
  MARK_COLOURS,
  SAFE_DIAMETER_UNITS,
  TRELLIS_PITCH_UNITS,
  TRELLIS_STROKE_UNITS,
  UNIT_IN_DP,
  VIEWPORT_UNITS,
} from '@trellis/app-mark';

/**
 * The note that stands beside the generated files.
 *
 * Generated rather than written, so the table of what goes where cannot drift
 * from the table the generator works off. The file a person opens first in that
 * directory is therefore always true.
 */

/** One row of the table of files. */
function assetRow(asset: BrandAsset): string {
  return `| \`${asset.name}.png\` | ${String(asset.pixels)} | ${asset.opacity} | ${asset.consumer} |`;
}

/** How many dp of glass the whole box covers at launcher size, for the prose below. */
const BOX_IN_DP = Math.round(BOX_UNITS * UNIT_IN_DP);

/** The launcher icon size the figure above is worked back from, for the same prose. */
const LAUNCHER_ICON_DP = Math.round(VIEWPORT_UNITS * UNIT_IN_DP);

/**
 * Builds the note.
 *
 * @returns The whole Markdown document.
 */
export function brandReadme(): string {
  const assets = brandAssets();
  return [
    '<!-- GENERATED FILE. DO NOT EDIT. Regenerate with: pnpm brand:generate -->',
    '',
    '# The Trellis mark',
    '',
    'A trellis with one leaf climbing it.',
    'The trellis is a ground and the leaf is the mark, which is why the leaf alone stands in the safe zone and the battens are allowed to run off the edge.',
    '',
    'Every file here is generated from `tools/brand/src/geometry.ts` and `drawings.ts`.',
    'The `.svg` files are the drawings and the `.png` files are what the platforms read.',
    'Change the geometry, run `pnpm brand:generate`, and commit both.',
    '`pnpm brand:check` refuses a drawing the source would not produce today and a raster that is no longer that drawing.',
    '',
    '## The numbers',
    '',
    `Drawn on a ${String(BOX_UNITS)} unit box, which is the size Android requires an adaptive icon layer to be.`,
    `The launcher shows the inner ${String(VIEWPORT_UNITS)} dp of that layer at a nominal ${String(LAUNCHER_ICON_DP)} dp, so one unit is ${UNIT_IN_DP.toFixed(3)} dp of glass and the whole box is ${String(BOX_IN_DP)} dp.`,
    '',
    '| What | Units | At launcher size |',
    '| --- | --- | --- |',
    `| The box | ${String(BOX_UNITS)} | ${String(BOX_IN_DP)} dp |`,
    `| Safe circle, which no mask may clip | ${String(SAFE_DIAMETER_UNITS)} | ${String(Math.round(SAFE_DIAMETER_UNITS * UNIT_IN_DP))} dp |`,
    `| Trellis pitch, perpendicular | ${String(TRELLIS_PITCH_UNITS)} | ${String(Math.round(TRELLIS_PITCH_UNITS * UNIT_IN_DP))} dp, which is \`space.md\` |`,
    `| Batten width | ${String(TRELLIS_STROKE_UNITS)} | ${(TRELLIS_STROKE_UNITS * UNIT_IN_DP).toFixed(1)} dp |`,
    `| Leaf tilt off the glyph's own axis | ${String(LEAF_TILT_DEGREES)}° | the same |`,
    '',
    'Three colours, all token roles:',
    `the paper \`bg.canvas\` (\`${MARK_COLOURS.ground}\`),`,
    `the battens \`color.neutral.paper-300\` (\`${MARK_COLOURS.batten}\`),`,
    `and the leaf \`color.earth.leaf3\` (\`${MARK_COLOURS.leaf}\`).`,
    '',
    '## The files',
    '',
    '| File | Pixels | Alpha | Read by |',
    '| --- | --- | --- | --- |',
    ...assets.map(assetRow),
    '',
    'Each `.png` sits beside the `.svg` it was rasterised from:',
    ...assets.map((asset) => `- \`${pngPath(asset)}\` from \`${svgPath(asset)}\``),
    '',
    '## What is not checked here',
    '',
    'Nothing in this repository has seen these on a real launcher.',
    'The Expo build minutes for August 2026 are spent, so no phone build has run since they were drawn, and the masks, the parallax and the themed-icon tint are all reproduced here rather than observed.',
    '',
  ].join('\n');
}
