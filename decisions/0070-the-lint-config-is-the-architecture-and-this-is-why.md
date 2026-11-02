# 0070 — The lint config is the architecture, and this is why

The reasoning that used to sit in comments in `eslint.config.mjs` lives here. The config keeps a
name for each ban and a pointer to this record. A ban is a build failure where an intention would be
a standing instruction nobody checks.

## Flat config replaces, it does not merge

A block that sets `no-restricted-syntax` or `no-restricted-imports` replaces the whole option array
for its files. So every block carries the bans forward by hand, from the named constants
(`NO_WALL_CLOCK` and the others). A three-line exemption that forgets one silently switches off every
other ban, and lint stays green. This is invariant 5 in `AGENTS.md`.

`languageOptions.globals` is the exception: it does merge, so a later block cannot take Node's
globals away again. Withholding them from the app's runtime source is done with `ignores`, and it is
the only way that source gets `no-undef` on `process` and `Buffer`.

## The rule sets

1. **Import extensions.** `import-x/extensions` requires `.js` on every local import, which Node's
   ESM resolver needs. Metro resolves an extensionless path itself and the phone app never meets
   Node's resolver, so `apps/app` gets the opposite setting. The two build-time modules at the root
   of the app are exempt from that, because Node resolves what `app.config.ts` imports.
2. **The task engine has no I/O.** `no-restricted-imports` in `packages/task-engine` forbids every
   I/O module. That makes "the engine is a pure function of its context" a property of the
   dependency graph.
3. **No wall clock in the engine.** The engine takes its clock as an input. Reading the wall clock
   inside it makes a season unreplayable. Two edges may read it, the phone's and the scheduler's,
   and `tools/**` gets the same carve-out. The ban is on the engine reading a clock, never on the
   edge that hands it one. See invariant 6.
4. **Folk measures and hardcoded units.** See below.
5. **Design values.** A colour or a size typed into a screen is a value nothing owns.
   `packages/design-tokens` owns every value a gardener sees. A screen that needs a value the system
   lacks is a gap in the system, so it goes back there. The check is on `.tsx` only, where drawn
   surfaces live.
6. **Model SDKs.** No model, provider or vendor SDK is named outside `packages/agent`, and inside it
   only `src/adapters` may import a transport. The ban is a pattern, not a name list, because new
   provider packages arrive faster than a list would be reviewed. `ai` is named because it carries
   the gateway provider.
7. **Comments.** See below.
8. **Node builtins in the phone bundle.** See below.

## Design values

`SPACING / 2` lands on the scale by accident: it can produce a spacing step that exists and a radius
that does not. So arithmetic on a size property is the third selector, next to a hex colour and a
literal size.

`apps/app/src/ui/google-button.tsx` is the one exemption. Google's branding rules fix the fill,
stroke, ink, radius, padding and label metrics of the Sign in with Google button, and following them
is required for app verification. Three of Google's figures happen to land on a token of ours and
four land on nothing. The file states all of them as Google's own numbers, so a token that moved
cannot silently move a figure Google fixes. Only the design-value selectors come off there.

## Folk measures

Every dimension the product states is a number with a unit, because a coin, a mug and a hand span are
different sizes in different countries. The ban covers the engine's strings as well as the drawn
surfaces.

The scope is a named list on purpose. A repository-wide word ban would fire on `prune.pinch`, which
is an enum value, and on every identifier containing `hand` or `can`. The listed files are between
them every TypeScript string a gardener reads: the task catalogue, the verbs, the one warning about a
place, the generator, the two diary lines the engine files, every notification sentence and the
phone app's copy modules.

`generate.ts` is gated whole, not only the gardener's half of a hold. It writes `said`, which
reaches an append-only diary, and `reason`, which is uncapped prose for a developer. A selector
narrowed to the gardener's half would have to find it by property, and the code escapes that three
ways: a module-scope constant, a `said` handed through a `HoldWords` pair, and a helper that returns
the sentence. A gate with three holes has not closed the class. What whole-file costs is a log line
having to be rephrased.

`cancelledLines` in `apps/engine/src/copy.ts` puts a held candidate's `said` verbatim into
`diary_entries.body`, which is append-only, so a folk measure that reaches it cannot be taken back.

The curated crop records are the other half. Their prose is YAML that ESLint never reads. That gate
is the `prompt` field in `packages/crop-schema/src/schema.ts`, run by `pnpm crops:validate`. Both
gates read `folk-measures.json`, so neither can drift.

Add a file to the lists the moment the product speaks from a new one. This is invariant 14.

## Hardcoded units

The gardener chooses their units, so no string in the product may name one. A measurement reaches a
person through `formatMeasurement` in `@trellis/domain`, and a template slot carries the unit its
source used, not the unit the sentence prints.

Every pattern needs the unit to follow a space or a closing brace. That is what lets the ban run over
all of `packages/task-engine`, including a catalogue that must say `unit: 'mm'` to declare what a
slot carries. A unit inside a sentence is caught. A unit named as data is not.

The crop records are gated by `gardenerProse()` in `packages/crop-schema/src/schema.ts`. Both gates
read `unit-tokens.json`.

## The engine is bundled into the phone

