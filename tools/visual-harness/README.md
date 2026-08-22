# The visual harness

Two commands that photograph, one that judges, and one that refreshes the baseline the judging reads.
The point is to put the app and the prototype side by side as pictures, so that anybody can judge them without a phone in the room, and then to have the repository judge them too.

```
pnpm shots:proto                       # every prototype surface, both palettes
pnpm shots:app                         # every app surface the app has today, both palettes
pnpm shots compare                     # read those pictures back and say how far apart they are
pnpm shots baseline                    # refresh the checked-in prototype pictures
```

The two capture commands write `<out>/<surface>.<theme>.<side>.png` at 412 by 812, into `shots/` at the repository root unless `--out` says otherwise.
`shots/` is not in git.
So `tasks.light.proto.png` and `tasks.light.app.png` are the same surface, the same palette and the same rectangle, and a reviewer compares them by opening two files whose names differ by one word.

`compare` reads those files rather than taking them again, so a reviewer captures once and compares as often as they like.
Nothing is ever scaled: both sides are captured at the same size, and two pictures of different sizes are refused with both sizes named rather than resampled into agreement.

There is a third side, and it is the only one that is not that rectangle.
`--via device` drives a real phone and writes `tasks.light.device-707dp.png`, at the phone's own size and density, one file per screen the handset has.
See "The device route" below.
A phone picture is evidence rather than one half of a pair, so `compare` does not read one: there is no prototype drawn at a phone's own width to lay it over, and scaling one of the two to make there be one is the thing this harness refuses.

## Width is an axis, and the tiers are not decided

The design system draws one width, 412 by 812, and that is the width every picture in the repository is taken at.
The captain's own handset has two screens and neither of them is that one: 707 by 823 unfolded and 369 by 905 folded.
The app is becoming responsive, so a screen will be right at one width and wrong at another, and a comparison that assumed one width would be silent about the case that matters.

So the width travels with the picture.
A picture at the drawn width keeps the plain name it has always had, and a picture at any other width writes the width after an `@`: `tasks@707.light.app.png`.
`compare` discovers the widths from the directory rather than from a list, so a capture at a new width is judged the day it is taken, and a register entry can name a width the way it names a palette.
No tier is written down anywhere in this harness, because the tiers are a design decision that has not been made.

`--frame` is how the app side is asked for another one.
`pnpm shots:app --frame 360,412,707,823x707` writes four sets in one run, resizing between them rather than reloading, and every picture away from the drawn width carries it in its name.
Both figures are taken rather than the width alone, because a panel rotated is a different height too: the captain's unfolded phone is 707 by 823 stood up and 823 by 707 laid down.
The height defaults to the drawn one, so a width on its own is the ordinary case and a rotation states both.
The flag is the browser route only; `--via device` photographs the panels a handset actually has and refuses a frame rather than ignoring one.

Every run prints which widths it judged and says plainly that it says nothing about any other.

**The prototype side has one width and cannot be given another, so a four-width capture wants `--width 412` when it is compared.**
The prototype is a fixed drawing of the reference phone, and the design system's responsive specimens are a different document this harness has no mapping for, so there is nothing to photograph a prototype surface at 707 against.
`compare` therefore reports one missing counterpart per app picture away from 412 and fails the run, which is a true statement rather than a defect: the pictures it was asked to judge are not there.
`pnpm shots compare --out <dir> --width 412` narrows it to the width both sides have and the run judges its 48 pairs and passes.

## The flags

| Flag                              | What it does                                                                                                                   |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `--surface a,b,c`                 | Capture only these. Defaults to every surface the side has.                                                                    |
| `--theme light` or `--theme dark` | Capture one palette. Defaults to both.                                                                                         |
| `--out <dir>`                     | Where the pictures go. Relative paths resolve against the repository root.                                                     |
| `--list`                          | Print the surface names this side accepts, with a line on each.                                                                |
| `--proto-dir <dir>`               | Where the prototype was pulled to. Prototype side only.                                                                        |
| `--frame <w>[x<h>],...`           | Photograph the app at these rectangles as well. `412x812` by default. Web route only.                                          |
| `--port <n>`                      | Override the app's dev server port. 19006 by default. App side only.                                                           |
| `--proto-port <n>`                | Override the prototype server's port. 4321 by default. Prototype and baseline only.                                            |
| `--face-port <n>`                 | Override the pinned face server's port. 4322 by default. Both capture sides.                                                   |
| `--via web` or `--via device`     | Which app route to use. App side only, `web` by default.                                                                       |
| `--serial <id>`                   | Which phone to drive, when `adb` sees more than one. Device route only.                                                        |
| `--width <n,...>`                 | Judge only these widths. Compare only, defaults to every width it finds.                                                       |
| `--capture missing\|all\|app`     | Take pictures before judging: the absent ones, the absent app-side ones, or both sides. Only `all` re-takes one already there. |
| `--baseline <dir>`                | Where the checked-in prototype pictures are. Compare and baseline only.                                                        |

`SURFACES.md` beside this file lists every name and the exact prototype state behind it.

## What the comparison proves, and what it does not

The app side runs on **Expo web**.
Metro bundles the real app, with the real Babel preset and the React Compiler on, and react-native-web draws the app's own components with the app's own design tokens.
So a picture of the app is drawn by the same source a phone would draw, and it is honest about layout, spacing, colour, type, copy and the light and dark palettes.
That is the whole of what this instrument is for, and it is the cheap way to get it.

It proves nothing about any of the following, and a reviewer should not read it as though it does.

- **Native rendering.** A browser is not Android. Text shaping, elevation, ripple and scroll physics are all the browser's, not the phone's.
- **Sign-in.** Native Google sign-in cannot run in a browser at all, so every surface behind the session is reached by seeding a stub Supabase session into device storage rather than by signing in. The `signin` surface itself is captured with no session. The button does draw: it is the app's own component in `apps/app/src/ui/google-button.tsx` rather than the provider's native view, so the picture is short of nothing. Pressing it is what a browser cannot do.
- **Density.** Captures are taken at one device pixel per CSS pixel, not at the phone's three, so they are the right size and not the right sharpness.
- **The date.** The app reads the real clock, and the season it opens on is replayed from the seeded garden, so the Tasks and Diary surfaces say what is true today. The prototype is fixed at Monday 13 April. Two pictures of `tasks` will therefore never carry the same words, and comparing their copy is a mistake. Compare the shape.

