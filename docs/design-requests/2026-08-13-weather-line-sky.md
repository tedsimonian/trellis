# The weather line's second half: eight words, no vocabulary

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 13 August 2026, sweeping the divergences the end-to-end walkthrough measured.
The finding it answers is D6: the app's weather line never states the sky.

## What the app draws today, and why it stops there

`apps/app/src/day/copy.ts` writes the line as the temperature, and the word `rain` after it when the day's precipitation clears the naming threshold.

> `83°F` · `83°F, rain` · `Frost, a low around 28°F`

Every card draws a second half instead, and no two cards agree on what it is.
The captain's decision of 13 August 2026 is that the line stays as it is until the system states the vocabulary and the thresholds behind it.
Nothing was invented and no word was picked.

## The eight second halves the system writes

Every one of these is the `.wx` span in the day bar, which is one component drawn on ten cards.

| Second half | Card                                                                                            | Full line        |
| ----------- | ----------------------------------------------------------------------------------------------- | ---------------- |
| `bright`    | `scenario-quiet-day.html`                                                                       | `16°C, bright`   |
| `clear`     | `foundations-dark-theme.html`                                                                   | `9°C, clear`     |
| `cloudy`    | `screens-proof.html`, `screens-season-today.html`, `component-surfaces.html`, and the prototype | `14°C, cloudy`   |
| `overcast`  | `component-states.html`, `screens-season-today.html`                                            | `16°C, overcast` |
| `dry`       | `scenario-july-garden.html`, `scenario-quiet-day.html`                                          | `29°C, dry`      |
| `damp`      | `voice-confirmation.html`                                                                       | `14°C, damp`     |
| `still`     | `scenario-late-completion.html`                                                                 | `15°C, still`    |
| `rain Wed`  | `scenario-onboarding.html`                                                                      | `13°C, rain Wed` |

They are not one vocabulary.
Four are the sky, two are moisture, one is wind, and one names a later day.
No card states which of them the product uses, whether they are exclusive, or where one becomes another.

## What the app can and cannot derive

The forecast row the app holds is `forecastDaySchema` in `packages/domain/src/weather.ts`.
Its whole content is the date, the day's minimum and maximum temperature, precipitation in millimetres, a precipitation probability, a soil temperature, a sunshine share, and four frost fields.

| Second half | The quantity behind it | Does the app hold it                                                                                                                |
| ----------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `bright`    | sky                    | `sunshine_fraction`, but no threshold and no rule separating it from `clear`                                                        |
| `clear`     | sky                    | the same one field, and the same missing rule                                                                                       |
| `cloudy`    | sky                    | the same one field, and the same missing rule                                                                                       |
| `overcast`  | sky                    | the same one field, and the same missing rule                                                                                       |
| `dry`       | moisture               | **no.** Humidity, soil moisture and evaporation are absent. Rain is not the same claim: the July card writes `29°C, dry` about heat |
| `damp`      | moisture               | **no.** The same three fields are absent                                                                                            |
| `still`     | wind                   | **no.** The weather layer requests no wind variable at all                                                                          |
| `rain Wed`  | rain on a named day    | yes, from `precipitation_mm` per day                                                                                                |

Three of the eight rest on quantities the app does not hold anywhere and could only be fabricated.
A fourth, `dry`, is ambiguous between the moisture reading the cards use it for and a no-rain reading the app could support, and the system does not settle which.
The four sky words share one field with no threshold, so the app can split it but cannot know where, or into which two or three or four of them.

One further fact about that field.
`sunshine_fraction` is nullable by design and is null wherever the source does not publish sunshine.
The live forecast path requests it, so a real gardener's forecast carries it.
The one committed **forecast** recording, `data/fixtures/weather/44.98_-93.26_2026-08-09.json`, predates the field and carries it on none of its seven days, so the seeded season the app opens on would state no sky word under any sunshine rule until that recording is made again.
The three archive replays beside it were backfilled on 12 August 2026 and do carry it.

## What the system has to state

1. **Which words the product uses**, out of the eight or otherwise, and whether the set is closed.
2. **What each one is a claim about**, since sky, moisture and wind are three different measurements and only the first is available.
3. **Where one becomes another**, as a share of daylight with direct sun if the answer is the sky, because that is the only quantity in the row that speaks to it.
4. **What the line says when the quantity is missing**, given the field is nullable: the temperature alone, or a word that claims nothing.
5. **Whether the second half may name a later day**, which is what `rain Wed` does and which is a different sentence from the rest of them.

Answering 1 and 3 alone is enough for the app to draw it.
Until then the line states the temperature and the rain, which are the two things the app can say without inventing anything.

## Where it lands when it is answered

`weatherLine` in `apps/app/src/day/copy.ts`, which is the one place the line is written, and `day/copy.test.ts` beside it.
The threshold becomes a named constant citing the card that states it, the way every other figure read off the system already is.
