import {
  adaptiveBackground,
  adaptiveForeground,
  adaptiveMonochrome,
  splashMark,
  squareIcon,
} from './drawings.js';

/**
 * Every file the app icon and the splash are made of, and what reads each one.
 *
 * The list is the contract with Expo. `apps/app/app.config.ts` names five of
 * these paths and nothing else in the repository names any of them, so adding
 * or moving one is a change in exactly two places.
 */

/** Where the generated files live, relative to the repository root. */
export const BRAND_DIRECTORY = 'apps/app/assets/brand';

/**
 * The size every layer is rasterised at, in pixels.
 *
 * Expo asks for 1024 by 1024 for the app icon and for the splash image, and it
 * resamples the adaptive layers down from whatever it is given: the largest it
 * ever needs is 432 px, which is the 108 dp layer at the xxxhdpi scale of four.
 * One size for every layer means there is one number here rather than six.
 */
export const LAYER_PIXELS = 1024;

/**
 * The size of the icon Google Play's listing takes.
 *
 * Play requires a 512 by 512 32-bit PNG for the store entry. It is not part of
 * the app bundle and Expo never reads it; it is generated here so the listing
 * and the launcher cannot drift apart, and it is uploaded by hand.
 */
const PLAY_LISTING_PIXELS = 512;

/** Whether a layer carries transparency, which is the difference Apple cares about. */
export type Opacity = 'opaque' | 'transparent';

/** One generated pair: a drawing, and the raster taken from it. */
export interface BrandAsset {
  /** The file stem of the raster. */
  readonly name: string;
  /** The drawing, as a whole SVG document. */
  readonly svg: string;
  /**
   * The stem of the drawing this raster is taken from, where that is not its
   * own. The store listing is the square icon at a second size, so it is one
   * drawing written once and rasterised twice.
   */
  readonly drawnBy?: string;
  /** How wide and tall the raster is, in pixels. */
  readonly pixels: number;
  readonly opacity: Opacity;
  /** What reads the raster, and what that thing does with it. */
  readonly consumer: string;
}

/**
 * The seven files, in the order a reader meets them: the square icon, the three
 * adaptive layers, the two splash marks, and the store listing.
 *
 * @returns Every asset, with its drawing already built.
 */
export function brandAssets(): readonly BrandAsset[] {
  return [
    {
      name: 'icon',
      svg: squareIcon(),
      pixels: LAYER_PIXELS,
      opacity: 'opaque',
      consumer:
        "`icon` in app.config.ts. iOS writes it straight into the AppIcon set at 1024, and Android draws it as the legacy launcher icon at 48 dp times each screen's scale.",
    },
    {
      name: 'adaptive-background',
      svg: adaptiveBackground(),
      pixels: LAYER_PIXELS,
      opacity: 'opaque',
      consumer:
        '`android.adaptiveIcon.backgroundImage`. Becomes ic_launcher_background at 108 dp times each scale, from 108 px at mdpi to 432 px at xxxhdpi.',
    },
    {
      name: 'adaptive-foreground',
      svg: adaptiveForeground(),
      pixels: LAYER_PIXELS,
      opacity: 'transparent',
      consumer:
        '`android.adaptiveIcon.foregroundImage`. Becomes ic_launcher_foreground, same sizes.',
    },
    {
      name: 'adaptive-monochrome',
      svg: adaptiveMonochrome(),
      pixels: LAYER_PIXELS,
      opacity: 'transparent',
      consumer:
        '`android.adaptiveIcon.monochromeImage`. Becomes ic_launcher_monochrome, which Android 13 and later tint when the gardener turns themed icons on.',
    },
    {
      name: 'splash-mark',
      svg: splashMark('light'),
      pixels: LAYER_PIXELS,
      opacity: 'transparent',
      consumer:
        "`image` on the expo-splash-screen plugin. Composited on a 288 dp canvas at each screen scale as the splash screen's animated icon.",
    },
    {
      name: 'splash-mark-dark',
      svg: splashMark('dark'),
      pixels: LAYER_PIXELS,
      opacity: 'transparent',
      consumer: '`dark.image` on the same plugin, which lands in the drawable-night folders.',
    },
    {
      name: 'play-listing',
      svg: squareIcon(),
      drawnBy: 'icon',
      pixels: PLAY_LISTING_PIXELS,
      opacity: 'opaque',
      consumer:
        'Nothing in the build. Uploaded by hand to the Google Play Console, which requires a 512 by 512 32-bit PNG for the store listing.',
    },
  ];
}

/** Where one asset's drawing lives, relative to the repository root. */
export function svgPath(asset: BrandAsset): string {
  return `${BRAND_DIRECTORY}/${asset.drawnBy ?? asset.name}.svg`;
}

/** The assets that own their drawing, so a shared one is written once. */
export function drawnAssets(assets: readonly BrandAsset[]): readonly BrandAsset[] {
  return assets.filter((asset) => asset.drawnBy === undefined);
}

/** Where one asset's raster lives, relative to the repository root. */
export function pngPath(asset: BrandAsset): string {
  return `${BRAND_DIRECTORY}/${asset.name}.png`;
}

/** Where the note that stands beside the generated files lives. */
export const README_PATH = `${BRAND_DIRECTORY}/README.md`;
