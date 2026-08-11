import type { CropRecord } from '@trellis/crop-schema';

import { canonicalJson } from './document.js';
import { rowsForCrop, type CropRowSet } from './rows.js';

/** How many rows each of a crop's child tables holds. */
export interface ChildRowCounts {
  readonly stages: number;
  readonly greenhouseTargets: number;
  readonly problems: number;
  readonly sources: number;
  readonly conflicts: number;
}

/** What the database already holds for one slug. */
export interface PublishedCrop {
  readonly id: string;
  readonly publishedVersion: number;
  readonly document: unknown;
  readonly childRowCounts: ChildRowCounts;
  /** Whether `crop_revisions` holds the version the `crops` row names. */
  readonly hasRevisionForPublishedVersion: boolean;
}

/** What this run will do to one crop, and why. */
export type PublishAction =
  | { readonly kind: 'insert'; readonly version: number }
  | { readonly kind: 'republish'; readonly from: number; readonly to: number }
  | { readonly kind: 'repair'; readonly version: number; readonly why: string }
  | { readonly kind: 'unchanged'; readonly version: number }
  | { readonly kind: 'refused'; readonly why: string };

/** One crop's rows, and the decision about them. */
export interface PublishStep {
  readonly slug: string;
  readonly rows: CropRowSet;
  readonly action: PublishAction;
}

/** The child tables a crop fills, and how to count each one on both sides. */
const CHILD_TABLES = [
  {
    name: 'crop_stages',
    inRecord: (rows: CropRowSet): number => rows.stages.length,
    inDatabase: (counts: ChildRowCounts): number => counts.stages,
  },
  {
    name: 'crop_greenhouse_targets',
    inRecord: (rows: CropRowSet): number => rows.greenhouseTargets.length,
    inDatabase: (counts: ChildRowCounts): number => counts.greenhouseTargets,
  },
  {
    name: 'crop_problems',
    inRecord: (rows: CropRowSet): number => rows.problems.length,
    inDatabase: (counts: ChildRowCounts): number => counts.problems,
  },
  {
    name: 'crop_sources',
    inRecord: (rows: CropRowSet): number => rows.sources.length,
    inDatabase: (counts: ChildRowCounts): number => counts.sources,
  },
  {
    name: 'crop_conflicts',
    inRecord: (rows: CropRowSet): number => rows.conflicts.length,
    inDatabase: (counts: ChildRowCounts): number => counts.conflicts,
  },
] as const;

/**
 * What a published crop is missing, when it is missing anything.
 *
 * A crop is written across seven statements and PostgREST gives no transaction
 * to wrap them in, so a run that dies part way leaves a `crops` row whose
 * children are incomplete. Nothing else would notice: the version already
 * matches and the document already agrees, so the next run would call it
 * published and move on. Counting the children is what turns that silent state
 * into a repair.
 *
 * @param rows - The rows the record produces.
 * @param published - What the database holds for the same slug.
 * @returns A description of the first gap found, or null when the crop is whole.
 */
function firstGap(rows: CropRowSet, published: PublishedCrop): string | null {
  if (!published.hasRevisionForPublishedVersion) {
    return `crop_revisions holds no row for version ${published.publishedVersion}`;
  }
  for (const table of CHILD_TABLES) {
    const expected = table.inRecord(rows);
    const found = table.inDatabase(published.childRowCounts);
    if (expected !== found) {
      return `${table.name} holds ${found} rows and the record has ${expected}`;
    }
  }
  return null;
}

/**
 * Decides what to do with one record, given what the database already holds.
 *
 * The contract is the one the schema encodes rather than a simpler one. `crops`
 * carries a `published_version` and `crop_revisions` is append-only, and every
 * task and diary entry pins the version it was built from, so a published
 * version is a promise about what the gardener was told at the time. Three
 * rules fall out of that:
 *
 * - A record whose version is ahead of the database is republished, and the new
 *   version is appended rather than overwriting the old one.
 * - A record whose version matches but whose content has changed is refused.
 *   Rewriting a published version would retroactively change what a gardener
 *   was told, which is exactly what `crop_revisions` exists to prevent. The fix
 *   is to bump `version` in the YAML, not to force the write.
 * - A record whose version is behind the database is refused too, because the
 *   database is then ahead of the repository and publishing would be a silent
 *   rollback.
 *
 * Everything else is unchanged, which is what makes a second run a no-op.
 *
 * @param record - A record that has passed the schema and the linter.
 * @param published - What the database holds for the same slug, if anything.
 * @returns The rows and the decision.
 */
export function planCrop(record: CropRecord, published: PublishedCrop | undefined): PublishStep {
  const rows = rowsForCrop(record);
  const step = (action: PublishAction): PublishStep => ({ slug: record.slug, rows, action });

  if (published === undefined) return step({ kind: 'insert', version: record.version });

  if (published.publishedVersion > record.version) {
    return step({
      kind: 'refused',
      why: `the database holds version ${published.publishedVersion} and the record is version ${record.version}. Publishing would roll the catalogue back.`,
    });
  }

  if (published.publishedVersion < record.version) {
    return step({ kind: 'republish', from: published.publishedVersion, to: record.version });
  }

  if (canonicalJson(published.document) !== canonicalJson(record)) {
    return step({
      kind: 'refused',
      why: `version ${record.version} is already published and the record has changed since. Raise version in data/crops/${record.slug}.yaml, because a published revision is what a task or a diary entry points at and it may not be rewritten.`,
    });
  }

  const gap = firstGap(rows, published);
  if (gap !== null) return step({ kind: 'repair', version: record.version, why: gap });

  return step({ kind: 'unchanged', version: record.version });
}

/**
 * Whether a step writes anything.
 *
 * @param step - A planned step.
 * @returns True when the step reaches the database.
 */
export function stepWrites(step: PublishStep): boolean {
  return (
    step.action.kind === 'insert' ||
    step.action.kind === 'republish' ||
    step.action.kind === 'repair'
  );
}

/**
 * Says what a step will do, in one line, for the report.
 *
 * @param step - A planned step.
 * @returns The sentence to print beside the slug.
 */
export function describeAction(step: PublishStep): string {
  const { action } = step;
  switch (action.kind) {
    case 'insert':
      return `publish version ${action.version}`;
    case 'republish':
      return `republish, version ${action.from} to ${action.to}`;
    case 'repair':
      return `repair version ${action.version}: ${action.why}`;
    case 'unchanged':
      return `already published at version ${action.version}`;
    case 'refused':
      return `REFUSED: ${action.why}`;
  }
}
