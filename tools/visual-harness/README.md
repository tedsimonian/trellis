# The visual harness

Three commands that photograph, one that judges, and one that freezes the pictures the judging reads.

```
pnpm shots cards                       # every design-system specimen a catalogue entry names, both palettes
pnpm shots:app                         # every app surface the app has today, both palettes
pnpm shots:proto                       # every prototype surface, both palettes. Needs a pull nobody has
pnpm shots compare                     # read those pictures back and say how far apart they are
pnpm shots baseline                    # re-photograph the app into the checked-in baseline
```

## The two references, and which question each answers

`pnpm shots compare` judges the app against one of two halves, and `--reference` is which.

**`cards` is the default, and a green run means the app is drawn as the design system draws it.**
The reference picture is the design system's own specimen, cut out of the card it is drawn on and photographed at the phone's own 412 by 812.
The cards are vendored under `cards/`; "Where the cards come from" below says what is in there and how it is refreshed.

**`baseline` is the other, and a green run means nothing has moved since the pictures under `baseline/` were frozen.**
That is a regression detector and it says nothing whatever about the design: it makes every rendering it was pointed at correct by definition.
Read "What was already wrong when the pictures were frozen" below before treating one of its red runs as a regression.

The two are two questions rather than two settings of one, so a run says which it asked, on the report's own front page and in the page title of the written report.

Until 21 August 2026 there was a third: each screen was judged against a drawing pulled from the design prototype.
The prototype is a frozen artefact that no machine we have can refresh, it was drawn before several settled decisions, and the comparison had been wrong in the same seven places since walkthrough six.
The captain retired it, and the cards reference is what was built in its place.
The prototype pictures it read are kept under `prototype-archive/`, because they are the only surviving photograph of the drawings.

## Where the cards come from

A card is a page of the design system rather than a running product.
It draws several phone specimens down one desktop column with the reasoning between them, so **every picture is of one specimen and never of the page around it**: a picture of the design system talking to a designer laid over a picture of the app would be a comparison of two different kinds of thing.

A catalogue entry that has a specimen carries a `card` field naming three things, and that is the whole contract for a card-backed surface: the card file, a CSS selector for the one `.screen` the surface is drawn on, and an optional ordered list of presses that reach a named state through the card's own controls.
The selector has to match exactly one element or the capture fails by name, because the cards carry no per-specimen identifier and every selector is therefore a structural path: a card refreshed with a figure added above one of them must fail loudly rather than photograph its neighbour under this name.

**`cards/` is a vendored copy and never an edit.**
Reaching the design project needs a credential and CI deliberately has none, so the comparison reads a copy in the repository.
The two copies are byte-identical by intention: where this repository needs a card changed, the change is made in the design project and pulled, so a later refresh cannot quietly undo it.

Refresh it with one command, rather than copying files by hand:

```
pnpm cards:pull --from <the directory a fresh pull of the design project is in>
```

Pulling the design project itself is firstmate's, exactly as `pnpm design:pull` is, because only firstmate holds the credential and every write to that project is firstmate's too.
So this command takes a directory somebody has already pulled into, and copies out of it.

**What it copies is derived rather than listed**, in `src/vendored-cards.ts`: the card file behind every catalogue entry, the shared stylesheet those cards load, and every asset any of them names.
An `<a href>` from one card to another is deliberately not followed, because the cards cross-reference each other heavily and the capture never navigates: it opens the card the catalogue names and photographs a specimen on it.
Anything in `cards/` that nothing reads any more is taken out, so a card that stops backing an entry cannot sit there looking like coverage.
`src/vendored-cards.test.ts` asks the same question of the checked-in copy in the pure suite, so a branch that names a card nobody vendored fails in CI rather than at capture time on a machine with a browser.

**The handset the specimen stands in is hidden for the picture, and so are its words.**
Every `.screen` the design system draws carries a status bar with a clock, a signal, a wifi and a battery glyph, and a home bar with the pill at the foot.
Those are the phone the drawing is standing in rather than anything the product draws: nothing in `apps/app` writes a time of day at the top of a screen, and a browser has no operating system to draw one for it.
Reading them made every pair drift on a line no app could ever answer for, and on 3 September 2026 the sign-in pair scored shape 0.984 and colour 1.000 and was still reported as drifted over the card's own `18:20`.
They are hidden with `visibility` rather than removed, so the strip keeps the room it takes and the specimen is still the 812 the design system draws.

**The stylesheet check is part of the capture rather than something a person remembers.**
A card served without `ds-shared.css` renders as unstyled markup on a white page, which scores as catastrophic drift rather than as the missing file it is, so the palette is asserted in the browser before any picture is trusted: the link is there, its sheet loaded, and the canvas is really the colour that palette declares.
The palette itself is set by writing `data-theme` on the root element and clearing the card's own stored answer first, never by pressing the card's theme bar, because a press stores a choice that then outlives the run.

## The two pictures of a pair

The capture commands write `<out>/<surface>.<theme>.<side>.png` at 412 by 812, into `shots/` at the repository root unless `--out` says otherwise.
`shots/` is not in git.
`pnpm shots baseline` writes exactly the same file names into `baseline/` instead, with the same code, so a pair is one file name read out of two directories.

**Each picture has a `.txt` of the same name beside it, holding the words that screen was drawing when the shutter went.**
It is read off the page rather than out of the picture, and it is the half of the comparison that can see a sentence swapped for another sentence; "What the words are" below says why one is needed and what it is blind to.
A pair is therefore two files a side, and a capture that wrote only one of them is captured again rather than judged on half the question.

**A reading opens by naming the picture it was read off, and both halves of a capture are written by one act.**
The head is `picture sha256:<digest>` and a blank line, and the words start under it.
That is what stops the two files coming apart: a picture refrozen without its reading, a reading refrozen without its picture, and a freeze committed half at a time are all one fault, and the comparison refuses the pair rather than judging it.
See "The reading names the picture it was read off" below for the day that cost five surfaces and for what the head cannot do.

`compare` reads those files rather than taking them again, so a reviewer captures once and compares as often as they like.
Nothing is ever scaled: both sides are captured at the same size, and two pictures of different sizes are refused with both sizes named rather than resampled into agreement.

**Every picture is taken on a fixed day at a fixed hour, and that is what makes a frozen picture worth anything.**
`apps/app/src/use-clock.harness.ts` stands in for the app's clock under the harness flag: a surface that names a fixture garden reads that fixture's own instant, and every other surface reads `SEEDED_CLOCK`, a day inside the seeded season's own forecast.
Nothing under the harness reads the wall clock, so the date at the head of the day, the jobs the season released, the growing the diary says is left and the month the shortlist names are the same whichever morning the shutter goes.
The two freshness bands are still photographed, because `notice-offline` and `notice-stale` ask for their band by name through `notice.harness.ts` rather than arriving at one.

**Both pinned clocks are built from local calendar fields rather than written as a UTC instant, and that is what makes the picture the same on another box.**
The app reads the device's own calendar for what day it is and how far through the day it is, so one fixed UTC instant is a different date in Seoul from the one it is in Chicago and a different share of the day again, which moves the window bar's notch along its track.
Chrome cannot be told to answer a chosen timezone from here: the browser is reached through a bridge process that outlives any one run, so `TZ` on a command never reaches it, measured twice on 2026-08-22 against a fresh session.
`localInstant` in `apps/app/src/garden/harness-garden.ts` is the cure and says the rest; it assumes the capture machine is between UTC-11 and UTC+12.

