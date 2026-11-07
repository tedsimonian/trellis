import type { CropFamily } from '@trellis/domain';
import type { CropRecord } from '../schema.js';
import { citedGroups } from './cited-groups.js';
import { frostToleranceIndex } from './frost-tolerance.js';
import type { LintIssue } from './lint-issue.js';

const MAX_FROST_TOLERANCE_SPREAD_WITHIN_FAMILY = 2;

export interface CrossSetRegistry {
  readonly bySlug: Map<string, string>;
  readonly byScientificName: Map<string, string>;
  readonly familyTolerance: Map<CropFamily, { crop: string; index: number }[]>;
  readonly sourceIdentity: Map<string, { crop: string; tier: number; publisher: string }>;
  readonly problemIdentity: Map<string, { crop: string; kind: string; severity: string }>;
  readonly drawing: Map<string, string>;
}

export function emptyRegistry(): CrossSetRegistry {
  return {
    bySlug: new Map(),
    byScientificName: new Map(),
    familyTolerance: new Map(),
    sourceIdentity: new Map(),
    problemIdentity: new Map(),
    drawing: new Map(),
  };
}

function checkIdentity(record: CropRecord, registry: CrossSetRegistry): LintIssue[] {
  const issues: LintIssue[] = [];

  if (registry.bySlug.has(record.slug)) {
    issues.push({
      rule: 'unique-slug',
      crop: record.slug,
      path: 'slug',
      message: 'Two records share this slug.',
    });
  }
  registry.bySlug.set(record.slug, record.slug);

  const sameSpecies = registry.byScientificName.get(record.scientific_name);
  if (sameSpecies !== undefined) {
    issues.push({
      rule: 'unique-species',
      crop: record.slug,
      path: 'scientific_name',
      message: `${sameSpecies} already covers ${record.scientific_name}. Cultivars belong in one record, not two.`,
    });
  }
  registry.byScientificName.set(record.scientific_name, record.slug);

  const family = registry.familyTolerance.get(record.crop_family) ?? [];
  family.push({
    crop: record.slug,
    index: frostToleranceIndex(record.suitability.frost_tolerance),
  });
  registry.familyTolerance.set(record.crop_family, family);

  return issues;
}

function checkSourceIdentity(record: CropRecord, registry: CrossSetRegistry): LintIssue[] {
  const issues: LintIssue[] = [];
  const allSources = [
    ...citedGroups(record).flatMap((group) => group.sources),
    ...record.greenhouse.sources,
    ...(record.perennial?.sources ?? []),
  ];

  for (const source of allSources) {
    const known = registry.sourceIdentity.get(source.url);
    if (known === undefined) {
      registry.sourceIdentity.set(source.url, {
        crop: record.slug,
        tier: source.tier,
        publisher: source.publisher,
      });
      continue;
    }
    if (known.tier !== source.tier || known.publisher !== source.publisher) {
      issues.push({
        rule: 'source-identity',
        crop: record.slug,
        path: 'sources',
        message: `${source.url} is recorded here as tier ${String(source.tier)} from ${source.publisher}, and in ${known.crop} as tier ${String(known.tier)} from ${known.publisher}. One reference cannot be two tiers, because the tier decides the confidence.`,
      });
    }
  }

  return issues;
}

function checkProblemIdentity(record: CropRecord, registry: CrossSetRegistry): LintIssue[] {
  const issues: LintIssue[] = [];

  for (const problem of record.problems) {
    const known = registry.problemIdentity.get(problem.name);
    if (known === undefined) {
      registry.problemIdentity.set(problem.name, {
        crop: record.slug,
        kind: problem.kind,
        severity: problem.severity,
      });
      continue;
    }
    if (known.kind !== problem.kind || known.severity !== problem.severity) {
      issues.push({
        rule: 'problem-identity',
        crop: record.slug,
        path: `problems.${problem.name}`,
        message: `${problem.name} is a ${problem.kind} of ${problem.severity} severity here, and a ${known.kind} of ${known.severity} severity in ${known.crop}.`,
      });
    }
  }

  return issues;
}

function checkSharedSilhouette(record: CropRecord, registry: CrossSetRegistry): LintIssue[] {
  const drawing = `${record.appearance.archetype}:${record.appearance.leaf}:${record.appearance.crop_part}`;
  const known = registry.drawing.get(drawing);
  registry.drawing.set(drawing, known ?? record.slug);
  if (known === undefined) return [];

  return [
    {
      rule: 'shared-silhouette',
      crop: record.slug,
      path: 'appearance',
      message: `${known} is already drawn as a ${record.appearance.archetype} in these two colours, so the two crops would be one drawing. Give this record a leaf tone or a crop part colour of its own.`,
    },
  ];
}

export function checkFamilySpread(registry: CrossSetRegistry): LintIssue[] {
  const issues: LintIssue[] = [];

  for (const [family, members] of registry.familyTolerance) {
    if (members.length < 2) continue;
    const indices = members.map((member) => member.index);
    const spread = Math.max(...indices) - Math.min(...indices);
    if (spread > MAX_FROST_TOLERANCE_SPREAD_WITHIN_FAMILY) {
      issues.push({
        rule: 'family-frost-tolerance',
        crop: members.map((member) => member.crop).join(', '),
        path: 'suitability.frost_tolerance',
        message: `The ${family} family spans ${String(spread)} frost tolerance bands, which is wider than a real family and is almost certainly a transcription error.`,
      });
    }
  }

  return issues;
}

export function checkCrossSetRecord(record: CropRecord, registry: CrossSetRegistry): LintIssue[] {
  return [
    ...checkIdentity(record, registry),
    ...checkSourceIdentity(record, registry),
    ...checkProblemIdentity(record, registry),
    ...checkSharedSilhouette(record, registry),
  ];
}
