# The visual harness

Two commands, two sets of PNGs, one phone size.
The point is to be able to put the app and the prototype side by side as pictures, so that anybody can judge them without a phone in the room.

```
pnpm shots:proto                       # every prototype surface, both palettes
pnpm shots:app                         # every app surface the app has today, both palettes
```

Both write `<out>/<surface>.<theme>.<side>.png` at 412 by 760, into `shots/` at the repository root unless `--out` says otherwise.
`shots/` is not in git.
So `tasks.light.proto.png` and `tasks.light.app.png` are the same surface, the same palette and the same rectangle, and a reviewer compares them by opening two files whose names differ by one word.

There is a third side, and it is the only one that is not that rectangle.
`--via device` drives a real phone and writes `tasks.light.device-707dp.png`, at the phone's own size and density, one file per screen the handset has.
See "The device route" below.

## The flags

| Flag                              | What it does                                                               |
| --------------------------------- | -------------------------------------------------------------------------- |
| `--surface a,b,c`                 | Capture only these. Defaults to every surface the side has.                |
| `--theme light` or `--theme dark` | Capture one palette. Defaults to both.                                     |
| `--out <dir>`                     | Where the pictures go. Relative paths resolve against the repository root. |
| `--list`                          | Print the surface names this side accepts, with a line on each.            |
| `--proto-dir <dir>`               | Where the prototype was pulled to. Prototype side only.                    |
| `--port <n>`                      | Override the port. 4321 for the prototype, 19006 for the app.              |
| `--via web` or `--via device`     | Which app route to use. App side only, `web` by default.                   |
| `--serial <id>`                   | Which phone to drive, when `adb` sees more than one. Device route only.    |

`SURFACES.md` beside this file lists every name and the exact prototype state behind it.

## What the comparison proves, and what it does not

The app side runs on **Expo web**.
Metro bundles the real app, with the real Babel preset and the React Compiler on, and react-native-web draws the app's own components with the app's own design tokens.
So a picture of the app is drawn by the same source a phone would draw, and it is honest about layout, spacing, colour, type, copy and the light and dark palettes.
That is the whole of what this instrument is for, and it is the cheap way to get it.

It proves nothing about any of the following, and a reviewer should not read it as though it does.

- **Native rendering.** A browser is not Android. Text shaping, elevation, ripple, scroll physics and safe-area insets are all the browser's, not the phone's.
- **Sign-in.** Native Google sign-in cannot run in a browser at all, so every surface behind the session is reached by seeding a stub Supabase session into device storage rather than by signing in. The `signin` surface itself is captured with no session, and the Google button does not draw in a browser because it is a native view, so that one picture is short of a control the phone has.
- **Density.** Captures are taken at one device pixel per CSS pixel, not at the phone's three, so they are the right size and not the right sharpness.
- **The date.** The app reads the real clock, and the season it opens on is replayed from the seeded garden, so the Tasks and Diary surfaces say what is true today. The prototype is fixed at Monday 13 April. Two pictures of `tasks` will therefore never carry the same words, and comparing their copy is a mistake. Compare the shape.

For anything in that list, use the device route below.

## The device route

`--via device` drives the captain's own phone over Wi-Fi and photographs it with `adb exec-out screencap -p`.
It is the real thing: the real renderer, the real fonts, the real insets, the real density, and every width the handset actually has.

**It has a keyboard now.**
Until 14 August 2026 it was a camera and nothing else.
It photographed whatever was already on the phone and took the surface name on trust, so it took one `--surface` and one `--theme`, a person had to walk the phone to the screen first, and its one real failure mode was a picture of the wrong screen filed under the right name.
It now walks the phone itself, checks it arrived, and refuses to open the shutter until it has.

```
pnpm app:start                                   # the phone attaches over the network
pnpm shots:app --via device                      # every surface a phone can be driven to, both palettes
pnpm shots:app --via device --surface garden     # or just one
```

`--serial <id>` names the handset when `adb` can see more than one.
Without it a single attached phone is used and two are refused by name.

### What drives it

