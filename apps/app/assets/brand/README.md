<!-- GENERATED FILE. DO NOT EDIT. Regenerate with: pnpm brand:generate -->

# The Trellis mark

A trellis with one leaf climbing it.
The trellis is a ground and the leaf is the mark, which is why the leaf alone stands in the safe zone and the battens are allowed to run off the edge.

Every file here is generated from `tools/brand/src/geometry.ts` and `drawings.ts`.
The `.svg` files are the drawings and the `.png` files are what the platforms read.
Change the geometry, run `pnpm brand:generate`, and commit both.
`pnpm brand:check` refuses a drawing the source would not produce today and a raster that is no longer that drawing.

## The numbers

Drawn on a 108 unit box, which is the size Android requires an adaptive icon layer to be.
The launcher shows the inner 72 dp of that layer at a nominal 48 dp, so one unit is 0.667 dp of glass and the whole box is 72 dp.

| What                                | Units | At launcher size           |
| ----------------------------------- | ----- | -------------------------- |
| The box                             | 108   | 72 dp                      |
| Safe circle, which no mask may clip | 66    | 44 dp                      |
| Trellis pitch, perpendicular        | 24    | 16 dp, which is `space.md` |
| Batten width                        | 4     | 2.7 dp                     |
| Leaf tilt off the glyph's own axis  | -25°  | the same                   |

Three colours, all token roles:
the paper `bg.canvas` (`#F7F0E5`),
the battens `color.neutral.paper-300` (`#CAC0AF`),
and the leaf `color.earth.leaf3` (`#4E8B39`).

## The files

| File                      | Pixels | Alpha       | Read by                                                                                                                                                            |
| ------------------------- | ------ | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `icon.png`                | 1024   | opaque      | `icon` in app.config.ts. iOS writes it straight into the AppIcon set at 1024, and Android draws it as the legacy launcher icon at 48 dp times each screen's scale. |
| `adaptive-background.png` | 1024   | opaque      | `android.adaptiveIcon.backgroundImage`. Becomes ic_launcher_background at 108 dp times each scale, from 108 px at mdpi to 432 px at xxxhdpi.                       |
| `adaptive-foreground.png` | 1024   | transparent | `android.adaptiveIcon.foregroundImage`. Becomes ic_launcher_foreground, same sizes.                                                                                |
| `adaptive-monochrome.png` | 1024   | transparent | `android.adaptiveIcon.monochromeImage`. Becomes ic_launcher_monochrome, which Android 13 and later tint when the gardener turns themed icons on.                   |
| `splash-mark.png`         | 1024   | transparent | `image` on the expo-splash-screen plugin. Composited on a 288 dp canvas at each screen scale as the splash screen's animated icon.                                 |
| `splash-mark-dark.png`    | 1024   | transparent | `dark.image` on the same plugin, which lands in the drawable-night folders.                                                                                        |
| `play-listing.png`        | 512    | opaque      | Nothing in the build. Uploaded by hand to the Google Play Console, which requires a 512 by 512 32-bit PNG for the store listing.                                   |

Each `.png` sits beside the `.svg` it was rasterised from:

- `apps/app/assets/brand/icon.png` from `apps/app/assets/brand/icon.svg`
- `apps/app/assets/brand/adaptive-background.png` from `apps/app/assets/brand/adaptive-background.svg`
- `apps/app/assets/brand/adaptive-foreground.png` from `apps/app/assets/brand/adaptive-foreground.svg`
- `apps/app/assets/brand/adaptive-monochrome.png` from `apps/app/assets/brand/adaptive-monochrome.svg`
- `apps/app/assets/brand/splash-mark.png` from `apps/app/assets/brand/splash-mark.svg`
- `apps/app/assets/brand/splash-mark-dark.png` from `apps/app/assets/brand/splash-mark-dark.svg`
- `apps/app/assets/brand/play-listing.png` from `apps/app/assets/brand/icon.svg`

## What is not checked here

Nothing in this repository has seen these on a real launcher.
The Expo build minutes for August 2026 are spent, so no phone build has run since they were drawn, and the masks, the parallax and the themed-icon tint are all reproduced here rather than observed.
