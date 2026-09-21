# 0019 — The kind no longer says where a plant can finish

`decisions/0016` moved the final-position question from the room to the container, and the
container answered it from its kind: every kind but `windowsill_tray` was a final position.
Collapsing `container_kind` to `container` and `plot` takes the tray away, so nothing in the
vocabulary can refuse a plant a place to finish.

`isFinalPosition` is true for both kinds. What actually stops a tomato finishing in a seed tray is
the depth, which `container_depth_min_cm` on the crop record already gates and which a gardener
already states. That check is sourced per crop rather than assumed per label, so it is the better
of the two and it is the one left standing.

## What this rules out

A crop can no longer be refused a sowing because the space holds nothing it could finish in.
`no_final_position_here` in `packages/task-engine/src/sowing-outlook.ts` is unreachable, and with it
the `needs_outdoors` outlook, the `sown_outdoors_only` struggle and
`STARTING_ROUTE_REFUSED.no_final_position_here`. They are left in place rather than removed: pulling
them out reaches four files and deletes copy a gardener reads, which is worth its own effort and its
own reading, not a hunk inside an enum collapse.

The kind can come back as a finer answer later — the container step asks what a container is made
of, and a shape or a type could join it. Nothing here assumes it will.
