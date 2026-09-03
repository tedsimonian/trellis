import { join } from 'node:path';
import type { Server } from 'node:http';

import { REPO_ROOT } from '@trellis/config';
import { tokens } from '@trellis/design-tokens';

import * as chrome from './chrome.js';
import { LOOPBACK, serveFiles } from './server.js';

/**
 * Two sans faces, served to both sides of the comparison out of two files.
 *
 * Neither side names a file for its text. The prototype's stylesheet asks for
 * `system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`, and the app asks
 * for nothing at all, because a text step of the type scale deliberately carries
 * no family: the design system leaves the text face to the platform, which is
 * San Francisco on iOS and Roboto on Android. React Native Web then fills that
 * absence with a stack of its own.
 *
 * On a phone those two stacks land on one face. In headless Chrome on Linux they
 * do not: `system-ui` resolves through fontconfig to DejaVu Sans while the app's
 * stack reaches Liberation Sans, and DejaVu is the wider of the two. Measured on
 * 2026-08-14 over four strings on two surfaces, at steps both sides declare
 * identically, every prototype string came out about 15 per cent wider than the
 * app's. That moves every glyph edge in every text-bearing picture, which is what
 * a structural similarity score over a lightness plane is most sensitive to, and
 * it moves whole blocks by changing where a line wraps.
 *
 * So the harness pins one face and hands it to both pages. **Both sides load the
 * same file rather than resolve the same name**, because resolving a name is the
 * failure this exists to remove: a stack that ends in a generic keyword answers
 * with whatever the machine has installed, and no two machines have the same set.
 *
 * The pin is here and not in the product. The app must not gain a hardcoded
 * family to satisfy a capture tool, and `ds-shared.css` is the design project's
 * own file, shared byte for byte with the prototype and not this repository's to
 * change. Nothing about the phone changes, because nothing on the phone reads any
 * of this.
 */

/**
 * The face, and why this one.
 *
 * Roboto, because it is what both sides already resolve to on a real Android
 * handset: the app's text steps take the platform sans, which on Android is
 * Roboto, and the prototype's own stack names Roboto before it reaches the
 * generic. Pinning it makes the two pictures agree on the face the product
 * actually draws, rather than on a third face chosen for a capture tool's
 * convenience.
 *
 * The variable cut rather than the static family, because the text steps ask for
 * weights 400, 600 and 700 and Roboto ships no static semi-bold. A static set
 * would have Chrome answer 600 with the 700 cut, which is neither what the token
 * document asks for nor what a handset draws: Android 12 and later carry this
 * same variable file and render a true 600.
 *
 * It does not live in `apps/app/assets/fonts`, because that directory is the
 * phone's binary and nothing here ships. The README beside the file records where
 * it came from, its checksum and its licence.
 */
const FACE_DIRECTORY = join(REPO_ROOT, 'tools/visual-harness/assets/fonts');

/** The file, named exactly as Google Fonts publishes it. */
const FACE_FILE = 'Roboto[wdth,wght].ttf';

/** The face itself, for the checks that it is the file the README beside it records. */
export const PINNED_FACE_PATH = join(FACE_DIRECTORY, FACE_FILE);

/**
 * The family the injected stylesheet declares.
 *
 * A name of the harness's own rather than `Roboto`, so that a picture can never
 * be drawn by a Roboto the capture machine happens to have installed. A name
 * nothing else declares can only be answered by the served file.
 */
const FACE_FAMILY = 'Trellis Harness Sans';

/**
 * The weight axis of the file, as its own `fvar` table declares it.
 *
 * Stated as a range so that every weight the type scale asks for is drawn by this
 * file rather than synthesised from one cut of it. `pinned-face.test.ts` reads the
 * axis back out of the file, so this cannot drift away from what was committed.
 */
export const PINNED_FACE_WEIGHT_RANGE = '100 900';

