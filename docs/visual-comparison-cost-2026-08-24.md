# Where the picture comparison spends its time

24 August 2026.
A re-measurement of `pnpm shots compare --capture all` on the current base, a breakdown of the part of a picture that is neither reaching a screen nor pressing a control, and what four changes gave back.

Nothing here reduces what is checked.
The run judges the same 134 pairs it judged before, on the same two axes and the same words readings, against the same frozen pictures.

## The headline

| Run               | Wall clock        | Pairs judged | Matching |
| ----------------- | ----------------- | ------------ | -------- |
| Before, this base | 1181 s, 19 m 41 s | 134          | 134      |
| After             | 877 s, 14 m 37 s  | 134          | 134      |

304 seconds back, which is 25.7 per cent, and nothing drifted on either run.

**The 23 August figures are not comparable and are kept apart for that reason.**
That breakdown read 30 m 57 s over a run where every surface was reached once per palette, and it predates both the one-visit change and the words reading that now runs beside every picture.
It is quoted here only so that nobody reads today's 19 m 41 s as a regression against it.

| Reading           | Wall clock | Reach           | Press           | Everything else         |
| ----------------- | ---------- | --------------- | --------------- | ----------------------- |
| 23 August 2026    | 30 m 57 s  | 43 %, 12.5 m    | 12 %, 3.6 m     | 45 %, 13.0 m            |
| 24 August, before | 19 m 41 s  | 26.5 %, 302.5 s | 9.5 %, 108.7 s  | 38.7 %, 443.0 s unnamed |
| 24 August, after  | 14 m 37 s  | 26.7 %, 223.0 s | 13.0 %, 108.7 s | 8.0 %, 67.1 s unnamed   |

The three "everything else" figures are not one column: on 23 August and on this morning it was unnamed, and after this change all but 67.1 s of it has a span of its own.

## What the unnamed part was made of

The before run's own line named `reach`, `press`, `switch`, `drawn`, `still` and `words`, and left 38.7 per cent of every capture line unaccounted.
So the same base was instrumented with a span per step, adding nothing and changing nothing, and six surfaces were captured with it.

Per ordinary picture, in seconds:

| Span     | Light | Dark | What it is                                    |
| -------- | ----- | ---- | --------------------------------------------- |
| `reach`  | 4.4   | -    | Seed storage, reload, wait for the app        |
| `switch` | -     | 0.8  | Move the palette and prove the page took it   |
| `drawn`  | 0.3   | 0.3  | Wait for the sentence only this surface draws |
| `titled` | 0.3   | 0.3  | Read the router's own title                   |
| `claim`  | 0.0   | 0.0  | The geometry a surface states about itself    |
| `face`   | 1.5   | 0.9  | Pin the text face                             |
| `frame`  | 0.1   | 0.1  | Size the window                               |
| `scroll` | 0.3   | 0.3  | Put the shutter where the surface asks        |
| `still`  | 0.7   | 0.7  | Wait for the page to stop changing            |
| `shot`   | 0.5   | 0.5  | Select the driven page, take the picture      |
| `words`  | 0.3   | 0.3  | Read what the screen says                     |

**Every one of those but `still` is one browser command or two, and each costs about 0.3 s whatever it asks for.**
`chrome-devtools-axi` is a process of its own talking to a bridge, so the price is paid per command rather than per byte.
The decoding, the comparison and the file writes are not on this list at all: they happen after the browser is done with, in this process, and they are measured separately below.
So the part of a picture that is neither reach nor press was very nearly a count of commands, and the way to make it smaller was to ask fewer things.

## The four changes

**The text face was pinned in five commands and is now pinned in one.**
`src/pinned-face.ts` injected a stylesheet, waited for the faces, read every loose stack, rewrote them and read again, taking a turn with the page each time.
It now does all of that inside one page function, including the wait, and answers with what it found and what it rewrote.
Every check it made it still makes, the second reading included, which is the check that proves the rewrite bit.
1.5 s light and 0.9 s dark became 0.3 s: about 120 s over a run.

**The router's title came back with a reading that had already been taken.**
The wait for the sentence a surface draws reads the page, and the title was then asked for in a command of its own.
The wait now carries the title out of its own last reading and the check is unchanged.
0.3 s per picture, about 40 s over a run.

**Seeding storage loaded the app once for nothing.**
The seed is written into the app's own storage, so the browser has to be on the app first, and every capture already leaves it there.
Loading it again drew the whole app against the storage the previous surface was seeded with, and everything under it was then cleared, seeded and reloaded.
The address is read instead and the load happens only where the browser is somewhere else, which is a failed capture or a browser that moved on its own.
`reach` fell from 4.51 s to 3.33 s on average: about 80 s over a run.

