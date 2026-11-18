import type { CropRecord } from '@trellis/crop-schema/pure';
import { alongTheCurve } from '@trellis/domain';
import type {
  CalendarDay,
  CropCategory,
  Curve,
  GrowingPlace,
  SowingRange,
  SpacePurpose,
} from '@trellis/domain';
import {
  seasonYearFor,
  sowingOutlookFor,
  type SowingOutlook,
  type SowingSpan,
} from '@trellis/task-engine';

import { windowDateOf } from '../../model/calendar';
import {
  conditionsFor,
  firstUnmet,
  plantsInsteadIn,
  refusesGrowAnyway,
  type ConditionInput,
  type ConditionReport,
  type ConditionVerdict,
  type SpaceFacts,
  type Struggle,
  type StruggleKind,
  unmetCountOf,
} from './conditions';
import type { CropStatus, GrowingCondition } from './verdicts';
import {
  DISTINGUISHING_CLAUSE,
  crowdedOutLine,
  maturityClause,
  READY_TO_BLOOM,
  READY_TO_PICK,
  notChosenLine,
  plantListReason,
  shortlistFullLine,
  shortlistReason,
} from '../setup/onboarding-copy';
import { sowingWindowLine } from '../../held/spoken';

const GROWN_FOR: Readonly<Record<CropCategory, 'eating' | 'looking'>> = {
  vegetable_leaf: 'eating',
  vegetable_root: 'eating',
  vegetable_fruit: 'eating',
  legume: 'eating',
  herb: 'eating',
  soft_fruit: 'eating',
  tree_fruit: 'eating',
  flowering_annual: 'looking',
  ornamental: 'looking',
};

function eligibleFor(purpose: SpacePurpose, crop: CropRecord): boolean {
  if (purpose === 'both' || purpose === 'trying_it') return true;
  return GROWN_FOR[crop.crop_category] === (purpose === 'food' ? 'eating' : 'looking');
}

const SIZE_FOR_TWO_FLOWER_PLACES = 6;

function flowerPlacesIn(size: number): number {
  return size >= SIZE_FOR_TWO_FLOWER_PLACES ? 2 : 1;
}

function offeredFrom(
  wanted: readonly CatalogueRow[],
  purpose: SpacePurpose,
  size: number,
): readonly CatalogueRow[] {
  if (purpose !== 'both') return wanted.slice(0, size);
  const flowers = wanted.filter((row) => GROWN_FOR[row.crop.crop_category] === 'looking');
  const food = wanted.filter((row) => GROWN_FOR[row.crop.crop_category] === 'eating');
  const flowerPlaces = Math.min(flowers.length, flowerPlacesIn(size));
  return [...food.slice(0, size - flowerPlaces), ...flowers].slice(0, size);
}

const SHORTLIST_SIZE_CURVE: Curve = {
  anchors: [
    { minutesAWeek: 10, figure: 2 },
    { minutesAWeek: 30, figure: 4 },
    { minutesAWeek: 60, figure: 6 },
    { minutesAWeek: 120, figure: 7 },
    { minutesAWeek: 180, figure: 8 },
  ],
  floor: 2,
};

const AN_HOUR_A_WEEK = 60;

const OFFERED_WITHOUT_A_TIME = alongTheCurve(SHORTLIST_SIZE_CURVE, AN_HOUR_A_WEEK);

export type { SpaceFacts, Struggle, StruggleKind } from './conditions';

export interface ShortlistRow {
  readonly crop: CropRecord;
  readonly reason: string;
  readonly report: ConditionReport;
  readonly struggle: Struggle | null;
}

export interface Shortlist {
  readonly offered: readonly ShortlistRow[];
  readonly offeredNothingBecause:
    | 'nothing_curated'
    | 'all_already_here'
    | 'nothing_left_to_sow'
    | 'not_enough_sun'
    | 'not_enough_light'
    | 'no_flowers_fit'
    | 'no_food_fits'
    | 'too_late_for_flowers'
    | 'too_late_for_food'
    | null;
  readonly fits: readonly ShortlistRow[];
  readonly struggles: readonly ShortlistRow[];
  readonly catalogue: readonly CatalogueRow[];
  readonly size: number;
  readonly place: GrowingPlace;
  readonly forSpring: boolean;
}

