/**
 * The comparison itself: pictures on the disk in, a verdict a pair and a stated
 * account of what was not judged out.
 *
 * Nothing here reads a browser or a clock. It takes the pictures a capture
 * already wrote, so a reviewer can capture once and compare as often as they
 * like, and every number it produces is a function of the files it read.
 *
 * **Each app surface is judged against a frozen picture of itself**, kept in
 * `../baseline` and refreshed by `pnpm shots baseline`. The two pictures carry
 * the same file name and differ only in which directory they were read from.
 * `coverage.ts` says why the prototype pairing went; `../README.md` says what a
 * green run means now.
 */

import { access, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { isJudgedSurface, judgedSurfaces } from './coverage.js';
import {
  captureFileName,
  DEVICE_WIDTH,
  readCaptureFileName,
  wordsFileName,
  type Theme,
} from './device.js';
import {
  comparePair,
  measurePair,
  scoreInside,
  verdictOf,
  type PairMaps,
  type PairMeasurement,
  type Score,
} from './measure.js';
import { isOneColour, readRaster, type Raster } from './raster.js';
import type { Region } from './region.js';
import {
  appliesTo,
  excludedShare,
  regionOf,
  registerFaults,
  type Divergence,
  type PictureIdentity,
} from './register.js';
import {
  compareWords,
  pictureNamedBy,
  readReading,
  type Reading,
  type WordsOutcome,
} from './words.js';

/** What a comparison of one pair came to. */
export type Outcome =
  /** The two agree, everywhere the register left judgeable. */
  | 'matches'
  /** They do not. */
  | 'drifted'
  /** The register took the whole picture out, so nothing was judged. */
  | 'excluded'
  /** One of the two pictures is not on the disk. */
  | 'missing'
  /**
   * A reading on the disk was not read off the picture it sits beside.
   *
   * The two halves of one capture were frozen apart, so the pair cannot be
   * judged: the words would be compared against a screen the picture is not of.
   * `words.ts` holds the day that happened and what the stamp is.
   */
  | 'separate'
  /** One of the two pictures is on the disk and drew nothing. */
  | 'blank';

/** One register entry, as it was applied to one pair. */
export interface AppliedExclusion {
  /** The entry. */
  readonly entry: Divergence;
  /** What share of the picture it took out of the judgement. */
  readonly share: number;
  /** What the region it covers scores on its own. */
  readonly inside: Score;
  /** Whether the region it covers now agrees, which makes the entry stale. */
  readonly stale: boolean;
}

/** Everything one pair of pictures came to. */
export interface PairOutcome {
  /** The app surface's name, which is what the pair is called. */
  readonly surface: string;
  /** The palette both were drawn in. */
  readonly theme: Theme;
  /** The width both were captured at. */
  readonly width: number;
  /** What the comparison came to. */
  readonly outcome: Outcome;
  /** The scores, or null when a picture was missing. */
  readonly measurement: PairMeasurement | null;
  /**
   * What the two sides' words came to, or null when a reading was missing.
   *
   * The half of the pair the pixels cannot answer for. `words.ts` holds the
   * three merged copy changes that measured why one is needed.
   */
  readonly words: WordsOutcome | null;
  /** Every register entry that applied, whether or not it is still needed. */
  readonly exclusions: readonly AppliedExclusion[];
  /** The picture files that were asked for and are not there. */
  readonly absent: readonly string[];
  /**
   * The reading files that name a picture other than the one they sit beside.
   *
   * The reading is named rather than the picture, because the reading is the
   * half that makes the claim: it says which picture its words were read off,
   * and a run can only report that the claim is not true of what is on the disk.
   */
  readonly separate: readonly string[];
  /**
   * The picture files that are there and carry one colour and nothing else.
   *
   * Paths rather than surface names, because the two pictures share a file name
   * and differ only in their directory, so naming the surface would not say
   * which of the two has to be taken again.
   */
  readonly blank: readonly string[];
  /**
   * Where the two pictures were actually read from, or null when one was absent.
   *
   * Recorded rather than derived a second time, so the report opens the files
   * the comparison read rather than working the paths out again and disagreeing
   * with it.
   */
  readonly sources: PairSources | null;
}

/** One pair's two pictures, read, with where each of them came from. */
interface PairPictures {
  /** The frozen picture of this surface. */
  readonly reference: Raster;
  /** The picture just taken. */
  readonly app: Raster;
  /** Where the two were read from. */
  readonly sources: PairSources;
}

/** Where one pair's two pictures were read from. */
export interface PairSources {
  /** The frozen picture's path. */
  readonly reference: string;
  /** The freshly captured picture's path. */
  readonly app: string;
}

/** What a whole run came to. */
export interface Comparison {
  /** Every pair, in the order the app catalogue names them. */
  readonly pairs: readonly PairOutcome[];
  /** What is wrong with the register itself, before any picture was read. */
  readonly registerFaults: readonly string[];
  /** Entries that excuse a region the two sides now agree about. */
  readonly stale: readonly Divergence[];
  /** Every width a pair was judged at, smallest first. */
  readonly widths: readonly number[];
}

/** What a run is asked to compare. */
export interface CompareRequest {
  /** Where the pictures are. */
  readonly directory: string;
  /**
   * Where the frozen pictures are.
   *
   * The checked-in baseline, which is a photograph of the app taken at a moment
   * somebody looked at it. It is read from here and never from the output
   * directory: the two pictures of a pair carry the same file name, so a
   * fallback would let a run compare a picture with itself and call it clean.
   */
  readonly baseline: string;
  /** The surfaces asked for, empty for all of them. */
  readonly surfaces: readonly string[];
  /** The palettes asked for. */
  readonly themes: readonly Theme[];
  /** The widths asked for, empty for every one the directory holds. */
  readonly widths: readonly number[];
  /** The divergence register to read. */
  readonly register: readonly Divergence[];
}

/**
 * Every width the pictures in a directory were captured at.
 *
 * Discovered rather than declared, because the width tiers are a design decision
 * that has not been made and a list here would be this harness inventing one. A
 * directory holding only the drawn width answers with that one width, which is
 * what every run does today.
 *
 * @param directory - Where the pictures are.
 * @returns The widths, smallest first.
 */
async function widthsIn(directory: string): Promise<readonly number[]> {
  const files = await readdir(directory);
  const widths = new Set<number>();
  for (const file of files) {
    const name = readCaptureFileName(file);
    if (name !== null) widths.add(name.width);
  }
  if (widths.size === 0) widths.add(DEVICE_WIDTH);
  return [...widths].sort((first, second) => first - second);
}

/** What a read of a pair's two pictures came to. */
type PicturesRead = PairPictures | { absent: readonly string[] };

/** What a read of a pair's two readings came to. */
type WordsRead =
  { words: WordsOutcome } | { absent: readonly string[] } | { separate: readonly string[] };

/**
 * Every side of a pair that is not on the disk, the picture and the reading
 * together, because either one being absent is the same failure.
 *
 * @param pictures - What the pictures read came to.
 * @param read - What the readings read came to.
 * @returns The absent files, the pictures before the readings.
 */
function everythingAbsent(pictures: PicturesRead, read: WordsRead): readonly string[] {
  return [
    ...('absent' in pictures ? pictures.absent : []),
    ...('absent' in read ? read.absent : []),
  ];
}

/**
 * What the two readings came to, or null where one of them was not there.
 *
 * @param read - What the readings read came to.
 * @returns The outcome, or null.
 */
function wordsOf(read: WordsRead): WordsOutcome | null {
  return 'words' in read ? read.words : null;
}

/**
 * The readings of a pair that were not read off the pictures beside them.
 *
 * @param read - What the readings read came to.
 * @returns The reading files, frozen side first, empty where the two agree.
 */
function separateOf(read: WordsRead): readonly string[] {
  return 'separate' in read ? read.separate : [];
}

/**
 * Where the two pictures were read from, or null where one of them was not
 * there, so that a pair missing only its reading still says where its pictures
 * came from.
 *
 * @param pictures - What the pictures read came to.
 * @returns The two paths, or null.
 */
function sourcesOf(pictures: PicturesRead): PairSources | null {
  return 'absent' in pictures ? null : pictures.sources;
}

/**
 * Which side of a pair is not on the disk, named in full.
 *
 * Written once because a picture and a reading are two files under one stem and
 * both have to be able to say which of the two directories is missing theirs.
 *
 * @param request - What the run was asked for.
 * @param file - The name both sides are written under.
 * @param reference - What the frozen side answered, or null where it is absent.
 * @param app - What the fresh side answered, or null where it is absent.
 * @returns The absent sides, frozen first.
 */
function absentSides<T>(
  request: CompareRequest,
  file: string,
  reference: T | null,
  app: T | null,
): readonly string[] {
  return [
    reference === null ? join(request.baseline, file) : null,
    app === null ? join(request.directory, file) : null,
  ].filter((name): name is string => name !== null);
}

/**
 * The two pictures of one pair, where both are on the disk.
 *
 * @param request - What the run was asked for.
 * @param pair - The pair.
 * @param theme - The palette.
 * @param width - The width.
 * @returns Both pictures, or the names of the ones that are absent.
 */
async function picturesFor(
  request: CompareRequest,
  surface: string,
  theme: Theme,
  width: number,
): Promise<PicturesRead> {
  const file = captureFileName(surface, theme, 'app', width);
  const reference = await found(file, [request.baseline]);
  const app = await found(file, [request.directory]);
  const absent = absentSides(request, file, reference, app);
  if (reference === null || app === null) return { absent };
  return {
    reference: await readRaster(reference),
    app: await readRaster(app),
    sources: { reference, app },
  };
}

/**
 * What the two sides of one pair said, where both readings are on the disk.
 *
 * Read as its own step rather than folded into the pictures, because the two
 * answer different questions and a run has to be able to say which of them is
 * missing.
 *
 * @param request - What the run was asked for.
 * @param surface - The surface.
 * @param theme - The palette.
 * @param width - The width.
 * @returns What the words came to, or the names of the readings that are absent.
 */
async function wordsFor(
  request: CompareRequest,
  surface: string,
  theme: Theme,
  width: number,
): Promise<WordsRead> {
  const file = wordsFileName(surface, theme, 'app', width);
  const reference = await readReading(join(request.baseline, file));
  const app = await readReading(join(request.directory, file));
  const absent = absentSides(request, file, reference, app);
  if (reference === null || app === null) return { absent };

  const separate = (
    await Promise.all([
      readOffItsOwnPicture(request.baseline, file, surface, theme, width, reference),
      readOffItsOwnPicture(request.directory, file, surface, theme, width, app),
    ])
  ).filter((named): named is string => named !== null);
  if (separate.length > 0) return { separate };

  return { words: compareWords(reference.words, app.words) };
}

/**
 * Whether one reading was read off the picture it sits beside.
 *
 * The picture's file is read again here rather than the raster the comparison
 * already decoded, because a reading names the bytes of a file and a raster is
 * what those bytes decode to. Two PNGs that decode to the same pixels are two
 * different files, and it is the file this is a claim about.
 *
 * @param directory - Which side of the pair to look in.
 * @param file - The reading's file name.
 * @param surface - The surface, for the picture's own name.
 * @param theme - The palette, for the picture's own name.
 * @param width - The width, for the picture's own name.
 * @param reading - The reading, which names the picture it was read off.
 * @returns The reading's path where it names another picture, and null where it
 *   names this one. A picture that cannot be read answers null as well, because
 *   an absent or unreadable picture is a fault the picture side already reports
 *   and reporting it twice would name two faults for one file.
 */
async function readOffItsOwnPicture(
  directory: string,
  file: string,
  surface: string,
  theme: Theme,
  width: number,
  reading: Reading,
): Promise<string | null> {
  let picture: Uint8Array;
  try {
    picture = await readFile(join(directory, captureFileName(surface, theme, 'app', width)));
  } catch {
    return null;
  }
  return pictureNamedBy(picture) === reading.picture ? null : join(directory, file);
}

/**
 * The first directory of several that holds a file.
 *
 * @param file - The file name.
 * @param directories - Where to look, in order.
 * @returns The path, or null when none of them has it.
 */
async function found(file: string, directories: readonly string[]): Promise<string | null> {
  for (const directory of directories) {
    const path = join(directory, file);
    try {
      await access(path);
      return path;
    } catch {
      continue;
    }
  }
  return null;
}

/**
 * How every register entry that speaks about one picture applied to it.
 *
 * @param register - The whole register.
 * @param picture - Which picture the entries are being applied to.
 * @param maps - The two agreements at every pixel.
 * @returns One record an entry, in register order.
 */
function applyRegister(
  register: readonly Divergence[],
  picture: PictureIdentity,
  maps: PairMaps,
): readonly AppliedExclusion[] {
  return register
    .filter((entry) => appliesTo(entry, picture))
    .map((entry) => {
      const inside = scoreInside(maps, regionOf(entry, maps.width, maps.height));
      return {
        entry,
        share: excludedShare(entry, maps.width, maps.height),
        inside,
        stale: verdictOf(inside) === 'matches',
      };
    });
}

/**
 * What a measured pair is called.
 *
 * **Words that differ drift the pair whatever the pictures came to**, including
 * a pair the register excused whole. The register excuses a region of a picture,
 * which is a statement about pixels; it has never said anything about the copy,
 * and a copy change that the pixels cannot see is exactly the thing this axis
 * was added for.
 *
 * @param measurement - The scores.
 * @param words - What the two readings came to, or null where one was missing.
 * @returns The outcome.
 */
function outcomeOf(measurement: PairMeasurement, words: WordsOutcome | null): Outcome {
  if (words !== null && !words.same) return 'drifted';
  return measurement.judged === 0 ? 'excluded' : measurement.verdict;
}

/**
 * Compares one pair in one palette.
 *
 * @param request - What the run was asked for.
 * @param pair - The pair.
 * @param theme - The palette.
 * @param width - The width.
 * @returns What it came to.
 */
async function comparePairAt(
  request: CompareRequest,
  surface: string,
  theme: Theme,
  width: number,
): Promise<PairOutcome> {
  const pictures = await picturesFor(request, surface, theme, width);
  const read = await wordsFor(request, surface, theme, width);
  const shared = { surface, theme, width };
  const words = wordsOf(read);
  const separate = separateOf(read);
  if ('absent' in pictures || 'absent' in read) {
    return {
      ...shared,
      outcome: 'missing',
      measurement: null,
      words,
      exclusions: [],
      absent: everythingAbsent(pictures, read),
      separate,
      blank: [],
      sources: sourcesOf(pictures),
    };
  }
  // Before the pictures are looked at, because this is a question about which
  // screen the two halves of a capture are of rather than about how far apart
  // they are. A pair whose words were read off another picture cannot be judged
  // on either axis: the score would be of two pictures and the words of two
  // other screens.
  if (separate.length > 0) {
    return {
      ...shared,
      outcome: 'separate',
      measurement: null,
      words: null,
      exclusions: [],
      absent: [],
      separate,
      blank: [],
      sources: pictures.sources,
    };
  }
  const blank = blankPictures(pictures);
  if (blank.length > 0) {
    return {
      ...shared,
      outcome: 'blank',
      measurement: null,
      words,
      exclusions: [],
      absent: [],
      separate,
      blank,
      sources: pictures.sources,
    };
  }
  const maps = comparePair(pictures.reference, pictures.app);
  const exclusions = applyRegister(request.register, { surface, theme, width }, maps);
  const regions: readonly Region[] = exclusions.map((applied) =>
    regionOf(applied.entry, maps.width, maps.height),
  );
  const measurement = measurePair(maps, regions);
  return {
    ...shared,
    outcome: outcomeOf(measurement, words),
    measurement,
    words,
    exclusions,
    absent: [],
    separate,
    blank: [],
    sources: pictures.sources,
  };
}

/**
 * Which of a pair's two pictures drew nothing.
 *
 * Both are asked, because a capture that produced one flat colour is the same
 * failure whether it is the frozen picture or the fresh one, and the sentence a
 * run prints names the path so that the reader knows which to take again.
 *
 * @param pictures - The two pictures and where they were read from.
 * @returns The paths of the ones that carry one colour, in reading order.
 */
function blankPictures(pictures: PairPictures): readonly string[] {
  const sides = [
    { raster: pictures.reference, path: pictures.sources.reference },
    { raster: pictures.app, path: pictures.sources.app },
  ];
  return sides.filter((side) => isOneColour(side.raster)).map((side) => side.path);
}

/**
 * Whether a pair was asked for.
 *
 * @param asked - The surface names asked for, empty for all of them.
 * @param name - The app surface's name.
 * @returns Whether to compare it.
 */
function wanted(asked: readonly string[], name: string): boolean {
  return asked.length === 0 || asked.includes(name);
}

/**
 * Runs the whole comparison.
 *
 * @param request - What to compare.
 * @returns Every pair, the coverage account and what the register did.
 * @throws {Error} When a surface was asked for that has no pair.
 */
export async function compare(request: CompareRequest): Promise<Comparison> {
  refuseUnknownSurfaces(request.surfaces);
  const surfaces = judgedSurfaces().filter((name) => wanted(request.surfaces, name));
  const widths = request.widths.length > 0 ? request.widths : await widthsIn(request.directory);

  const outcomes: PairOutcome[] = [];
  for (const width of widths) {
    for (const surface of surfaces) {
      for (const theme of request.themes) {
        outcomes.push(await comparePairAt(request, surface, theme, width));
      }
    }
  }
  return {
    pairs: outcomes,
    registerFaults: registerFaults(request.register, new Set(judgedSurfaces())),
    stale: staleEntries(request.register, outcomes),
    widths,
  };
}

/**
 * Refuses a run that asked for a surface the app catalogue does not hold.
 *
 * Silence would be the wrong answer: a reviewer who mistyped a name would get an
 * empty report and read it as a clean one.
 *
 * @param asked - The surface names asked for.
 * @throws {Error} When one of them is not a surface.
 */
function refuseUnknownSurfaces(asked: readonly string[]): void {
  const unknown = asked.filter((name) => !isJudgedSurface(name));
  if (unknown.length === 0) return;
  throw new Error(
    `${unknown.join(', ')} is not an app surface, so there is nothing to compare. tools/visual-harness/SURFACES.md names every one.`,
  );
}

/**
 * Which entries excused a region every pair they touched now agrees about.
 *
 * An entry is only stale when it is stale everywhere: an entry that covers both
 * palettes and is still needed in one of them is doing its job.
 *
 * @param register - The whole register.
 * @param outcomes - Every pair, measured.
 * @returns The entries that are excusing nothing.
 */
function staleEntries(
  register: readonly Divergence[],
  outcomes: readonly PairOutcome[],
): readonly Divergence[] {
  return register.filter((entry) => {
    const applied = outcomes.flatMap((pair) =>
      pair.exclusions.filter((exclusion) => exclusion.entry === entry),
    );
    return applied.length > 0 && applied.every((exclusion) => exclusion.stale);
  });
}

/**
 * Which surfaces a comparison would find no fresh capture for.
 *
 * A capture is a picture and the words beside it, so either one being absent
 * names the surface: a directory of pictures taken before this harness read the
 * words is captured again rather than judged half.
 *
 * **A capture whose two halves came from two moments names the surface too.**
 * The reading names the picture it was read off, so a directory holding a
 * picture from one run and a reading from another is a half-capture as surely
 * as one missing a file, and taking it again is what fixes it. That is the
 * output directory only: the frozen side is refreshed deliberately and a
 * comparison that quietly took it would be a run that re-baselined itself, so a
 * half-frozen baseline is reported rather than repaired.
 *
 * @param request - Where to look and what for.
 * @param width - The width the capture commands write at.
 * @returns The surface names, in catalogue order.
 */
export async function missingCaptures(
  request: Pick<CompareRequest, 'directory' | 'surfaces' | 'themes'>,
  width: number = DEVICE_WIDTH,
): Promise<readonly string[]> {
  const absent = new Set<string>();
  for (const surface of judgedSurfaces().filter((name) => wanted(request.surfaces, name))) {
    for (const theme of request.themes) {
      if (await incomplete(request.directory, surface, theme, width)) absent.add(surface);
    }
  }
  return [...absent];
}

/**
 * Whether one surface's capture in a directory has to be taken again.
 *
 * @param directory - Where the captures are.
 * @param surface - The surface.
 * @param theme - The palette.
 * @param width - The width.
 * @returns Whether a file is absent, or the reading was read off another picture.
 */
async function incomplete(
  directory: string,
  surface: string,
  theme: Theme,
  width: number,
): Promise<boolean> {
  const words = wordsFileName(surface, theme, 'app', width);
  const reading = await readReading(join(directory, words));
  if (reading === null) return true;
  if ((await found(captureFileName(surface, theme, 'app', width), [directory])) === null) {
    return true;
  }
  return (await readOffItsOwnPicture(directory, words, surface, theme, width, reading)) !== null;
}

/** What a run counted, for the three lines every run prints. */
export interface CoverageCounts {
  /** Pairs the comparison judged. */
  readonly compared: number;
  /** Pairs the register took out of the judgement entirely. */
  readonly excluded: number;
  /** Pairs whose pictures are not on the disk. */
  readonly missing: number;
  /** Pairs whose reading was not read off the picture beside it. */
  readonly separate: number;
  /** Pairs one of whose pictures is on the disk and drew nothing. */
  readonly blank: number;
  /** Of the pairs judged, how many matched. */
  readonly matched: number;
  /** How many widths a pair was judged at. */
  readonly widths: number;
}

/**
 * Counts what a run covered.
 *
 * @param comparison - The run.
 * @returns The counts every run prints.
 */
export function coverageOf(comparison: Comparison): CoverageCounts {
  const count = (outcome: Outcome): number =>
    comparison.pairs.filter((pair) => pair.outcome === outcome).length;
  return {
    compared: count('matches') + count('drifted'),
    excluded: count('excluded'),
    missing: count('missing'),
    separate: count('separate'),
    blank: count('blank'),
    matched: count('matches'),
    widths: comparison.widths.length,
  };
}

/**
 * Whether the run could not do its job, which always fails the command.
 *
 * Five things, and none of them is a finding about the app. A register entry
 * that cannot be read, or one whose region the two sides now agree about, means
 * the exclusions cannot be trusted. A pair with a picture or a words reading
 * missing means that pair was not looked at whole. A pair with a blank picture
 * means the same, and it is the one that hid longest: a picture that is present
 * and empty was scored eight times before anybody read it, because every check
 * the harness had asked whether a file was there rather than whether anything
 * was in it.
 *
 * A pair whose reading was not read off the picture beside it is the fifth, and
 * it hid in the same way for the same reason: the two files were there, so the
 * run read one of each and said the pair matched. `words.ts` holds the day that
 * cost five surfaces.
 *
 * Each of those is the instrument being broken or the work having silently
 * skipped, and a run that reported any of them while exiting 0 would be a check
 * that passes by not having run.
 *
 * @param comparison - The run.
 * @returns Whether the run is untrustworthy.
 */
export function runCouldNotDoItsJob(comparison: Comparison): boolean {
  return (
    comparison.registerFaults.length > 0 ||
    comparison.stale.length > 0 ||
    comparison.pairs.some((pair) => NOT_LOOKED_AT.includes(pair.outcome))
  );
}

/** The three outcomes that mean a pair was not looked at whole. */
const NOT_LOOKED_AT: readonly Outcome[] = ['missing', 'separate', 'blank'];

/**
 * Whether any pair the run judged fell short of the thresholds.
 *
 * This is a finding about the app rather than about the run, so on its own it
 * does not fail the command. `--gate` is what makes it fail; see `GATING_FLAG`
 * in `cli.ts` for why that is a switch rather than the default.
 *
 * @param comparison - The run.
 * @returns Whether anything drifted.
 */
export function anythingDrifted(comparison: Comparison): boolean {
  return comparison.pairs.some((pair) => pair.outcome === 'drifted');
}
