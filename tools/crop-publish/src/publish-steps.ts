import type { CropRecord } from '@trellis/crop-schema';

import { canonicalJson } from './document.js';
import { rowsForCrop, type CropRowSet } from './rows.js';

export interface ChildRowCounts {
  readonly stages: number;
  readonly greenhouseTargets: number;
  readonly problems: number;
  readonly sources: number;
  readonly conflicts: number;
}

export interface PublishedCrop {
  readonly id: string;
  readonly publishedVersion: number;
  readonly document: unknown;
  readonly childRowCounts: ChildRowCounts;
  readonly hasRevisionForPublishedVersion: boolean;
}

export type PublishAction =
  | { readonly kind: 'insert'; readonly version: number }
  | { readonly kind: 'republish'; readonly from: number; readonly to: number }
  | { readonly kind: 'repair'; readonly version: number; readonly why: string }
  | { readonly kind: 'unchanged'; readonly version: number }
  | { readonly kind: 'refused'; readonly why: string };

export interface PublishStep {
  readonly slug: string;
  readonly rows: CropRowSet;
  readonly action: PublishAction;
}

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

export function stepWrites(step: PublishStep): boolean {
  return (
    step.action.kind === 'insert' ||
    step.action.kind === 'republish' ||
    step.action.kind === 'repair'
  );
}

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