export interface CatalogueRow {
  readonly crop: CropRecord;
  readonly report: ConditionReport;
}

const ASKED_OF_A_CONTAINER: readonly GrowingCondition[] = [
  'container_kind',
  'rooting_depth',
  'growing_medium',
];

function unasked(verdict: ConditionVerdict): ConditionVerdict {
  return ASKED_OF_A_CONTAINER.includes(verdict.condition)
    ? { condition: verdict.condition, mark: 'not_asked_yet', struggle: null }
    : verdict;
}

function statusOf(verdicts: readonly ConditionVerdict[]): CropStatus {
  const struggles = verdicts.flatMap((verdict) =>
    verdict.mark === 'unmet' && verdict.struggle !== null ? [verdict.struggle] : [],
  );
  if (struggles.some(refusesGrowAnyway)) return 'cannot_grow_here';
  return struggles.length === 0 ? 'fits_here' : 'will_struggle';
}

function reportFor(input: ConditionInput): ConditionReport {
  const report = conditionsFor(input);
  if (input.facts.containers.length > 0) return report;
  const verdicts = report.verdicts.map(unasked);
  return { verdicts, status: statusOf(verdicts) };
}

export function struggleFor(
  crop: CropRecord,
  facts: SpaceFacts,
  depthOf: (centimetres: number) => string,
  containerName: string,
): Struggle | null {
  const report = reportFor({ crop, facts, depthOf, containerName });
  return firstUnmet(report) ?? plantsInsteadIn(report);
}

export function containerStruggleFor(
  crop: CropRecord,
  facts: SpaceFacts,
  depthOf: (centimetres: number) => string,
  containerName: string,
): Struggle | null {
  const report = reportFor({ crop, facts, depthOf, containerName });
  const unmet = report.verdicts.find(
    (verdict) => verdict.struggle !== null && ASKED_OF_A_CONTAINER.includes(verdict.condition),
  );
  return unmet?.struggle ?? null;
}

function sowingWindowFor(crop: CropRecord, facts: SpaceFacts): string | null {
  const outlook = sowingOutlookFor({ crop, climate: facts.climate, place: facts }, facts.today);
  if (outlook.kind !== 'available') return null;
  return windowLineOf(outlook, windowDateOf(facts.today));
}

function windowLineOf(
  outlook: Extract<SowingOutlook, { readonly kind: 'available' }>,
  today: CalendarDay,
): string | null {
  if (outlook.opens === null || outlook.closes === null) return null;
  return sowingWindowLine(
    { indoors: rangeOf(outlook.indoors), outdoors: rangeOf(outlook.outdoors) },
    today,
  );
}

function rangeOf(span: SowingSpan | null): SowingRange | null {
  return span === null
    ? null
    : { opens_on: windowDateOf(span.opens), last_sowing_on: windowDateOf(span.closes) };
}

function orderFor(purpose: SpacePurpose): (a: CatalogueRow, b: CatalogueRow) => number {
  const byEase = (a: CropRecord, b: CropRecord): number => a.difficulty - b.difficulty;
  const bySpeed = (a: CropRecord, b: CropRecord): number =>
    a.sowing.days_to_maturity.max - b.sowing.days_to_maturity.max;
  const bySlug = (a: CropRecord, b: CropRecord): number => a.slug.localeCompare(b.slug);
  const keys = purpose === 'trying_it' ? [byEase, bySpeed, bySlug] : [bySpeed, byEase, bySlug];
  return (a, b) => {
    for (const key of keys) {
      const order = key(a.crop, b.crop);
      if (order !== 0) return order;
    }
    return 0;
  };
}

