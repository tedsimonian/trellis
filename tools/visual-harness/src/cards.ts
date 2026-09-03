import { access, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import * as chrome from './chrome.js';
import { cardOf } from './coverage.js';
import { captureFileName, DRAWN_FRAME, wordsFileName, type Frame, type Theme } from './device.js';
import { canvasColour } from './palette.js';
import { pinTextFace, servePinnedFace } from './pinned-face.js';
import { closeServer, LOOPBACK, serveDirectory } from './server.js';
import { PROTOTYPE_SURFACES, type Card, type PrototypeSurface } from './surfaces.js';
import { CARDS_DIRECTORY, SHARED_STYLESHEET } from './vendored-cards.js';
import { writeReading } from './words.js';

/**
 * The cards side: the design system's own drawings, served from the vendored
 * copy and photographed one phone specimen at a time.
 *
 * A card is a page of the design system rather than a running product. It draws
 * several phone specimens down one desktop column, with the reasoning between
 * them, and it carries no state machine: what moves a specimen is its own
 * script, bound to its own controls, so a surface is reached by pressing those
 * rather than by setting anything.
 *
 * **Every picture is of one specimen and never of the page around it.** The
 * words between the specimens are the design system talking to a designer, and
 * a picture of them laid over a picture of the app would be a comparison of two
 * different kinds of thing. `pinSpecimen` below is how one is cut out.
 */

/**
 * The port the cards are served on.
 *
 * Fixed for the reason `PROTOTYPE_PORT` is, and one above the pinned face's own
 * 4322 so the three servers this harness runs never collide.
 */
export const CARDS_PORT = 4323;

/**
 * The key the cards keep a reader's palette choice under.
 *
 * Declared in every card's own theme script as `KEY`. It is cleared rather than
 * read, because a card applies whatever it finds there on load and a choice
 * left behind by anything else would decide which palette a picture is filed
 * under.
 */
const THEME_KEY = 'trellis-ds-theme';

/**
 * The frame a card's own page is laid out in.
 *
 * `.page` in `ds-shared.css` is `max-width: 1180px` inside a 20px gutter each
 * side, so this is the first width at which a card reaches the layout the
 * design system draws it at. It also has to stay well clear of 412: `.phone` is
 * `width: 412px; max-width: 100%`, so a specimen laid out in a narrow viewport
 * is clamped below the width the same file gives it, and the geometry assertion
 * would then be refusing the harness rather than the card.
 *
 * The height is the drawn one and nothing reads it: a card's layout is a
 * function of its width alone, and the shutter takes its own frame below.
 */
const CARD_PAGE_FRAME: Frame = { width: 1280, height: DRAWN_FRAME.height };

/**
 * How long a card is given to arrive before the run gives up on its stylesheet.
 *
 * A second is far longer than a file served off loopback takes and far shorter
 * than a person waits, and the run fails with the real reason at the end of it
 * rather than photographing a white page. Read off nothing: it is a ceiling on
 * a wait rather than a figure anything is tuned to.
 */
const CARD_ARRIVES_MS = 1_000;

/** How often that wait looks again. */
const CARD_POLL_MS = 50;

/**
 * How long a specimen is given to settle after a press, in milliseconds.
 *
 * The slowest thing `ds-shared.css` declares is 0.32s, on `.screen .sheet`'s
 * own transform and on `.scrim`'s opacity, which are the two halves of a sheet
 * coming up. A CSS transition mutates no DOM, so `waitUntilStill` cannot see
 * one and this is what covers it.
 */
const TRANSITION_SETTLE_MS = 400;

/**
 * The stylesheet id the harness puts its own rules under.
 *
 * The same id the prototype route uses, for the same reason: one element to
 * find, and a second capture on one page replaces its contents rather than
 * stacking a second copy of them.
 */
const HARNESS_STYLE_ID = 'trellis-visual-harness';

/**
 * The top of the stacking order, which is the largest z-index CSS takes.
 *
 * The specimen is lifted over everything else on the card rather than over one
 * named thing, because a card is free to stack its own figures however it
 * likes and this has to be true of the next card as well as of these ones.
 */
const TOP_OF_THE_STACK = 2_147_483_647;

/** How exactly a measured box has to match, in decimal places. */
const MEASURED_PLACES = 2;

/** What a card was found to be drawing when it was asked. */
interface PaletteReading {
  /** Whether the card asks for the shared stylesheet at all. */
  readonly linked: boolean;
  /** Whether the browser loaded it. A link that 404s stays in the page with no sheet on it. */
  readonly loaded: boolean;
  /** What the page's own canvas came out as. */
  readonly canvas: string;
}

/** Where a specimen stands and how big it is, in CSS pixels. */
interface SpecimenBox {
  /** How many elements the selector matched. One, or the picture is of the wrong thing. */
  readonly matched: number;
  /** The box's left edge. */
  readonly left: number;
  /** The box's top edge. */
  readonly top: number;
  /** The box's width. */
  readonly width: number;
  /** The box's height. */
  readonly height: number;
}

/**
 * Every file the browser will ask the cards directory for.
 *
 * The shared stylesheet always, because every card loads it, and one card file
 * per catalogued surface that names a specimen.
 *
 * @param surfaces - The surfaces about to be captured.
 * @returns Each file once, in name order.
 */
function filesTheCaptureWillAskFor(surfaces: readonly PrototypeSurface[]): readonly string[] {
  const wanted = new Set([SHARED_STYLESHEET]);
  for (const surface of surfaces) {
    if (surface.card !== undefined) wanted.add(surface.card.file);
  }
  return [...wanted].sort();
}

/**
 * Which of those files the vendored copy does not hold.
 *
 * @param files - The files the capture will ask for.
 * @returns The ones that are not there, in the order they were asked about.
 */
async function whichAreNotVendored(files: readonly string[]): Promise<readonly string[]> {
  const missing: string[] = [];
  for (const file of files) {
    try {
      await access(join(CARDS_DIRECTORY, file));
    } catch {
      missing.push(file);
    }
  }
  return missing;
}

/**
 * Checks the vendored cards hold everything the browser will ask for.
 *
 * @param surfaces - The surfaces about to be captured.
 * @throws {Error} When the shared stylesheet or any card file is missing.
 */
async function checkCardsDirectory(surfaces: readonly PrototypeSurface[]): Promise<void> {
  const missing = await whichAreNotVendored(filesTheCaptureWillAskFor(surfaces));
  if (missing.length > 0) {
    throw new Error(
      `The vendored cards in ${CARDS_DIRECTORY} are missing ${missing.join(', ')}.\n` +
        'Refresh them with `pnpm cards:pull --from <a fresh pull of the design project>`,\n' +
        'which tools/visual-harness/README.md sets out in full.',
    );
  }
}

/**
 * Puts a card into one palette, having thrown away whatever choice it found.
 *
 * `data-theme` on the root element rather than a press on `.themebar`, because
 * the bar is a control of the card's own and pressing it stores the answer: a
 * run would then be deciding what the next run opens on. The attribute is what
 * every card's own script sets in the end, and
 * `:root:not([data-theme="light"]):not([data-theme="dark"])` in `ds-shared.css`
 * is the system-preference fallback, so an explicit one always wins.
 *
 * @param theme - The palette to draw in.
 * @returns The source of a function returning what the root now carries.
 */
function themeSource(theme: Theme): string {
  return `() => {
    try { window.localStorage.removeItem(${JSON.stringify(THEME_KEY)}); } catch (error) { /* private mode */ }
    document.documentElement.setAttribute('data-theme', ${JSON.stringify(theme)});
    return document.documentElement.getAttribute('data-theme');
  }`;
}

/**
 * Asks the page whether the design system's own stylesheet is really in force.
 *
 * Two readings rather than one, because they fail differently and a run has to
 * be able to say which happened. A card that never asked for the stylesheet is
 * a vendoring mistake; one that asked and did not get it is a serving mistake;
 * and a canvas that is neither palette's is the stylesheet arriving and the
 * palette not being applied.
 *
 * @returns The source of a function returning what it found.
 */
function paletteSource(): string {
  return `() => {
    const links = Array.prototype.slice.call(document.querySelectorAll('link[rel="stylesheet"]'));
    const shared = links.filter((link) => (link.getAttribute('href') || '').split('/').pop() === ${JSON.stringify(SHARED_STYLESHEET)});
    return {
      linked: shared.length > 0,
      loaded: shared.some((link) => link.sheet !== null),
      canvas: getComputedStyle(document.body).backgroundColor,
    };
  }`;
}

/**
 * Reads where a specimen stands and how big it is.
 *
 * The selector has to match exactly one element, and the count comes back so
 * that a run can say whether it matched none or several. The cards carry no
 * per-specimen identifier, so every selector is a structural path: a card
 * refreshed with a figure added above one of them has to fail loudly rather
 * than photograph the neighbour under this name.
 *
 * @param specimen - The CSS selector for the one `.screen` this surface is on.
 * @returns The source of a function returning the box.
 */
function specimenSource(specimen: string): string {
  return `() => {
    const found = document.querySelectorAll(${JSON.stringify(specimen)});
    if (found.length !== 1) return { matched: found.length, left: 0, top: 0, width: 0, height: 0 };
    const box = found[0].getBoundingClientRect();
    const place = (value) => Math.round(value * 100) / 100;
    return {
      matched: 1,
      left: place(box.left),
      top: place(box.top),
      width: place(box.width),
      height: place(box.height),
    };
  }`;
}

/**
 * Presses one of a specimen's own controls.
 *
 * Resolved inside the specimen rather than across the page, because a card
 * draws several specimens of one screen and the same control is on more than
 * one of them. Resolved again on every press, because the card's script redraws
 * its specimen and rebinds after each one, so a reference taken earlier is
 * pressing an element the page has already thrown away.
 *
 * @param specimen - The selector for the specimen.
 * @param click - The selector for the control, inside it.
 * @returns The source of a function returning how many it matched, or -1 where
 *          the specimen itself was not found.
 */
function clickSource(specimen: string, click: string): string {
  return `() => {
    const screens = document.querySelectorAll(${JSON.stringify(specimen)});
    if (screens.length !== 1) return -1;
    const found = screens[0].querySelectorAll(${JSON.stringify(click)});
    if (found.length === 0) return 0;
    found[0].click();
    return found.length;
  }`;
}

/**
 * The handset's own chrome, which a specimen draws and the app never can.
 *
 * `ds-shared.css` gives every `.screen` a `.statusbar` carrying a clock, a
 * signal, a wifi and a battery glyph, and a `.homebar` carrying the pill at the
 * foot. Those are the phone the drawing is standing in rather than anything the
 * product draws, and the app's own picture is of the app alone: nothing in
 * `apps/app` writes a time of day at the top of the screen, and a capture in a
 * browser has no operating system to draw one for it.
 *
 * So a comparison that read them made every pair drift on a line no app could
 * ever answer for. Measured on 2026-09-03 over the whole catalogue: the sign-in
 * pair scored shape 0.984 and colour 1.000 and was reported as drifted, and the
 * whole of the change was the card's own `18:20`.
 *
 * Hidden with `visibility` rather than removed, which is the same rule the
 * siblings are hidden by and for a second reason here: the strip keeps the room
 * it takes, so the specimen is still 812 tall and the picture is still the
 * rectangle the design system draws. What goes is the ink and the words, and
 * the app draws neither.
 */
const PHONE_CHROME: readonly string[] = ['.statusbar', '.homebar'];

/**
 * Cuts one specimen out of the card it is drawn on.
 *
 * The browser tool photographs the viewport and takes no element, so the
 * element is made into the viewport instead: everything else on the page is
 * hidden, the specimen is lifted to the top left corner, and the viewport is
 * resized to the specimen's own measured size. The result is the rectangle an
 * element capture would have been.
 *
 * `visibility` and never `display`, so the page is hidden rather than
 * relaid-out: a specimen whose ancestors had collapsed under it would be
 * photographed after a reflow the design system never draws.
 *
 * **What is hidden is every sibling along the specimen's own line of descent,
 * and never an ancestor of it.** Hiding `body > *` and turning the specimen's
 * subtree back on is the shorter rule and it takes the words with it:
 * `PAGE_SIDES` in `words.ts` carries `hidden` down the walk, so a subtree under
 * a hidden ancestor is buried whatever its own `visibility` says, and a
 * specimen pinned that way photographs correctly and reads as nothing at all.
 * Hiding the siblings instead leaves every ancestor visible, so the walk
 * descends to the specimen and reads it and nothing beside it, which is the
 * scoped reading this capture needs and no second walk to get it.
 *
 * The corner is squared off for the duration, because `.screen` is drawn with a
 * 30px radius inside a phone shell and the app draws no such shell: a rounded
 * corner over the canvas is a picture of the drawing's frame rather than of the
 * product.
 *
 * The handset's own chrome goes with it, for the same reason and by the same
 * rule; see `PHONE_CHROME`.
 *
 * @param specimen - The selector for the specimen.
 * @returns The source of a function that applies the rules, answering with how
 *   many siblings it hid, or -1 where the specimen was not found.
 */
function pinSource(specimen: string): string {
  const rules = [
    'html,body{margin:0!important;padding:0!important;overflow:hidden!important}',
    `${specimen}{position:fixed!important;top:0!important;left:0!important;margin:0!important;border-radius:0!important;z-index:${String(TOP_OF_THE_STACK)}!important}`,
    `${PHONE_CHROME.map((part) => `${specimen} ${part}`).join(',')}{visibility:hidden!important}`,
  ];
  return `() => {
    const id = ${JSON.stringify(HARNESS_STYLE_ID)};
    let style = document.getElementById(id);
    if (style === null) {
      style = document.createElement('style');
      style.id = id;
      document.head.appendChild(style);
    }
    style.textContent = ${JSON.stringify(rules.join(''))};

    const found = document.querySelectorAll(${JSON.stringify(specimen)});
    if (found.length !== 1) return -1;

    let hidden = 0;
    for (let node = found[0]; node.parentElement !== null; node = node.parentElement) {
      for (const sibling of node.parentElement.children) {
        if (sibling === node) continue;
        sibling.style.setProperty('visibility', 'hidden', 'important');
        hidden += 1;
      }
    }
    return hidden;
  }`;
}

/**
 * Hides everything on the card but the specimen, and proves it found one.
 *
 * @param surface - The surface being captured, for the sentence.
 * @param specimen - The selector for the specimen.
 * @throws {Error} When the selector no longer matches exactly one element.
 */
async function pinTheSpecimen(surface: PrototypeSurface, specimen: string): Promise<void> {
  const hidden = await chrome.evaluate<number>(pinSource(specimen));
  if (hidden >= 0) return;
  throw new Error(
    `${surface.name} names ${specimen} on its card, and that no longer matches exactly one element, so there is nothing to photograph.`,
  );
}

/**
 * Reads the palette, once the card is really on the display.
 *
 * `chrome.open` answers when the navigation was accepted rather than when the
 * document has parsed and its stylesheet has been fetched, so the first reading
 * of a run's first card can be of a page holding nothing at all: a cards
 * capture failed that way on 3 September 2026, naming a card that carries the
 * link it was said to be missing.
 *
 * Waiting is not a way of letting a real absence through, because what is
 * thrown on is the last reading taken: a card that genuinely asks for no
 * stylesheet, or whose stylesheet is really not being served, fails with the
 * same sentence a second later.
 *
 * @returns The last reading taken.
 */
async function paletteOnceTheCardHasArrived(): Promise<PaletteReading> {
  const deadline = Date.now() + CARD_ARRIVES_MS;
  let reading = await chrome.evaluate<PaletteReading>(paletteSource());
  while (!reading.loaded && Date.now() < deadline) {
    await chrome.pause(CARD_POLL_MS);
    reading = await chrome.evaluate<PaletteReading>(paletteSource());
  }
  return reading;
}

/**
 * Proves the palette a picture is about to be filed under is the one in force.
 *
 * The stylesheet assertion is part of the capture step rather than something a
 * person remembers, because the failure it catches photographs as an answer.
 *
 * @param surface - The surface being captured, for the sentence.
 * @param theme - The palette it is being drawn in.
 * @throws {Error} When the stylesheet is absent or the canvas is not the
 *         palette's own.
 */
async function refuseAnUnstyledCard(surface: PrototypeSurface, theme: Theme): Promise<void> {
  const reading = await paletteOnceTheCardHasArrived();
  if (!reading.linked) {
    throw new Error(
      `${surface.name} is drawn on a card that asks for no ${SHARED_STYLESHEET}, so the picture would be of unstyled markup. Refresh the vendored cards.`,
    );
  }
  if (!reading.loaded) {
    throw new Error(
      `${surface.name} is drawn on a card whose ${SHARED_STYLESHEET} did not load, so the picture would be of unstyled markup. The stylesheet has to be served from the same directory as the cards.`,
    );
  }
  const wanted = canvasColour(theme);
  if (reading.canvas !== wanted) {
    throw new Error(
      `${surface.name} would be filed as ${theme} and the card is drawing its canvas as ${reading.canvas} rather than ${wanted}.`,
    );
  }
}

/**
 * Presses one of a surface's own controls and waits for what it opened.
 *
 * @param surface - The surface being reached.
 * @param card - Its card.
 * @param click - The control's selector, inside the specimen.
 * @throws {Error} When the control is not on the specimen.
 */
async function pressOne(surface: PrototypeSurface, card: Card, click: string): Promise<void> {
  const matched = await chrome.evaluate<number>(clickSource(card.specimen, click));
  if (matched < 0) {
    throw new Error(
      `${surface.name} names the specimen ${card.specimen} in ${card.file}, and the page has no such element to press ${click} on.`,
    );
  }
  if (matched === 0) {
    throw new Error(
      `${surface.name} presses ${click} and the specimen in ${card.file} carries no such control, so the state it is named for was never reached.`,
    );
  }
  await chrome.wait(TRANSITION_SETTLE_MS);
  await chrome.waitUntilStill();
}

/**
 * Presses a surface's own controls, in the order it names them.
 *
 * @param surface - The surface being reached.
 * @param card - Its card.
 * @throws {Error} When a control is not on the specimen.
 */
async function pressTheWayThere(surface: PrototypeSurface, card: Card): Promise<void> {
  for (const click of card.clicks ?? []) await pressOne(surface, card, click);
}

/**
 * Whether a measured box is a size other than the one the design system draws.
 *
 * @param box - The box just measured.
 * @returns Whether it is the wrong size.
 */
function isNotTheDrawnFrame(box: SpecimenBox): boolean {
  return box.width !== DRAWN_FRAME.width || box.height !== DRAWN_FRAME.height;
}

/**
 * Whether a specimen that was pinned is standing anywhere but the corner.
 *
 * A specimen that was not pinned stands wherever the card puts it, so the
 * question is asked of a pinned one alone rather than answered for both.
 *
 * @param box - The box just measured.
 * @param placed - Whether the specimen was pinned.
 * @returns Whether the picture would take in the page beside it.
 */
function standsAwayFromTheCorner(box: SpecimenBox, placed: boolean): boolean {
  return placed && (box.left !== 0 || box.top !== 0);
}

/**
 * Measures a specimen and refuses one that is not the frame the design system
 * draws.
 *
 * Asserted rather than forced, because the size is the claim: `ds-shared.css`
 * gives `.phone` 412 and `.screen.tall` 812, and a specimen that measures
 * anything else is a card that has not taken the move to `.tall`, a selector
 * that has landed on the wrong figure, or a viewport narrow enough to have
 * clamped the phone. Forcing the size would photograph all three as a success.
 *
 * @param surface - The surface being measured.
 * @param card - Its card.
 * @param where - What is being measured, for the sentence.
 * @param placed - Whether the box has to be in the top left corner as well.
 * @throws {Error} When it does not match exactly one element of the drawn size.
 */
async function measureSpecimen(
  surface: PrototypeSurface,
  card: Card,
  where: string,
  placed: boolean,
): Promise<void> {
  const box = await chrome.evaluate<SpecimenBox>(specimenSource(card.specimen));
  if (box.matched !== 1) {
    throw new Error(
      `${surface.name} names ${card.specimen} in ${card.file} and it matched ${String(box.matched)} elements ${where}. A specimen selector is a structural path, so a card refreshed with a figure added above this one has to be re-read rather than photographed.`,
    );
  }
  const size = `${box.width.toFixed(MEASURED_PLACES)} by ${box.height.toFixed(MEASURED_PLACES)}`;
  const wanted = `${String(DRAWN_FRAME.width)} by ${String(DRAWN_FRAME.height)}`;
  if (isNotTheDrawnFrame(box)) {
    throw new Error(
      `${surface.name} measures ${size} ${where}, and the design system draws ${wanted}.`,
    );
  }
  if (standsAwayFromTheCorner(box, placed)) {
    throw new Error(
      `${surface.name} was pinned and stands at ${box.left.toFixed(MEASURED_PLACES)}, ${box.top.toFixed(MEASURED_PLACES)} rather than in the corner, so the picture would be of the page beside it.`,
    );
  }
}

/**
 * Reads what a specimen says and writes it beside its picture.
 *
 * The walk in `words.ts` starts at `document.body` and treats a hidden subtree
 * as out of sight, and the specimen is pinned by hiding everything else, so the
 * reading is of the specimen and of nothing else on the card without a second
 * walk having to be written.
 *
 * @param surface - The surface being photographed.
 * @param theme - The palette it is being drawn in.
 * @param picture - The picture just taken, which the reading names.
 * @param outputDirectory - Where the reading goes, beside the picture.
 * @throws {Error} When the specimen read as nothing at all.
 */
async function writeTheWords(
  surface: PrototypeSurface,
  theme: Theme,
  picture: string,
  outputDirectory: string,
): Promise<void> {
  const words = await chrome.readVisibleWords();
  if (words.length === 0) {
    throw new Error(
      `${surface.name} was photographed and the specimen read as nothing at all, so the reading beside it would agree with nothing for ever.`,
    );
  }
  await writeReading(
    join(outputDirectory, wordsFileName(surface.name, theme, 'cards')),
    words,
    await readFile(picture),
  );
}

/**
 * Photographs one surface in one palette, off the card that draws it.
 *
 * The page is loaded again for every picture rather than reused, because a
 * surface is reached by pressing the specimen's own controls and a press is not
 * something a card can be asked to take back.
 *
 * @param surface - The surface to capture.
 * @param card - The card that draws it.
 * @param theme - The palette to draw it in.
 * @param options.outputDirectory - Where the picture goes.
 * @param options.port - The port the cards are served on.
 * @param options.facePort - The port the pinned text face is served on.
 * @returns The file that was written.
 */
async function capture(
  surface: PrototypeSurface,
  card: Card,
  theme: Theme,
  options: {
    readonly outputDirectory: string;
    readonly port: number;
    readonly facePort: number;
  },
): Promise<string> {
  await chrome.open(`http://${LOOPBACK}:${String(options.port)}/${card.file}`);
  await chrome.resizeToFrame(CARD_PAGE_FRAME);
  await chrome.evaluate<string>(themeSource(theme));
  await refuseAnUnstyledCard(surface, theme);
  await pinTextFace(options.facePort);

  await pressTheWayThere(surface, card);
  await measureSpecimen(surface, card, 'on its own card', false);

  await pinTheSpecimen(surface, card.specimen);
  await chrome.resizeToFrame();
  await measureSpecimen(surface, card, 'once it was pinned', true);

  // The tab is reused across every picture of a run, so the compositor is
  // carrying tiles from the surface before this one. `repaint.ts` holds the
  // measurement behind it.
  await chrome.repaintEverything();
  await chrome.waitUntilStill();

  const file = join(options.outputDirectory, captureFileName(surface.name, theme, 'cards'));
  await chrome.screenshot(file);
  await writeTheWords(surface, theme, file, options.outputDirectory);
  return file;
}

/**
 * The catalogued surfaces the design system draws a specimen of.
 *
 * @param names - The surface names wanted, in the order they are to be taken.
 * @returns Those of them the cards draw, each with a card on it.
 */
export function cardSurfaces(names: readonly string[]): readonly PrototypeSurface[] {
  const wanted = new Set(names);
  return PROTOTYPE_SURFACES.filter(
    (surface) => wanted.has(surface.name) && cardOf(surface.name) !== null,
  );
}

/**
 * Photographs a set of card-backed surfaces in a set of palettes.
 *
 * @param options.surfaces - The surfaces to capture.
 * @param options.themes - The palettes to capture each one in.
 * @param options.outputDirectory - Where the pictures go.
 * @param options.port - The port to serve the cards on.
 * @param options.facePort - The port to serve the pinned text face on.
 * @returns Every file written, in the order it was written.
 */
export async function captureCards({
  surfaces,
  themes,
  outputDirectory,
  port,
  facePort,
}: {
  readonly surfaces: readonly PrototypeSurface[];
  readonly themes: readonly Theme[];
  readonly outputDirectory: string;
  readonly port: number;
  readonly facePort: number;
}): Promise<readonly string[]> {
  await checkCardsDirectory(surfaces);

  const faceServer = await servePinnedFace(facePort);
  try {
    const server = await serveDirectory(CARDS_DIRECTORY, SHARED_STYLESHEET, port);
    try {
      const written: string[] = [];
      for (const surface of surfaces) {
        const card = surface.card;
        if (card === undefined) continue;
        for (const theme of themes) {
          written.push(await capture(surface, card, theme, { outputDirectory, port, facePort }));
        }
      }
      return written;
    } finally {
      await closeServer(server);
    }
  } finally {
    await closeServer(faceServer);
  }
}