There is a third side, and it is the only one that is not that rectangle.
`--via device` drives a real phone and writes `tasks.light.device-707dp.png`, at the phone's own size and density, one file per screen the handset has.
See "The device route" below.
A phone picture is evidence rather than one half of a pair, so `compare` does not read one: there is no frozen picture at a phone's own width to lay it over, and scaling one of the two to make there be one is the thing this harness refuses.

## Both palettes come off one visit

**A surface is reached once and photographed in every palette from that one page.**
Each palette used to pay for the whole journey: device storage cleared, the other theme written, the page reloaded, the app repainted and the same steps pressed again.
`signin.light` spent five seconds reaching the sign-in screen and `signin.dark` spent five more reaching the same screen a second time, and across the catalogue that second journey was around a fifth of the whole run.
It judged nothing: the same pairs are compared, against the same frozen pictures, by the same measure.

**Nothing about the checking is shared, only the journey.**
The sentence a surface draws, the router's own title, the geometry claim, the pinned face, the frame, the scroll and the wait for a still page all run again for the second picture, so a pair carries exactly the checks it carried when each half had a page of its own.
What one visit removes is a reload.

**The palette is moved by `apps/app/src/use-theme.harness.ts`, and the reason there has to be a stand-in is that the real hook reads the stored choice once.**
It is in an effect with an empty dependency list, so a theme written into storage underneath a running app changes nothing and reloading onto it was the only way to move it.
The stand-in calls the real hook, keeps everything it answers, and replaces the palette with the one the harness named; where the harness has named none it returns the real handle untouched, which is what a phone gets.
`metro.config.js` swaps it in under `TRELLIS_VISUAL_HARNESS` alone, exactly as it swaps the other stand-ins.

**The switch is proved before the shutter opens, and that is the load-bearing half.**
A switch that quietly did nothing would file two pictures of one palette under two names, which is the failure this whole harness exists to refuse.
So the app's own frame is asked what colour it is filled with until it answers the canvas of the palette that was asked for, and a switch that never lands fails the run with both colours named.
`src/palette.ts` is that reading and `src/palette.test.ts` holds the one claim it rests on, which is that the two canvases are different colours.
Reading the frame also waits out the cross fade's first half, because the palette underneath swaps at the midpoint of it.

The device route is untouched: it sets the palette by pressing the app's own theme row, because nothing outside the app can write the store a phone holds.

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

**The baseline holds one width, so a four-width capture wants `--width 412` when it is compared.**
`pnpm shots baseline` freezes the drawn width and nothing else, because a baseline at four widths is four times the committed weight for an axis whose tiers nobody has decided.
`compare` therefore reports one missing picture per app capture away from 412 and fails the run, which is a true statement rather than a defect: the pictures it was asked to judge are not there.
`pnpm shots compare --out <dir> --width 412` narrows it to the width the baseline has.

## The flags

