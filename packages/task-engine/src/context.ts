import type {
  ClimateCell,
  Forecast,
  GardenSpace,
  Planting,
  Task,
  UnitPreferences,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

/**
 * Everything the generator is allowed to see.
 *
 * Assembled by a pure read before generation starts. The generator itself has
 * no I/O, no clock of its own and no model, which is what makes the same
 * context always produce the same candidates and therefore what makes a whole
 * season replayable and the volume cap testable.
 */
export interface GenerationContext {
  /**
   * The instant the pass runs at. Injected, never read from the clock.
   *
   * This one indirection is the difference between a testable engine and an
   * untestable one, and it is why an ESLint rule bans `Date.now()` and an
   * argument-less `new Date()` inside this package.
   */
  readonly at: Date;
  /**
   * The gardener's two unit settings, injected for the same reason the clock is.
   *
   * The generator emits no task language, but a held reason and a precondition
   * are prose a person reads, so amendment A6 reaches them: whether a figure is
   * written in millimetres or in inches is the account's choice and never the
   * engine's. Nothing the generator *decides* reads this; it only decides how a
   * number already decided on is written down.
   */
  readonly units: UnitPreferences;
  readonly space: GardenSpace;
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly climate: ClimateCell;
  readonly forecast: Forecast;
  /** Tasks already open for this space, for duplicate suppression and the volume cap. */
  readonly openTasks: readonly Task[];
  /** How many tasks this space has already had released today. */
  readonly releasedToday: number;
}

/** A planting paired with the crop record it points at, once existence is proved. */
export interface ResolvedPlanting {
  readonly planting: Planting;
  readonly crop: CropRecord;
}

/**
 * Pairs each planting with its crop record.
 *
 * A planting whose crop is missing is dropped here rather than being carried
 * into generation and rejected later, because a generator that cannot see the
 * crop cannot produce a candidate about it in the first place. The validator's
 * entity-existence check still runs, and covers the case where a candidate
 * names a planting or container that is not in the space at all.
 *
 * @param context - The assembled context.
 * @returns Only the plantings whose crop record is present.
 */
export function resolvePlantings(context: GenerationContext): readonly ResolvedPlanting[] {
  const resolved: ResolvedPlanting[] = [];
  for (const planting of context.space.plantings) {
    const crop = context.crops.get(planting.crop_slug);
    if (crop !== undefined) resolved.push({ planting, crop });
  }
  return resolved;
}