[Maestro](https://maestro.dev) 2.8, one generated flow per picture, written beside the pictures as `<surface>.<theme>.<side>.flow.yaml` so a run can be read afterwards and a step re-run by hand.

The alternatives were compared before anything was built.
Expo documents Maestro as the way to run end-to-end tests on EAS Workflows, [React Native](https://reactnative.dev) names it too, and this repository already drives a flow with it from `apps/app/.eas/workflows/e2e-test-android.yml`, so it is the tool this project has already chosen rather than a new dependency.
[Detox](https://wix.github.io/Detox/) needs its own test framework linked into the build, which would mean photographing an APK that is not the one a gardener installs.
[Appium](https://appium.io) needs a server and a UiAutomator2 driver this machine does not have.
Neither Expo nor React Native ships a driver of its own, so there was no built-in option to prefer over all three.
Maestro needs nothing on the phone beyond developer mode, drives the build that is already installed, and reads the same accessibility tree the browser route reads through the DOM, so a step written once means the same thing on both routes.

### It photographs both screens

The captain's handset is a fold with two panels, and neither of them is the 412 by 760dp the design system draws.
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

The tempting alternative was to scale each capture to 412 by 760 so it lies on top of a browser picture.
Two things are wrong with it.
Resampling destroys the exact evidence this route exists to collect, which is what the real renderer did with real fonts at real density, and a downscaled 1856-pixel panel proves nothing about text shaping any more.
It would also not work: 707dp and 369dp are not 412dp, so the layout inside is genuinely a different layout and no amount of scaling makes the two pictures overlay.
A reviewer comparing a phone picture with a browser picture is comparing two widths on purpose, and the manifest is what tells them which.

### It checks it arrived, and it checks what is in front

Two gates stand between the phone and a file, and neither can be turned off.

**The arrival check**, which is the same claim the browser route makes and read off the only part of a phone that states it.
A browser run reads `document.title`; a phone has no document and every screen in this app draws with `headerShown: false`, so there is nothing to read.
The tab bar is read instead: it is the only thing in the app that sets `accessibilityState`'s `selected`, so a surface that is a destination has to show its own tab selected, and a surface pushed over a destination has to show no tab selected at all.
That is exactly what `titledWhen` in the catalogue already says, so one field decides both routes.
On top of it the run waits for the sentence only that surface draws, out of the same `drawnWhen` the browser route waits on.
A picture filed under the wrong name is worse than no picture, so a flow that cannot prove where it is fails and photographs nothing.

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
A browser run reaches a stand-in by writing a mark into `localStorage` before the bundle loads, which is how it photographs onboarding, sign-in, a fixture garden, a loading state or a failure state.
Hermes has no `localStorage`, so on a phone every one of those marks reads as absent and the stand-in delegates to the real module.
Those surfaces are not reachable on a phone until the stand-ins take their answer from somewhere Hermes has, and that is a change to the app rather than to this harness.

Two refusals are not that.
Signing out to photograph the signed-out screens would sign the captain out of their own garden, and `diary-filed` is reached by answering a real job, which would file a real entry in a real diary.
Both are refused because the cost is the captain's and not the harness's to spend.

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

**Three surfaces need a garden that is asking for something.**
`tasks`, `task-detail` and `task-detail-expanded` are recognised by a job card, and a quiet day draws none.
They are refused on such a day rather than photographed empty.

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

## Where a run says its time went

Every picture prints one line, whether it was taken or the capture failed on the way to it.

```
garden-allotment-quiets.light  21.8s  reach 6.4s (1 look) · press Garden 2.4s (1 look) ·
  press Allotment 2.5s (1 look) · press 11 containers are fine 2.4s (1 look) ·
  drawn 0.5s (1 look) · still 0.9s (0 changes)
```

Read it left to right.
`reach` is seeding storage and reloading until the app draws home.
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

**Nothing runs in CI.**
This harness starts servers and a browser, and `.github/workflows/ci.yml` is deliberately a workflow that needs no service and no credential.
It is a tool a person runs when they want to look at something.

## How it is put together

| File                | What is in it                                                                           |
| ------------------- | --------------------------------------------------------------------------------------- |
| `src/cli.ts`        | The two commands and their flags.                                                       |
| `src/surfaces.ts`   | The catalogue: every surface and the state that reaches it. Both sides read it.         |
| `src/device.ts`     | The phone size and the file-naming rule, taken from the prototype's own frame.          |
| `src/controls.ts`   | Which control a step names, out of what a page is offering.                             |
| `src/trace.ts`      | Where a capture spent its time, and how that line is written.                           |
| `src/chrome.ts`     | The browser, as everything this harness asks of it.                                     |
| `src/server.ts`     | A static server for the prototype, and the port check that stops a second one starting. |
| `src/prototype.ts`  | Serving the prototype and driving its state machine.                                    |
| `src/app-web.ts`    | The Expo web server, the stub session, and driving the tab bar.                         |
| `src/app-device.ts` | The device route: which screen, which flow, and the shutter.                            |
| `src/adb.ts`        | The phone itself: its screens, its folded states, what is in front, and the capture.    |
| `src/flow.ts`       | The Maestro flow a surface becomes, and every surface a phone cannot be driven to.      |
| `src/maestro.ts`    | Maestro, as the two things this harness asks of it.                                     |
| `src/screens.ts`    | Which screens a run photographs, and how a fold is opened onto each of them.            |

Two details are worth knowing before changing any of it.

The prototype is not clicked through.
It is one React class component whose state is the whole product's navigation, and the harness reaches that instance through React's own fiber and sets the state a surface is.
That is the only way to reach a state such as the operating system's permission sheet, whose control is not in the page.

Every browser call is asynchronous, and that is load bearing rather than a style.
The prototype is served by an HTTP server inside the same process, so a synchronous browser call would block the event loop for the whole of a page load and the browser would be waiting on a server that could not answer until the browser returned.