/**
 * The second face, which is Google's own on Google's own control.
 *
 * `ds-shared.css` sets the sign-in button in `'Google Sans', Roboto,
 * system-ui, sans-serif`, and the app sets the same control in the copy of
 * Google Sans Medium it bundles for app verification. So one side names a file
 * and the other names a stack, and on a capture machine that stack resolves to
 * whatever is installed: the card's button was drawn in the machine's own sans
 * against the app's real Google Sans, which is a difference about this Linux box
 * rather than about the product.
 *
 * The app's own file is served rather than a second copy of it, because a face
 * committed twice is a face that can be updated once. It stays where its licence
 * and README sit, and `serveFiles` is what lets one server hand over two files
 * from two directories.
 *
 * Nothing about this reaches the app's page. React Native registers the face as
 * `GoogleSans-Medium`, which is one name and not a stack, so the app is already
 * drawing the file this serves and the rules below are inert there.
 */
const GOOGLE_FACE_PATH = join(REPO_ROOT, 'apps/app/assets/fonts/GoogleSans-Medium.ttf');

/** What the served file is called, which is what its own rule asks for. */
const GOOGLE_FACE_FILE = 'GoogleSans-Medium.ttf';

/** The family the card's own stack opens with, and so the name the face is declared under. */
const GOOGLE_FACE_FAMILY = 'Google Sans';

/**
 * The weight of that file, which is the one Google names.
 *
 * Medium is 500 and `.btn-google` asks for 500, so the file answers the rule
 * exactly rather than being thickened or thinned by the renderer. A static cut,
 * unlike the pinned Roboto, so the weight is a figure rather than a range.
 */
const GOOGLE_FACE_WEIGHT = '500';

/**
 * The width the face is pinned at, as a percentage of normal.
 *
 * The file carries a `wdth` axis running 75 to 100 with 100 as its default.
 * Neither side asks for a width, so pinning the default is what the browser would
 * do anyway; declaring it means a stylesheet that later asked for a condensed
 * width could not quietly narrow one side of a pair.
 */
const FACE_WIDTH = '100%';

/**
 * The port the face is served on when nothing says otherwise.
 *
 * Beside the prototype's own 4321 and well away from the Expo ports the app side
 * uses. `--face-port` moves it, which a second checkout capturing at the same
 * time needs.
 */
export const PINNED_FACE_PORT = 4322;

/** The element the injected stylesheet is given, so that pinning twice is one stylesheet. */
const STYLE_ELEMENT_ID = 'trellis-visual-harness-face';

/**
 * How long the browser is given to fetch the face, in milliseconds.
 *
 * It is one file off loopback, so this is a deadline rather than a wait: a page
 * that has not taken it by now is not going to.
 */
const FACE_LOAD_TIMEOUT_MS = 10_000;

/** How often the page is asked whether the face has arrived, in milliseconds. */
const FACE_LOAD_POLL_MS = 100;

/**
 * The size a weight is checked at, in CSS pixels.
 *
 * `document.fonts.check` needs a whole font shorthand and a size is part of one.
 * Which size makes no difference to the answer, because one file answers every
 * size.
 */
const FACE_CHECK_SIZE_PX = 16;

/**
 * Every weight the design system sets text in.
 *
 * Read off the token document rather than listed, because the question the check
 * asks is whether the pinned file covers what the product actually draws, and a
 * hand-written list would answer for a scale that has since moved. Display steps
 * are left out: those are the bundled serif, which is not what this pins.
 *
 * @returns Each distinct weight, once, lightest first.
 */
function textWeights(): readonly string[] {
  const weights = Object.values(tokens.type.scale)
    .filter((step) => step.family === 'text')
    .map((step) => step.weight);
  return [...new Set(weights)].sort((first, second) => Number(first) - Number(second));
}

/**
 * The address the face is served at.
 *
 * @param port - The port the face is served on.
 * @returns An absolute URL.
 */
function faceUrl(port: number, file: string = FACE_FILE): string {
  return `http://${LOOPBACK}:${String(port)}/${encodeURIComponent(file)}`;
}