Metro bundles the task engine into the phone app, and Metro has no `node:fs`. `@trellis/crop-schema`
exports the loader that reads `data/crops` beside the schema, so importing its root drags the
filesystem into the bundle graph and fails the whole build rather than the one import.
`@trellis/crop-schema/pure` is the half without it.

The stronger form is stated once against the module graph. A package that exports `./pure` tells
Metro that subpath is safe to bundle, and Metro has no Node builtins at all. The promise covers every
file that entry can reach, so the file list is walked from every `./pure` export in the workspace and
not written down. A package that adopts the idiom next is covered by its own `package.json`.

- The walk follows relative imports and `@trellis/*` imports through each package's `exports`.
- An npm dependency is Metro's problem. A builtin reached through one would be reported against the
  dependency's own file, which nothing here lints.
- The ban is a `regex` and not a `group`, because a `group` entry is matched like a `.gitignore`
  line, so the builtin named `domain` would also refuse `@trellis/domain`.

## The device's globals

The app runs on Hermes, which is neither a browser nor Node. `globals.browser` would make
`localStorage`, `document` and `window.alert` lint clean, and `globals.node` would do the same for
`Buffer`, `process` and `__dirname`. None of the six exists on the device, and each crashes in the
gardener's hands.

- The list is hand-written. `eslint-plugin-react-native` declares `document`, `window`, `alert` and
  `__dirname` for React Native Web's benefit, which is the hole and not the fix.
- ECMAScript built-ins such as `Intl` and `globalThis` are not listed. ESLint supplies them from
  `ecmaVersion`. Everything listed is a host global: the runtime provides it, the language does not.
- Adding an entry needs evidence that Hermes or React Native ships it. `URL` and `URLSearchParams`
  are listed because `react-native-url-polyfill` is a dependency and installs them.
- `React` is listed though it is not a runtime value. The automatic JSX transform means nothing
  imports React, and `@types/react` declares the name as an ambient namespace so `React.ReactNode`
  still resolves. `no-undef` cannot tell the difference, and TypeScript can: using the name as a
  value is TS2686.
- `no-undef` is back on for the app, against typescript-eslint's advice to leave it off. That advice
  holds where TypeScript reports an undefined name. Here the program inherits
  `"lib": ["ESNext", "DOM"]` and `"types": ["node"]`, so `localStorage` and `Buffer` both typecheck.
  This rule plus the globals is what refuses them.
- The app's own source is `index.ts` and everything under `src/`. `app.config.ts`, `build-env.ts`
  and `scripts/**` run in Node at build time and keep Node's globals.

## One answer, reached by the import every other file writes

Two imports are refused outside the file that wraps them.

- `Pressable` from `react-native`. A control without a focus treatment cannot be reached by a
  hardware keyboard, switch access or voice control. `ui/pressable.tsx` carries the ring, and it is a
  component and not a hook so a control cannot be drawn without one.
- `useWindowDimensions`. `layout/use-width.ts` holds the three readings a surface may ask for. A
  surface that read the window itself would decide what its own width means.

Each wrapper's block restates the other bans, because of the replacement rule above.

## Two modules load on demand

`apps/app/index.ts` and `apps/app/src/crash/build.ts` are the only files that `require`. See
`decisions/0068`. They are named one by one and not by directory, because the exemption is what makes
an unguarded load possible and a third file wanting it is a decision somebody should have to write
down. `require` is a global for those two for the same reason `no-undef` is on: it is not in
`REACT_NATIVE_GLOBALS` and should not be anywhere else. `metro.config.js` is CommonJS because Metro
reads it through Node's CommonJS loader.

## The comment bans

Names and types are the documentation, so a comment survives only as a one-line fact about the world
outside this repository or as a pointer to a decision record. Three things a comment may never carry
are detectable by pattern, so the gate refuses them: a date, an attribution, and a JSDoc `@param` or
`@returns` tag.

- A measurement, a timing and a narrative of what the code used to do have no reliable pattern and
  stay a review matter.
- A pointer to a missing file is not checked by lint, because a comment names a path in prose.
  `pnpm run pointers:check` reads it. See `decisions/0009`.
- ESLint parses JavaScript and TypeScript only, so SQL migrations and the env example files are out
  of reach by construction. That is right for both. A migration is itself the record of a schema
  change, so a date in one is its subject. An example env file holds sample values.
- The date pattern needs a year next to a month, or a full ISO date, so "sow in April" and "the 2027
  season" in product data do not trip it.
- The bans are on over every tree, named on one block, and not on everywhere with holes cut out.
  `**/generated/**` is ignored: nobody hand-tidies a file whose first line says DO NOT EDIT, which is
  the condition the outside-world exception rests on. The prose a generator emits is in a string
  literal in its source, and ESLint reads comments and never the inside of a string. It is swept by
  hand in the generator's source, and nothing automated catches a drift.

## Ignored paths

`.vercel` holds build output and machine state from the Vercel CLI, including a copy of the engine's
bundle. `apps/app/android` and `apps/app/ios` are the generated native projects. ESLint reads no
`.gitignore`, so a directory git ignores is still walked. `.prettierignore` carries the same pair
for its own reason.

## What this rules out

- A ban stated in prose with nothing that fails.
- A block that sets `no-restricted-syntax` or `no-restricted-imports` without carrying the other
  bans forward.
- Reading a figure the design system owns, or a unit, from a literal in app source.
