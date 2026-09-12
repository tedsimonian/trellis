import { tokens } from '@trellis/design-tokens';

import { type Theme } from './device.js';
import { ACCOUNT_ROW, recognisedOn, type AppSurface, type ScrolledTo } from './surfaces.js';

/**
 * The script that walks a real phone to one surface, written out of the same
 * catalogue the browser route reads.
 *
 * The whole file is pure: it takes a surface, a palette, an application id and
 * the width of the panel being driven, and hands back the text of a Maestro
 * flow. Nothing here starts a process, reads a file or touches a phone, which
 * is what lets the surface-to-script mapping, the arrival check and every
 * refusal below be tested with no handset in the room.
 *
 * **Maestro rather than anything else, and the comparison is worth stating.**
 * Expo documents Maestro as the way to run end-to-end tests on EAS Workflows,
 * React Native's own documentation names it as well, and this repository
 * already drives a flow with it from `apps/app/.eas/workflows/e2e-test-android.yml`,
 * so it is the tool this project has already chosen rather than a new
 * dependency. Detox needs its test framework linked into a release build, which
 * would mean photographing a second APK that is not the one a gardener
 * installs. Appium needs a server and a UiAutomator2 driver this machine does
 * not have. Neither Expo nor React Native ships a driver of its own. Maestro
 * needs nothing on the phone beyond developer mode, drives the build that is
 * already there, and reads the same accessibility tree the browser route reads
 * through the DOM, so a step written once means the same thing on both routes.
 *
 * **What it cannot do is why some surfaces are refused.** A browser run reaches
 * a stand-in by writing a mark into `localStorage` from outside the app, before
 * the bundle loads. A phone has that store too, since 19 August 2026, but the
 * app installs it for itself in `harness-device-storage.harness.ts` and it lives
 * inside the process, so nothing this route can run has anywhere to write a
 * mark. Every one of them therefore reads as absent and the stand-in delegates
 * to the real module. `unreachableReason` below is that limit, written down
 * surface by surface.
 */

/**
 * How long the app has to draw its first screen, in milliseconds.
 *
 * Generous, because a development build fetches its whole JavaScript bundle
 * from Metro over Wi-Fi on the first launch after a change, and a run that
 * timed out on that would report a phone problem for a bundling one.
 */
const LAUNCH_TIMEOUT_MS = 180_000;

/**
 * How long a surface has to draw the words only it draws, in milliseconds.
 *
 * Shorter than the launch, because by this point the bundle is loaded and what
 * is being waited for is one screen transition.
 */
const ARRIVAL_TIMEOUT_MS = 30_000;

/**
 * How long the flow will wait for the screen to stop changing, in milliseconds.
 *
 * A ceiling rather than a wait. `waitForAnimationToEnd` returns the moment the
 * screen goes still, so this only decides how long a screen that never settles
 * holds the run up before it is called failed. Ten seconds is far longer than
 * any motion the design system states, whose longest is
 * `tokens.motion.duration.settle`, and short enough that a screen animating for
 * ever fails the run rather than hanging it.
 */
const SETTLE_CEILING_MS = 10_000;

/**
 * The four destinations, as the tab bar draws them.
 *
 * Restated rather than imported, the same way `ready.ts` restates the app's own
 * home screen and the sign-in screen's sentence for the browser route:
 * the app is bundled by Metro and this harness is run by Node, and the two
 * programs are kept apart on purpose. `TAB_LABELS` in `apps/app/src/day/copy.ts`
 * is where the app writes them.
 *
 * They double as `titledWhen` for every surface that is a destination, which is
 * what lets one field of the catalogue decide both halves of the arrival check.
 */
const TAB_TITLES = ['Tasks', 'Garden', 'Diary', 'You'] as const;

/** The destination every run starts from, which is home. */
const HOME_TAB = TAB_TITLES[0];

/** The destination the palette is set on. */
const SETTINGS_TAB = TAB_TITLES[3];

/**
 * The three answers the theme row cycles through, as the row states them.
 *
 * Restated for the reason `TAB_TITLES` is. `THEME_CHOICE_VALUES` in
 * `apps/app/src/theme-choice.ts` is the order they cycle in, and
 * `settingValueLabel` in `apps/app/src/settings.ts` is how each is written.
 *
 * The length is the press count: the row moves to the next answer on a press
 * and wraps at the end, so pressing it as many times as there are answers
 * reaches any of them from any of them.
 */
const THEME_ANSWERS = ['System', 'Light', 'Dark'] as const;

/**
 * Which of those answers each palette is.
 *
 * A `Record` rather than a lookup, so a third palette in `THEMES` fails to
 * typecheck here rather than quietly photographing the wrong one.
 */