| Flag                              | What it does                                                                                                                                                                        |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--surface a,b,c`                 | Capture only these. Defaults to every surface the side has.                                                                                                                         |
| `--theme light` or `--theme dark` | Capture one palette. Defaults to both.                                                                                                                                              |
| `--out <dir>`                     | Where the pictures go. Relative paths resolve against the repository root.                                                                                                          |
| `--list`                          | Print the surface names this side accepts, with a line on each.                                                                                                                     |
| `--proto-dir <dir>`               | Where the prototype was pulled to. Prototype side only.                                                                                                                             |
| `--frame <w>[x<h>],...`           | Photograph the app at these rectangles as well. `412x812` by default. Web route only.                                                                                               |
| `--port <n>`                      | Override the app's dev server port. 19006 by default. App side only.                                                                                                                |
| `--proto-port <n>`                | Override the prototype server's port. 4321 by default. Prototype and baseline only.                                                                                                 |
| `--cards-port <n>`                | Override the cards server's port. 4323 by default. Cards side and a cards comparison.                                                                                               |
| `--reference cards\|baseline`     | Which half to judge the app against. Compare only, `cards` by default.                                                                                                              |
| `--face-port <n>`                 | Override the pinned face server's port. 4322 by default. Both capture sides.                                                                                                        |
| `--via web` or `--via device`     | Which app route to use. App side only, `web` by default.                                                                                                                            |
| `--serial <id>`                   | Which phone to drive, when `adb` sees more than one. Device route only.                                                                                                             |
| `--width <n,...>`                 | Judge only these widths. Compare only, defaults to every width it finds.                                                                                                            |
| `--capture missing\|all`          | Capture before judging: the surfaces missing a picture or a words reading, or every one of them. Only `all` re-takes one already there. On a cards comparison it takes both halves. |
| `--baseline <dir>`                | Where the frozen pictures are. Compare and baseline only.                                                                                                                           |

`SURFACES.md` beside this file lists every name, the card and specimen behind it, and the exact state each side is reached in.

## What the comparison proves, and what it does not

The app side runs on **Expo web**.
Metro bundles the real app, with the real Babel preset and the React Compiler on, and react-native-web draws the app's own components with the app's own design tokens.
So a picture of the app is drawn by the same source a phone would draw, and it is honest about layout, spacing, colour, type, copy and the light and dark palettes.
That is the whole of what this instrument is for, and it is the cheap way to get it.

It proves nothing about any of the following, and a reviewer should not read it as though it does.

- **Native rendering.** A browser is not Android. Text shaping, elevation, ripple and scroll physics are all the browser's, not the phone's.
- **Sign-in.** Native Google sign-in cannot run in a browser at all, so every surface behind the session is reached by seeding a stub Supabase session into device storage rather than by signing in. The `signin` surface itself is captured with no session. The button does draw: it is the app's own component in `apps/app/src/ui/google-button.tsx` rather than the provider's native view, so the picture is short of nothing. Pressing it is what a browser cannot do.
- **Density.** Captures are taken at one device pixel per CSS pixel, not at the phone's three, so they are the right size and not the right sharpness.
- **The date.** No picture is taken on the real date. Under the harness flag the app's clock is a fixed instant, so two captures a week apart carry the same words; see "The two pictures of a pair". That is what a frozen picture needs and it is also a thing the instrument is blind to: a defect that only shows on a Sunday, or on the last day a forecast covers, is a defect no capture here will ever draw.

- **A running animation.** `diary-loading` is the one surface photographed while something is still moving, which is the skeleton's own shimmer, so it is the one pair that does not reproduce bit for bit: it scored colour 0.987 light and 0.980 dark on the run that proved the baseline, against a floor of 0.90. That is the whole of the instrument's own unsteadiness on this catalogue and it is stated rather than tuned away, because tightening the floor to catch it would fail the only surface that is honestly moving. The wait before its shutter is told to allow an animation and nothing else, so it still waits for the structure and the words to settle and it counts the frames it let past; every other surface is held to a page that has genuinely stopped. Waiting on the clock there instead cost that one pair two minutes of every run and never once proved anything, because a loop that never ends can only ever run the ceiling out.

For anything in that list, use the device route below.

## What the capture corrects, and why each correction is not a thumb on the scale

These things about a browser and a prototype are not things about the app or the design, and a comparison that left any of them in would be measuring the harness.
Each is a correction at capture time rather than an exclusion in the register, because an exclusion stops a region being judged and none of these stops anything being judged.
Every one of them is stated here and none is silent.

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

All of it happens in one page function: the stylesheet goes in, the faces are waited for, every loose stack is found, the rules are rewritten and the page is read a second time to prove the rewrite bit, without the page and this process taking turns.
The second reading is the check the module exists for and it is not the thing that made this slow; the five separate commands it used to take were.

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

`apps/app/src/use-clock.harness.ts` corrects it by answering a pinned instant on every surface: the fixture's own where a surface names a fixture garden, and `SEEDED_CLOCK` everywhere else.
Reading the wall clock on the seeded surfaces was the second half of the same defect and could not survive a frozen baseline: the seeded forecast covers seven days, so the band would have come back on 25 August 2026 and the date at the head of the day changes every morning.
The two halves are held apart by `apps/app/src/garden/harness-garden-asked.ts`, which is the one place that says which fixture was asked for and is read by all three stand-ins that need to agree about it.
`notice-stale` is the control: it asks for the band by name through `notice.harness.ts` rather than arriving at one, so it still draws it, and `notice-offline` is the same control for the other band.

Both were proved absent on the frozen pictures rather than assumed.
Every one of the 130 was scanned for a run of rows in `status.rest.surface` or `status.due.surface` covering more than three fifths of the width, which is what a band is and what nothing else on these screens draws.
Ten pictures answered: `notice-offline`, `notice-replanned` and `notice-stale` in both palettes, which are the three controls, and `signin-returning` and `signin-landed` in both palettes, which draw the sign-in card's own band and not either freshness notice.
No other surface carries one.

`docs/visual-comparison-fixture-clock-2026-08-22.md` is that run, with the three register entries it moves read before and after.

**The movement, which a picture has no way to wait out.**
Every animation in the app collapses to the same end state under reduced motion rather than taking a different path, which is what `motionDuration` is for, so the shutter waits for a page that has stopped and gets the drawing each animation was going to reach anyway.
One surface has no end state to wait for: `DiarySkeleton` pulses its opacity for as long as it is on screen, driven by an `Animated.Value` that `document.getAnimations()` cannot see and nothing can pause, so `diary-loading` was photographed at whatever point of the pulse the shutter happened to open on.
Measured on 29 August 2026: three captures at one commit gave six distinct files, differing by up to 27 756 pixels of 334 544 inside the skeleton block alone.

`apps/app/src/use-reduced-motion.harness.ts` corrects it with one line of judgement: a picture is a still frame, so the browser route says the phone is asking for less movement.
The skeleton already draws a still state under that answer, at `PULSE_TO`, so asking for it is what pins the picture rather than anything done to the page.
Seven captures after it gave one file per palette, and that surface fell from 38 seconds to 9.
On a phone it delegates, for the reason `read-build-identity.harness.ts` does: reduced motion is a real accessibility answer a handset gives truthfully.

**The message that takes itself away, which a shutter is always too late for.**
A message stands for as long as its own words take to read and then leaves on its own, and the shutter opens after the bundle, the paint, the readiness gate and every press, which is well past the four seconds the shortest message stands for.
So without a correction every frozen picture of a failure would be a picture of the surface the failure had already left.

`apps/app/src/message/use-linger.harness.ts` corrects it by holding a message still under the browser route, and nothing else about the message is stood in for.
The swipe is untouched on either platform, because a browser can be swiped and nothing about it depends on a timer.
On a phone it delegates too: a message that never leaves is the defect that behaviour exists to remove, and the device route photographs a real build doing the real thing.

**The checked-in baseline is part of this setting rather than beside it.**
Both sides of a pair are pictures taken by this harness, so a flag that changes how text is drawn has to be applied to both or it makes the score worse.
Measured on 18 August 2026: with the flag on one side alone, `garden.light` scored colour 0.922 over chrome that is identical on both sides, where the matched pair scores 1.000.
So `pnpm shots baseline` was re-run in the same change, and any later change to how the browser draws has to do the same.

Neither correction is a way of passing.
The chrome one was measured over six pairs before it was made: it moves a shape score by about 0.009 and one point of drifted cells, which is nothing against a floor of 0.86.
What it buys is the report.
Before it, the drifted box read `rows 8 to 756 across the full width` on every pair in the run, because the clock and the pill drift on every surface and drag the box out to the whole screen; after it, the box lands on the difference.

## What the score is

Two numbers and a reading a pair, and they answer three different questions.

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

**Words** is the third, and it is not a score at all: the two readings either say exactly the same thing or they do not.
"What the words are" below is the whole of it.

A pair matches when the shape clears 0.86, the colour clears 0.90 or could not be measured, and the two sides say the same words.
Both figures are measurements, and `docs/visual-comparison-2026-08-14.md` is the run they were read off: 132 pairs of genuinely different screens of one product and 24 pairs that are one screen drawn twice with different content.
Do not move either one to make a run pass.

Where the difference is comes from a third figure.
The picture is divided into 4 by 4 cells, which is the smallest distance the design system can move anything by, and a cell scoring under 0.75 is called part of the difference.
The report prints the share of cells that drifted and the box that holds them, and the contact sheet paints them.

## What the words are, and what they are blind to

**The words are read off the page as words, not inferred from the picture.**
At the moment the shutter goes, the harness asks the running app for every piece of text a person can read on the screen it just photographed, one line per text node in document order, and writes it beside the picture.
`compare` lays the two readings over each other exactly as it lays the two pictures over each other, and a pair whose words differ has drifted whatever its shape and colour came to.

**It is there because the pictures cannot see a sentence.**
Structural similarity reads the local mean, the local contrast and the correlation between two pictures, so it is about where the blocks of type are rather than about which words are in them.
That is the right measure for layout and it is what the floor is tuned for, and it leaves a whole class of change invisible: a line replaced by another line of about the same length in the same box moves neither mean far enough to fail a picture.
Measured on 23 August 2026 against the frozen pictures of three changes that had already merged:

| Surface                | What changed                                           | Shape | Verdict   |
| ---------------------- | ------------------------------------------------------ | ----- | --------- |
| `task-detail-expanded` | the whole reason sentence, replaced                    | 0.975 | `matches` |
| `day-heat`             | `Heat before Saturday` to `Heat, up to Saturday`       | 0.995 | `matches` |
| `day-late`             | `Still open, 1 day past` to `Still open, closed today` | 0.996 | `matches` |

All three cleared the 0.86 floor comfortably, so the run printed "Nothing drifted" over a screen whose sentence had been completely replaced.
`assets/copy-change/` holds both pictures of the first of them and `src/words.test.ts` holds the number, so that nobody tries to catch this class of change by tightening the structural floor.
Tightening it would trade a blind check for a noisy one: the floor's own calibration run says two genuinely different screens of this product score 0.855.

**It is the reading this harness was already taking, kept.**
The readiness gate already asks the page what it is drawing and already knows which subtrees a person can read, because this app's tab navigator leaves the screen a gardener stepped off mounted and marked `aria-hidden`.
That walk is now written once, in `src/words.ts`, and both readers use it.
Nothing was added to the app for this and no marker was put in the product.

**A copy change arrives in a pull request as a text diff.**
The frozen readings are checked in beside the frozen pictures, so the reviewer of a change that rewords a card reads the sentence that changed rather than a score that moved.
The comparison's own page quotes the changed lines in the row, and the terminal line counts them and quotes the first few.

What it does not see, which is as much a part of it as what it does.

- **Where the words are.** The reading is the text in document order and carries no geometry, so a sentence moved to the other end of the screen reads as no change at all. The picture is what sees that, and the two axes are kept apart for exactly this reason.
- **Space at the ends of a line.** Each line is trimmed, because the browser introduces whitespace of its own around a laid-out box. A change that only adds or removes space is the picture's to catch, since the words would have moved.
- **Anything that is not text.** A glyph, a rule, a colour, a boundary. A card whose icon changed says the same words.
- **What a screen reader would say.** The reading is what is drawn, not the accessible name of a control, so an icon-only control contributes nothing.
- **The width nobody captured.** The reading carries its width in its name exactly as the picture does, because copy really can depend on it: a garden index row names the crops that fit its own track and counts the rest. Today the baseline holds one width, and a run says so.
- **A reading of one screen frozen beside a picture of another.** This one is not blindness so much as a way the whole axis can be turned off, and the section below is what closes it.

## The reading names the picture it was read off

**A reading and a picture are two files, and two files can be written at two different moments.**

That is not a hypothetical.
On 24 August 2026 every one of the 134 baseline readings was written sixteen commits after the picture it sits beside: `pnpm shots baseline` had been run, and only the readings were committed.
So on every surface whose copy had moved inside those sixteen commits the frozen reading already held the new sentence, the comparison read that new sentence against a fresh reading of the same new sentence, and both agreed.
The pictures, meanwhile, still drew the old sentence, and a sentence swapped for another sentence in the same box is exactly the change the score is blind to and the reading was added for.
Ten pairs were stale that way, and the run judged 134 pairs, called all 134 matching and printed "Nothing drifted".

`garden-allotment` and `season-sheet-garden` still drew the frost card as it read before the night came off it in #273, at shape 0.922 and 0.926 and at 0.995 in both palettes; the three account surfaces had blank paper where #262 put the Notices row, at 0.984 in both palettes.
Five surfaces and ten pairs, every one of them read as `matches` with `words same` beside it.
The words half could not see any of it, because on each of them the two readings were of the same day's app and the only stale artefact in the pair was the picture.

`diary-loading` looks like a sixth and is not.
It scores shape 1.000 and colour 0.985 dark and 0.994 light with its difference bounded at nowhere, which is the skeleton's own shimmer and is the instrument's own unsteadiness on the one surface that is honestly moving; "What the capture corrects" above holds it, and refreezing it does not stop it moving again.

**So a reading opens by naming the picture it was read off.**

```
picture sha256:0f3c…9ab1

