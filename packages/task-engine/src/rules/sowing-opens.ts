import { type CropRecord } from '@trellis/crop-schema/pure';
import {
  type HeldReason,
  type SowingOpensReason,
  type SowingRange,
  formatIsoDate,
} from '@trellis/domain';
import { type GenerationContext, passDay } from '../context.js';
import { seasonQueryIn } from '../dates.js';
import { sowingOutlookFor, type SowingSpan } from '../sowing/sowing-outlook.js';

export type SowingRanges = Pick<SowingOpensReason, 'indoors' | 'outdoors'>;

export function sowingOpensNote(opens: Date, ranges: SowingRanges | null): HeldReason | null {
  if (ranges === null) return null;
  return { kind: 'sowing_opens', opens_on: formatIsoDate(opens), ...ranges };
}

function rangeOf(span: SowingSpan): SowingRange {
  return { opens_on: formatIsoDate(span.opens), last_sowing_on: formatIsoDate(span.closes) };
}

export function sowingRangesFor(
  context: GenerationContext,
  crop: CropRecord,
  way: keyof SowingRanges,
): SowingRanges | null {
  const outlook = sowingOutlookFor(
    seasonQueryIn(context, crop),
    passDay(context),
    context.space.containers,
  );
  if (outlook.kind !== 'available') return null;
  const span = outlook[way];
  if (span === null) return null;
  const range = rangeOf(span);
  return way === 'indoors'
    ? { indoors: range, outdoors: null }
    : { indoors: null, outdoors: range };
}
