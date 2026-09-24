# 0035 — A type offers a depth, and the gardener confirms it

Picking a type in setup can put a usual depth in front of the gardener. Only picking a depth stores
one. The type never writes a depth by itself.

Picked on [A depth the type offers and the gardener confirms](https://github.com/tedsimonian/trellis/issues/575).

## How it works

When a gardener picks a type that has a sourced depth, the depth question opens next. Above the
choices it says what that type usually measures, in the gardener's units: "A tray is usually 5 to
8 cm deep." Picking a depth there stores it. Closing the sheet keeps what was there.

Asking the depth again later shows the same line, as long as the type still has one.

## Only a tray offers one

The figures are shown to a gardener, so each needs a source, the same as a crop record. Only a tray
has one: Penn State Extension gives seed flats 2 to 3 inches. Every other type offers nothing and
the depth question is asked as before. `research/container-type-depths.md` has the evidence.

A raised bed has a published height, 6 to 8 inches, but that is the box and not the soil a root can
reach. Offering it would refuse a tomato a bed it can grow in.

## What this rules out

- Writing a depth when a type is picked. Depth is the one fact that refuses a plant a home
  (`decisions/0019`), and a guessed one is how a tomato ends up in a seed tray. Invariant 10.
- A figure for a type no source describes.
- The type deciding anything else. It stays a label (`decisions/0031`); the offer is words on a
  screen and reads nothing back.

## What this does not settle

- Setup still asks depth as bands, not as the measured number
  [#513](https://github.com/tedsimonian/trellis/issues/513) decided on. That control was never
  built. When it is, the offer moves onto it as its starting figure.
- Offering a depth after setup. The type is not asked there yet; that is
  [#577](https://github.com/tedsimonian/trellis/issues/577).