function byName(a: { readonly crop: CropRecord }, b: { readonly crop: CropRecord }): number {
  return a.crop.common_name.localeCompare(b.crop.common_name);
}

const CLAUSE_RULES: readonly {
  readonly clause: string;
  readonly holds: (crop: CropRecord, sunniest: number, facts: SpaceFacts) => boolean;
}[] = [
  {
    clause: DISTINGUISHING_CLAUSE.hardy,
    holds: (crop, _sunniest, facts) =>
      facts.exposure === 'outdoor' && crop.suitability.frost_tolerance === 'hardy',
  },
  {
    clause: DISTINGUISHING_CLAUSE.sunniest,
    holds: (crop, sunniest) =>
      crop.suitability.sun_requirement === 'full_sun' &&
      crop.suitability.sun_hours_min === sunniest,
  },
];

export function maturityOf(crop: CropRecord): string {
  return maturityClause(
    GROWN_FOR[crop.crop_category] === 'looking' ? READY_TO_BLOOM : READY_TO_PICK,
    crop.sowing.days_to_maturity.min,
    crop.sowing.days_to_maturity.max,
    crop.sowing.days_to_maturity_basis === 'transplant',
  );
}

interface ShortlistReason {
  readonly crop: CropRecord;
  readonly reason: string;
  readonly report: ConditionReport;
}

function reasonsFor(
  offered: readonly CatalogueRow[],
  facts: SpaceFacts,
): readonly ShortlistReason[] {
  const sunniest = Math.max(...offered.map((row) => row.crop.suitability.sun_hours_min));
  const spokenFor = new Set<string>();
  return offered.map(({ crop, report }) => {
    const rule = CLAUSE_RULES.find(
      (candidate) => !spokenFor.has(candidate.clause) && candidate.holds(crop, sunniest, facts),
    );
    if (rule !== undefined) spokenFor.add(rule.clause);
    return {
      crop,
      reason: shortlistReason(maturityOf(crop), rule?.clause ?? null, sowingWindowFor(crop, facts)),
      report,
    };
  });
}

export interface ShortlistInput {
  readonly catalogue: readonly CropRecord[];
  readonly facts: SpaceFacts;
  readonly purpose: SpacePurpose;
  readonly minutesAWeek: number | null;
  readonly depthOf: (centimetres: number) => string;
  readonly containerName: string;
  readonly alreadyHere?: ReadonlySet<string>;
}

function speakableIn(rows: readonly CatalogueRow[]): readonly CatalogueRow[] {
  return rows.filter(
    (row) =>
      !row.report.verdicts.some(
        (verdict) => verdict.struggle?.kind === 'no_sowing_to_stand_behind',
      ),
  );
}

function notYetIn<Row extends CatalogueRow>(
  rows: readonly Row[],
  alreadyHere: ReadonlySet<string> | undefined,
): readonly Row[] {
  if (alreadyHere === undefined) return rows;
  return rows.filter((row) => !alreadyHere.has(row.crop.slug));
}