For anything in that list, use the device route below.

## What the capture corrects, and why each correction is not a thumb on the scale

Five things about a browser and a prototype are not things about the app or the design, and a comparison that left any of them in would be measuring the harness.
Each is a correction at capture time rather than an exclusion in the register, because an exclusion stops a region being judged and none of these stops anything being judged.
All five are stated here and none is silent.

**The two strips at the edges.**
The design system's frame reserves them: `.screen.tall` in `ds-shared.css` is 812 tall and holds a 34 status bar, 754 of content and a 24 home bar.
A browser reports no safe-area insets at all, so `react-native-safe-area-context` measures zero on all four sides, and an uncorrected web capture drew every screen 34 pixels higher than the drawing with 58 more pixels of content, on every surface at once.

The app's own head now has a floor of the same 34, in `apps/app/src/ui/screen-edges.ts`, so that edge is right in a browser whether the harness says anything or not.
The foot has no floor and must not have one, because what a phone reserves down there is 24dp of gesture pill or 48 of three buttons and neither is a number the app may choose.
`apps/app/src/safe-area.harness.tsx` is what supplies both figures to a browser, through the two safe-area contexts directly, because `SafeAreaProvider` measures the browser and would overwrite anything handed to it.
It states what the design system drew rather than what one phone does: the captain's own handset is on three-button navigation, so its foot is 24 taller again than either of these.

**The phone chrome the prototype draws inside those strips.**
`.statusbar` holds a clock and a signal, wifi and battery glyph; `.homebar` holds a 134 by 5 pill.
That is a drawing of Android rather than of Trellis, the app draws none of it, and since the captain had the app run full screen it never will.
So `STRIP_CHROME` in `src/prototype.ts` empties both strips and keeps them, at their own heights and their own backgrounds, which are layout and are compared as before.
`visibility` and not `display`, so nothing reflows: removing the clock from the flow would collapse the strip and move every row under it, which is the artefact this exists to prevent rather than cause.

**The sans face, which neither side names a file for.**
The design system leaves the text face to the platform: a text step of the type scale declares no family, because it is San Francisco on iOS and Roboto on Android.
That works on a phone and it does not work in a browser on a workstation.
`ds-shared.css` asks for `system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`, and react-native-web fills the app's absence with a stack of its own, and on this machine those two land on two different faces: `system-ui` reaches DejaVu Sans and the app's stack reaches Liberation Sans.

DejaVu is the wider face, so every sans string in every prototype picture was about 15 per cent wider than the same string at the same step in the app's.
Measured 2026-08-14 on four strings across two surfaces: `Where will you grow?` 325 against 275, `In a greenhouse` 167 against 141, `Indoors` 69 against 59, `2 OF 7` 46 against 40.
That moves every glyph edge in every text-bearing picture, which is what structural similarity over a lightness plane is most sensitive to, and it moves whole blocks by changing where a line wraps.
So until it was closed, the shape score could not separate a layout defect from a font substitution on any surface carrying text.

`src/pinned-face.ts` closes it by serving one committed file to both pages and rewriting every sans declaration to point at it.
Both sides load the same file rather than resolve the same name, because resolving a name is the failure being removed.
The face is Roboto, which is what both stacks already reach on a real Android handset, and `assets/fonts/README.md` records where the file came from and why that cut.
The serif is untouched and is the control: it was already one file on both sides, it measured 124 against 125 before, and it does not move.

None of this changes the product.
The app gains no hardcoded family, `ds-shared.css` is the design project's own file and is not this repository's to change, and nothing on a phone reads any of it.

**The text antialiasing, which Chrome picks per page.**
The prototype is a plain document and Chrome gives it LCD subpixel rendering; the app is composited by react-native-web and Chrome gives it greyscale.
So every glyph edge on the two sides carried different colours before either side had drawn anything wrong, and the colour term of the score is a mean over colours.
Measured 2026-08-18: the prototype photographed against itself, same page and same browser, scored colour 0.727 where the only right answer is 1.000.

`CHROME_ARGS` in `src/chrome.ts` starts the browser with `--disable-lcd-text`, through the `CHROME_DEVTOOLS_AXI_CHROME_ARGS` variable `runOnce` already forwards, so both pages are drawn the same way.
Greyscale on both rather than subpixel on both, because greyscale is the one of the two that a phone panel does not have a say in.

**The network, which a phone has and a page served from localhost does not.**
The app asks one host whether anything answers, and on a phone that host is the Supabase address the bundle carries.
A page served by this harness cannot make that request at all: it is another origin, so the browser refuses it before it leaves and `probeHost` in `apps/app/src/probe-host.ts` correctly reports no signal.
The app was right and the picture was wrong, and every capture of the Tasks screen and of the Diary carried "No signal here. This is what I knew on Saturday." across the top of it until 22 August 2026.

`apps/app/src/use-reachability.harness.ts` corrects it by asking a host this page can honestly ask, which is the one that served it.
Nothing states an answer: it is the same request with the same timeout put to the address the app is actually talking to here, so a run whose dev server has gone draws the band, because by then the band is true.
The watch, its retry, the foreground signal and every sentence the answer produces are the app's own, and a surface that names one of the five notice states still gets it from `apps/app/src/notice.harness.ts`.

`docs/visual-comparison-offline-band-2026-08-22.md` is the run that took the band off, entry by entry, and it names the one thing that fix left behind, which is the next item.

**The clock, which the app reads and a fixture garden does not.**
Every fixture pins its season to `HARNESS_TODAY`, 15 April 2027, so that two runs photograph the same garden.
The app read the wall clock for what today is, compared a forecast eight months ahead of it against today, and correctly headed every fixture surface with "I have not been able to check your weather since Thursday. This is what I knew then."
The same shape as the offline band, in the same strip: a true statement about an environment the picture is not supposed to be showing.

`apps/app/src/use-clock.harness.ts` corrects it by answering the fixture's own instant, and only where a surface names a fixture garden.
Nothing states an answer anywhere else: a surface on the seeded season keeps the real clock, the real foreground signal and the real day turn, so a genuinely stale forecast still draws the band because by then the band is true.
The two halves are held apart by `apps/app/src/garden/harness-garden-asked.ts`, which is the one place that says which fixture was asked for and is read by all three stand-ins that need to agree about it.
`notice-stale` is the control: it asks for the band by name and stands on no fixture, so it still draws it.

