# The surfaces

Every name `pnpm shots` accepts, and the exact state behind it.

The prototype's state machine is at lines 677 to 831 of `Trellis App.dc.html`, in the `<script type="text/x-dc">` block.
Its initial state is the row every patch below is applied on top of:

```
flow: 'app', tab: 'tasks', job: 0, sheet: false, detail: false,
thin: false, why: false, garden: 'index', quiets: false,
step: 0, picks: [true, true, true, false], plants: false, theme: 'light'
```

`theme` is set separately, by `setTheme`, because it also writes `data-theme` onto the document.
`picks` is left alone, so the onboarding shortlist is captured with the three the prototype starts with ticked.

`tools/visual-harness/src/surfaces.ts` is the machine-readable version of this table, and it is the one that is true if the two ever disagree.

## The prototype side

Twenty-seven names, covering the eleven surfaces the state machine's own notes name plus every state within them that a control can reach.
Each row says which of the eleven it belongs to and which design card the prototype lifted it from, both read from the `NOTES` block at lines 703 to 717.

| Name                      | Prototype state                                    | Surface, and the card it came from                                                          |
| ------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `repo`                    | `flow: 'repo'`                                     | 1. Sign-in as the repository drew it when the prototype was made. No card.                  |
| `tasks`                   | `job: 0`                                           | 2. Tasks, the season screen. `screens-season-today.html`.                                   |
| `tasks-second`            | `job: 1`                                           | 2. The same screen on the second job.                                                       |
| `tasks-third`             | `job: 2`                                           | 2. The same screen on the third and last job.                                               |
| `tasks-done`              | `job: 3`                                           | 2. The day finished, with the next thing named.                                             |
| `season-sheet`            | `sheet: true`                                      | 3. The whole season, in the sheet over the screen. `screens-season-today.html`.             |
| `task-detail`             | `detail: true`                                     | 4. One task in full, both disclosures closed. `timeline-task-detail.html`.                  |
| `task-detail-expanded`    | `detail: true, thin: true, why: true`              | 4. The same task with "How do I thin?" and "Why now?" both open. `component-controls.html`. |
| `garden-index`            | `tab: 'garden', garden: 'index'`                   | 5. Garden, the index: seven spaces sorted by what needs you. `garden-scale.html`.           |
| `garden-space`            | `tab: 'garden', garden: 'space'`                   | 6. Garden, one space drawn: ground, containers, plant glyphs. `garden-plot.html`.           |
| `garden-allotment`        | `tab: 'garden', garden: 'allotment'`               | 7. Garden, fourteen containers, quiets folded away. `garden-scale.html`.                    |
| `garden-allotment-quiets` | `tab: 'garden', garden: 'allotment', quiets: true` | 7. The same space with the eleven quiet containers disclosed.                               |
| `diary`                   | `tab: 'diary'`                                     | 8. Diary, one book for the whole garden, filed by date. `timeline-diary-entry.html`.        |
| `you`                     | `tab: 'you'`                                       | 9. You, stated as values rather than switches. `component-surfaces.html`.                   |
| `onboarding-0`            | `flow: 'onboarding', step: 0`                      | 10. Onboarding, first run. `scenario-onboarding.html`.                                      |
| `onboarding-1`            | `flow: 'onboarding', step: 1`                      | 10. Step one.                                                                               |
| `onboarding-1-ask`        | `flow: 'onboarding', step: 1.5`                    | 10. The app asking before the operating system does. `obAsk`.                               |
| `onboarding-1-allow`      | `flow: 'onboarding', step: 1.8`                    | 10. The operating system's own permission sheet. `obAllow`.                                 |
| `onboarding-2`            | `flow: 'onboarding', step: 2`                      | 10. Step two.                                                                               |
| `onboarding-3`            | `flow: 'onboarding', step: 3`                      | 10. Step three.                                                                             |
| `onboarding-3-photo`      | `flow: 'onboarding', step: 3.5`                    | 10. The photo step. `obPhoto`.                                                              |
| `onboarding-4`            | `flow: 'onboarding', step: 4`                      | 10. Step four.                                                                              |
| `onboarding-5`            | `flow: 'onboarding', step: 5`                      | 10. Step five, the shortlist.                                                               |
| `onboarding-6`            | `flow: 'onboarding', step: 6`                      | 10. Step six.                                                                               |
| `onboarding-7`            | `flow: 'onboarding', step: 7`                      | 10. Step seven, the last before anything is written.                                        |
| `plants`                  | `flow: 'onboarding', plants: true`                 | 11. Everything else that grows here, behind the shortlist. `scenario-plant-list.html`.      |
| `lock`                    | `flow: 'lock'`                                     | The lock screen: one digest a day and one frost interrupt. `scenario-notifications.html`.   |