export function shortlistFor(input: ShortlistInput): Shortlist {
  const { catalogue, facts, purpose, minutesAWeek, depthOf, containerName } = input;
  const size =
    minutesAWeek === null
      ? OFFERED_WITHOUT_A_TIME
      : alongTheCurve(SHORTLIST_SIZE_CURVE, minutesAWeek);

  const everyCrop = catalogue
    .map((crop) => ({ crop, report: reportFor({ crop, facts, depthOf, containerName }) }))
    .sort(byName);

  const struggles: ShortlistRow[] = [];
  const fitting: CatalogueRow[] = [];
  for (const row of speakableIn(everyCrop)) {
    const struggle = firstUnmet(row.report);
    if (struggle === null) fitting.push(row);
    else struggles.push({ crop: row.crop, reason: struggle.reason, report: row.report, struggle });
  }

  const wanted = fitting.filter((row) => eligibleFor(purpose, row.crop)).sort(orderFor(purpose));
  const offeredRows = offeredFrom(notYetIn(wanted, input.alreadyHere), purpose, size);
  const offeredCrops = offeredRows.map((row) => row.crop);
  const reasons = reasonsFor(offeredRows, facts);
  const asked = reasons.map((row) => ({
    crop: row.crop,
    reason: row.reason,
    report: row.report,
    struggle: null,
  }));
  const { offered, offeredNothingBecause } = offeredOrNearest({
    asked,
    wanted,
    fitting,
    struggles,
    purpose,
    size,
    alreadyHere: input.alreadyHere,
  });

  const onTheShortlist = new Map(reasons.map((row) => [row.crop.slug, row.reason]));
  const cut: ShortlistCut = { purpose, offered: offeredCrops, size };
  const fits = fitting
    .map(({ crop, report }) => ({
      crop,
      reason: onTheShortlist.get(crop.slug) ?? leftOffReason(crop, cut, facts),
      report,
      struggle: null,
    }))
    .sort(byName);

  return {
    offered,
    fits,
    struggles: struggles.sort(byName),
    catalogue: everyCrop,
    size,
    place: facts,
    forSpring: seasonIsOver(offered, facts),
    offeredNothingBecause,
  };
}

interface ShortlistNarrowing {
  readonly asked: readonly ShortlistRow[];
  readonly wanted: readonly CatalogueRow[];
  readonly fitting: readonly CatalogueRow[];
  readonly struggles: readonly ShortlistRow[];
  readonly purpose: SpacePurpose;
  readonly size: number;
  readonly alreadyHere: ReadonlySet<string> | undefined;
}

function offeredOrNearest(
  narrowing: ShortlistNarrowing,
): Pick<Shortlist, 'offered' | 'offeredNothingBecause'> {
  const { asked, struggles, purpose, size, alreadyHere } = narrowing;
  const emptyFor = emptyBecause(narrowing);
  const near = nearCandidates(emptyFor, struggles, purpose);
  if (near === null) return { offered: asked, offeredNothingBecause: emptyFor };
  const nearest = [...notYetIn(near.rows, alreadyHere)]
    .sort((a, b) => unmetCountOf(a.report) - unmetCountOf(b.report) || near.then(a, b))
    .slice(0, size);
  return { offered: nearest, offeredNothingBecause: nearest.length > 0 ? null : emptyFor };
}

interface NearCandidates {
  readonly rows: readonly ShortlistRow[];
  readonly then: (a: ShortlistRow, b: ShortlistRow) => number;
}

/**
 * Finds the plants that come closest when the list is empty for want of light. A window with no grow
 * light is offered only herbs, the plants the sources name as growing on a bright windowsill.
 */
function nearCandidates(
  emptyFor: Shortlist['offeredNothingBecause'],
  struggles: readonly ShortlistRow[],
  purpose: SpacePurpose,
): NearCandidates | null {
  const struggling = (kind: StruggleKind): readonly ShortlistRow[] =>
    struggles.filter((row) => row.struggle?.kind === kind && eligibleFor(purpose, row.crop));
  if (emptyFor === 'not_enough_sun') {
    return {
      rows: struggling('not_enough_sun'),
      then: (a, b) => byLeastSun(a, b) || orderFor(purpose)(a, b),
    };
  }
  if (emptyFor !== 'not_enough_light') return null;
  return {
    rows: struggling('needs_a_grow_light').filter((row) => row.crop.crop_category === 'herb'),
    then: byName,
  };
}

function byLeastSun(a: ShortlistRow, b: ShortlistRow): number {
  return a.crop.suitability.sun_hours_min - b.crop.suitability.sun_hours_min;
}

function seasonIsOver(offered: readonly ShortlistRow[], facts: SpaceFacts): boolean {
  const thisYear = facts.today.getUTCFullYear();
  return (
    offered.length > 0 &&
    offered.every(
      (row) =>
        seasonYearFor({ crop: row.crop, climate: facts.climate, place: facts }, facts.today) >
        thisYear,
    )
  );
}