`docs/visual-comparison-fixture-clock-2026-08-23.md` is that run, with the three register entries it moves read before and after.

**The checked-in baseline is part of this setting rather than beside it.**
`compare --capture app` takes the app pictures that are absent and reads the prototype side out of `baseline/`, so a flag that changes how text is drawn has to be applied to both or it makes the score worse.
Measured the same day: with the flag on the app side alone, `garden.light` scored colour 0.922 over chrome that is identical on both sides, where the matched pair scores 1.000.
So `pnpm shots baseline` was re-run in the same change, and any later change to how the browser draws has to do the same.

Neither correction is a way of passing.
The chrome one was measured over six pairs before it was made: it moves a shape score by about 0.009 and one point of drifted cells, which is nothing against a floor of 0.86.
What it buys is the report.
Before it, the drifted box read `rows 8 to 756 across the full width` on every pair in the run, because the clock and the pill drift on every surface and drag the box out to the whole screen; after it, the box lands on the difference.

## What the score is

Two numbers a pair, and they answer two different questions.

**Shape** is structural similarity, the Wang, Bovik, Sheikh and Simoncelli measure of 2004, computed over an Oklab lightness plane.
An 11 by 11 Gaussian window of sigma 1.5 slides over both pictures and asks, at every pixel, whether the neighbourhood around it has the same local mean, the same local contrast and the same local structure.
Two departures from the reference implementation are deliberate and are the two worth knowing.
There is no downsampling first, because the pictures are already at the phone's own scale and the drift being hunted is measured in single density-independent pixels.
Edges are mirrored rather than dropped, because the tab bar sits on the bottom edge and a measure that never scored it would be blind to the one component every screen carries.

**Colour** is the mean Oklab chroma distance, ramped against a limit the design system sets rather than one anybody chose.
`CHROMA_LIMIT` is the smallest chroma distance between two statuses of the same tone in either palette: on token version 3.3.0 that is `status.due.surface` against `status.late.surface` in light, at 0.0158.
Those two colours differ in lightness by 0.0018, so structural similarity over lightness cannot tell them apart at all, and a screen drawing a late job as a due one would score a perfect shape.
That is the whole reason there is a second number.

Colour is measured only over the pixels where the shape already agrees.
Asked of the whole picture it moves with the content and answers nothing the shape did not already answer, and an early version that ramped every pixel independently read one row of moved words as a colour changed outright, because this product's cream ground carries more chroma than the limit itself.
Where less than a tenth of a picture agrees structurally there is nothing left to ask a colour question of, and the colour is reported as not measurable rather than as a number.

A pair matches when the shape clears 0.86 and the colour clears 0.90, or when no colour could be measured and the shape clears its floor.
Both figures are measurements, and `docs/visual-comparison-2026-08-14.md` is the run they were read off: 132 pairs of genuinely different screens of one product and 24 pairs that are one screen drawn twice with different content.
Do not move either one to make a run pass.

Where the difference is comes from a third figure.
The picture is divided into 4 by 4 cells, which is the smallest distance the design system can move anything by, and a cell scoring under 0.75 is called part of the difference.
The report prints the share of cells that drifted and the box that holds them, and the contact sheet paints them.

## What the score is blind to

Naming these is part of the instrument.
A measure whose limits are not written down gets read as a guarantee.

- **A large flat area repainted another flat colour.** Structural similarity scores a flat region against a flat region on its luminance term alone, and that term is forgiving by design. A fifth of the screen repainted one solid colour a different solid colour still clears the shape floor, where the same area given a texture does not. `src/measure.test.ts` holds that case so it stays written down.
- **A small local defect.** One clipped word, one control 4dp out of place, one wrong icon. It moves neither mean far enough to fail the picture. The cell grid and the contact sheet are what surface those, and they are for a person to read rather than for the verdict to decide.
- **Anything at a width nobody captured.** The comparison judges the pictures in front of it. Today that is one width, and the run says so every time.
- **The phone.** Everything in the list above about the browser: native text shaping, elevation, ripple, scroll physics, insets, and density. Also the navigation bar. The design system draws a 24dp gesture pill and the captain's phone is on three-button navigation, which reserves 48dp, so the foot of every real screen is 24dp taller than the drawing and nothing in a browser capture shows that.
- **Two screens that are both nearly empty.** The measure's weakest case, and the one that set the floor. The app's sign-in card against its own Account screen scores 0.855, which is two genuinely different screens scoring almost a pass.

## The register of divergences

Some differences are there on purpose, and a comparison that flagged those every run would be ignored inside a week.
`src/divergences.ts` is where they are declared and `src/register.ts` is the rules they obey.

An entry names the surface, the palette when the difference is only true of one, the width when it is only true of one, the region the difference sits in, one sentence of plain English, and an authority.
The authority is either the pull request on this repository that made the decision, or the captain's own word with the date it was given.

**A region is the shape to write, and a band is usually the region.**
A screen is a column of rows, so what a different day or a different garden changes runs from one edge to the other and stops at a seam a reader can point at: the strip the phone reserves at the head, the tab bar at the foot, the title both sides draw the same words in.
`band` in `src/region.ts` is that shape, and each seam is measured off both pictures and written into a named constant beside the entry that uses it.
A screen excused its copy is still a screen whose chrome, whose geometry and whose colours can be looked at.

**A band that stops at the edge of the picture has only one seam, and the one it is missing is the one that costs.**
`onboarding-plants` ran from the foot of its title to the foot of the frame until 2026-08-19, which left the pair judged on a sixth of itself and printing shape 1.000 over the chrome every onboarding screen draws.
Both ends are measured now, and the strip the phone reserves at the foot is the seam a screen with no tab bar has down there: `HOME_BAR_STRIP` in `src/device.ts`, the head strip's opposite number.
`docs/visual-comparison-plant-list-seam-2026-08-19.md` is that run.

**The foot strip is a seam only where both sides leave it clear, and that has to be read off the pictures.**
The two bands the plant list run named were measured the same day.
`onboarding-shortlist` has the same foot the plant list has, because the onboarding frame pays the strip whether or not the screen pins a control in it, so it is seamed and the share judged went from 17 to 20 per cent.
`season-sheet` does not: a sheet is drawn over the home bar, so those rows are inside the sheet's own body on both sides and the drawing files a job row across them.
Its band keeps the frame edge, and so do the two task detail bands, where the drawing's home bar clips the last answer and the app's scrolls under it.
`src/divergences.test.ts` names all three and fails on a fourth.
`docs/visual-comparison-shortlist-and-sheet-seams-2026-08-19.md` is that run.