const THEME_ANSWER_BY_PALETTE: Record<Theme, (typeof THEME_ANSWERS)[number]> = {
  light: 'Light',
  dark: 'Dark',
};

/** The row on the You tab that states the palette. `THEME` in `apps/app/src/you/copy.ts`. */
const THEME_ROW = 'Theme';

/**
 * A literal, as a regular expression that matches it and nothing else.
 *
 * Maestro treats every selector string as a regular expression and matches it
 * against the whole of an element's text, so a step naming a control called
 * `Why now?` would otherwise be asking for an optional `w`.
 *
 * @param value - The words a step or a surface named.
 * @returns The same words, with everything a regular expression would read escaped.
 */
export function literal(value: string): string {
  return value.replaceAll(/[\\^$.|?*+()[\]{}]/gu, (character) => `\\${character}`);
}

/**
 * The three readings of a name, narrowest first.
 *
 * The same three `controls.ts` uses on the browser side, in the same order and
 * for the same reasons, so a step that names one control there names the same
 * one here. `(?i)` is how the case is dropped: Maestro compiles the string with
 * the platform's own regular expression engine, and this design system draws
 * several labels in capitals.
 *
 * The order is what makes them safe. `You` matches the tab exactly, so the
 * widest reading is never reached for it and the day's own prose cannot be
 * pressed in its place.
 */
const READINGS: readonly ((escaped: string) => string)[] = [
  (escaped) => `(?i)${escaped}`,
  (escaped) => `(?i)${escaped}.*`,
  (escaped) => `(?i).*${escaped}.*`,
];

/**
 * A string as YAML holds it.
 *
 * A double-quoted YAML scalar is a superset of a JSON string, so this is exact
 * rather than approximate, and every pattern below carries backslashes.
 *
 * @param value - The string.
 * @returns It, quoted and escaped.
 */
function quoted(value: string): string {
  return JSON.stringify(value);
}

/**
 * A block of YAML, moved in by some number of spaces.
 *
 * @param block - The lines.
 * @param spaces - How far in they go.
 * @returns The block, indented.
 */
function indented(block: string, spaces: number): string {
  const pad = ' '.repeat(spaces);
  return block
    .split('\n')
    .map((line) => (line.length === 0 ? line : `${pad}${line}`))
    .join('\n');
}

/**
 * A selector, as the lines Maestro reads one from.
 *
 * @param pattern - The text pattern.
 * @param extra - Any further properties, already written as YAML lines.
 * @returns The lines.
 */
function selector(pattern: string, extra: readonly string[] = []): string {
  return [`text: ${quoted(pattern)}`, ...extra].join('\n');
}

/**
 * A pattern that matches this text anywhere inside an element, whatever its case.
 *
 * What a surface's own sentence is looked for with. The browser route reads the
 * whole screen's text at once and asks whether the sentence is in it; Maestro
 * reads one element at a time, so the sentence is matched inside an element
 * instead.
 *
 * @param value - The sentence a surface is recognised by.
 * @returns The pattern.
 */
function anywhere(value: string): string {
  return `(?i).*${literal(value)}.*`;
}

/**
 * One reading of a press: refuse it if it is ambiguous, then press it.
 *
 * `pickControl` on the browser side requires exactly one match and reports the
 * several it found. The phone's equivalent is asking whether a second element
 * matches the same pattern, which is what the `index: 1` assertion is. A step
 * that has become ambiguous fails the run rather than pressing something at
 * random, because a picture of the wrong screen filed under the right name is
 * the failure this whole instrument exists to prevent.
 *
 * @param pattern - This reading's pattern.
 * @returns The two commands, indented ready to sit under `commands:`.
 */
function pressCommands(pattern: string): string {
  return [
    `- assertNotVisible:\n${indented(selector(pattern, ['index: 1']), 4)}`,
    `- tapOn:\n${indented(selector(pattern), 4)}`,
  ].join('\n');
}

/**
 * One reading of a press, guarded so only the narrowest match ever runs.
 *
 * Every block asks two things and the second is what makes them exclusive: this
 * reading matches something, and the reading immediately narrower than it does
 * not. The readings nest, so that is all that is needed, and a name not matched
 * from its beginning was not matched exactly either.
 *
 * **The widest block is guarded the same way as the others**, which it was not
 * until it was run on a phone. Maestro evaluates each block's `when` against the
 * screen as it is at that moment rather than against the screen the step began
 * on, so a widest block carrying only the `notVisible` half fires *after* a
 * narrower block has already pressed and the screen has moved on: the control it
 * is looking for is gone, which is exactly what its guard reads as permission to
 * go. Measured on the captain's phone on 14 August 2026, pressing `The whole
 * season`: the sheet opened, the control went with it, and the widest block then
 * failed the run looking for a control that had already done its job.
 *
 * **One `notVisible` and not one per reading above it**, because a `when` is a
 * YAML mapping and a second key of the same name would silently replace the
 * first.
 *
 * @param pattern - This reading's pattern.
 * @param narrower - The reading immediately narrower than this one, if any.
 * @returns The conditional block.
 */
