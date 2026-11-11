import { type HoldDecision, stated } from './builder.js';
import { type GenerationContext } from '../context.js';

export function coldSoilHold(
  context: GenerationContext,
  soil: number | null,
  minimum: number | undefined,
): HoldDecision | null {
  if (soil === null || minimum === undefined || soil >= minimum) return null;
  return {
    reason: `soil temperature ${stated(context, soil, 'C')} is below the ${stated(context, minimum, 'C')} minimum for this crop`,
    note: { kind: 'sowing_waits_for_warmth' },
    said: null,
  };
}