**A whole-picture entry means nothing on that surface is judged at all**, which is only ever right where nothing on the other side carries the authority to judge against.
Seven surfaces were excused whole until 2026-08-14, and three of the defects in `data/trellis-visual-difference-inventory/report.md` were found only because a person opened those pictures by hand.
Two entries are whole-picture today and `src/divergences.test.ts` names both, so a third fails the build.
`signin`'s counterpart is a photograph of the old repository screen rather than a drawing of this one.
`garden-purpose` is judged against the prototype's onboarding step 5, and `garden-plot.html` draws this screen as a card that takes three of that screen's sentences away and its progress bar with them, so the two are not meant to match anywhere.
Each ends the day the prototype gains a picture of the screen the app actually draws.
`docs/visual-comparison-register-regions-2026-08-14.md` is what naming the regions measured: what each of the seven previously excused surfaces scores once it is judged, and the defects that were behind them.

Three rules, and all three are enforced rather than written down twice.

**An entry with no authority is not an entry.**
A run whose register carries an unreadable authority fails, and so does one naming a surface the comparison cannot judge or a region outside the picture.

**Every exclusion applied is printed**, with the share of the picture it took out and the authority behind it, on every run.
An entry that excuses a whole picture is a heavy thing to write and the run says so in its own count.

**An entry that no longer matches anything is itself a failure.**
Once the region an entry excuses agrees between the two sides, the entry is stale, and a stale exemption is worse than none because it goes on masking whatever lands in the same place next.
A run with a stale entry exits 1 even when every pair matched.

Do not add an entry to make a comparison pass.
If a pair fails and no authority can be found for it, that is a finding for the captain rather than an entry for this file.

## What a run prints

One line a pair, worst first, then what the register excused, then the counts.

```
garden-space.light    412  shape 0.698  colour 0.508  cells  57%  judged 100%  drifted   rows 40 to 728 across the full width
onboarding-found.light  412  shape 0.883  colour 0.987  cells  15%  judged 100%  matches   rows 36 to 520 across the full width

48 pairs judged, 41 of them matching.
4 pairs the register excused whole.
44 surfaces photographed with no counterpart to judge them against.
Judged at 1 width: 412. Nothing here says anything about any other width.
```

The last of the four figures is how much of the picture the register left to be judged, and it is on the line rather than only in the account of the exclusions below it.
A shape of 0.883 over a sixth of a screen and one over the whole of a screen are not the same claim, and a reader comparing two lines has to be able to see which they are reading.

The counts are printed on every run whether or not anything failed, because a green run that never said how much it looked at reads as "everything was checked".
That is the failure this instrument exists to end rather than to repeat.

The surfaces with no counterpart are not a shortfall to be worked off.
Each one is a screen one of the two products has and the other does not, and the reason is `SURFACES.md`'s own.
The list is machine-checked against both surface tables, so a surface that gains a counterpart later cannot go on being silently skipped: `src/coverage.test.ts` fails on any surface that is in neither a pair nor the list.

## What a run writes

Into the output directory, beside the pictures.

**A contact sheet for every pair that drifted**, as `<surface>.<theme>.compare.png`.
Prototype, app and difference, in that order, at the phone's own size, each labelled inside the picture so the sheet reads on its own as well as from the report.
The difference panel is the app's own picture drained of colour with the disagreement painted over it in red, because painting the difference alone answers "how much" and never "of what", and a reviewer needs to see which card moved.
A region the register excused is washed and hatched in blue rather than blanked, so a reader can see both that it was not judged and what was in it.

**`index.html`**, which is the page to open.
Every pair worst first with its two scores, its verdict and where the difference is, then what the register excused and on whose authority, then every surface photographed and never judged, then the sheets themselves.
It needs no server: open the file.

## Running it in continuous integration

`.github/workflows/visual-comparison.yml`, which is its own workflow rather than a step in `ci.yml`.

It is its own file because `ci.yml` is deliberately a workflow that needs no service and no credential, and this one starts a dev server and a browser.

**It reports and it does not gate, and that is a decision about the state of the product rather than about the measure.**
Every pair drifts today, so a job that failed on drift would be red on every pull request in this repository, and a check nobody can turn green blocks work that has nothing to do with it.
So the whole report is written either way, every pair is scored, every contact sheet is drawn, the counts and the exclusions are printed, and the artefact is uploaded.
The exit code is the only thing that changes, and the run's last line says which it did in as many words.

**Turning it back into a gate is one word.**
`--gate` on `pnpm shots compare`, which the workflow leaves off with a comment saying where to add it.
That is meant to happen rather than being a way out: the moment a surface is brought up to its drawing, gating is what stops it drifting away again.
Doing it per surface would need the register to carry a fourth kind of entry, which is a design this branch deliberately does not invent ahead of a reason.
Issue #98 is where both halves of that are tracked, because a note in a file is not the same as a ticket somebody is going to be handed.

**A run that could not do its job fails whether or not it is gating.**
Four things count as that, and none of them is a finding about the app: a register entry that cannot be read, one whose region the two sides now agree about, a pair whose picture is missing, and a pair one of whose pictures is one flat colour.
Each is the instrument being broken or the work having silently skipped, and a run that reported one while exiting 0 would be a check that passes by not having run.

The last of the four was added on 18 August 2026, after a prototype picture of a state the prototype no longer has was scored eight times without anybody noticing.
A picture that is present and empty is the same failure as a missing one wearing a file name, and every check the harness had asked whether a file was there rather than whether anything was in it.
The test is that a capture carries more than one colour, which is deliberately the whole of it: a page that rendered no screen produces one flat colour, and anything finer would be this instrument judging how good a capture is rather than saying whether one happened.

**The prototype side is a checked-in baseline and the app side is captured in the run.**
That is not a convenience.
The prototype is four files in a Claude Design project, it is not in this repository, and only the firstmate can pull it, so no workflow can capture that side with or without network access.
The app is this repository's own code, so capturing it is the whole point: a comparison against a stale app picture would prove nothing about the commit being tested.