**`diary-loading` waited on a clock that could never run out.**
That surface is the diary's skeleton, whose shimmer is an `Animated.loop` with no end.
react-native-web has no native driver, so the loop falls back to the JavaScript one, which writes the `style` attribute about sixty times a second for ever.
The wait for a still page is a `MutationObserver`, so it saw a change every frame, never went quiet, and paid its whole twenty-second ceiling on both pictures: 1203 changes light and 1201 dark, "never went still" both times.

`chrome.waitUntilStill` now takes what the page is allowed to go on doing.
`diary-loading` is allowed an animation, which counts style-attribute writes separately and waits for everything else to settle, so the wait ends on the condition rather than on the clock and the line says how many frames it let past.
Every other surface is unchanged and is still held to a page that has genuinely stopped.
The pair went from 71.6 s and 55.6 s to 34.7 s and 26.5 s: about 66 s over a run.

Its scores did not move in the direction that would matter: shape 0.999 and 1.000, colour 0.991 and 0.985, against floors of 0.86 and 0.90.
That is the same honest unsteadiness the README already records for the one surface that is genuinely moving.

A fifth change is in the run and is too small to separate: the settle after a step was asked of the browser and is now waited out here, which is about 0.2 s on each of 57 steps.
It is kept because a wait that is only a wait runs out at the same moment either way and a browser command costs a process to ask for.

## What is still slow, and why each one earns it

After the change, in seconds over the whole run:

| Span          | Total  | Why it stays                                                                                                                                                                                                           |
| ------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `reach` 223.0 | 26.7 % | One page load and one readiness wait per surface. The blank-page bounce before it forces a fresh document, and a same-address navigation that the browser treats as a no-op would draw the previous surface's storage. |
| `press` 108.7 | 13.0 % | The steps that reach a screen. Each is the app doing real work.                                                                                                                                                        |
| `still` 99.7  | 11.9 % | 0.7 s a picture, which is a 500 ms quiet window and one command. This is the check that stops a picture being taken part way through a transition.                                                                     |
| `shot` 75.8   | 9.1 %  | Selecting the page this harness drives and then taking it. The selection is documented as preventing a run that photographed a screen it had never driven to.                                                          |
| `switch` 57.1 | 6.8 %  | Moving the palette and proving the page took it, by reading the canvas colour. Two pictures of one palette filed under two names is the failure that check exists for.                                                 |
| `words` 48.4  | 5.8 %  | The reading that catches a sentence swapped for another sentence, which no picture can see. This is the whole of what the previous change bought.                                                                      |
| `scroll` 46.6 | 5.6 %  | 0.3 s a picture, one command.                                                                                                                                                                                          |
| `drawn` 46.0  | 5.5 %  | The wait for the sentence only this surface draws, which is what stops a picture being filed under the wrong name.                                                                                                     |
| `face` 46.0   | 5.5 %  | Now one command a picture. Unpinned, every sans string differs between two machines.                                                                                                                                   |
| `frame` 13.4  | 1.6 %  | Sizing the window.                                                                                                                                                                                                     |
| `claim` 3.0   | 0.4 %  | Nought on every surface that states no geometry, because those cost no command at all.                                                                                                                                 |
| unnamed 67.1  | 8.0 %  | What is left between the spans.                                                                                                                                                                                        |

**`face`, `scroll` and `claim` are three commands that could be one.**
All three run inside the page, one after another, and folding them together would save about 0.6 s a picture, near 80 s over a run.
It is not done here, because it would put the text face, the shutter's scroll position and a surface's geometry claim into one function that no one of them owns, and three unrelated page concerns sharing one call is how a change to any of them stops being reviewable.
It is worth doing the day one of them grows, and it is worth naming now rather than being found again.

**The comparison itself is barely on the list, and that is the finding worth keeping.**
`pnpm shots compare` over the 134 pictures already on disk, which decodes both PNGs of every pair, scores structural similarity over a lightness plane, takes the mean chroma distance, builds the cell grid and the bounding box, compares the words and writes every file including the report, runs in 25.4 s, and that figure carries the command's own start.
It is 0.17 s a pair and under three per cent of the run.
So there was never anything to find in the judging; all of the time is in talking to a browser, and that is where all of it was looked for.

## How it was taken

One machine, one afternoon, nothing else running.

```
pnpm shots compare --capture all --out <dir> --port <p> --face-port <f>
```

Before at the branch point, after at the tip, each timed around the whole command.
The per-span decomposition is a six-surface capture of the same base with a span per step and no behaviour changed:

```
pnpm shots app --surface tasks,garden,diary-loading,notices,task-detail-expanded,garden-count --out <dir>
```

That subset ran 236 s before and 157 s after, a 33 per cent saving against the whole run's 25.7.
It is the larger figure because `diary-loading` is two of its twelve pictures and two of the run's 134, so the subset is weighted towards the surface that gave the most back.
