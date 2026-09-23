# 0025 — Sun and time come before the plants

A first garden now asks in this order: where you are, your space, sunlight, your time, your plants,
your containers. Six phases, not five. `apps/app/src/model/steps.ts` holds them and
`apps/app/src/garden/flow.ts` walks them, as before.

This partly reverses `decisions/0017`.

## What 0017 said that no longer holds

`decisions/0017` asked time last, after the plants, so it could size how much of each crop to grow.
Time now does a different job. It is asked before the plants so it can cap what a gardener is shown
as realistic. How much of each crop to grow is still worked out later, from what the container
holds. [Capacity reads both spacings](https://github.com/tedsimonian/trellis/issues/542) made that
figure trustworthy, so time no longer has to carry it.

`decisions/0017` also put sun with the containers, because it is a fact about where a container
stands. Sun is now its own phase, asked before the plants, so it can shape what is suggested.

## What 0017 said that still holds

The plants still come before the containers. The container is recommended from the picks
(`decisions/0020`), and asking for it first would throw that away.

The shortlist still comes first and the catalogue is still reached from it.

## The counter

The counter names the phase the gardener is in (`decisions/0018`). The names follow the new order.
Sun's phase is called Sunlight, a word a gardener reads rather than the route's name.

## The last screen

The containers screen is now the last one, so it carries the finish button. That button stays off
until every container is described. Before, the last screen was time, which is always answered.

## What this does not change

This moves the order only. Sun does not yet narrow the crop list; that is
[Sun narrows the crop list again](https://github.com/tedsimonian/trellis/issues/558). Time does not
yet cap it either, and the time screen still says so.

Adding a space keeps its old order, with sun inside the containers phase. Whether it needs the same
reorder is still open on [Setup a first-timer understands](https://github.com/tedsimonian/trellis/issues/547).

The `setting.up.reached` event counts phases by number, so step 3 means sunlight from here on, not
the plants.
