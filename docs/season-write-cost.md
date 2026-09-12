# What it costs to store the season on every press

Every change a gardener makes to their garden writes the whole season to the device.
One press of the counted field, changing a group from three plants to four, serialises the entire season and stores it under one key.
A gardener going from three to fifteen presses that control twelve times, so the question is whether twelve whole-season writes are a lag they feel.

This is the measurement that answers it.
Measured 2026-08-14.

**Result: nobody would feel it, and the code is unchanged.**
At the largest season the product allows anybody to have, one press costs 1.3 ms of JavaScript on a low-end phone CPU, off the path that draws the new number, against a gap between two taps of about 200 ms.

**A count stopped costing one write per press on 11 September 2026, and the margin below is the wider for it.**
The stepper on a plant handed every press straight to the season store, which is the twelve writes the question above is asked about.
The `Add more` form that replaced it holds how many more the gardener is asking for in its own state and calls `setCount` once, when they commit it, so a group going from three plants to fifteen is one whole-season write rather than twelve.
Nothing measured here moves, because what was measured is what one write costs; what moves is how many of them a gardener can ask for at once, and it moves in the direction that makes the answer safer.
See `docs/design-requests/2026-09-11-a-plant-that-says-where-it-is.md`.

## What one press actually does

The count reaches `setCount` on the season store: from `count` in `apps/app/src/garden/use-garden.ts` when this was taken, from `use-plant.ts` after 3 September 2026, and from `add` in `apps/app/src/garden/use-add-more.ts` since 11 September.
`withPlantingCount` in `apps/app/src/day/season.ts` returns a new season with one planting's quantity changed and every other part of it shared by reference.
`SeasonProvider` in `apps/app/src/use-season.tsx` holds that new season, and an effect stores it:

```
void AsyncStorage.setItem(SEASON_KEY, JSON.stringify(wire))
```

Three properties of that path matter as much as the figures below.

The store is a passive effect, so it runs after the commit rather than during it.
The new number reaches the screen from the commit; the write happens behind it.

The disk write is not on the JavaScript thread.
`@react-native-async-storage/async-storage` 2.2.0 runs `multiSet` in a `GuardedAsyncTask` on a `SerialExecutor`, so the SQLite write is a background thread's work and the JavaScript side only hands over a string.

The counted field has no hold-to-repeat.
`apps/app/src/ui/counted-field.tsx` gives each step target an `onPress` and nothing else, so twelve plants are twelve discrete taps rather than a key repeat.
Since 11 September 2026 none of those taps writes the season at all, per the note above.

## How big a season is

Serialised byte length under `JSON.stringify`, measured over real curated data run through the real engine: `loadValidatedCrops`, the committed climate cell for Minneapolis, the committed weather recordings, and `replaySeason` from `@trellis/task-engine`.

The range was the range the product allowed when it was measured on 14 August 2026.
`PLAN_ALLOWANCES` in `packages/domain/src/entitlements.ts` gave the free tier three spaces, three containers and ten plantings, and ten plantings can name at most ten different crops, so ten curated records was the most a garden could carry.

**No plan has set a ceiling since 18 August 2026**, so nothing in the product bounds a garden any more; see `MVP_ALLOWANCES` in the same file.
The figures below are unchanged because they are measurements, and the two rows naming a tier ceiling are what a garden of that size costs rather than what a garden is limited to.
What bounds the two heavy halves now is not a plan: the curated catalogue holds 35 records, which is the most a garden can ever carry however many plantings it has, and the candidates are still capped by the shared weekly release budget.
The last row is a garden past every one of those old figures, and it is now a garden somebody can really describe.

| Garden                                                         | Season   | Serialised |
| -------------------------------------------------------------- | -------- | ---------- |
| The garden the repository seeds: 1 space, 4 plantings, 3 crops | 67 days  | 196 KB     |
| The old free ceiling set up in August: 10 plantings, 10 crops  | 67 days  | 271 KB     |
| The old free ceiling set up in April: 10 plantings, 10 crops   | 183 days | 380 KB     |
| Past every old figure: 11 spaces, each at that ceiling         | 183 days | 427 KB     |

The two halves that carry the weight are the curated crop records, at 12 to 24 KB each, and the released candidates.
Neither grows without bound.
The records are capped by how many different crops a garden plants, which the curated catalogue holds at 35, and the candidates are capped by the shared weekly release budget, which is why eleven spaces adds 47 KB rather than eleven times anything.

The part a count press actually changes is `spaces`, which is 4 KB at the old free ceiling and 40 KB across eleven spaces.

## What one press costs

`JSON.stringify` over the same seasons, in Chrome, timed in batches of 200 with the median of seven batches, under the CPU throttling DevTools states as its own mobile settings: 4x is mid-tier mobile and 6x is low-end mobile.
20x is well past any phone that runs this app and is here as a ceiling rather than as a claim about hardware.

| Season                   | 1x       | 4x       | 6x       | 20x      |
| ------------------------ | -------- | -------- | -------- | -------- |
| Seeded, 196 KB           | 0.10 ms  | 0.53 ms  | 0.68 ms  | -        |
| Old free ceiling, 380 KB | 0.22 ms  | 0.95 ms  | 1.32 ms  | 6.29 ms  |
| `spaces` only, 4 KB      | 0.004 ms | 0.009 ms | 0.023 ms | 0.064 ms |

A tenfold copy of the same season was timed alongside the first run and came out 12.7 times slower, which is how the timer was checked against the possibility that it was measuring nothing.

## Why that is not a lag

One frame at 60 Hz is 16.7 ms, and the largest write measured is 1.3 ms of it on a low-end phone CPU.
It is not on the path that draws the new number, and the disk write it starts is another thread's problem.

For it to fill one frame it would have to cost twelve times what was measured.
For it to still be running when the next tap arrives, taking a fast repeated tap at five per second, it would have to cost about a hundred and fifty times what was measured.

## What was not measured

No Android device was reachable while this was taken.
`adb devices` was empty and the handset the machine has been paired with before did not answer discovery, so the phone-side figure is bounded by Chrome's own mobile CPU settings rather than taken on hardware.

What that leaves open is Hermes against V8 on `JSON.stringify`.
The margin above is wide enough to absorb a large factor: Hermes would have to be an order of magnitude slower than the low-end-mobile measurement for one press to reach a single frame.

## What the fix would have been

The cheapest of the three shapes the report named was to write less rather than less often.
Everything a count press changes lives in `spaces`, and every large part of the season is shared by reference across the change, so storing the parts separately and writing only the changed one would have cut the press from 1.32 ms to 0.023 ms with no timing window and no durability question.
It was not built, because 1.32 ms is not a cost worth a second storage key and a version bump.

The other two shapes both coalesce writes, and both trade durability.
Onboarding's own write goes through this same path and is the one write in the product that must survive the app being killed the instant it finishes, so neither was worth opening for a figure this size.

## When to measure again

Four changes would move the answer, and each is a reason to redo this rather than to trust it.

A hold-to-repeat on a counted field that writes the season per press, because the argument taken here rests on twelve taps being twelve discrete events; no field does since 11 September 2026, so this one is dormant rather than live.
A garden that plants well past ten different crops, because the curated records are the larger half of the season and the number of distinct crops is what bounds them.
That became reachable on 18 August 2026, when no plan was left in force, so this is the one of the four to watch: a garden naming all 35 curated crops is worth measuring.
A season that carries written language rather than candidates, because the candidates are deliberately wordless today and synthesised on the device.
A second frequent writer of the whole season, because one writer at 1.3 ms and five writers at 1.3 ms are different products.