function pressReading(pattern: string, narrower: string | null): string {
  const misses = narrower === null ? [] : [`notVisible:\n${indented(selector(narrower), 2)}`];
  return [
    '- runFlow:',
    '    when:',
    indented([...misses, `visible:\n${indented(selector(pattern), 2)}`].join('\n'), 6),
    '    commands:',
    indented(pressCommands(pattern), 6),
  ].join('\n');
}

/**
 * A scroll to the control a press is about, taken only when it is off screen.
 *
 * **The browser route has always done this and the phone route did not, which
 * is the whole of the difference.** `clickByName` in `chrome.ts` presses through
 * the developer tools, which bring the element into view before the click, so a
 * step naming a control below the fold works there without saying anything. On
 * a phone nothing scrolls unless a command scrolls it, so the same step
 * asserted that a row it could not see was visible and stopped the run. This
 * file's own principle is that a step written once means the same thing on both
 * routes, and this is what makes that true of a control below the fold.
 *
 * **Measured on the captain's own handset on 17 August 2026**, on the purpose
 * row at the foot of a space, on both panels of an SM-F956N. The unfolded panel
 * is 823dp tall, which is 82dp shorter than the folded one and 11dp shorter
 * than the 812dp every design card is drawn at, so unfolding a phone reads as
 * more room and is vertically less. A flow that assumes a row is on screen is
 * assuming a height no panel of that handset has.
 *
 * **Guarded on the control being off screen, and that guard is not decoration.**
 * Maestro's own scroll takes a control that is partly visible and scrolls it
 * fully into view, which would move a screen the shutter is about to
 * photograph: `task-detail-expanded` presses a disclosure that opens in place,
 * so the last press before the picture is on the very screen being taken.
 * Scrolling only what cannot be seen at all leaves every such screen where the
 * gardener would find it.
 *
 * `optional` keeps the failure legible rather than letting it through: a
 * control the app no longer draws is reported by the assertion below this,
 * which names the step, rather than by a scroll that ran out of screen.
 *
 * @param widest - The widest reading of the control's name.
 * @returns The conditional scroll.
 */
function scrollIntoReach(widest: string): string {
  return [
    '- runFlow:',
    '    when:',
    indented(`notVisible:\n${indented(selector(widest), 2)}`, 6),
    '    commands:',
    '      - scrollUntilVisible:',
    '          element:',
    indented(selector(widest), 12),
    '          direction: DOWN',
    '          optional: true',
  ].join('\n');
}

/**
 * One press, in all three readings of the name, narrowest first.
 *
 * Three blocks rather than one, because Maestro cannot narrow a match the way
 * `pickControl` does and a single widest pattern would press whichever element
 * the tree happened to list first. Each block runs only when every reading above
 * it found nothing, so exactly one of the three ever runs.
 *
 * Every block being conditional means a name the phone offers under none of the
 * three readings would be skipped in silence, so the whole step opens by
 * asserting the widest reading is on the screen at all. That is where a step
 * naming a control the app no longer draws is reported, at the step rather than
 * three commands later at the arrival check, and it is read before any of the
 * three blocks has had a chance to change the screen.
 *
 * @param step - The accessible name the catalogue gave.
 * @returns The YAML for that press, with no comment over it.
 */
function pressBlocks(step: string): string {
  const escaped = literal(step);
  const patterns = READINGS.map((reading) => reading(escaped));
  const widest = patterns.at(-1) ?? anywhere(step);
  return [
    scrollIntoReach(widest),
    '- assertVisible:',
    indented(selector(widest), 4),
    ...patterns.map((pattern, index) => pressReading(pattern, patterns[index - 1] ?? null)),
    '- waitForAnimationToEnd:',
    `    timeout: ${String(SETTLE_CEILING_MS)}`,
  ].join('\n');
}

/**
 * One of the surface's own steps, under a comment saying which it is.
 *
 * @param step - The accessible name the catalogue gave.
 * @param ordinal - Which step of the surface it is.
 * @param total - How many steps the surface has.
 * @returns The YAML.
 */
function step(step_: string, ordinal: number, total: number): string {
  return [`# Step ${String(ordinal)} of ${String(total)}: ${step_}`, pressBlocks(step_)].join('\n');
}