/**
 * The stylesheet both pages are given first.
 *
 * Two rules beyond the face itself, and each side is answered by a different one.
 *
 * `--font-text` is the prototype's answer, and it has to be a rule rather than an
 * alias: `ds-shared.css` opens its text stack with `system-ui`, which is a CSS
 * generic keyword and therefore cannot be given an `@font-face` at all. The
 * property is declared once in that file and every sans rule in it reads the
 * property through `var()`, so overriding the property reaches all of them and
 * leaves `--font-display`, and with it the serif, exactly as it was.
 *
 * `html, body` is the floor under both, and is what a page declaring no family at
 * all would inherit.
 *
 * @param port - The port the face is served on.
 * @returns The stylesheet, as one line.
 */
function faceStylesheet(port: number): string {
  return [
    `@font-face{font-family:'${FACE_FAMILY}';src:url('${faceUrl(port)}') format('truetype');` +
      `font-weight:${PINNED_FACE_WEIGHT_RANGE};font-stretch:${FACE_WIDTH};font-style:normal;font-display:block}`,
    `@font-face{font-family:'${GOOGLE_FACE_FAMILY}';src:url('${faceUrl(port, GOOGLE_FACE_FILE)}') format('truetype');` +
      `font-weight:${GOOGLE_FACE_WEIGHT};font-style:normal;font-display:block}`,
    `:root{--font-text:'${FACE_FAMILY}',sans-serif!important}`,
    `:root{--font-google:'${GOOGLE_FACE_FAMILY}',sans-serif!important}`,
    `html,body{font-family:'${FACE_FAMILY}',sans-serif}`,
  ].join('');
}

/**
 * The one thing the page is asked, twice inside one pinning: which sans stacks
 * it is still resolving against the machine.
 *
 * **Derived from the page rather than listed here.** The two stacks this has to
 * cover belong to somebody else: one is the design system's, and the other is
 * React Native Web's own, which the app never writes down because a text step
 * declares no family. A list copied into this file would answer for the stacks as
 * they were on the day it was written.
 *
 * A stack is loose when it names something no `@font-face` in the document
 * answers, because that name can only be resolved against whatever the machine
 * has installed. A name a document face does answer is a file both sides already
 * load, which is what the bundled serif and Google's own button face are.
 *
 * **Only a stack that ends in a sans generic is looked at.** The generic at the
 * end of a stack is what its author fell back on, so it says what kind of face
 * the stack is for. That is what leaves the serif alone, even though `Iowan Old
 * Style` and `Georgia` are names the machine resolves too, and what leaves the
 * prototype's monospace rules alone.
 *
 * A declaration rather than a function expression of its own, because it is
 * asked twice inside one round trip and a second command to ask it again is
 * exactly what `pinSource` removed.
 */
const LOOSE_SANS_STACKS = `
    const looseSansStacks = () => {
      const GENERICS = ['serif','sans-serif','monospace','cursive','fantasy','system-ui','math','emoji','fangsong','ui-serif','ui-sans-serif','ui-monospace','ui-rounded'];
      const SANS_GENERICS = ['sans-serif','system-ui','ui-sans-serif'];
      const unquote = (name) => name.trim().replace(/^["']|["']$/g, '');

      const answered = new Set([family]);
      document.fonts.forEach((face) => answered.add(unquote(face.family)));

      const stacks = new Set();
      for (const node of document.querySelectorAll('*')) stacks.add(getComputedStyle(node).fontFamily);

      return [...stacks].filter((stack) => {
        const parts = stack.split(',').map(unquote).filter((part) => part.length > 0);
        if (!SANS_GENERICS.includes(parts[parts.length - 1])) return false;
        return parts.some((part) => !GENERICS.includes(part) && !answered.has(part));
      });
    };`;

/**
 * What one pinning of the page came to.
 *
 * A state rather than a message, because the whole of the work now happens
 * inside the page and every failure it can reach is named here and worded on the
 * way out.
 */
interface Pinned {
  /**
   * How it ended.
   *
   * `pinned` is the page drawing every loose text stack in the served file.
   * `unloaded` is a page that never took the face at all. `nothing-to-rewrite`
   * is a page asking for a loose stack that no rule declares, so there is
   * nothing to replace. `loose` is a page that still resolves a name against the
   * machine after the rewrite.
   */
  readonly state: 'pinned' | 'unloaded' | 'nothing-to-rewrite' | 'loose';
  /** The stacks still resolved against the machine, on the two states that name any. */
  readonly stacks: readonly string[];
}