Garden
Allotment
14 containers · 3 asking
```

The head is one line, then a blank line, then the reading.
An empty line is never a piece of copy, so the body starts where the first blank line ends and neither half can be mistaken for the other.
The picture is named by the digest of its own bytes rather than by a date or a commit: those are claims about when a file was written, and this is a claim about which bytes were on the screen when the words were read.
`src/words.ts` writes it, and it reads the picture back off the disk to name it rather than digesting whatever the shutter believed it had written.

**Three readers refuse a pair whose halves came from two moments, and each closes a different door.**

`compare` reports the pair as `separate` rather than judging it, and `separate` is one of the outcomes that fails the command whether or not `--gate` was passed, alongside a missing picture and a blank one.
Both sides are checked, so a stale `shots/` directory is caught as well as a stale `baseline/`; the run names the reading file and says to take that capture again.

`src/frozen-together.test.ts` walks the checked-in baseline and fails the branch that carries a half-freeze.
That is the one that would have caught 24 August: the comparison's refusal is only reached by somebody who runs the comparison, and `pnpm shots compare` gates nothing and is not what merges a branch.
This runs in `pnpm test`, which CI runs on every pull request, so a baseline whose two halves came from two moments cannot be merged.

`src/capture.test-helper.ts` is the third, and it is the writer's side of the same rule.
No test builds a stamped reading by hand: a capture is written by one call, exactly as `shutter` writes one, and a test that wants two halves from two moments has to say so.

**What it cannot do, said plainly.**
It cannot stop somebody hand-writing a digest into a reading, and it does not try.
What it stops is forgetting, which is what actually happened: a half-freeze is now a red branch rather than a green one.
A reading written before the head existed is treated as absent rather than blessed, for the same reason: it cannot say which picture it was read off, so trusting it would be the harness inventing the evidence.

## What the score is blind to

Naming these is part of the instrument.
A measure whose limits are not written down gets read as a guarantee.

- **A large flat area repainted another flat colour.** Structural similarity scores a flat region against a flat region on its luminance term alone, and that term is forgiving by design. A fifth of the screen repainted one solid colour a different solid colour still clears the shape floor, where the same area given a texture does not. `src/measure.test.ts` holds that case so it stays written down.
- **A small local defect.** One clipped word, one control 4dp out of place, one wrong icon. It moves neither mean far enough to fail the picture. The cell grid and the contact sheet are what surface those, and they are for a person to read rather than for the verdict to decide.
- **A sentence swapped for another sentence.** This is the one that used to make a green run untrustworthy, and it is now the words' job rather than the score's. The section above holds the three merged copy changes that measured it. Everything else in this list is still the score's alone.
- **Anything at a width nobody captured.** The comparison judges the pictures in front of it. Today that is one width, and the run says so every time.
- **The phone.** Everything in the list above about the browser: native text shaping, elevation, ripple, scroll physics, insets, and density. Also the navigation bar. The design system draws a 24dp gesture pill and the captain's phone is on three-button navigation, which reserves 48dp, so the foot of every real screen is 24dp taller than the drawing and nothing in a browser capture shows that.
- **Two screens that are both nearly empty.** The measure's weakest case, and the one that set the floor. The app's sign-in card against its own Account screen scores 0.855, which is two genuinely different screens scoring almost a pass.

## The register of divergences, which is now empty

`src/divergences.ts` is where a difference the repository has already decided is allowed to be there is declared, and `src/register.ts` is the rules it obeys.
Eleven entries lived there until 22 August 2026, each excusing a place where the app and the prototype drawing were meant to differ: a different day on the clock, a different garden in the fixture, a screen the prototype never drew at all.

**All eleven went with the prototype comparison, and nothing has replaced them.**
Two captures of one surface from one commit are the same picture, so there is nothing of that kind left to excuse.

The bar for putting the first entry back is higher than it was.
A difference between two captures of one commit is the instrument being unsteady rather than the app disagreeing with a drawing, and an entry that excuses it hides that.
Fix the capture.
An entry belongs there only where a surface genuinely cannot be photographed twice the same way, and somebody with the authority to say so has said it in writing with the measurement that shows it.

The three rules the register lives under are unchanged and are still enforced rather than written down twice.
An entry with no authority is not an entry, and a run whose register carries an unreadable authority fails.
Every exclusion applied is printed on every run, with the share of the picture it took out.
An entry that no longer matches anything is itself a failure, and a run with a stale entry exits 1 even when every pair matched.

## What was already wrong when the pictures were frozen

A re-baseline makes every current rendering correct by definition.
Several of these were not right on 2026-09-05, and freezing them silently would mean that correcting one later arrives as a red run that looks like a regression, which is exactly the run somebody would be tempted to re-baseline away.

**A change to any surface named below will show as a difference, and that difference is expected rather than a regression.**
Read the entry, satisfy yourself the change is the one it describes, and re-baseline that surface deliberately.

`src/known-wrong.ts` is the register itself and is the one that is true when this list and it disagree.
The comparison's own `index.html` prints it on its front page, so a person looking at a red run has it in front of them without opening this file.
`src/known-wrong.test.ts` holds the two in step: every surface the register names has to appear here, and every path an entry cites as its evidence has to still be in the tree.

| Surfaces                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | What is wrong                                                                                                                                                                                                                                                                                                                                                                  | Waiting on                                                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| `task-detail`, `task-detail-expanded`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | How a measurement is marked out in a figures table is unsettled: the cards mark the figure by weight and draw both cells in primary ink, and the app marks it by ink at one weight throughout. The same component reads the class's 12dp cell padding as an inter-column gap.                                                                                                  | The captain, on hold key `onboarding-readback-figures-table`. |
| Every surface with a task card on it: `tasks`, `day-late`, `day-frost`, `day-heat`, `day-closing`, `day-routine`, `day-unconfirmed`, `garden-plant`, `task-detail`, `task-detail-expanded` and `diary-filed`                                                                                                                                                                                                                                                                                                                                                                                                                                        | The task card headline is drawn at `titleLarge` everywhere. Token version 3.0.0 gave `titleMedium` a usage string naming "a task card in a list" outright, so every card in a list is one step too large.                                                                                                                                                                      | Nobody.                                                       |
| `day-heat`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | A heat task takes the blue the task card defines as "weather you cannot argue with", because the status palette predates the heat family.                                                                                                                                                                                                                                      | The design system, for a heat status hue.                     |
| Every surface a press reaches: `signin-working`, `signin-failed`, `season-sheet`, `season-sheet-garden`, `task-detail`, `task-detail-expanded`, `garden`, `garden-index`, `garden-index-foot`, `garden-space`, `garden-allotment`, `garden-waiting`, `garden-plant`, `garden-setup`, `garden-crowded`, `diary`, `diary-filed`, `diary-loading`, `you`, `garden-foot`, `garden-settings`, `garden-resting`, `garden-name`, `city`, `you-time`, `you-hour`, `you-notifications`, `you-notifications-message-off`, `you-notifications-frost-off`, `you-notifications-refused`, `you-none-delivered`, `account`, `account-working` and `account-failed` | The control that was pressed keeps its focus ring in the picture, because the app clears the ring on `onBlur` and React listens for `focusout`. An artefact of the harness rather than a defect in the app, and now frozen into the baseline. An onboarding surface is not among them, because it is opened by naming the screen rather than by pressing anything to reach it. | Nobody.                                                       |

Four came out of the drift count of 21 August 2026, which measured the app against the design prototype and found the same places drifting that walkthrough seven had.
Retiring that comparison does not make any of them right; it only stops the instrument reporting them.
`docs/visual-comparison-garden-2026-08-18.md` and `docs/visual-comparison-read-back-drift-2026-08-22.md` are where they were measured.

**All four were still drifting on the day the pictures were frozen, and that was measured rather than assumed.**
The old prototype comparison was run one last time over the fresh captures, against the pictures now in `prototype-archive/`, and eight pairs drifted: `garden-allotment` at shape 0.660 light and 0.620 dark, `garden-index` at 0.711 and 0.686, `garden-space` at 0.729 and 0.687, and `onboarding-read-back` at 0.829 and 0.854.
Nothing else in that run drifted, so those eight pairs are the whole of what the prototype comparison was still finding when it was retired.

**Three of those four are no longer entries, because the thing each of them named has gone.**
All three were statements about how the app drew a garden scene, and the captain's playtest of 3 September 2026 took the scene off the tab, so there is no drawing left for any of them to be wrong about.
A row stood at the head of the table where they did, and it was wider than their sum: every garden picture in the baseline predated that change, so the whole of each garden pair was a difference rather than one block of it.
It left on 5 September 2026, on the capture it was waiting for, and the same pass gave `garden-plant` and `garden-setup` their first frozen pictures, so no garden pair is missing or drifting any more.
`docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md` carries the playtest and every sentence the change added.

**A fifth entry left on 5 September 2026 for the same reason, and it was about the read-back rather than about a garden.**
It said the read-back's depth verdict promises "everything on your list" at a step where no list exists yet, and the captain's playtest of that day cut setting up to five questions and a choice, so there is no read-back and no verdict to be wrong about.
The figures-table entry above it survived that cut because two other surfaces draw the same component: it was measured on `onboarding-read-back` and it is carried by `task-detail` and `task-detail-expanded`, which is what its own evidence line now says.

**An entry leaves `src/known-wrong.ts` by one of two routes, and neither of them is a quiet deletion.**
The ordinary one is the thing it names being fixed and the baseline re-taken for it, and not before.
The other is its claim being disproved rather than corrected, where there is no picture to re-take because the state of the tree the entry described has gone: an entry of that kind is a false sentence in front of a reader rather than a warning, so it goes.
`src/known-wrong.ts` is where both routes are stated and where the entries that have left by the second one are named, because the register is the register and a second list of them here is a second thing to go stale.

## The surfaces the cards have no reference for

The app has 65 catalogued surfaces and the design system has 31, so a cards comparison judges 21 pairs and leaves 44 app surfaces with nothing to be judged against.
It was 15 pairs and 50 until 13 September 2026, when the three cards that only explained their screen gained a phone specimen and the catalogue was wired to them.

**Those 44 are reported rather than dropped**, each with its own sentence saying why the cards have no counterpart for it, on the run's own output and in the written report.
A surface that quietly left the report would read as coverage nobody has to think about, which is the failure this whole instrument exists to refuse: a screen nothing looks at is a screen nothing looks at, and the honest form of that is a line saying so.
`WITHOUT_REFERENCE` in `src/coverage.ts` is that list, in the shape `WITHOUT_COUNTERPART` already used for the prototype.

**The gap that was five of them is closed.**
`timeline-task-detail.html`, `scenario-plant-list.html` and `scenario-four-questions.html` each drew their screen as a panel laid out in the page rather than as a phone specimen, so there was no picture of a screen for the app's to be laid over: the task detail view, both of its states, the two questions of setting up's third step the app still asks, and the plant list.
`trellis-three-cards-gain-a-phone-specimen` was the queued request and the design system answered it with eight specimens on 5 September 2026, so those five app surfaces are judged from 13 September 2026 and the sun question is judged with them.
It was seven of them until the captain's playtest of 5 September 2026, which took two of that card's questions out of setting up altogether; those two are still drawn and are now unpaired the other way round, which is a picture with no screen under it.

The other reasons are ordinary and each is stated where it is: a card that names each job of its own hand-built three-job day where the app draws whatever the season released, a state the harness does not drive the app into, and a screen the design system has not drawn at all.

## What a run prints

One line a pair, worst first, then what the register excused, then the counts.

```
garden-space.light      412  shape 0.698  colour 0.508  cells  57%  judged 100%  drifted   rows 40 to 728 across the full width
onboarding-found.light  412  shape 1.000  colour 1.000  cells   0%  judged 100%  matches   nowhere

