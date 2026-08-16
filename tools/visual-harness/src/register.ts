/**
 * The register of divergences the product chose on purpose, and the rules that
 * keep it honest.
 *
 * Some differences between a screen and its drawing are defects. Some are
 * decisions, and reporting one of those as a defect is how a report becomes
 * noise and an instrument becomes something nobody opens. So a decision is
 * written down here, with the authority that made it, and the comparison
 * excludes exactly what it names and prints every exclusion it applied.
 *
 * Three rules hold it up, and `register.test.ts` is where they are held.
 *
 * 1. **An entry with no authority is not an entry.** Either the pull request
 *    that made the decision, or the captain's own word with the day it was
 *    given. Nothing else counts, and a divergence nobody decided on is a finding
 *    rather than an entry.
 * 2. **An entry that matches nothing is reported.** A region the two sides now
 *    agree about is excusing nothing, and leaving it there means the next real
 *    defect in that region is hidden from the day it appears.
 * 3. **An entry is never written to make a comparison pass.** If a pair fails
 *    and no authority can be found for it, the pair fails.
 *
 * The register is a typed module rather than a data file on purpose: a surface
 * name that no longer exists, a palette that is not one of the two and a region
 * missing a side all fail the typecheck rather than the run.
 */

import { DEVICE_HEIGHT, DEVICE_WIDTH, type Theme } from './device.js';
import { area, type Region } from './region.js';

/**
 * Who decided that a difference is allowed to be there.
 *
 * Two shapes and no third. A divergence with no authority behind it has not
 * been decided on, it has only been noticed, and the place for that is the
 * report rather than the register.
 */
export type Authority =
  /** The pull request that made the decision, by its number on this repository. */
  | { readonly pullRequest: number }
  /** The captain's own word, and the day it was given. */
  | { readonly captain: string; readonly on: string };

/** One difference the product chose to have. */
export interface Divergence {
  /** The app surface it is about, which is what the pair is called. */
  readonly surface: string;
  /** The palette, where it is only true of one of them. */
  readonly theme?: Theme;
  /**
   * The width the pictures were captured at, where it is only true of one.
   *
   * A divergence can belong to a width the way it belongs to a palette: a
   * screen the design system draws differently wide from narrow can be right at
   * one and wrong at the other. No width is named in this file, because the
   * tiers are a design decision that has not been made.
   */
  readonly width?: number;
  /**
   * The part of the screen it covers.
   *
   * Absent means the whole picture, which is a heavy thing to write: it takes a
   * surface out of the comparison entirely. Prefer a region wherever the
   * difference is a local one.
   */
  readonly region?: Region;
  /** One sentence of plain English on what is different. */
  readonly says: string;
  /** Who decided, which is what makes this an entry rather than an excuse. */
  readonly authority: Authority;
}

/** The shape a date is written in, which is the one the whole repository uses. */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/u;

/**
 * How an authority reads in a report.
 *
 * @param authority - The authority.
 * @returns One phrase naming it.
 */
export function authorityOf(authority: Authority): string {
  if ('pullRequest' in authority) return `pull request #${authority.pullRequest}`;
  return `the captain, ${authority.on}`;
}

/** One picture, as much of it as decides whether an entry speaks about it. */
export interface PictureIdentity {
  /** The app surface's name. */
  readonly surface: string;
  /** The palette the picture is in. */
  readonly theme: Theme;
  /** The width it was captured at. */
  readonly width: number;
}

/**
 * Whether an entry speaks about a given picture.
 *
 * @param entry - The register entry.
 * @param picture - Which picture.
 * @returns Whether it applies.
 */
export function appliesTo(entry: Divergence, picture: PictureIdentity): boolean {
  return (
    entry.surface === picture.surface &&
    (entry.theme === undefined || entry.theme === picture.theme) &&
    (entry.width === undefined || entry.width === picture.width)
  );
}

/**
 * The region an entry takes out of a picture.
 *
 * The picture's own size rather than the phone size in `device.ts`, because the
 * two are not always the same thing: the design system draws one 412 by 812
 * frame and the captain's own handset reports 707 by 823 unfolded, so a run that
 * assumed the frame would silently mask the wrong part of any other capture.
 *
 * @param entry - The register entry.
 * @param width - The picture's width.
 * @param height - The picture's height.
 * @returns Its region, or the whole picture when it names none.
 */
export function regionOf(entry: Divergence, width: number, height: number): Region {
  return entry.region ?? { x: 0, y: 0, width, height };
}

/**
 * What share of a picture an entry takes out of the judgement.
 *
 * @param entry - The register entry.
 * @param width - The picture's width.
 * @param height - The picture's height.
 * @returns The share, between 0 and 1.
 */
export function excludedShare(entry: Divergence, width: number, height: number): number {
  return area(regionOf(entry, width, height)) / (width * height);
}

/**
 * Whether an authority is written in one of the two shapes.
 *
 * @param authority - The authority.
 * @returns Whether it can be read.
 */
function authorityIsSound(authority: Authority): boolean {
  if ('pullRequest' in authority)
    return Number.isInteger(authority.pullRequest) && authority.pullRequest > 0;
  return ISO_DATE.test(authority.on) && authority.captain.trim().length > 0;
}

/**
 * What is wrong with one entry, before any picture is read.
 *
 * @param entry - The register entry.
 * @param pairedSurfaces - Every app surface the comparison has a pair for.
 * @returns One complaint a line, empty when the entry is sound.
 */
function faultsIn(entry: Divergence, pairedSurfaces: ReadonlySet<string>): readonly string[] {
  const faults: string[] = [];
  if (!pairedSurfaces.has(entry.surface)) {
    faults.push(
      `${entry.surface} is not a surface with a counterpart, so this entry can never apply`,
    );
  }
  if (entry.says.trim().length === 0)
    faults.push(`${entry.surface} says nothing about what differs`);
  if (!authorityIsSound(entry.authority)) {
    faults.push(`${entry.surface} carries no authority that can be read`);
  }
  faults.push(...regionFaults(entry));
  return faults;
}

/**
 * What is wrong with an entry's region.
 *
 * Checked against the width the entry is written for, which is the drawn width
 * unless the entry names another, and against the drawn height, which is the
 * only height either side is captured at.
 *
 * @param entry - The register entry.
 * @returns One complaint a line, empty when the region is sound or absent.
 */
function regionFaults(entry: Divergence): readonly string[] {
  const region = entry.region;
  if (region === undefined) return [];
  const width = entry.width ?? DEVICE_WIDTH;
  const inside =
    region.x >= 0 &&
    region.y >= 0 &&
    region.x + region.width <= width &&
    region.y + region.height <= DEVICE_HEIGHT;
  if (!inside) {
    return [
      `${entry.surface} names a region outside the ${width} by ${DEVICE_HEIGHT} picture it is written for`,
    ];
  }
  return area(region) > 0 ? [] : [`${entry.surface} names a region with no area`];
}

/**
 * Reads the whole register for faults that need no picture.
 *
 * @param register - The entries.
 * @param pairedSurfaces - Every app surface the comparison has a pair for.
 * @returns One complaint a line, empty when the register is sound.
 */
export function registerFaults(
  register: readonly Divergence[],
  pairedSurfaces: ReadonlySet<string>,
): readonly string[] {
  return register.flatMap((entry) => faultsIn(entry, pairedSurfaces));
}