/**
 * The page-side half of the pin, as one function the browser is asked for once.
 *
 * **Every check the four separate commands made is still made, in the same
 * order.** The stylesheet goes on, each weight is asked for, the page is waited
 * on until it reports every one of them arrived, the loose stacks are read, the
 * declarations behind them are rewritten, and the page is asked the same
 * question a second time. What changed on 24 August 2026 is that all of it is
 * one round trip rather than three to five: each browser command is a process of
 * its own talking to a bridge and costs about a fifth of a second whatever it
 * asks, and this runs before every picture in the run.
 *
 * **The load is asked for rather than left to layout.** A rule alone fetches
 * nothing: the browser fetches a face when something on the page is laid out in
 * it. `document.fonts.load` is the one call that starts that fetch without
 * waiting for a glyph to need it. It is then waited for rather than assumed,
 * because a face that arrives after the shutter is a picture drawn in the
 * fallback, which is the difference this closes. `font-display: block` keeps the
 * page from drawing text in a fallback while it waits, so nothing is
 * photographed mid-swap either. The deadline lives inside the page for the same
 * reason `waitUntilStill` runs its own: a poll made of browser commands samples
 * between two slow calls rather than watching the page.
 *
 * **The declaration is rewritten rather than the name aliased.** Giving each name
 * in a stack an `@font-face` of its own is the shorter answer and it does not
 * work: Chrome answers `-apple-system` and `BlinkMacSystemFont` with the system
 * font before it consults any face the document declared, so the alias is never
 * read. Measured on 2026-08-14, and the second reading below is what caught it.
 *
 * So a stack is replaced where it is written. A declaration lives in a stylesheet
 * rule rather than on an element, including React Native Web's own, which
 * compiles one atomic rule per distinct declaration, so one rewrite reaches every
 * element drawn in it now and every element drawn in it afterwards.
 *
 * A stylesheet from another origin refuses to hand over its rules at all, and the
 * prototype has one: the design file loads its serif from Google Fonts. Refusing
 * is the right answer and nothing here needs it, so it is stepped over.
 *
 * **A rewritten declaration keeps whatever priority it had.** Raising it to
 * `!important` looks harmless and is not: React Native Web gives a text element
 * one class carrying the fallback stack and a second carrying whatever family the
 * style asked for, and the second wins only by order. Made important, the first
 * one wins instead, and every display step on the screen is drawn in the pinned
 * sans. Measured on 2026-08-14, on `The garden`, which is the serif control this
 * whole change is checked against.
 *
 * **The page is asked a second time, and that is the check this module exists
 * for.** A rewrite is a claim about what a browser resolves, and such a claim
 * must not be taken on trust: the alias that came before it looked correct and
 * silently did nothing.
 *
 * @param port - The port the face is served on.
 * @param faces - The font shorthands every text step asks for.
 * @returns The source of an async function expression answering with a `Pinned`.
 */