130 pairs judged, 129 of them matching.
0 pairs the register excused whole.
Judged at 1 width: 412. Nothing here says anything about any other width.
```

A run over an unchanged tree prints the same shape with nothing above the counts, which is what the freeze of 2026-09-05 was proved with: 138 judged, 138 matching, nothing drifted, and the command exits 0 under `--gate`.

The last of the four figures is how much of the picture the register left to be judged, and it is on the line rather than only in the account of the exclusions below it.
A shape of 0.883 over a sixth of a screen and one over the whole of a screen are not the same claim, and a reader comparing two lines has to be able to see which they are reading.

The counts are printed on every run whether or not anything failed, because a green run that never said how much it looked at reads as "everything was checked".
That is the failure this instrument exists to end rather than to repeat.

**Every app surface is judged, and there is no list of ones that are not.**
Under the prototype comparison forty-four surfaces were photographed and never compared, because the prototype had no drawing of them.
Now the other side of every pair is a picture of that same surface, so the only way a surface can go unjudged is for its frozen picture to be absent, and that is reported as a `missing` pair which fails the run whether or not it is gating.
Adding a surface without re-baselining is caught rather than silently uncovered.
`src/coverage.test.ts` holds the judged list against the app catalogue.

## What a run writes

Into the output directory, beside the pictures.

**A contact sheet for every pair that drifted**, as `<surface>.<theme>.compare.png`.
The frozen picture, the one just taken and the difference, in that order, at the phone's own size, each labelled inside the picture so the sheet reads on its own as well as from the report.
The difference panel is the app's own picture drained of colour with the disagreement painted over it in red, because painting the difference alone answers "how much" and never "of what", and a reviewer needs to see which card moved.
A region the register excused is washed and hatched in blue rather than blanked, so a reader can see both that it was not judged and what was in it.

**`index.html`**, which is the page to open.
It opens by saying what a green run means and what it no longer means, then every pair worst first with its two scores, its verdict and where the difference is, then what the register excused and on whose authority, then the register of what was already wrong when the pictures were frozen, then the sheets themselves.
It needs no server: open the file.

## Where it runs

**Here, on the maintainer's own machine, and nothing runs it for you.**
The captain settled that on 4 September 2026: "Run the comparison locally, not on github action."
On pull request #350 the other three checks each came back in about a minute and this one was still running eighteen minutes later, and this comparison reports rather than gates, so those minutes bought a report nobody was waiting on.
The report is worth having and it is not worth GitHub minutes.

One command, from the repository root:

```
pnpm shots compare --capture all
```

**Nothing has to be running before it.**
It starts the app's own dev server, the server the vendored cards are read over and the pinned-face server both sides are drawn in, photographs both halves through its own browser session, and stops what it started.
What has to be installed is `chrome-devtools-axi` and the `chrome-devtools-mcp` that wrapper spawns underneath it, at the versions the workflow pins; "What has to be in place" below is the whole list, and it carries why the server underneath the wrapper has to be pinned as well.

**Pass `--port`, `--cards-port` and `--face-port` when another worktree of this repository may be capturing at the same time.**
Two runs otherwise share one set of default ports, and a neighbour freeing one ends your run part way through a capture.

**The workflow is still there, on `workflow_dispatch` alone.**
`.github/workflows/visual-comparison.yml` carries the whole recipe and is started by hand from the Actions tab when a run on a runner is wanted, which is the only thing that can say whether the reference pictures reproduce anywhere but the maintainer's box.
It is its own workflow rather than a step in `ci.yml`, because `ci.yml` is deliberately a workflow that needs no service and no credential and this one starts a dev server and a browser.
It carried a `pull_request` trigger until 4 September 2026, and a `push` trigger on both long-lived branches until 23 August 2026 before that.

**It reports and it does not gate, and the reason has changed.**
It used to be that every pair drifted, so a job that failed on drift would be red on every pull request in this repository.
That is over: against a frozen picture of itself every pair matches, so gating is now a check that can be green and is worth having.

What is not proved yet is that the frozen pictures reproduce on a runner.
They were taken on the maintainer's box, and a runner is another Chrome on another kernel.
The instrument is portable to three decimal places, measured on 21 August 2026 when a second machine reproduced every score of walkthrough seven, and the floors sit far below that; the timezone, the sans face and the browser's own text antialiasing are all pinned so that none of them is what moves.
But three decimal places is not byte for byte, and turning on a gate that has never been green anywhere else would block the repository on a guess.

**So the first workflow run on a runner is the evidence, and turning the gate on is one word after it.**
`--gate` on `pnpm shots compare`, which the workflow leaves off with a comment saying where to add it.
Issue #98 is where that is tracked, because a note in a file is not the same as a ticket somebody is going to be handed.

**A run that could not do its job fails whether or not it is gating.**
Four things count as that, and none of them is a finding about the app: a register entry that cannot be read, one whose region the two sides now agree about, a pair whose picture or words reading is missing, and a pair one of whose pictures is one flat colour.
Each is the instrument being broken or the work having silently skipped, and a run that reported one while exiting 0 would be a check that passes by not having run.

The last of the four was added on 18 August 2026, after a prototype picture of a state the prototype no longer has was scored eight times without anybody noticing.
A picture that is present and empty is the same failure as a missing one wearing a file name, and every check the harness had asked whether a file was there rather than whether anything was in it.
The test is that a capture carries more than one colour, which is deliberately the whole of it: a page that rendered no screen produces one flat colour, and anything finer would be this instrument judging how good a capture is rather than saying whether one happened.

**One side is checked in and the other is captured in the run.**
That is not a convenience.
A comparison has to be able to judge a pull request without taking a reference of its own, or the reference moves with whatever is being reviewed and the run says nothing.
The fresh side is this repository's own code, so capturing it is the whole point: a comparison against a stale app picture would prove nothing about the commit being tested.

`pnpm shots baseline` refreshes the frozen side, and it is `pnpm shots app` writing into `baseline/` instead of the output directory.
It refuses `--via device` and `--frame`, because either would write a file name no fresh capture is ever written under, which would sit in the baseline looking like coverage and be read by nothing.

### Never re-baseline blind

`pnpm shots baseline` re-photographs the app and makes every current rendering correct by definition.
Run without looking first, it turns every drift nobody noticed into an approved one, in a single command.
So the refresh is a sequence rather than a command.

1. Run the full compare first, and read it.
2. Confirm that only the surfaces you expected to move have moved, by name.
3. Refresh from there.
4. If anything else has drifted, bring the list to whoever owns the change and do not bless it.

`pnpm shots baseline` freezes the words along with the pictures, and a copy change is the one drift that needs no picture to be read: the changed lines are in the run's own output and in the diff of the `.txt` afterwards.
Read them before blessing them, for the same reason.

**Commit every file the refresh wrote, and never a subset of them.**
A reading names the picture it was read off, so committing the readings without the pictures leaves a baseline whose halves came from two moments; that is what happened on 24 August 2026, and "The reading names the picture it was read off" above is the whole of it.
`src/frozen-together.test.ts` fails the branch that carries one, so the half-freeze is caught rather than merged, and `git status` after a refresh is the cheaper place to notice it.

**Also take the orphans out by hand, because the refresh only ever writes.**
A surface that left the catalogue keeps its frozen files, and nothing reads them or reports them: `compare` derives what it judges from the app catalogue, so an orphan is not a `missing` pair and not a stale one either.
It just sits there looking like coverage of a screen that does not exist.
`garden-purpose` was the one on 13 September 2026.

**A commit that touches `baseline/` is not necessarily a refreeze, so read the last full one rather than the last commit.**
`git log -- baseline` is what a person reaches for to date the frozen set, and it answers a different question: a commit there may be deletions of surfaces that left the catalogue, or a refreeze of one or two surfaces under `--surface`.
Three commits after `d17c7bdb` (#357, 5 September 2026) read as refreezes and were two sets of deletions and one two-surface partial, so the whole 5 to 7 September wave was still stale when the 11 to 12 September wave deferred on top of it, and every pull request body in the later wave named only its own surfaces.
The refreeze of 13 September found 37 drifted surfaces where those bodies between them named 20.
`docs/visual-refreeze-2026-09-13.md` is that accounting.

The workflow captures the app side with `--capture all`, which takes every app capture afresh and never reaches for the prototype, because the prototype is not there to reach for.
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
The README said to run it first until 18 August 2026, and on the captain's own handset that line was inert: the installed package was built on a shipping profile, which is `developmentClient: false`, so it carries `expo-updates`, has no dev launcher, loads its own embedded bundle and never asks Metro for anything.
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

A handful of the app's surfaces, and the rest refused with a reason each.
`--list --via device` prints the refusals, and `SURFACES.md` beside this file carries the whole table.

Nearly every refusal is one fact.
A browser run reaches a stand-in by writing a mark into `localStorage` from outside the app, before the bundle loads, which is how it photographs onboarding, sign-in, a fixture garden, a loading state or a failure state.
A phone has that store too, because the app installs one for itself under the harness flag, but it lives inside the app's own process and nothing this route can run has anywhere to write a mark.
Every one of them therefore reads as absent and the stand-in delegates to the real module, which is the right answer to a question nobody asked.
Those surfaces are not reachable on a phone until a mark can arrive from outside, such as through an intent extra on the launch, and that is a change to the app rather than to this harness.

The rest are not that.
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

**Network, for `pnpm shots:proto` only.**
The prototype loads React and Babel from a public CDN and compiles itself in the browser.
Nothing the comparison does needs it.

**`chrome-devtools-axi`**, which is already installed globally.
The harness runs it under its own named browser session, so it never touches a browser somebody is driving by hand.
The name carries a digest of the checkout, so two worktrees capturing at the same time get a browser each.
Sharing one would mean the second run navigating the first one's page, and what comes back then is a white rectangle or a picture of the wrong surface rather than an error.
Give the second run `--port` as well, because the dev server ports are the other thing two runs share.

**The bridge behind it spawns `chrome-devtools-mcp@latest`, so an upstream release can end a run overnight.**
On 25 August 2026 that package published 1.8.0 at 11:44 UTC and made `pageId` required on every tool call, which `chrome-devtools-axi` does not send.
Every `open` then answered `refs: 0` with an `MCP error -32602` in place of a snapshot, and the harness died on its first browser command with `Unexpected token 'M', "MCP error "... is not valid JSON` and nothing else to go on.
A cold bridge did not help and neither did a fresh session name, because the version is resolved per spawn rather than held.
**The wrapper's own version is never the variable here**, because 0.1.29 and 0.1.30 fail identically: what moved was the unpinned dependency underneath it.
The wrapper resolves `CHROME_DEVTOOLS_AXI_MCP_PATH` first, then a global install, then `npx chrome-devtools-mcp@latest`, so installing a known-good `chrome-devtools-mcp` globally settles it for every session with no variable to remember, and the variable is the way to pin one copy for one run.
So a harness run that fails at the very first command is worth one check of the browser on its own before it is read as anything about this repository.

**`.github/workflows/visual-comparison.yml` pins both of them, and pinning the wrapper alone protected nothing.**
It had pinned the wrapper since the workflow was written, and a clean runner has neither the variable nor a global install, so every run took the third route and pulled whatever was newest that morning.
The workflow installs the pinned `chrome-devtools-mcp` globally as well, where the wrapper's own auto-detection finds it, and then proves the wrapper really would spawn that copy before it takes a picture: it asks `resolveTransportSpec` rather than restating the resolution rules, and a resolution naming `npx` fails the run.
That check is there because this failure does not read as one: `screenshot` under a server the wrapper cannot talk to prints the destination path, exits 0 and writes no file.

**One checkout at a time on the app port.**
A dev server that is already answering is reused, and the harness first asks it which checkout it is serving.
A neighbouring worktree's server is refused by name rather than photographed, since the two serve the same app under the same address and nothing else would tell them apart.
Pass `--port` when two checkouts need to run at once.

That refusal is the polite half of sharing a port, and the other half is not polite.
A neighbouring session that frees the port by pattern, which is the ordinary way to clear a server somebody left behind, ends your run wherever it had got to: on 2026-08-12 two loaded runs died that way, part way through a capture, with nothing in the output to say who did it.
A run killed like that also leaves its own dev server behind, because the harness never reaches the line that stops it.
So give a run its own port whenever another session in the pool might be capturing, rather than finding out afterwards.

**A worktree the pool has handed out before carries the last holder's bundler cache, and the run then fails as something else entirely.**
The dev server this harness starts keeps Metro's store under `node_modules/.cache/visual-harness-metro` inside the checkout, which is `cacheDirectory` in `src/app-web.ts` and is deliberate: Metro's own store sits in the system temporary directory, every checkout on this machine shares that, and two of them bundling the same app from different sources read each other's entries.
A directory of its own closes that between two checkouts running at the same time.
It does not close it across time, because a pooled worktree is handed back and given out again with the previous holder's entries still in it, and nothing about a fresh branch clears them.

Measured on 13 September 2026 in a treehouse worktree: the first capture failed at `you-time.light` after 22 seconds with "The app kept refusing the seeded session and drawing sign-in. Its bundle is built against a different Supabase address than the manifest reports."
That sentence is true of the bundle it read and says nothing about the branch, which is what makes it expensive to read as a defect.
`rm -rf node_modules/.cache/visual-harness-metro` before the first run in a worktree this session did not create is the whole of the cure, and it costs one cold bundle.
The message names that directory itself, so the one line that clears it is the line an operator reads first rather than something found afterwards.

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

## A line no screen draws any more fails before the browser starts

Every wait above is a wait on a line this repository says a screen draws, and a line the app stopped drawing ends no wait.
The deadline runs out and the run blames whatever the message names, or the shutter opens late on a half-drawn screen and the picture is filed under the name of the surface that never arrived.
There is no emulator on this machine, so that picture is the only evidence anybody has, and it looks exactly like evidence.

So every surface says two things in `src/surfaces.ts`, and `refuseCopyNobodyDraws` in `src/written-in.ts` asks both before the browser is started.
`writtenIn` names the one module the line is written in.
`drawnBy` names the binding that draws it, as a module of this repository and a name inside it.
A line the module no longer writes stops the run there, and so does a line the named screen can no longer reach, each naming the surface, the line, the module it expected and the binding it walked from.
There is no grace period and no soft mode: a run that went on would produce a picture, and a picture of the wrong screen is worse than no picture.

**It refuses a browser run and never a phone run.**
It reads the working tree, which is what the browser bundles, and a phone draws whatever build is installed on it.
So on the device route it would be a claim about the checkout rather than about the build being photographed, and it is not made.

**The check this replaces asked the wrong question twice over.**
It first looked for the line anywhere in a union of thirteen files, so a line that had died on the surface drawing it stayed alive as long as any of them still held the words, in a doc comment as readily as in a label.
Naming one module narrowed that three ways: one file rather than thirteen, the copy that file declares rather than its whole text, so its own prose cannot vouch for a label it no longer carries, and a whole piece of that copy rather than anything inside one, so a longer sentence holding the words cannot stand in for a shorter line.
But naming a module is not the same as saying a screen draws the line, because a copy module is shared.
`READ_IT_ONCE` is the readiness line for `city` and for `onboarding-live` out of one module, so under the module check alone City could stop drawing it entirely and the run would still start, spend its whole deadline and photograph the list underneath.
The fault of 12 September 2026 is the same shape: `How many` was the label of a counted field on the plant screen and a shared constant in `apps/app/src/onboarding/copy.ts` because setting up asks the same question, so the field went, `HOW_MANY` stayed behind for `onboarding-how-many`, and the module check would have passed it.

`drawnBy` is what closes that, and `src/what-the-screen-reaches.ts` is the walk behind it.
It follows the app's own import graph from the named binding, binding by binding, and a screen that reaches one export of a copy module reaches only that export: the plant screen reaching `notSownUntilLine` does not reach `HOW_MANY` beside it.
It resolves a request the way `apps/app/metro.config.js` resolves it, stand-ins included, because the bundle the harness runs is the artefact the check speaks for and the fixture gardens reach a screen no other way.
It follows the app's own modules and stops at a package boundary, so a surface naming a module outside the app is refused rather than passed.

**It is the route rather than the screen component wherever the app has one.**
This app splits deciding from drawing, so a screen component is handed its words as props and reaches no copy at all.
`space-settings-screen.tsx` draws `Resting and removing` and never mentions it, because `SpaceSettingsRoute` in `src/navigation.tsx` is what asks `garden/space-settings.ts` for the group and hands it down, and the route is the one binding that holds both halves.

Only the lines the run will really wait on are asked about, because the two routes wait on different lines where a surface names one for a phone, and a run refused for a line it never waits on stops work that was fine.
`src/written-in.test.ts` is what proves the check bites, by taking a line out of the module its surface names, by taking the place question off the City screen while the module goes on writing it, and by asking for each failure by name.
`src/what-the-screen-reaches.test.ts` proves the walk itself, on trees it builds rather than on the app.
`src/surfaces.test.ts` runs the same check over the whole catalogue and over both routes, so a stale line fails on the pull request that writes it rather than ten minutes into a capture.
The device line is swept there rather than enforced at the shutter, because a test is a statement about the checkout and the checkout is exactly the artefact this can speak for.

### A line no static read can follow says so

Eight surfaces of sixty-five are recognised by a line that is on no import path at all, and each says so with `statedRatherThanDrawn`.
All eight are one shape: the line is assembled at run time, or it crosses the device's own storage.

`STATUS_KICKERS` in `apps/app/src/garden/harness-garden.ts` states what the six status cards say, and four of the six are built from a slack and a weekday that no module writes whole.
`SOWING_JOB_FILED` beside it states the diary line an answered job files, which the book reads back off the device.
`ACCOUNT_STILL_CACHED` in `apps/app/src/sign-out.ts` is written by the sign-out act on the Account screen and read back by the sign-in screen a flow later.

What stands in for the walk is a test, named by the field, that runs the real templates over the real fixture and fails the day the statement stops being true.
The check reads that test: it has to be a module of this repository and it has to name the declaration writing the line, so a test renamed away from what it proves fails here rather than vouching for nothing.
And a surface may not claim the exception while the screen really does reach the line: that is refused outright, which is what stops it becoming the way out of a real failure.

### What it catches, and what it does not

It catches a line that moved to another screen, a line that moved to another module, and a line that died along with its own words, on a browser run.
Three things it does not catch, and they are worth stating plainly, because a safeguard whose edges are written beside it is worth having and one trusted past them is worse than none.

**A stated line the screen stopped drawing**, on the eight surfaces above, because nothing static can follow a sentence assembled at run time or read back off the device.
The test each of them names is what holds it, and that test runs in `pnpm test` on every pull request.

**A phone waiting on a line the installed build never carried.**
With the catalogue and the checkout both current and an older build on the handset, this check goes green and the wait still spends its whole deadline.
No check that reads source can close that, because the source is not the artefact the shutter is pointed at.
`pnpm eas build:list --platform android` names the commit behind each build, which is the only way to know what the phone is drawing.

**A longer sentence in the same module standing in for one of the nine declared fragments.**
The whole-piece rule carries nine exceptions, which are `signin-landed`, `day-resting`, `notice-replanned`, `city`, `onboarding-live`, `onboarding-town`, `onboarding-found`, `onboarding-time` and `onboarding-sun`.
Each was confirmed to fail a whole-piece match genuinely, each says in its own catalogue entry which words the rest of its piece carries, and each still matches by containment inside the one module it names.
So the substring hole is narrowed from every surface to those nine rather than closed.
It is narrower again than it was, because a fragment now has to be inside a declaration the named screen reaches rather than anywhere in the module.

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

Every other surface is judged against its counterpart picture and its counterpart reading, which together are a stronger claim than any one figure, and none of them states one.

One more thing is proved of every surface at the shutter, and it is about the reading rather than about the drawing: the words that come back have to carry the sentence that surface draws.
A reading that quietly answered nothing would be frozen as nothing and would then agree with nothing for ever, which is a check that passes by not having run.

## Where a run says its time went

Every picture prints one line, whether it was taken or the capture failed on the way to it.

```
garden-plant.light  14.6s  reach 3.3s (1 look) · press Garden 1.9s (1 look) ·
  press Back beds 1.8s (1 look) · press Lettuce 2 1.8s (1 look) · drawn 0.3s (1 look) ·
  claim 0.0s · face 0.3s · frame 0.1s · scroll 0.3s · still 0.7s (0 changes) ·
  shot 0.5s · words 0.3s (954 characters)