The three fractional steps are named after the state machine's own transitions rather than after their numbers, because a file called `onboarding-1.5.light.proto.png` reads as though the extension were `5.light.proto.png`.

## The app side

Twelve names.
What sits past the tab bar in the prototype's onboarding and lock screens has no counterpart in the app yet, so there is nothing to drive it to and nothing to photograph.
The gap is what the instrument is for.

Every row also names the page title it sits under and one sentence only it draws, and both are checked in the moment before the shutter.
The tab bar draws `TASKS` on every signed-in screen and the Garden screen embeds the day's own card, so a run that watched for either photographed whichever screen happened to be up and filed it under the name it meant to capture.
The task detail view is pushed over the Tasks tab rather than being a fifth destination, so the title under it is `Task` and the title under the day it came off is `Tasks`.

| Name                      | How it is reached                                              | Its prototype counterpart                                                                                              |
| ------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `signin`                  | No session seeded.                                             | `repo`, and only loosely: `repo` is what the repository drew when the prototype was made, and the app has moved since. |
| `tasks`                   | Stub session, no further steps. Tasks is home.                 | `tasks`, though the app is on the real date and the prototype is on 13 April.                                          |
| `season-sheet`            | Stub session, then the ringed control called The whole season. | `season-sheet`. The app's season is the seeded one, so it holds fewer jobs than the prototype's picture.               |
| `task-detail`             | Stub session, then the card on the stage.                      | `task-detail`. The seeded day opens on a watering job, so the app's picture has no figures table and no technique.     |
| `task-detail-expanded`    | The same, then the control called Why now?                     | `task-detail-expanded`, with one disclosure open rather than two, for the same reason.                                 |
| `garden`                  | Stub session, then the Garden tab.                             | Whichever of `garden-index`, `garden-space` and `garden-allotment` the seeded garden's scale puts it on.               |
| `garden-index`            | The fixture garden, then the Garden tab.                       | `garden-index`.                                                                                                        |
| `garden-space`            | The fixture garden, then Garden and the Back beds row.         | `garden-space`.                                                                                                        |
| `garden-allotment`        | The fixture garden, then Garden and the Allotment row.         | `garden-allotment`.                                                                                                    |
| `garden-allotment-quiets` | The same, then the panel of folded containers.                 | `garden-allotment-quiets`.                                                                                             |
| `diary`                   | Stub session, then the Diary tab.                              | `diary`.                                                                                                               |
| `you`                     | Stub session, then the You tab.                                | `you`.                                                                                                                 |

The card on the stage is named by the words in the middle of it.
A card is one control with the kicker, the headline, the card body and the whole window bar read out as its accessible name, so the job's own words are neither the name nor the start of it, and the step names them where they are.

Nothing here is missing because it was hard.
The eleven onboarding steps, `plants` and `lock` are all surfaces the app does not have.
When one of them lands, it gets a row in `APP_SURFACES` naming the controls that reach it, and its counterpart is already here waiting.

A step that opens an animated surface is waited out rather than raced: `STEP_SETTLE_MS` in `src/app-web.ts` is the longest motion the design system states plus a margin, so a picture is never taken part way through one.

## Adding a surface

Add it to `PROTOTYPE_SURFACES` or `APP_SURFACES` in `src/surfaces.ts`, then add its row above.
A prototype surface needs the state patch that reaches it.
An app surface needs whether it is behind the session, and the accessible names of the controls pressed after load, in order.