/**
 * A destination's name as the tab bar really states it, whatever case it is in.
 *
 * The bar draws its four labels in capitals, so the accessible name of the
 * Tasks tab is `TASKS` while `TAB_TITLES` holds the word the product says.
 * Measured on the captain's phone on 14 August 2026: the accessibility tree
 * carries `TASKS`, `GARDEN`, `DIARY` and `YOU`, each on a `Button` whose child
 * `TextView` repeats it. Maestro turns out to compare without case anyway, and
 * to fold that pair into one match, but neither is written down anywhere, and
 * the check every picture's honesty rests on does not lean on an undocumented
 * default.
 *
 * @param titles - The destinations to match, which is one of them or all four.
 * @returns The pattern.
 */
function tabPattern(titles: readonly string[]): string {
  return `(?i)^(${titles.map(literal).join('|')})$`;
}

/**
 * A wait for the tab bar to be up with one named destination current.
 *
 * The tab bar is the only thing in this app that sets `accessibilityState`'s
 * `selected`, so an element that is both named after a destination and selected
 * is the tab bar's own mark and nothing else.
 *
 * @param tab - The destination that has to be current.
 * @param timeout - How long to wait, in milliseconds.
 * @returns The YAML.
 */
function waitForTab(tab: string, timeout: number): string {
  return [
    '- extendedWaitUntil:',
    '    visible:',
    indented(selector(tabPattern([tab]), ['selected: true']), 6),
    `    timeout: ${String(timeout)}`,
  ].join('\n');
}

/**
 * What every run starts from.
 *
 * A cold launch, so a screen the last run left up cannot be photographed as
 * this one, and a screen pushed over a destination is popped without having to
 * be navigated out of.
 *
 * **`clearState` is deliberately absent.** It is `pm clear`, which would take
 * the gardener's cached session and their whole season off their own phone and
 * leave them to sign in and answer onboarding again. That is why the signed-out
 * surfaces are refused rather than photographed; see `unreachableReason`.
 */
const COLD_LAUNCH = [
  '# A cold launch, so the last run cannot leave a screen up for this one. No',
  "# `clearState`: it is `pm clear`, which would take the gardener's own session",
  '# and season off their phone.',
  '- stopApp',
  '- launchApp',
].join('\n');

/**
 * The palette, set through the app's own control rather than asked of a person.
 *
 * The theme row on the You tab states its answer and moves to the next one on a
 * press, and the three answers cycle, so pressing it as many times as there are
 * answers reaches any of them from any of them. Pressing only while the wanted
 * answer is not already showing is what makes that count safe to state.
 *
 * **The app's own setting rather than the phone's.** `resolveScheme` in
 * `apps/app/src/ambient-scheme.ts` reads the operating system's appearance only
 * while the gardener has chosen `system`, so setting Android's own night mode
 * would decide nothing the moment the row says Light or Dark. The row is also
 * the control a gardener would use, which is the whole reason it exists.
 *
 * **One condition this cannot set, and it is the light in the room.** The same
 * module forces the app light above a measured illuminance, whatever the row
 * says, because a dark surface stops being legible in bright light. A phone
 * photographed in the sun therefore draws light while the row reads Dark, and
 * no command can tell it otherwise. The README says where to put the phone.
 *
 * @param theme - The palette to set.
 * @returns The YAML.
 */
function palette(theme: Theme): string {
  const wanted = anywhere(`${THEME_ROW}, ${THEME_ANSWER_BY_PALETTE[theme]}`);
  const anyAnswer = `(?i)${literal(THEME_ROW)}, (${THEME_ANSWERS.map(literal).join('|')})`;
  return [
    `# The palette, set on the app's own theme row rather than asked of a person.`,
    pressBlocks(SETTINGS_TAB),
    '- repeat:',
    `    times: ${String(THEME_ANSWERS.length)}`,
    '    commands:',
    '      - runFlow:',
    '          when:',
    `            notVisible:\n${indented(selector(wanted), 14)}`,
    '          commands:',
    `            - tapOn:\n${indented(selector(anyAnswer), 16)}`,
    '- assertVisible:',
    indented(selector(wanted), 4),
  ].join('\n');
}

/**
 * The return to home after the palette has been set.
 *
 * Every surface's steps are written as though the app had just been reloaded
 * onto home, which is what the browser route gives them. Setting the palette
 * takes the phone to the You tab, so it is brought back before a step is
 * pressed, and a surface then reads the same whichever palette ran first.
 *
 * @returns The YAML.
 */
function backHome(): string {
  return [
    `# Back to ${HOME_TAB}, which is where every surface's steps are written from.`,
    pressBlocks(HOME_TAB),
    waitForTab(HOME_TAB, ARRIVAL_TIMEOUT_MS),
  ].join('\n');
}