`pnpm shots baseline` refreshes the checked-in copy from a fresh pull, and only a machine holding the prototype can run it.
It photographs the counterpart surfaces and no others, because those are the ones a comparison reads.

The workflow captures the app side with `--capture app`, which takes the app pictures that are absent and never reaches for the prototype, because the prototype is not there to reach for.
It does not skip when something is missing: a missing picture is a pair with the outcome `missing`, it is counted, and it fails the run whether or not the run is gating.
A job that passed because it quietly captured nothing would be worse than no job at all.

## The device route

`--via device` drives the captain's own phone over Wi-Fi and photographs it with `adb exec-out screencap -p`.
It is the real thing: the real renderer, the real fonts, the real insets, the real density, and every width the handset actually has.

**It has a keyboard now.**
Until 14 August 2026 it was a camera and nothing else.
It photographed whatever was already on the phone and took the surface name on trust, so it took one `--surface` and one `--theme`, a person had to walk the phone to the screen first, and its one real failure mode was a picture of the wrong screen filed under the right name.
It now walks the phone itself, checks it arrived, and refuses to open the shutter until it has.

```
pnpm shots:app --via device                      # every surface a phone can be driven to, both palettes
pnpm shots:app --via device --surface garden     # or just one
```

`--serial <id>` names the handset when `adb` can see more than one.
Without it a single attached phone is used and two are refused by name.

### It photographs the installed build, never the working tree

This is the first thing to know about the route and it used to say the opposite.
The pictures are of whatever APK is on the handset at the moment the shutter opens.
Nothing here bundles, serves or uploads anything, and a change in the checkout reaches the pictures only once a build carrying it is installed.

**`pnpm app:start` does nothing for this route unless the phone carries a `development` build.**
The README said to run it first until 18 August 2026, and on the captain's own handset that line was inert: the installed package was the `preview` profile, which is `developmentClient: false`, so it carries `expo-updates`, has no dev launcher, loads its own embedded bundle and never asks Metro for anything.
Measured on 17 August 2026, the dev server was started and the deep link sent, and Metro logged no bundle request at all while the app came up and drew perfectly from its own bundle.
It cost the first twenty minutes of that run.

**To photograph a commit, install the build EAS made from it.**
`pnpm eas build:list --platform android` names each build with the commit it came from, and the artefact installs over the one already on the phone with `adb install -r <file>`: same package and same signing certificate, so Android upgrades it rather than refusing it and no gardener data is cleared.
An update cannot stand in for that where the native fingerprint moved, because a fingerprint change makes the next artefact a build rather than an update and an older binary can never receive it.
Only a phone carrying a `development` profile build attaches to `pnpm app:start`, and that is the one case where the pictures are of the working tree.

The counterpart is worth stating plainly: a browser picture proves the source draws, and a phone picture proves the installed app draws.
They are different claims, and reading a phone picture as evidence about the checkout is the mistake this section exists to prevent.

### What drives it

