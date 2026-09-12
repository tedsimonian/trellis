# The refreeze after the revamp, and every difference it blessed

13 September 2026.

`pnpm shots baseline` refreezes every surface or none, so each branch of the revamp wave deliberately deferred its refreeze and named the pictures it invalidated.
This is the one pass on `main` that settles all of them, taken against `b83785ee`.

It is a record of what was read on a day rather than a statement of how the harness behaves now.
`tools/visual-harness/README.md` is the authority on the instrument, and `src/known-wrong.ts` is the authority on what was already wrong when these pictures were frozen.

## What the read found

`pnpm shots compare --reference baseline --capture all`, over the whole catalogue at 412 by 812 in both palettes.

|                                        | Pairs |
| -------------------------------------- | ----- |
| Judged                                 | 112   |
| Matching                               | 38    |
| Drifted                                | 74    |
| Could not be judged, no frozen picture | 18    |

Every one of the 74 is named below against the merge it came from, and none of them is a defect in the product.
The 18 are nine surfaces that had never been frozen at all, so this pass takes each for the first time.

## The trap: a commit that touches `baseline/` is not necessarily a refreeze

This is the part worth keeping, because it cost an investigation and it will cost the next one.

`git log -- tools/visual-harness/baseline` makes it look as though the set was refrozen three times after `d17c7bdb` (#357, 5 September 2026).
It was not.

| Commit     | Pull request | What it did to `baseline/`                                              |
| ---------- | ------------ | ----------------------------------------------------------------------- |
| `c1a117d5` | #366         | 28 files, all deletions. Surfaces that left the catalogue.              |
| `b8ee3ffb` | #365         | 20 files, all deletions. The same.                                      |
| `16063991` | #360         | 8 files. A real refreeze, of `onboarding-time` and `time-budget` alone. |

So the last commit that re-photographed the whole set was #357 on 5 September, and **the 5 to 7 September wave was stale as well as the 11 to 12 September one**.
That is why the drift count is far above what the 11 to 12 September pull request bodies name between them: each of those bodies names only its own surfaces, and each was written against a baseline that was already two days behind it.
Four merges from the earlier wave are attributed below for exactly that reason.

Read the last full refreeze rather than the last commit that touched the directory.

## Drifted: 37 surfaces, 74 pairs

| Merge                                                                          | Surfaces it made stale                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| #362 `5ca52821` a working mark clear of the label, and two insets that line up | `signin-working`, where the pips moved off the label to the control's trailing inset, and `garden-name`, where the text field's inset took `space.lg` from `space.md`. Both were read at the pixel rather than inferred. Folded into the account and garden surfaces elsewhere in this table. |
| #363 `c6b1c0a3` state the growing left, and cut the sources off the plant card | `season-sheet`, `season-sheet-garden`, `diary`, `diary-filed`, `diary-loading`, `garden-setup`                                                                                                                                                                                                |
| #365 `b8ee3ffb` settings read as a list of names and their answers             | `you`, `account`, `account-working`, `account-failed`                                                                                                                                                                                                                                         |
| #366 `c1a117d5` setting up is five questions and a choice                      | `onboarding-live`, `onboarding-town`, `onboarding-found`, `onboarding-grow`, `onboarding-greenhouse`, `onboarding-question-1`, `onboarding-question-2`, `onboarding-how-many`, `onboarding-time`, `onboarding-plants`, `onboarding-shortlist`, `add-space-grow`, `add-space-name`             |
| #367 `d5b5777e` an add plant view that reads                                   | `onboarding-shortlist`, `onboarding-plants`                                                                                                                                                                                                                                                   |
| #368 `762b20d9` the diary's next few months, and every one of them opens       | `diary`, `diary-filed`                                                                                                                                                                                                                                                                        |
| #370 `3ad352f3` a container you can add, and a plant that goes into it         | `garden`, `garden-foot`, `garden-space`, `garden-allotment`, `garden-crowded`                                                                                                                                                                                                                 |
| #371 `4de94608` the city screen is named after the row that opens it           | `you`                                                                                                                                                                                                                                                                                         |
| #372 `14aba5cf` the Garden tab opens on an overview of space cards             | `garden-index`, `garden-index-foot`, `garden-space`, `garden-plant`                                                                                                                                                                                                                           |
| #373 `ec579a94` notifications are a view of their own                          | `you`                                                                                                                                                                                                                                                                                         |
| #374 `f2fe12e7` a message is not a card                                        | `signin-failed`, `account-failed`, `notice-failed`, `notice-refused`, `garden-out-of-reach`. Words same on all five and colour alone moved, which is the declared change from `bg.raised` at `radius.md` to the hue's own surface at `radius.sm` with no shadow.                              |
| #375 `6c82e21d` a catalogue of every plant there is                            | `onboarding-plants`                                                                                                                                                                                                                                                                           |
| #376 `4d8177bc` a gardener says how much time to invest                        | `you`                                                                                                                                                                                                                                                                                         |
| #377 `561c012d` a space that opens its own settings                            | `garden`, `garden-foot`, `garden-space`, `garden-allotment`, `garden-crowded`, `garden-settings`                                                                                                                                                                                              |
| #380 `55f96bed` a plant that says where it is                                  | `garden-plant`, `garden-waiting`                                                                                                                                                                                                                                                              |
| #381 `9f9766a4` a shortlist row that reads                                     | `onboarding-shortlist`, `onboarding-plants`                                                                                                                                                                                                                                                   |
| #385 `07408afe` a bed nobody has watched carries no sun figure                 | `garden-settings`, where the sun row states a band rather than a count of hours                                                                                                                                                                                                               |

## Frozen for the first time: 9 surfaces, 18 pairs

| Merge | New surface                                                                                                                                                                                                     |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| #366  | `onboarding-sun`                                                                                                                                                                                                |
| #371  | `city`                                                                                                                                                                                                          |
| #373  | `you-notifications`, `you-notifications-message-off`, `you-notifications-frost-off`, `you-notifications-refused`, `you-none-delivered`, `you-hour`, which kept its name, was re-keyed and had never been frozen |
| #376  | `you-time`                                                                                                                                                                                                      |

## One orphan taken out

`garden-purpose` in both palettes, which is four files.
The screen left the product in #377 and the catalogue entry went with it.
`pnpm shots baseline` only writes and never clears, so without a deliberate deletion those four would sit in `baseline/` looking like coverage of a screen that does not exist.
`docs/design-requests/2026-09-11-a-space-that-opens-its-own-settings.md` names it as orphaned rather than stale.

## The two merges that moved nothing, which was measured rather than assumed

The read was taken twice, once against `f559b4a4` and again against `b83785ee` after #393 and #394 landed.
**Every verdict line of the two runs is identical**, to three decimal places and including every quoted word diff, so neither merge moved a picture or a word on any catalogued surface.

That is the expected answer rather than a suspicious one.
Neither merge changes a drawn string or a drawn geometry under `apps/app/src`: #393's app-side changes are to `sowing-opens.ts`, `onboarding/route.ts`, `answers.ts` and `space.ts`, and the four fixture gardens it rewrote are the season simulator's under `data/fixtures/` rather than the harness's own `harness-garden.ts`; #394 adds `temperature_min_source` and `temperature_max_source`, which are provenance fields no screen draws.
#393's own pull request states the harness garden unchanged, and this read is the measurement behind that claim.

What that cannot prove on its own is bundle freshness, so it rests on the harness rather than on the scores: the second run started its own dev server, and `refuseReusedServer` refused the first attempt by name because a server from the earlier base was still on the port.

## No product defect was found

One thing reads like one and is not.
`garden-waiting` draws `The melon bed - the melon bed`.
The plant screen states the space and then the container per #380, and `apps/app/src/garden/harness-garden.ts` names that fixture's space `The melon bed` and its one container `the melon bed`.
That is the fixture's own data rather than anything the app got wrong, and it is left alone rather than edited, because moving a fixture label moves a picture for a reason that has nothing to do with this pass.

## Matching: 19 surfaces, 38 pairs

`signin`, `signin-returning`, `signin-landed`, `tasks`, `day-late`, `day-frost`, `day-heat`, `day-closing`, `day-routine`, `day-unconfirmed`, `day-resting`, `notice-replanned`, `notice-offline`, `notice-stale`, `task-detail`, `task-detail-expanded` and `garden-resting` each report their difference as nowhere.
`signin-working` and `garden-name` clear the floor and still carry a real difference, which is #362 above, so they are counted with the drifted rather than here.
Of the 260 files the refreeze wrote, 68 came back byte identical, which is those 17 surfaces in both palettes.
