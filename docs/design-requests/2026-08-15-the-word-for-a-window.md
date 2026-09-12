# The word at the trailing end of a window bar legend: what the design system does not yet cover

**A record of what was asked on 15 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.
Each item names the card it belongs beside, what the app does today, and why.

Raised 15 August 2026, drawing both ends of the window bar's legend.

## 1. The legend is a two-ended row and the system names only three of its words

`tokens.type.scale.legend.usage` states the two halves outright.

> The window bar's legend: how long is left, and the word for the window it stands under.

`timeline-window-bar.html` draws the pair twice, both times for weather: `3 days left` against `Frost`.
`timeline-task-detail.html` draws it twice more, on the detail view and on the same job as a card, both times `12 days left` against `Sowing window`.
The prototype draws the same two, plus the empty-leading-end shape, as a leading span holding one space.

So the system publishes three words for that end of the row: `Sowing window`, `Frost`, and by extension `Heat`, which the app already writes beside frost wherever weather is named.
Trellis has twenty-three job types in `data/enums/task_family.yaml`, and a window bar is drawn for every one of them.
The other twenty needed a word before the row could be drawn at all, because a bar that names its window on a sowing job and leaves the end blank on a watering job is the same half-drawn legend in a different place.

## 2. The twenty words the app wrote, and the rule behind them

They sit in `WINDOW_NAME_BY_FAMILY` in `apps/app/src/day/copy.ts`, exhaustive over the job type so a new job type cannot ship without one, which is the mechanism the captain settled for the completion verbs on 10 August 2026.
Each word is taken from that job type's own templates in `packages/task-engine/src/templates.ts`, or from its rationale in `data/enums/task_family.yaml` where it has no template yet.
Nothing in the set is a new register.

Two shapes, and one thing decides which a job type takes.

A job window is named after the work, which is what the system does with `Sowing window`.
A window named after a thing a greenhouse physically has would be read as that thing, so those job types take the bare noun instead, which is the shape the system already draws for weather: `Frost`, with no suffix on it.

| Job type                           | Word                   | Where it came from                                                        |
| ---------------------------------- | ---------------------- | ------------------------------------------------------------------------- |
| Sowing, all three kinds            | `Sowing window`        | The design system's own words.                                            |
| Potting on                         | `Potting-on window`    | The completion verb, "pot it on".                                         |
| Hardening off                      | `Hardening-off window` | The completion verb, "harden it off".                                     |
| Planting out                       | `Planting-out window`  | The completion verb, "plant it out".                                      |
| Watering, all three kinds          | `Watering window`      | The completion verb. Where the water lands is the template's business.    |
| Frost                              | `Frost`                | The design system's own word, on the window bar card.                     |
| Heat                               | `Heat`                 | The word the app already publishes beside it.                             |
| Thinning                           | `Thinning window`      | "Thin the {plant_name} seedlings".                                        |
| Support                            | `Support window`       | "Put a {support_kind} in". Named after the support, never after a stake.  |
| Pinching                           | `Pinching window`      | "Pinch out the side shoots" and "the tips".                               |
| Pollination                        | `Flowering window`     | "Watch for the female flowers". The flush is what opens and closes.       |
| Adjusting the light                | `Light`                | Bare, because a light window in a garden is an aperture.                  |
| Holding the greenhouse in its band | `Warmth`               | Bare, because a greenhouse window is a pane of glass.                     |
| Venting the greenhouse             | `Venting`              | Bare, for the same reason. One word covers both directions.               |
| Reading the greenhouse thermometer | `Thermometer`          | Bare, for the same reason.                                                |
| Harvest                            | `Harvest window`       | The crop schema already calls the period a harvest window.                |
| Getting something in               | `Lead time`            | `acquire.ts` dates it backwards, one acquisition window ahead of the job. |
| Checking a job nobody answered     | `Checking window`      | "What the gardener did was look", from the completion verb's own note.    |
| Clearing a finished planting       | `Clearing window`      | "The planting is finished. Clear it and record the outcome."              |

`Lead time` is the one that names a duration rather than a job, and it is deliberate.
Design system amendment A10 bans a price, a shop and a link on an acquisition task, so the word cannot name the buying.
What the window actually is on that job is the run-up before the work that needs the item, which is what the engine computes it as.

## 3. What the system is asked to settle

Whether that end of the legend really is per job type, or whether the system would rather it were per status, per surface, or drawn only where a word exists.
The app has taken the first reading, because it is the only one under which the row is never half drawn.

If the reading is right, the twenty words above want reviewing as product voice rather than as code.
Four of them are the ones to look at hardest: `Light`, `Warmth`, `Venting` and `Thermometer` are bare because the suffix would have been misread, and a bare noun at that end of a row reads as a weather word, which three of the four are not.

Whether the frost glyph belongs on the legend is the smaller half of the same question.
The app drew it there until 15 August 2026 and does not now, because neither the window bar card nor the prototype puts a glyph in that row: both write `Frost` plain and leave the glyph to the status line over the headline, where `statusKicker` already puts it.
