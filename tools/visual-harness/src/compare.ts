/**
 * The comparison itself: pictures on the disk in, a verdict a pair and a stated
 * account of what was not judged out.
 *
 * Nothing here reads a browser or a clock. It takes the two sets of pictures a
 * capture already wrote, so a reviewer can capture once and compare as often as
 * they like, and every number it produces is a function of the files it read.
 */

import { access, readdir } from 'node:fs/promises';
import { join } from 'node:path';

import {
  counterpartOf,
  pairings,
  WITHOUT_COUNTERPART,
  type Pairing,
  type Uncounterparted,
} from './coverage.js';
import { captureFileName, DEVICE_WIDTH, readCaptureFileName, type Theme } from './device.js';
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
  /** The prototype surface it was judged against. */
  readonly counterpart: string;
  /** The palette both were drawn in. */
  readonly theme: Theme;
  /** The width both were captured at. */
  readonly width: number;
  /** What the comparison came to. */
  readonly outcome: Outcome;
  /** The scores, or null when a picture was missing. */
  readonly measurement: PairMeasurement | null;
  /** Every register entry that applied, whether or not it is still needed. */
  readonly exclusions: readonly AppliedExclusion[];
  /** The picture files that were asked for and are not there. */
  readonly absent: readonly string[];
  /**
   * The picture files that are there and carry one colour and nothing else.
   *
   * Paths rather than surface names, because the prototype's side of a pair is
   * read from the output directory or from the checked-in baseline and the one
   * that has to be retaken is the one that was read.
   */
  readonly blank: readonly string[];
  /**
   * Where the two pictures were actually read from, or null when one was absent.
   *
   * Recorded rather than derived a second time, because a prototype picture can
   * come from the output directory or from the checked-in baseline and only the
   * read knows which. A report that worked the path out again would look in the
   * output directory and fail on a picture the comparison had just read.
   */
  readonly sources: PairSources | null;
}

/** One pair's two pictures, read, with where each of them came from. */
interface PairPictures {
  /** The prototype's picture. */
  readonly proto: Raster;
  /** The app's picture. */
  readonly app: Raster;
  /** Where the two were read from. */
  readonly sources: PairSources;
}

/** Where one pair's two pictures were read from. */
export interface PairSources {
  /** The prototype picture's path. */
  readonly proto: string;
  /** The app picture's path. */
  readonly app: string;
}

