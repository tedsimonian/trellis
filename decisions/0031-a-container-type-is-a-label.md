# 0031 — A container type is a label

A container has a type as well as a kind. Under a container: pot, tub, tray, grow bag. Under a plot:
open ground, raised bed. Setup asks it right after the kind, on the same card. Null means nobody has
said.

Picked on [A container type, carrying no behaviour](https://github.com/tedsimonian/trellis/issues/571).

## It decides nothing

Nothing branches on the type, filters on it, or reads it to make a task. The kind, the depth, the
material and the fill carry every difference that matters. `material` is the precedent: stored, and
read by nothing.

The one rule the type holds is that it belongs to its kind. A pot is never a plot. The domain schema
and a database check both refuse the mismatch, and changing the kind in setup drops the type.

## What this rules out

- Reading the type anywhere a kind, a depth or a fill answer is read. That rebuilds the six kinds
  [#533](https://github.com/tedsimonian/trellis/issues/533) removed.
- A default type. A pot the gardener never chose is a guess, and invariant 10 forbids it.
- An "other" value. The list is what a gardener looks for, not a taxonomy.

## What this does not settle

- Whether a type must be answered before setup finishes. That is
  [#573](https://github.com/tedsimonian/trellis/issues/573).
- What depth a type offers. That is [#575](https://github.com/tedsimonian/trellis/issues/575).
- Asking the type after setup. That is [#577](https://github.com/tedsimonian/trellis/issues/577).
