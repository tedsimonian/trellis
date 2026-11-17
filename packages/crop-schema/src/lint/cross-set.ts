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

function checkIdentity(crop: CropRecord, registry: CrossSetRegistry): LintIssue[] {
  const issues: LintIssue[] = [];

  if (registry.bySlug.has(crop.slug)) {
    issues.push({
      rule: 'unique-slug',
      crop: crop.slug,
      path: 'slug',
      message: 'Two records share this slug.',
    });
  }
  registry.bySlug.set(crop.slug, crop.slug);

  const sameSpecies = registry.byScientificName.get(crop.scientific_name);
  if (sameSpecies !== undefined) {
    issues.push({
      rule: 'unique-species',
      crop: crop.slug,
      path: 'scientific_name',
      message: `${sameSpecies} already covers ${crop.scientific_name}. Cultivars belong in one record, not two.`,
    });
  }
  registry.byScientificName.set(crop.scientific_name, crop.slug);

  const familyMembers = registry.familyTolerance.get(crop.crop_family) ?? [];
  familyMembers.push({
    crop: crop.slug,
    index: frostToleranceIndex(crop.suitability.frost_tolerance),
  });
  registry.familyTolerance.set(crop.crop_family, familyMembers);

  return issues;
}

function checkSourceIdentity(crop: CropRecord, registry: CrossSetRegistry): LintIssue[] {
  const issues: LintIssue[] = [];
  const allSources = [
    ...citedGroups(crop).flatMap((group) => group.sources),
    ...crop.greenhouse.sources,
    ...(crop.perennial?.sources ?? []),
  ];

  for (const source of allSources) {
    const known = registry.sourceIdentity.get(source.url);
    if (known === undefined) {
      registry.sourceIdentity.set(source.url, {
        crop: crop.slug,
        tier: source.tier,
        publisher: source.publisher,
      });
      continue;
    }
    if (known.tier !== source.tier || known.publisher !== source.publisher) {
      issues.push({
        rule: 'source-identity',
        crop: crop.slug,
        path: 'sources',
        message: `${source.url} is recorded here as tier ${String(source.tier)} from ${source.publisher}, and in ${known.crop} as tier ${String(known.tier)} from ${known.publisher}. One reference cannot be two tiers, because the tier decides the confidence.`,
      });
    }
  }

  return issues;
}

function checkProblemIdentity(crop: CropRecord, registry: CrossSetRegistry): LintIssue[] {
  const issues: LintIssue[] = [];

  for (const problem of crop.problems) {
    const known = registry.problemIdentity.get(problem.name);
    if (known === undefined) {
      registry.problemIdentity.set(problem.name, {
        crop: crop.slug,
        kind: problem.kind,
        severity: problem.severity,
      });
      continue;
    }
    if (known.kind !== problem.kind || known.severity !== problem.severity) {
      issues.push({
        rule: 'problem-identity',
        crop: crop.slug,
        path: `problems.${problem.name}`,
        message: `${problem.name} is a ${problem.kind} of ${problem.severity} severity here, and a ${known.kind} of ${known.severity} severity in ${known.crop}.`,
      });
    }
  }

  return issues;
}

function checkSharedSilhouette(crop: CropRecord, registry: CrossSetRegistry): LintIssue[] {
  const drawing = `${crop.appearance.archetype}:${crop.appearance.leaf}:${crop.appearance.crop_part}`;
  const known = registry.drawing.get(drawing);
  registry.drawing.set(drawing, known ?? crop.slug);
  if (known === undefined) return [];

  return [
    {
      rule: 'shared-silhouette',
      crop: crop.slug,
      path: 'appearance',
      message: `${known} is already drawn as a ${crop.appearance.archetype} in these two colours, so the two crops would be one drawing. Give this record a leaf tone or a crop part colour of its own.`,
    },
  ];
}

export function checkFamilySpread(registry: CrossSetRegistry): LintIssue[] {
  const issues: LintIssue[] = [];

  for (const [cropFamily, members] of registry.familyTolerance) {
    if (members.length < 2) continue;
    const indices = members.map((member) => member.index);
    const spread = Math.max(...indices) - Math.min(...indices);
    if (spread > MAX_FROST_TOLERANCE_SPREAD_WITHIN_FAMILY) {
      issues.push({
        rule: 'family-frost-tolerance',
        crop: members.map((member) => member.crop).join(', '),
        path: 'suitability.frost_tolerance',
        message: `The ${cropFamily} family spans ${String(spread)} frost tolerance bands, which is wider than a real family and is almost certainly a transcription error.`,
      });
    }
  }

  return issues;
}

export function checkCrossSetRecord(crop: CropRecord, registry: CrossSetRegistry): LintIssue[] {
  return [
    ...checkIdentity(crop, registry),
    ...checkSourceIdentity(crop, registry),
    ...checkProblemIdentity(crop, registry),
    ...checkSharedSilhouette(crop, registry),
  ];
}
