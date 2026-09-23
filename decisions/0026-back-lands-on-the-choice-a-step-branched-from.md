# 0026 — Back lands on the choice a step branched from

Back from a screen a step branched into lands on the choice that led there, never on a sibling the
gardener did not choose. `backFrom` in `apps/app/src/garden/flow.ts` holds it, and Android hardware
back runs the same path.

## Where the place was found

`Found` now goes back to `Live`, the choice between using a location and typing a town. Before, it
went to `Town`, so a gardener who used their location pressed Back and met a postcode field they
never chose.

This reverses one line of [Every step selects, then Next, and Back reaches every answer](https://github.com/tedsimonian/trellis/issues/508),
which sent `Found` to `Town`. What that ticket wanted still holds: the place can always be changed.
`Found` reaches `Town` by its own button, and `Live` reaches `Town` by typing a town.

## The other branches already did this

`Greenhouse` goes back to `Grow`. The catalogue and the starting question go back to the shortlist,
because the catalogue counts no screens of its own.