[Maestro](https://maestro.dev) 2.8, one generated flow per picture, written beside the pictures as `<surface>.<theme>.<side>.flow.yaml` so a run can be read afterwards and a step re-run by hand.

The alternatives were compared before anything was built.
Expo documents Maestro as the way to run end-to-end tests on EAS Workflows, [React Native](https://reactnative.dev) names it too, and this repository already drives a flow with it from `apps/app/.eas/workflows/e2e-test-android.yml`, so it is the tool this project has already chosen rather than a new dependency.
[Detox](https://wix.github.io/Detox/) needs its own test framework linked into the build, which would mean photographing an APK that is not the one a gardener installs.
[Appium](https://appium.io) needs a server and a UiAutomator2 driver this machine does not have.
Neither Expo nor React Native ships a driver of its own, so there was no built-in option to prefer over all three.
Maestro needs nothing on the phone beyond developer mode, drives the build that is already installed, and reads the same accessibility tree the browser route reads through the DOM, so a step written once means the same thing on both routes.

### It photographs both screens

The captain's handset is a fold with two panels, and neither of them is the 412 by 812dp the design system draws.
The inner panel is 707dp wide and the cover is 369dp.
Since the captain decided the app becomes responsive across widths, both are photographed on every run, and the side label carries the width so they cannot overwrite each other:

```
tasks.light.device-707dp.png     # the inner panel
tasks.light.device-369dp.png     # the cover panel
tasks.light.app.png              # the browser route, 412dp
```

A screen is reached by asking Android to hold a folded state, through `cmd device_state`, and the run gives the hinge back afterwards whether it finished or failed.
States are tried in the order the phone lists them and the run stops as soon as every panel has been claimed, which is what keeps it out of the concurrent states that cancel themselves the moment another app comes to the front.
A panel no state reached is named in the output and left out, rather than the other one being photographed twice under its name.

**A logical display id is not a screen.**
The window manager always calls the panel in use display 0 and the other display 1, and which physical panel that is swaps when the phone folds.
So a screen is identified here by the `uniqueId` out of `dumpsys display`, `screencap -d` is given that, and nothing in this route trusts the number.

### Density, decided rather than defaulted

**A phone capture is never resampled.**
It is written at the phone's own pixels and the run records the unit in `device-frames.json` beside the pictures: the serial, the model, the physical id of the panel, the measured pixels of the PNG, the density, the width in dp, and the size the design system draws for.

The tempting alternative was to scale each capture to 412 by 812 so it lies on top of a browser picture.
Two things are wrong with it.
Resampling destroys the exact evidence this route exists to collect, which is what the real renderer did with real fonts at real density, and a downscaled 1856-pixel panel proves nothing about text shaping any more.
It would also not work: 707dp and 369dp are not 412dp, so the layout inside is genuinely a different layout and no amount of scaling makes the two pictures overlay.
A reviewer comparing a phone picture with a browser picture is comparing two widths on purpose, and the manifest is what tells them which.

### It checks it arrived, and it checks what is in front

Two gates stand between the phone and a file, and neither can be turned off.

**The arrival check**, which is the same claim the browser route makes and read off the only part of a phone that states it.
A browser run reads `document.title`; a phone has no document and every screen in this app draws with `headerShown: false`, so there is nothing to read.
The four destinations are read instead: the current one is the only thing in the app that sets `accessibilityState`'s `selected`.
So a surface that is a destination has to show its own destination selected, and a surface pushed over one has to show whatever its panel truthfully draws.
On top of it the run waits for the sentence only that surface draws, out of the same `drawnWhen` the browser route waits on.
A picture filed under the wrong name is worse than no picture, so a flow that cannot prove where it is fails and photographs nothing.

**What a pushed screen can truthfully claim depends on the panel, and that is the whole of it.**
Below `layout.bandMediumFrom` the destinations stand at the foot as a bar, `navigation.tsx` takes the bar away behind a pushed screen, and nothing is current.
From that width they stand on the leading edge as a rail, the same file deliberately keeps the rail up, and the destination the gardener came from is still marked.
So the check asks the question the panel poses: no destination current under the threshold, and the named destination current at or above it, which is the stronger of the two claims because a screen pushed from the wrong tab still fails.
The threshold is read off `layout.bandMediumFrom` rather than written here, so moving it in the design system moves this route with it.

It was the flat claim until 18 August 2026, and on the captain's 707dp panel that made eight of the eighteen pictures unobtainable: `account`, `place`, `place-source` and `garden-purpose` in both palettes, each reached correctly and then refused, at ninety seconds to five minutes an attempt.
Every surface it bit is one the responsive work changed, and no browser run could have found it, because the browser route photographs at 412dp where no rail is drawn.

**A step scrolls to its own control when the control cannot be seen.**
The browser presses through the developer tools, which bring an element into view before the click, so a step naming a control below the fold has always worked there and did not work on a phone.
The purpose row at the foot of a space is the case: on the captain's handset it is below the fold on both panels, and the unfolded panel is 823dp tall, which is 82dp shorter than the folded one and 11dp shorter than the 812dp every design card is drawn at.
Unfolding a phone reads as more room and vertically it is less, so a flow that assumes a row is on screen is assuming a height no panel of that handset has.
The scroll is guarded on the control being off screen entirely, because Maestro brings a partly visible element fully into view and that would move a screen the shutter is about to take.

**The foreground check**, which is about somebody's privacy and not about correctness.
A blind full-screen capture takes a picture of whatever is open, and when this phone was first measured for this route that was WhatsApp.
So `dumpsys window` is read immediately before every shutter, and the capture happens only where the app is the focused window on the panel being photographed.
It is part of the harness rather than a habit, it runs per picture rather than once per run, and it is the same reading that decides which panel to photograph.

The phone's own lock screen is where the route stops.
A locked handset is named and the run ends asking for it to be unlocked by hand and left unlocked, because unlocking somebody else's phone is not a step a harness gets to take.
A screen that has merely dozed is woken, since a dozing panel reports itself inactive and photographs black.

### The palette is set by command

The run drives the app's own theme row on the Account screen rather than asking a person, because `resolveScheme` ignores the phone's appearance setting once a gardener has chosen Light or Dark, so setting the palette anywhere else would not be believed.

One thing about the palette cannot be commanded at all, and it is worth knowing before reading a picture.
Theme in this app is a measured condition: bright enough ambient light forces the light palette whatever the row says, because the dark one is unreadable outdoors and the app enforces it.
A dark capture taken on a sunlit desk is therefore the app behaving correctly, and the picture is of the light palette.
Capture in ordinary indoor light.

### Which surfaces it can reach

13 of the app's surfaces, and 35 refused with a reason each.
`--list --via device` prints the refusals, and `SURFACES.md` beside this file carries the whole table.

Nearly every refusal is one fact.
A browser run reaches a stand-in by writing a mark into `localStorage` from outside the app, before the bundle loads, which is how it photographs onboarding, sign-in, a fixture garden, a loading state or a failure state.
A phone has that store too, because the app installs one for itself under the harness flag, but it lives inside the app's own process and nothing this route can run has anywhere to write a mark.
Every one of them therefore reads as absent and the stand-in delegates to the real module, which is the right answer to a question nobody asked.
Those surfaces are not reachable on a phone until a mark can arrive from outside, such as through an intent extra on the launch, and that is a change to the app rather than to this harness.

Two refusals are not that.
Signing out to photograph the signed-out screens would sign the captain out of their own garden, and `diary-filed` is reached by answering a real job, which would file a real entry in a real diary.
Both are refused because the cost is the captain's and not the harness's to spend.

### A quiet garden is a named skip, not the end of the run

Three surfaces are recognised by the day's job card, and a garden with nothing to do draws none.
That is a true statement about the garden rather than a fault in the instrument, so the run names each picture it could not take, says what the phone never drew, counts them at the end and carries on.

```
tasks.light.device-369dp  skipped: nothing on the phone drew "Not today"
...
6 of the pictures were not taken, because the garden on this phone is not drawing them today.
```

The exit code stays non-zero for the two cases that really are the instrument failing: a picture that could not be written, and a flow that arrived somewhere else.
The second is what the chrome check catches, and it names a destination rather than anything a garden decides, which is what lets the two be told apart.
`notDrawnToday` in `src/app-device.ts` is that rule.

Until 18 August 2026 the first such refusal ended the whole run.
`tasks` is first in the catalogue, so on the captain's own quiet garden the no-flags command, which is the one this README documents, exited at the first surface and photographed none of the other seventeen.

A garden is asked once per surface and not once per palette, because whether the day has a job on it is a fact about the season rather than about the light.

### When it refuses, Maestro has the evidence

A run that cannot prove where it is photographs nothing, which leaves the question of what was actually on the screen.
Maestro answers it: every failed flow writes the accessibility tree and a screenshot of the step it stopped on into `~/.maestro/tests/<timestamp>/<flow>/`.
Read the tree rather than the screenshot when the question is why a selector missed, because the tree is what the selector was matched against.
The flow itself is beside the pictures as `<surface>.<theme>.<side>.flow.yaml`, so a step can be re-run by hand with `maestro test <file>`.

### What the first run found

Three things, all of them the instrument working rather than failing, and the last two are the app rather than the harness.

**Two of the three checks in a press had to be measured to be got right.**
Maestro compares text without case and folds an element and its own label into one match, so the uniqueness guard sees one control rather than two.
Neither is written down anywhere, so the flows state both intentions outright rather than leaning on a default.
The press itself was wrong until a phone ran it: a conditional block guarded only on "the narrower reading is gone" fires _after_ a narrower block has already pressed, because a press is exactly what makes a control go.

**The Garden tab draws almost nothing on the 707dp panel.**
On the cover screen at 369dp the same garden drew the plot, the plant, the list of what each plant needs and the purpose row; unfolded, the tab drew its heading, its one-line summary and the add-space card, and none of the rest.
That is the responsive work the captain has asked for rather than a defect this route introduced, and it is exactly the kind of thing no browser picture at one width could have shown.

**One surface needs a garden that is asking for something.**
`tasks` is recognised by a job card, and a quiet day draws none.
It is skipped by name on such a day rather than photographed empty.
`task-detail` and `task-detail-expanded` were the other two until 19 August 2026 and are refused on this route now: both are reached by pressing the day's card by name, the name is the job's own words, and the browser route stands them on a fixture garden so that those words are this repository's rather than the calendar's.
`SURFACES.md` states the trade.

### What it proves that the browser route does not

- **Native rendering.** Text shaping, elevation, ripple, scroll physics and the real safe-area insets, all from Android rather than from a browser.
- **The real density.** Three device pixels per dp rather than one, so the picture is sharp in the way the phone is.
- **The bundled display face.** Source Serif 4 as the phone loads it, rather than whatever the browser resolves.
- **More than one width.** 707dp and 369dp beside the browser's 412dp, which is the whole of what a responsive layout has to be judged on.
- **That the build works.** A browser picture proves the source draws; a phone picture proves the installed app draws.

## What has to be in place

**The prototype, pulled to disk.**
Four files in one directory: `Trellis App.dc.html`, `support.js`, `ds-shared.css` and `trellis-app.css`.
They all live in one Claude Design project and are fetched with the DesignSync read methods.
The harness checks all four before it starts and names the missing ones, because a missing stylesheet does not stop the prototype rendering: it renders as unstyled markup, which looks like an answer and is not one.
The default directory is the one it is pulled to on this machine; `--proto-dir` points it anywhere else.

**`adb` and Maestro, for the device route only.**
`adb` is the Android platform tools, and Maestro is what drives the phone.
Both are installed on this machine, at `~/platform-tools/adb` and `~/.maestro/bin/maestro`.
On this machine `adb` only stays up when its server is started detached, which the harness does for you; `adb devices` should then list the phone.
The phone has to be awake, unlocked, on this network, have authorised this machine, and have the app installed.

**Network, for the prototype side only.**
The prototype loads React and Babel from a public CDN and compiles itself in the browser.

**`chrome-devtools-axi`**, which is already installed globally.
The harness runs it under its own named browser session, so it never touches a browser somebody is driving by hand.
The name carries a digest of the checkout, so two worktrees capturing at the same time get a browser each.
Sharing one would mean the second run navigating the first one's page, and what comes back then is a white rectangle or a picture of the wrong surface rather than an error.
Give the second run `--port` as well, because the dev server ports are the other thing two runs share.

**One checkout at a time on the app port.**
A dev server that is already answering is reused, and the harness first asks it which checkout it is serving.
A neighbouring worktree's server is refused by name rather than photographed, since the two serve the same app under the same address and nothing else would tell them apart.
Pass `--port` when two checkouts need to run at once.

That refusal is the polite half of sharing a port, and the other half is not polite.
A neighbouring session that frees the port by pattern, which is the ordinary way to clear a server somebody left behind, ends your run wherever it had got to: on 2026-08-12 two loaded runs died that way, part way through a capture, with nothing in the output to say who did it.
A run killed like that also leaves its own dev server behind, because the harness never reaches the line that stops it.
So give a run its own port whenever another session in the pool might be capturing, rather than finding out afterwards.

## What proves the app is ready

A surface with steps is reached by pressing them, so the harness has to know the app is where those presses start from before it presses anything.
That gate is `src/ready.ts`, and it is a pure module with its own test because getting it wrong is not a fast failure.
A signal the surface can never satisfy makes the run wait its whole ten-minute deadline out and then blame whatever the message names.

The signed-out half is one sentence, because the sign-in screen sits outside any navigator and the document title there is still the app's own name.

The signed-in half is the router.
React Navigation writes the innermost focused route's name into the document title on the web, so `Tasks` in the title is the app itself saying the tab shell is mounted and home is on top.
That is the only signal on every signed-in surface whatever the day holds, that names which destination is on top rather than only that one of them is, and that cannot be written until the session is read, the season is loaded, the units are ready, the bundled face is registered and the navigator has mounted.

Three candidates were rejected on the way to it, and each one is a defect that shipped.

The tab bar's own labels were the gate until 11 August 2026.
`Tasks` is drawn by the tab bar on every signed-in screen, so the gate passed on whatever screen happened to be up and the steps were then pressed against it.

`Not today` replaced them and lasted until 16 August 2026.
It is a deferral control on a task card, so it is drawn only on a day that has a job in it.
`garden-crowded` opens on a garden whose season is deliberately empty, so that sentence never came, the run spent its whole deadline on it and then reported a bundling failure it was not.
It also had the tab labels' weakness, because the Garden screen embeds the day's own card.

Any other sentence off the day is the same defect again: it makes a gate on the app being up depend on what a fixture's season happens to hold.

A test identifier put in the app for the purpose would have worked and was not needed.
The router already publishes the answer, this harness already trusts it for the arrival check after the steps, and a marker the product does not otherwise need is a second claim about where the gardener is.

A surface with no steps is already the one the harness asked for, so it waits on the same `drawnWhen` the shutter checks.

## The two deadlines, and why they differ by a factor of twenty

The gate above and the shutter's own wait afterwards are both the same loop, and they are given ten minutes and half a minute.

The gate pays for a cold web bundle, which measured over eight minutes on a loaded machine, so its ceiling is set well clear of a slow machine and names a real failure rather than pacing anything.

The wait after the steps pays for nothing.
By the time it runs the bundle is built, the app has painted, the gate has passed and every step has been pressed onto a page that had already stopped moving, so a sentence that is not there within half a minute is not coming.
It used to share the ten minutes, and on 19 August 2026 that cost a whole run: `diary-filed` waited here for a diary entry the seeded season was never going to file, held the run for its full ten minutes, and then reported a timeout that read like a bundling failure.
A press is bounded at fifteen seconds already, so this was the one wait in a capture that could go silent for that long.
The words are a fixture's now and cannot move again, but the class can, so the deadline that ends it is the instrument's rather than one surface's.

## What proves the picture is of the change

Everything above is words: the sentence a surface draws, and the screen the router says is on top.
Words cannot tell a band with a boundary and a mark from a coloured rectangle with neither, because both draw the same sentence.

So a surface whose whole subject is a geometry states one figure the stylesheet has to produce, and `src/proof.ts` reads it off the page between the title check and the shutter.
The five `notice-*` surfaces are the whole of it today: the three bands claim `1px 1px 8px 12px` and the two ruled cards claim `1px 4px 12px 16px`, each read off the innermost box that carries a boundary and holds that surface's own sentence.

It is a staleness guard rather than a measurement.
What a picture is judged on is measured off the picture.
This only refuses a capture taken against a bundle that is not the one the branch is about, which is a real failure here: Metro caches, and the figure asked for is one no palette and no hue changes, so a run that answers something else is drawing another stylesheet.

Every other surface is judged against its counterpart picture, which is a stronger claim than any one figure, and none of them states one.

## Where a run says its time went

Every picture prints one line, whether it was taken or the capture failed on the way to it.

```
garden-allotment-quiets.light  21.8s  reach 6.4s (1 look) · press Garden 2.4s (1 look) ·
  press Allotment 2.5s (1 look) · press 11 containers are fine 2.4s (1 look) ·
  drawn 0.5s (1 look) · still 0.9s (0 changes)
```

Read it left to right.
`reach` is seeding storage and reloading until the app is ready, which the section above defines.
Each `press` is one step, and it says how many times the page had to be looked at and how many presses the page retired underneath it.
`drawn` is the wait for the words only this surface draws.
`still` is the wait for the page to stop changing before the shutter.

A count above one on any of those is the number worth reading.
A press costing several looks means the page was still arriving; a press with stale presses on it means the page committed between the reference being taken and the press landing.
Both are the shape of a failure two steps into the app, and the line is how you see it before it becomes one.

## The browser can only write into the temporary directory

`chrome-devtools-axi` takes the picture from a sandboxed process, and that sandbox reaches the system temporary directory and nowhere else.
Asked for any other path it prints the path, exits reporting success and writes nothing at all.
So the harness takes every picture in there and copies it out afterwards, from its own process, which nothing sandboxes.

`--out` therefore means what it says and takes any directory on the disk, and so does the `shots/` it defaults to.
Nothing else in the repository needs to know this, and nobody should reach for the temporary directory by hand to work around it.

## Two things this cost

**The app declares a web platform now.**
`platforms` in `apps/app/app.config.ts` gained `web`, and `react-dom` and `react-native-web` are devDependencies of the workspace root.
Nothing is built or shipped for the web; the target exists so that `expo start --web` serves a page instead of a manifest.

Both changes move this app's EAS fingerprint, so the first merge after this landed builds a new APK rather than publishing an update to the old one.
That is the EAS workflow behaving as designed rather than a break, and it costs one build.

**The capture commands still do not belong in `ci.yml`.**
This harness starts servers and a browser, and `.github/workflows/ci.yml` is deliberately a workflow that needs no service and no credential.
The comparison runs in its own workflow instead; see above.

## How it is put together

| File                   | What is in it                                                                           |
| ---------------------- | --------------------------------------------------------------------------------------- |
| `src/cli.ts`           | The four commands and their flags.                                                      |
| `src/surfaces.ts`      | The catalogue: every surface and the state that reaches it. Every side reads it.        |
| `src/device.ts`        | The drawn frame, the three side labels, and the file-naming rule.                       |
| `src/controls.ts`      | Which control a step names, out of what a page is offering.                             |
| `src/trace.ts`         | Where a capture spent its time, and how that line is written.                           |
| `src/chrome.ts`        | The browser, as everything this harness asks of it.                                     |
| `src/ready.ts`         | What proves the app is where a surface's steps start, and how a wait recognises it.     |
| `src/server.ts`        | A static server for the prototype, and the port check that stops a second one starting. |
| `src/prototype.ts`     | Serving the prototype and driving its state machine.                                    |
| `src/app-web.ts`       | The Expo web server, the stub session, and driving the tab bar.                         |
| `src/app-device.ts`    | The device route: which screen, which flow, and the shutter.                            |
| `src/adb.ts`           | The phone itself: its screens, its folded states, what is in front, and the capture.    |
| `src/flow.ts`          | The Maestro flow a surface becomes, and every surface a phone cannot be driven to.      |
| `src/maestro.ts`       | Maestro, as the two things this harness asks of it.                                     |
| `src/screens.ts`       | Which screens a run photographs, and how a fold is opened onto each of them.            |
| `src/raster.ts`        | Reading and writing a PNG, and a canvas to draw one on.                                 |
| `src/oklab.ts`         | sRGB into the perceptual space both scores are measured in.                             |
| `src/ssim.ts`          | Structural similarity, as the sliding window and nothing else.                          |
| `src/thresholds.ts`    | Every figure the verdict turns on, each with the evidence it was read off.              |
| `src/measure.ts`       | Two pictures into two scores, a cell grid and a bounding box.                           |
| `src/region.ts`        | A rectangle, the cell size, and how a box is described in words.                        |
| `src/coverage.ts`      | Which surfaces pair, and which are photographed and never judged.                       |
| `src/register.ts`      | What a divergence entry is and what makes one unsound.                                  |
| `src/divergences.ts`   | The entries themselves.                                                                 |
| `src/compare.ts`       | The whole run: pairs, widths, the register, the counts.                                 |
| `src/font.ts`          | A 5 by 7 bitmap face, so a contact sheet can label itself with no font file.            |
| `src/contact-sheet.ts` | Prototype, app and difference as one picture.                                           |
| `src/report.ts`        | `index.html` and the sheets it links.                                                   |
| `src/print.ts`         | What a run says on the terminal.                                                        |

Two details are worth knowing before changing any of it.

The prototype is not clicked through.
It is one React class component whose state is the whole product's navigation, and the harness reaches that instance through React's own fiber and sets the state a surface is.
That is the only way to reach a state such as the operating system's permission sheet, whose control is not in the page.

Every browser call is asynchronous, and that is load bearing rather than a style.
The prototype is served by an HTTP server inside the same process, so a synchronous browser call would block the event loop for the whole of a page load and the browser would be waiting on a server that could not answer until the browser returned.
