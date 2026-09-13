# The Trellis mark

A trellis with one leaf climbing it.
The trellis is a ground and the leaf is the mark, which is why the leaf alone stands in the safe zone and the battens are allowed to run off the edge.

The geometry is `packages/app-mark`, which `apps/app/src/ui/app-mark.tsx` draws the sign-in leaf from.
The `.svg` files are the drawings and the `.png` files are what the platforms read; each `.png` sits beside the `.svg` it was rasterised from, and `play-listing.png` is `icon.svg` at 512.

| File                      | Pixels | Alpha       | Read by                                                                                                                                                            |
| ------------------------- | ------ | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `icon.png`                | 1024   | opaque      | `icon` in app.config.ts. iOS writes it straight into the AppIcon set at 1024, and Android draws it as the legacy launcher icon at 48 dp times each screen's scale. |
| `adaptive-background.png` | 1024   | opaque      | `android.adaptiveIcon.backgroundImage`. Becomes ic_launcher_background at 108 dp times each scale, from 108 px at mdpi to 432 px at xxxhdpi.                       |
| `adaptive-foreground.png` | 1024   | transparent | `android.adaptiveIcon.foregroundImage`. Becomes ic_launcher_foreground, same sizes.                                                                                |
| `adaptive-monochrome.png` | 1024   | transparent | `android.adaptiveIcon.monochromeImage`. Becomes ic_launcher_monochrome, which Android 13 and later tint when the gardener turns themed icons on.                   |
| `splash-mark.png`         | 1024   | transparent | `image` on the expo-splash-screen plugin. Composited on a 288 dp canvas at each screen scale as the splash screen's animated icon.                                 |
| `splash-mark-dark.png`    | 1024   | transparent | `dark.image` on the same plugin, which lands in the drawable-night folders.                                                                                        |
| `play-listing.png`        | 512    | opaque      | Nothing in the build. Uploaded by hand to the Google Play Console, which requires a 512 by 512 32-bit PNG for the store listing.                                   |