/** What a whole run came to. */
export interface Comparison {
  /** Every pair, in the order the app catalogue names them. */
  readonly pairs: readonly PairOutcome[];
  /** Every surface that is photographed and never judged, and why. */
  readonly withoutCounterpart: readonly Uncounterparted[];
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
   * Where to look for a prototype picture the output directory does not hold.
   *
   * The prototype's four source files are not in this repository: they are
   * pulled from the design project, which only the firstmate reaches. So the
   * prototype side is a checked-in baseline that a person with the prototype
   * refreshes, and a comparison falls back to it rather than failing. That is
   * what lets a cold checkout capture the app alone and still be judged.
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
  pair: Pairing,
  theme: Theme,
  width: number,
): Promise<PairPictures | { absent: readonly string[] }> {
  const files = filesFor(pair, theme, width);
  const proto = await found(files.proto, [request.directory, request.baseline]);
  const app = await found(files.app, [request.directory]);
  const absent = [proto, app]
    .map((path, index) => (path === null ? ([files.proto, files.app][index] ?? '') : null))
    .filter((name): name is string => name !== null);
  if (proto === null || app === null) return { absent };
  return {
    proto: await readRaster(proto),
    app: await readRaster(app),
    sources: { proto, app },
  };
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
 * The two files one pair of one palette at one width is drawn from.
 *
 * @param pair - The pair.
 * @param theme - The palette.
 * @param width - The width.
 * @returns Both file names, without a directory.
 */
function filesFor(
  pair: Pairing,
  theme: Theme,
  width: number,
): { readonly proto: string; readonly app: string } {
  return {
    proto: captureFileName(pair.proto, theme, 'proto', width),
    app: captureFileName(pair.app, theme, 'app', width),
  };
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
 * @param measurement - The scores.
 * @returns The outcome.
 */
function outcomeOf(measurement: PairMeasurement): Outcome {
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
  pair: Pairing,
  theme: Theme,
  width: number,
): Promise<PairOutcome> {
  const pictures = await picturesFor(request, pair, theme, width);
  const shared = { surface: pair.app, counterpart: pair.proto, theme, width };
  if ('absent' in pictures) {
    return {
      ...shared,
      outcome: 'missing',
      measurement: null,
      exclusions: [],
      absent: pictures.absent,
      blank: [],
      sources: null,
    };
  }
  const blank = blankPictures(pictures);
  if (blank.length > 0) {
    return {
      ...shared,
      outcome: 'blank',
      measurement: null,
      exclusions: [],
      absent: [],
      blank,
      sources: pictures.sources,
    };
  }
  const maps = comparePair(pictures.proto, pictures.app);
  const exclusions = applyRegister(request.register, { surface: pair.app, theme, width }, maps);
  const regions: readonly Region[] = exclusions.map((applied) =>
    regionOf(applied.entry, maps.width, maps.height),
  );
  const measurement = measurePair(maps, regions);
  return {
    ...shared,
    outcome: outcomeOf(measurement),
    measurement,
    exclusions,
    absent: [],
    blank: [],
    sources: pictures.sources,
  };
}

/**
 * Which of a pair's two pictures drew nothing.
 *
 * Both sides are asked, because a capture that produced one flat colour is the
 * same failure whichever side took it, and the sentence a run prints names the
 * file so that the reader knows which one to retake.
 *
 * @param pictures - The two pictures and where they were read from.
 * @returns The paths of the ones that carry one colour, in reading order.
 */
function blankPictures(pictures: PairPictures): readonly string[] {
  const sides = [
    { raster: pictures.proto, path: pictures.sources.proto },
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
  const pairs = pairings().filter((pair) => wanted(request.surfaces, pair.app));
  refuseUnpairable(request.surfaces);
  const widths = request.widths.length > 0 ? request.widths : await widthsIn(request.directory);

  const outcomes: PairOutcome[] = [];
  for (const width of widths) {
    for (const pair of pairs) {
      for (const theme of request.themes) {
        outcomes.push(await comparePairAt(request, pair, theme, width));
      }
    }
  }
  return {
    pairs: outcomes,
    withoutCounterpart: WITHOUT_COUNTERPART,
    registerFaults: registerFaults(request.register, new Set(pairings().map((pair) => pair.app))),
    stale: staleEntries(request.register, outcomes),
    widths,
  };
}

/**
 * Refuses a run that asked for a surface the comparison cannot judge.
 *
 * Silence would be the wrong answer: a reviewer who typed a name that has no
 * counterpart would get an empty report and read it as a clean one.
 *
 * @param asked - The surface names asked for.
 * @throws {Error} When one of them has no counterpart.
 */
function refuseUnpairable(asked: readonly string[]): void {
  const unpairable = asked.filter((name) => counterpartOf(name) === null);
  if (unpairable.length === 0) return;
  throw new Error(
    `${unpairable.join(', ')} has no counterpart on the prototype side, so there is nothing to compare it against. tools/visual-harness/SURFACES.md names every surface that has one.`,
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

/** Which surfaces of each side have no picture on the disk yet. */
export interface MissingPictures {
  /** Prototype surfaces with a picture missing. */
  readonly proto: readonly string[];
  /** App surfaces with a picture missing. */
  readonly app: readonly string[];
}

/**
 * Which surfaces a comparison would find no picture for.
 *
 * Only the pairs are looked at, because a surface with no counterpart is never
 * compared and capturing it again would not help.
 *
 * @param request - Where to look and what for.
 * @param width - The width the capture commands write at.
 * @returns The surface names, one list a side.
 */
export async function missingPictures(
  request: Pick<CompareRequest, 'directory' | 'baseline' | 'surfaces' | 'themes'>,
  width: number = DEVICE_WIDTH,
): Promise<MissingPictures> {
  const proto = new Set<string>();
  const app = new Set<string>();
  for (const pair of pairings().filter((each) => wanted(request.surfaces, each.app))) {
    for (const theme of request.themes) {
      const files = filesFor(pair, theme, width);
      if ((await found(files.proto, [request.directory, request.baseline])) === null) {
        proto.add(pair.proto);
      }
      if ((await found(files.app, [request.directory])) === null) app.add(pair.app);
    }
  }
  return { proto: [...proto], app: [...app] };
}

/**
 * Every prototype surface a comparison needs a picture of.
 *
 * The counterparts and nothing else, so the checked-in baseline holds what the
 * comparison reads rather than everything the prototype can draw.
 *
 * @returns Their names, without repeats, in catalogue order.
 */
export function counterpartSurfaces(): readonly string[] {
  return [...new Set(pairings().map((pair) => pair.proto))];
}

/** What a run counted, for the three lines every run prints. */
export interface CoverageCounts {
  /** Pairs the comparison judged. */
  readonly compared: number;
  /** Pairs the register took out of the judgement entirely. */
  readonly excluded: number;
  /** Pairs whose pictures are not on the disk. */
  readonly missing: number;
  /** Pairs one of whose pictures is on the disk and drew nothing. */
  readonly blank: number;
  /** Surfaces photographed on one side with nothing to judge them against. */
  readonly withoutCounterpart: number;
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
    blank: count('blank'),
    withoutCounterpart: comparison.withoutCounterpart.length,
    matched: count('matches'),
    widths: comparison.widths.length,
  };
}

/**
 * Whether the run could not do its job, which always fails the command.
 *
 * Four things, and none of them is a finding about the app. A register entry
 * that cannot be read, or one whose region the two sides now agree about, means
 * the exclusions cannot be trusted. A pair with a picture missing means that
 * pair was not looked at. A pair with a blank picture means the same, and it is
 * the one of the four that hid: a picture that is present and empty was scored
 * eight times before anybody read it, because every check the harness had asked
 * whether a file was there rather than whether anything was in it.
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
    comparison.pairs.some((pair) => pair.outcome === 'missing' || pair.outcome === 'blank')
  );
}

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
