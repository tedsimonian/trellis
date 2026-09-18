# @trellis/app-mark

The Trellis mark as numbers: the leaf's two path strings, the 108 dp Android
adaptive icon box they sit in, and the colours they are drawn in. Every colour
and the midrib stroke come from `@trellis/design-tokens`, which is the only
thing this package depends on.

## What it does

`packages/app-mark/src/index.ts` re-exports `packages/app-mark/src/geometry.ts`,
which is twenty constants, six functions and the `Point` type. `leafTransform()`
returns the SVG transform list that places the leaf in the box, as a string.
`placedBladePoints()` returns the placed blade outline as `Point`s, and
`bladeRadius()`, `inkRadius()` and `leafScale()` return the numbers behind it.
`round()` gives a coordinate three decimal places.

`apps/app/src/ui/app-mark.tsx` is the only reader. It takes the two paths, the
mask colours, the safe-zone crop and `SCENE_OPACITY`, and draws the leaf on the
sign-in screen. The trellis pitch and stroke and the launcher sizes describe the
launcher icon instead. The drawings in `apps/app/assets/brand/` carry the same
numbers, and nothing regenerates them from here.

## Contributing

Change `packages/app-mark/src/geometry.ts`. `packages/app-mark/src/index.ts`
only re-exports it. Moving the leaf changes the transform that
`apps/app/assets/brand/adaptive-foreground.svg` already holds, so redraw that
file and its `.png` by hand. `pnpm typecheck` and `pnpm lint` both reach this
package, and both are gate steps.