/**
 * The lines this route recognises a surface by.
 *
 * `drawnWhen` describes the surface as the browser route stages it, on the
 * seeded garden. A phone drives the gardener's own garden, so a surface
 * recognised by seeded data needs the same claim made against product copy
 * instead, which is what `drawnWhenOnDevice` carries. Two surfaces of the same
 * screen still take different sentences, because the check is per surface.
 *
 * A surface naming several lines is recognised by every one of them, in the
 * order it wrote them, which is the order they are drawn down the screen; see
 * `DrawnWhen` in `surfaces.ts`. `drawnWhenOnDevice` stays one line, because it
 * is a claim about a garden this route cannot see rather than about how the
 * screen arrives.
 *
 * `recognisedOn` in `surfaces.ts` is where that rule is written, so that the
 * wait this route really makes and the check that refuses a run for a line
 * nothing writes any more cannot disagree about what is being waited for.
 *
 * @param surface - The surface being reached.
 * @returns The lines to wait for, in the order they are drawn.
 */
function recognisedBy(surface: AppSurface): readonly [string, ...string[]] {
  const [first, ...rest] = recognisedOn(surface, 'device');
  return [first.line, ...rest.map((one) => one.line)];
}

/**
 * The words a surface below the fold scrolls down to.
 *
 * A surface that names the sentence its picture starts at is scrolled to that,
 * and one that names an end of the box is scrolled to the sentence it is
 * recognised by, which is the subject that put it below the fold in the first
 * place.
 *
 * @param scrolledTo - Where the surface says its picture is taken from.
 * @param surface - The surface being reached.
 * @returns The sentence to scroll until.
 */
function scrolledUntil(scrolledTo: ScrolledTo, surface: AppSurface): string {
  if (scrolledTo !== 'foot') return scrolledTo.headOf;
  // The last of them, because they are written in the order they are drawn down
  // the screen, so the last is the furthest from the fold and reaching it
  // reaches every one above it.
  const recognised = recognisedBy(surface);
  return recognised[recognised.length - 1] ?? recognised[0];
}

/**
 * The scroll a surface below the fold needs.
 *
 * `scrollUntilVisible` rather than a blind scroll to an end of the box, because
 * the subject is known and scrolling until it is on screen both reaches it and
 * proves it is there. `garden-plot.html` argues for the purpose row being below
 * the fold rather than apologising for it, so a route that could not scroll
 * could never review it.
 *
 * A phone stops as soon as the words are on the screen where the browser route
 * puts them at the head of the box, and that difference is the same one the
 * whole device route carries: it drives a real handset to a screen rather than
 * reproducing a rectangle.
 *
 * @param surface - The surface being reached.
 * @returns The YAML, or null when the surface is photographed as it lands.
 */
function scroll(surface: AppSurface): string | null {
  const scrolledTo = surface.scrolledTo;
  if (scrolledTo === undefined) return null;
  return [
    '# Below the fold on purpose, so the run scrolls to the words it is named after.',
    '- scrollUntilVisible:',
    '    element:',
    indented(selector(anywhere(scrolledUntil(scrolledTo, surface))), 6),
    '    direction: DOWN',
  ].join('\n');
}

/**
 * The width from which the four destinations stand on the leading edge as a
 * rail rather than at the foot as a bar, in density-independent pixels.
 *
 * Read off the same token the app reads. `railBeside` in
 * `apps/app/src/layout/width.ts` is the app's own reader of
 * `layout.bandMediumFrom`, and `component-navigation-rail.html` is where the
 * design system states it, so a threshold moved in the design system moves this
 * route with it rather than leaving a number here to be found later.
 */
const RAIL_FROM_DP = tokens.layout.bandMediumFrom;

/**
 * Whether the four destinations stand beside the content on a panel this wide.
 *
 * @param widthDp - The panel's width in density-independent pixels.
 * @returns True where the rail is drawn rather than the bar.
 */
function railBeside(widthDp: number): boolean {
  return widthDp >= RAIL_FROM_DP;
}

/**
 * The destination a pushed screen was pushed from.
 *
 * Read off the surface's own steps rather than declared beside them, because
 * the steps are the walk that reached it: a run opens on home and every press
 * of a destination moves where it stands, so the last destination it pressed is
 * the destination it was on when the screen was pushed. A surface that pressed
 * none of them never left home.
 *
 * That is exactly what the rail draws as current while the pushed screen is up,
 * which is why it can be asserted rather than guessed at.
 *
 * @param surface - The surface being reached.
 * @returns The destination's name, as the bar and the rail draw it.
 */
function pushedFrom(surface: AppSurface): string {
  const walked = surface.steps.filter((named) => (TAB_TITLES as readonly string[]).includes(named));
  return walked.at(-1) ?? HOME_TAB;
}