const OUT_OF_YEAR_KINDS: readonly StruggleKind[] = ['too_late_this_year', 'no_sowing_left'];

function isOutOfYear(struggle: Struggle | null): boolean {
  return struggle !== null && OUT_OF_YEAR_KINDS.includes(struggle.kind);
}

const SHORT_OF: readonly (readonly [
  'not_enough_sun' | 'not_enough_light',
  readonly StruggleKind[],
  (row: ShortlistRow) => boolean,
])[] = [
  ['not_enough_sun', ['not_enough_sun'], () => true],
  [
    'not_enough_light',
    ['needs_a_grow_light'],
    (row) => row.crop.suitability.indoor_viable !== 'no',
  ],
];

function isShortOf(kinds: readonly StruggleKind[]): (row: ShortlistRow) => boolean {
  return (row) =>
    row.report.verdicts.some(
      (verdict) => verdict.struggle !== null && kinds.includes(verdict.struggle.kind),
    );
}

function everyOneIs(
  struggles: readonly ShortlistRow[],
  short: (row: ShortlistRow) => boolean,
): boolean {
  return struggles.length > 0 && struggles.every(short);
}

function emptyBecause({
  asked,
  wanted,
  fitting,
  struggles,
  purpose,
}: ShortlistNarrowing): Shortlist['offeredNothingBecause'] {
  if (asked.length > 0) return null;
  if (wanted.length > 0) return 'all_already_here';
  if (fitting.length > 0 && (purpose === 'flowers' || purpose === 'food')) {
    return noneOfPurposeBecause(struggles, purpose);
  }
  return shortOrOutOfYear(struggles);
}

function noneOfPurposeBecause(
  struggles: readonly ShortlistRow[],
  purpose: 'flowers' | 'food',
): Shortlist['offeredNothingBecause'] {
  const tooLate = everyOneIs(
    struggles.filter((row) => eligibleFor(purpose, row.crop)),
    (row) => isOutOfYear(row.struggle),
  );
  if (purpose === 'flowers') return tooLate ? 'too_late_for_flowers' : 'no_flowers_fit';
  return tooLate ? 'too_late_for_food' : 'no_food_fits';
}

function shortOrOutOfYear(struggles: readonly ShortlistRow[]): Shortlist['offeredNothingBecause'] {
  const short = SHORT_OF.find(([, kinds, counted]) =>
    everyOneIs(struggles.filter(counted), isShortOf(kinds)),
  );
  if (short !== undefined) return short[0];
  const outOfYear = struggles.some((row) => isOutOfYear(row.struggle));
  return outOfYear ? 'nothing_left_to_sow' : 'nothing_curated';
}

interface ShortlistCut {
  readonly purpose: SpacePurpose;
  readonly offered: readonly CropRecord[];
  readonly size: number;
}

function leftOffReason(crop: CropRecord, cut: ShortlistCut, facts: SpaceFacts): string {
  const { purpose } = cut;
  const leftOff =
    (purpose === 'food' || purpose === 'flowers') && !eligibleFor(purpose, crop)
      ? notChosenLine(purpose)
      : leftOffClause(crop, cut);
  return plantListReason(maturityOf(crop), leftOff, sowingWindowFor(crop, facts));
}

function isGrownForLooking(crop: CropRecord): boolean {
  return GROWN_FOR[crop.crop_category] === 'looking';
}

function leftOffClause(crop: CropRecord, cut: ShortlistCut): string {
  const flower = cut.offered.find(isGrownForLooking);
  return flower !== undefined && cutByFlowerPlaces(crop, cut)
    ? crowdedOutLine(flower.common_name.toLowerCase())
    : shortlistFullLine(cut.size);
}

function cutByFlowerPlaces(crop: CropRecord, { purpose, offered, size }: ShortlistCut): boolean {
  return (
    purpose === 'both' &&
    isGrownForLooking(crop) &&
    offered.filter(isGrownForLooking).length <= flowerPlacesIn(size)
  );
}
