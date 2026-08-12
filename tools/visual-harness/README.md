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

`adb exec-out screencap -p` against the captain's own phone, over Wi-Fi.
It is the real thing: the real renderer, the real fonts, the real insets, the real density.

It is also a camera and not a keyboard.
It photographs whatever is already on the phone, so the surface has to be the one already open and the palette has to be the one the phone is already in.
That is why it takes exactly one `--surface` and one `--theme`, and why both are a label for the file rather than an instruction to the phone.

```
pnpm app:start                                        # the phone attaches over the network
# open the Garden tab on the phone, in the dark palette
pnpm shots:app --via device --surface garden --theme dark
```

The phone has to be awake, on this network, and have authorised this machine.
On this machine `adb` only stays up when its server is started detached, which the harness does for you; `adb devices` should then list the phone.

## What has to be in place

**The prototype, pulled to disk.**
Four files in one directory: `Trellis App.dc.html`, `support.js`, `ds-shared.css` and `trellis-app.css`.
They all live in one Claude Design project and are fetched with the DesignSync read methods.
The harness checks all four before it starts and names the missing ones, because a missing stylesheet does not stop the prototype rendering: it renders as unstyled markup, which looks like an answer and is not one.
The default directory is the one it is pulled to on this machine; `--proto-dir` points it anywhere else.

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
| `src/app-device.ts` | The phone, over `adb`.                                                                  |

Two details are worth knowing before changing any of it.

The prototype is not clicked through.
It is one React class component whose state is the whole product's navigation, and the harness reaches that instance through React's own fiber and sets the state a surface is.
That is the only way to reach a state such as the operating system's permission sheet, whose control is not in the page.

Every browser call is asynchronous, and that is load bearing rather than a style.
The prototype is served by an HTTP server inside the same process, so a synchronous browser call would block the event loop for the whole of a page load and the browser would be waiting on a server that could not answer until the browser returned.