/**
 * The check that one named destination is the current one.
 *
 * @param tab - The destination.
 * @param why - The comment over it, saying what is being claimed and why.
 * @returns The YAML.
 */
function currentIs(tab: string, why: string): string {
  return [
    `# ${why}`,
    '- assertVisible:',
    indented(selector(tabPattern([tab]), ['selected: true']), 4),
  ].join('\n');
}

/**
 * The check that no destination at all is the current one.
 *
 * @param why - The comment over it, saying what is being claimed and why.
 * @returns The YAML.
 */
function noneCurrent(why: string): string {
  return [
    `# ${why}`,
    '- assertNotVisible:',
    indented(selector(tabPattern(TAB_TITLES), ['selected: true']), 4),
  ].join('\n');
}

/**
 * The chrome check for a surface with a screen pushed over a destination.
 *
 * **The two arrangements pose different questions and only one of them was
 * being asked.** The bar and a pushed screen want the same edge of one column,
 * so `navigation.tsx` takes the bar away and nothing is current. The rail is on
 * the other axis and nothing competes, so the same file deliberately keeps it,
 * and the destination the gardener came from is still marked. Asserting that
 * nothing is current is therefore true of a bar and false of a rail, which on
 * the captain's SM-F956N made eight of the eighteen pictures at 707dp
 * unobtainable on 17 August 2026: the run reached the right screen and then
 * refused to photograph it.
 *
 * On a rail the check is the stronger of the two claims rather than a weaker
 * one. It names which destination has to be current instead of only asking that
 * some destination is, so a pushed screen reached from the wrong tab still
 * fails.
 *
 * @param surface - The surface being reached.
 * @param widthDp - The panel's width in density-independent pixels.
 * @returns The YAML.
 */
function pushedChrome(surface: AppSurface, widthDp: number): string {
  const from = pushedFrom(surface);
  if (!railBeside(widthDp)) {
    return noneCurrent(
      `${surface.titledWhen} is pushed over ${from}, and under ${String(RAIL_FROM_DP)}dp the bar goes away behind a pushed screen, so no destination is current.`,
    );
  }
  return currentIs(
    from,
    `${surface.titledWhen} is pushed over ${from}, and from ${String(RAIL_FROM_DP)}dp the rail stays beside a pushed screen, so ${from} is still the current destination.`,
  );
}

/**
 * The chrome check, which is what `titledWhen` becomes on a phone.
 *
 * On the web the second check is the browser's own title, which React
 * Navigation writes from the innermost focused route. A phone has no document
 * title, and every navigator in this app runs with `headerShown: false`, so the
 * route's name is drawn nowhere and cannot be read. The tab bar is what can be:
 * the current destination is the only element in the app that is selected.
 *
 * So a surface whose title is one of the four destinations has to be that
 * destination with its own mark on, a surface that covers the chrome outright
 * has to show nothing current, and a pushed screen asks whichever question its
 * panel's arrangement of the destinations actually poses.
 *
 * @param surface - The surface being reached.
 * @param widthDp - The panel's width in density-independent pixels.
 * @returns The YAML.
 */
function chrome(surface: AppSurface, widthDp: number): string {
  if (surface.coversTheTabBar === true) {
    return noneCurrent(
      `${surface.titledWhen} is under this surface, which covers the whole window, so no destination is current at either width.`,
    );
  }
  const tab = TAB_TITLES.find((title) => title === surface.titledWhen);
  if (tab === undefined) return pushedChrome(surface, widthDp);
  return currentIs(
    tab,
    `${tab} is a destination, so the destinations are drawn and it is the current one.`,
  );
}

/**
 * The two checks before the shutter.
 *
 * The words only this surface draws, then the chrome the surface sits in. Both,
 * because the browser route learned on 2026-08-11 that neither is enough on its
 * own: the Garden screen embeds the day's own card, so a run that watched for
 * the day's own words photographed Garden and filed it as Tasks.
 *
 * @param surface - The surface being reached.
 * @param widthDp - The panel's width in density-independent pixels.
 * @returns The YAML.
 */
function arrival(surface: AppSurface, widthDp: number): string {
  return [
    '# The picture is named after a surface, so the surface has to be the one on screen.',
    // One block per line the surface names, because Maestro takes one selector
    // per wait and a surface naming several is on screen only once every one of
    // them is. A surface naming one writes the one block it always wrote.
    ...recognisedBy(surface).map((words) =>
      [
        '- extendedWaitUntil:',
        '    visible:',
        indented(selector(anywhere(words)), 6),
        `    timeout: ${String(ARRIVAL_TIMEOUT_MS)}`,
      ].join('\n'),
    ),
    chrome(surface, widthDp),
    '- waitForAnimationToEnd:',
    `    timeout: ${String(SETTLE_CEILING_MS)}`,
  ].join('\n');
}