function pinSource(port: number, faces: readonly string[]): string {
  return `async () => {
    const faces = ${JSON.stringify(faces)};
    const family = ${JSON.stringify(FACE_FAMILY)};

    const id = ${JSON.stringify(STYLE_ELEMENT_ID)};
    let style = document.getElementById(id);
    if (!style) {
      style = document.createElement('style');
      style.id = id;
      style.textContent = ${JSON.stringify(faceStylesheet(port))};
      document.head.appendChild(style);
    }
    for (const face of faces) document.fonts.load(face);

    const arrived = () => faces.every((face) => document.fonts.check(face));
    const rest = (ms) => new Promise((next) => setTimeout(next, ms));
    const deadline = performance.now() + ${String(FACE_LOAD_TIMEOUT_MS)};
    while (!arrived() && performance.now() < deadline) await rest(${String(FACE_LOAD_POLL_MS)});
    if (!arrived()) return { state: 'unloaded', stacks: [] };
${LOOSE_SANS_STACKS}

    const first = looseSansStacks();
    if (first.length === 0) return { state: 'pinned', stacks: [] };

    const flat = (value) => value.replace(/["']/g, '').replace(/\\s+/g, '');
    const wanted = new Set(first.map(flat));
    const pinned = "'" + family + "', sans-serif";

    const pending = [];
    for (const sheet of document.styleSheets) {
      try {
        pending.push(...sheet.cssRules);
      } catch {
        continue;
      }
    }
    let rewritten = 0;
    while (pending.length > 0) {
      const rule = pending.pop();
      if (rule.cssRules) pending.push(...rule.cssRules);
      if (!rule.style || !wanted.has(flat(rule.style.fontFamily ?? ''))) continue;
      rule.style.setProperty('font-family', pinned, rule.style.getPropertyPriority('font-family'));
      rewritten += 1;
    }
    for (const node of document.querySelectorAll('[style]')) {
      if (!wanted.has(flat(node.style.fontFamily ?? ''))) continue;
      node.style.setProperty('font-family', pinned, node.style.getPropertyPriority('font-family'));
      rewritten += 1;
    }
    if (rewritten === 0) return { state: 'nothing-to-rewrite', stacks: first };

    const second = looseSansStacks();
    return second.length === 0
      ? { state: 'pinned', stacks: [] }
      : { state: 'loose', stacks: second };
  }`;
}

/**
 * What a pinning that did not end pinned is reported as.
 *
 * @param pinned - What the page answered.
 * @param port - The port the face is served on, which one of the three names.
 * @returns The whole message.
 */
function pinFailure(pinned: Pinned, port: number): string {
  const drawn = pinned.stacks.join(' and ');
  if (pinned.state === 'unloaded') {
    return (
      `The page never took the pinned face from ${faceUrl(port)}. ` +
      'Check nothing else is on that port, and pass --face-port to move it.'
    );
  }
  if (pinned.state === 'nothing-to-rewrite') {
    return (
      `This page draws with ${drawn} and no stylesheet rule declares it, ` +
      'so there is nothing to rewrite and the two sides cannot be pinned to one face.'
    );
  }
  return (
    `The pinned face was served, but this page still draws with ${drawn}, ` +
    'so this side of the pair would be drawn in a face the other side does not have.'
  );
}

/**
 * Serves the face over loopback, for as long as the pages need it.
 *
 * A server rather than a `data:` URI on the rule itself, because the encoded file
 * is 650 kB and every browser command here crosses a command line, one argument
 * of which Linux caps at 128 kB.
 *
 * @param port - The port to bind.
 * @returns The running server.
 * @throws {Error} When the port is already answering.
 */
export async function servePinnedFace(port: number): Promise<Server> {
  return await serveFiles(
    { [FACE_FILE]: PINNED_FACE_PATH, [GOOGLE_FACE_FILE]: GOOGLE_FACE_PATH },
    FACE_FILE,
    port,
  );
}

/**
 * Draws whatever page the browser is on in the pinned face, and proves it did.
 *
 * Called once the surface is up rather than as the page loads, because the names
 * that have to be aliased are read off what the page is asking for and a page
 * that has drawn nothing is asking for nothing. What follows is a reflow, which
 * is why every caller waits for the page to go still afterwards.
 *
 * @param port - The port the face is served on.
 * @throws {Error} When the page never took the face, or took it and drew
 *   something else.
 */
export async function pinTextFace(port: number): Promise<void> {
  const faces = [
    ...textWeights().map((weight) => `${weight} ${String(FACE_CHECK_SIZE_PX)}px "${FACE_FAMILY}"`),
    `${GOOGLE_FACE_WEIGHT} ${String(FACE_CHECK_SIZE_PX)}px "${GOOGLE_FACE_FAMILY}"`,
  ];
  const pinned = await chrome.evaluate<Pinned>(pinSource(port, faces));
  if (pinned.state === 'pinned') return;
  throw new Error(pinFailure(pinned, port));
}