```

Read it left to right.
`reach` is seeding storage and reloading until the app is ready, which the section above defines.
Each `press` is one step, and it says how many times the page had to be looked at and how many presses the page retired underneath it.
`drawn` is the wait for the words only this surface draws, and the page's own title comes back with that same reading rather than being asked for again.
`claim` is the geometry a surface states about itself, and it is nought on every surface that states none, because those cost no browser command at all.
`face` is pinning the text face, which is one command however much it has to rewrite.
`frame` is sizing the window, and `scroll` is putting the shutter where the surface asks for it.
`still` is the wait for the page to stop changing before the shutter, and where a surface is allowed an animation it also says how many frames of it went past.
`shot` is the picture: selecting the page this harness drives, and taking it.
`words` is the reading taken after it, and its count is how long that screen's own copy is; a screen over 3000 characters costs one more browser command per 3000 after that, which was the notices screen until it went on 3 September 2026 and is no screen at all now.

**Every one of those spans but `still` is a browser command or two, and a browser command is a process of its own talking to the bridge.**
So each costs about 0.3s whatever it asks for, and the part of a picture that is neither reach nor press is very nearly a count of commands.
The way to make it smaller is to ask fewer things rather than to ask them faster, which is what `docs/visual-comparison-cost-2026-08-24.md` measures and what the spans above are shaped by.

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
The comparison is taken on the maintainer's own machine instead, and its workflow is kept for a run somebody asks for by hand; see "Where it runs" above.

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
| `src/coverage.ts`      | Which surfaces the comparison judges, which is every surface the app has.               |
| `src/known-wrong.ts`   | What was already wrong on the day the pictures were frozen.                             |
| `src/register.ts`      | What a divergence entry is and what makes one unsound.                                  |
| `src/divergences.ts`   | The entries themselves.                                                                 |
| `src/compare.ts`       | The whole run: pairs, widths, the register, the counts.                                 |
| `src/font.ts`          | A 5 by 7 bitmap face, so a contact sheet can label itself with no font file.            |
| `src/contact-sheet.ts` | Frozen, now and difference as one picture.                                              |
| `src/report.ts`        | `index.html` and the sheets it links.                                                   |
| `src/print.ts`         | What a run says on the terminal.                                                        |
| `src/words.ts`         | The words a screen draws, and the head that ties a reading to its own picture.          |

Two details are worth knowing before changing any of it.

The prototype is not clicked through.
It is one React class component whose state is the whole product's navigation, and the harness reaches that instance through React's own fiber and sets the state a surface is.
That is the only way to reach a state such as the operating system's permission sheet, whose control is not in the page.

Every browser call is asynchronous, and that is load bearing rather than a style.
The prototype is served by an HTTP server inside the same process, so a synchronous browser call would block the event loop for the whole of a page load and the browser would be waiting on a server that could not answer until the browser returned.