/** One thing a flow looks for that only the gardener's own garden can offer. */
export interface Subject {
  /** The pattern the flow looks for it with, as Maestro names it in its output. */
  readonly pattern: string;
  /** The words behind that pattern, for a person to read. */
  readonly words: string;
}

/**
 * What a flow looks for that a quiet garden may simply not have.
 *
 * The sentence the surface is recognised by, and every control it presses that
 * is not one of the four destinations. Those are the only things in a flow
 * whose absence is a true statement about a garden rather than about the
 * instrument: a destination is drawn on every signed-in screen, the theme row
 * is on the You tab whatever the season is doing, and a job card is there only
 * while there is a job.
 *
 * Maestro prints the pattern of the command it stopped on, so this is what lets
 * a run tell a garden with nothing to do from a phone that went somewhere else.
 * `SURFACES.md` names the three surfaces this bites today.
 *
 * @param surface - The surface being reached.
 * @returns The subjects, in the order the flow looks for them.
 */
export function subjectsOf(surface: AppSurface): readonly Subject[] {
  const own = surface.steps.filter((named) => !(TAB_TITLES as readonly string[]).includes(named));
  return [...own, ...recognisedBy(surface)].map((words) => ({ pattern: anywhere(words), words }));
}

/**
 * Why a surface cannot be reached by driving a phone, when it cannot.
 *
 * Every reason but three is the same fact wearing a different name: a stand-in
 * is chosen by a mark the browser route writes from outside the app before the
 * bundle loads, and on a phone the store holding those marks is inside the app's
 * own process, so nothing here can write one and the real module runs. The
 * stand-ins are listed one by one anyway, because "which surfaces it cannot
 * reach and why" is a question a reviewer asks about a named surface rather than
 * about a mechanism.
 *
 * Two of the three are refusals rather than limits. The phone belongs to a
 * gardener, and a harness that borrows it must not sign them out of it or write
 * in their diary.
 *
 * The last is neither, and it is the one nothing about the app could lift: a
 * step is a string this catalogue names, and a row named by the gardener's own
 * account has no string a phone could be given.
 *
 * The order matters only for the message: a surface that trips two rules is
 * refused with the first, so the two refusals stand ahead of every limit. A
 * limit is a thing that could be lifted by changing the app; a refusal would
 * still stand if it were, and naming the limit instead would send a reader off
 * to lift something that would not help.
 */
const CANNOT_DRIVE: readonly {
  readonly holds: (surface: AppSurface) => boolean;
  readonly why: string;
}[] = [
  {
    holds: (surface) => !surface.signedIn,
    why: 'it is drawn with no session, and the only way to reach that on a phone is `clearState`, which would sign the gardener out and take their season with it. The web route photographs it against a stub session',
  },
  {
    holds: (surface) => surface.answersAJob === true,
    why: "reaching it answers one of the gardener's own jobs, which files a real entry in their own diary. The web route answers a stub, and this route must not answer a real one",
  },
  {
    holds: (surface) => surface.onboardingAt !== undefined,
    why: 'onboarding is opened by naming a screen, and `use-onboarding.harness.ts` reads that name out of a store only the app itself can write on a phone',
  },
  {
    holds: (surface) => surface.authAt !== undefined,
    why: 'the sign-in and sign-out states are driven by `google-auth.harness.ts`, which reads its state out of a store only the app itself can write on a phone',
  },
  {
    holds: (surface) => surface.fixtureGarden !== undefined,
    why: 'it is drawn on the fixture garden, which `use-garden.harness.ts` links in off a mark only the app itself can write on a phone',
  },
  {
    holds: (surface) => surface.notificationsAt !== undefined,
    why: 'the refused state is answered by `use-permission.harness.ts` off a mark only the app itself can write on a phone, and without one that stand-in hands the question to the platform, which cannot be driven into a refusal it has already been asked about',
  },
  {
    holds: (surface) => surface.reachAt !== undefined,
    why: 'what the account says about being reached is answered by `reach-account.harness.ts` off a mark only the app itself can write on a phone, and without one that stand-in reads the real account',
  },
  {
    holds: (surface) => surface.timeInvestmentAt !== undefined,
    why: 'the week behind the time investment row is answered by `time-investment-account.harness.ts` off a mark only the app itself can write on a phone, and without one that stand-in reads the real account',
  },
  {
    holds: (surface) => surface.diaryLoading === true,
    why: 'the diary is held unread by `use-diary.harness.ts` off a mark only the app itself can write on a phone',
  },
  {
    holds: (surface) => surface.noticeAt !== undefined,
    why: "the quiet strip's state is named by `notice.harness.ts` off a mark only the app itself can write on a phone, and four of the five cannot be arrived at on a phone either",
  },
  {
    holds: (surface) => surface.gardenReadAt !== undefined,
    why: "what the read of the gardener's garden answered is named by `restore.harness.ts` off a mark only the app itself can write on a phone, and without one the read really happens and has an answer of its own",
  },
  {
    holds: (surface) => surface.steps.includes(ACCOUNT_ROW),
    why: "it is reached through a row named by the gardener's own account, and a step is a string this catalogue writes down: the seeded stub has an address this harness knows, and a phone carries whatever the gardener really signed in with, which nothing here can name. `drawnWhenOnDevice` is no help either, because that says what a surface is recognised by once it has been reached rather than what has to be pressed to reach it",
  },
];

/**
 * Why this surface cannot be driven on a phone, or null when it can.
 *
 * @param surface - The surface asked for.
 * @returns The reason, written as the second half of a sentence, or null.
 */
export function unreachableReason(surface: AppSurface): string | null {
  return CANNOT_DRIVE.find((rule) => rule.holds(surface))?.why ?? null;
}

/**
 * Every surface the driven route can reach.
 *
 * @param surfaces - The catalogue, or whatever a run asked for out of it.
 * @returns The ones with no refusal against them, in catalogue order.
 */
export function drivable(surfaces: readonly AppSurface[]): readonly AppSurface[] {
  return surfaces.filter((surface) => unreachableReason(surface) === null);
}

/**
 * The application identifier, read out of the file that declares it.
 *
 * `apps/app/app.config.ts` is where the id lives and it says why it is
 * permanent. It is read rather than restated, because a second copy would be a
 * second thing to change on the day it moved, and a flow naming the wrong
 * package launches nothing while reporting that the app never drew.
 *
 * @param source - The text of `app.config.ts`.
 * @returns The identifier.
 * @throws {Error} When the declaration is no longer there to read.
 */
export function appIdIn(source: string): string {
  const id = /^const APP_ID = '([^']+)';$/mu.exec(source)?.[1];
  if (id === undefined) {
    throw new Error(
      "apps/app/app.config.ts no longer declares `const APP_ID = '...'`, so a flow has no package to launch. Read the new declaration and change `appIdIn`.",
    );
  }
  return id;
}

/**
 * What the flow says about itself before it does anything.
 *
 * @param surface - The surface it reaches.
 * @param theme - The palette it sets.
 * @param appId - The package it launches.
 * @returns The header, ending at the document separator.
 */
function header(surface: AppSurface, theme: Theme, appId: string): string {
  return [
    '# Generated by tools/visual-harness. Do not edit this file: edit src/flow.ts.',
    '#',
    `# ${surface.name}, ${theme}. ${surface.summary}`,
    '#',
    '# Run it by hand with `maestro test <this file>` when a capture fails and you',
    '# want to watch where it stops.',
    `appId: ${quoted(appId)}`,
    '---',
  ].join('\n');
}

/**
 * The whole flow that reaches one surface in one palette.
 *
 * Cold launch, wait for home, set the palette, come back to home, press the
 * surface's own steps, then check twice that the surface is the one on screen.
 * The picture is taken afterwards by `adb`, because Maestro's own screenshot
 * writes into its workspace and the file naming here belongs to the harness.
 *
 * **The panel's width is an argument because the chrome is not the same on
 * every panel.** From `layout.bandMediumFrom` the four destinations stand
 * beside the content as a rail instead of at the foot as a bar, and the rail
 * stays up behind a pushed screen where the bar goes away, so what the flow can
 * truthfully assert about a pushed screen depends on which panel it is being
 * driven on. `pushedChrome` says the rest.
 *
 * @param surface - The surface to reach.
 * @param theme - The palette to draw it in.
 * @param appId - The package to launch.
 * @param widthDp - The width of the panel being driven, in density-independent pixels.
 * @returns The flow, as the text of a `.yaml` file.
 * @throws {Error} When the surface cannot be driven on a phone.
 */
export function flowFor(surface: AppSurface, theme: Theme, appId: string, widthDp: number): string {
  const refused = unreachableReason(surface);
  if (refused !== null) {
    throw new Error(`${surface.name} cannot be driven on a phone, because ${refused}.`);
  }
  const blocks = [
    header(surface, theme, appId),
    COLD_LAUNCH,
    waitForTab(HOME_TAB, LAUNCH_TIMEOUT_MS),
    palette(theme),
    backHome(),
    ...surface.steps.map((named, index) => step(named, index + 1, surface.steps.length)),
    scroll(surface),
    arrival(surface, widthDp),
  ];
  return `${blocks.filter((block): block is string => block !== null).join('\n\n')}\n`;
}
