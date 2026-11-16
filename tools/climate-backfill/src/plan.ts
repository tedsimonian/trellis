export interface CellDays {
  readonly warm_nights_doy: number | null;
  readonly warm_soil_doy: number | null;
  readonly warm_soil_never: boolean | null;
}

export type DayToFill =
  | { readonly kind: 'warm_nights'; readonly day: number }
  | { readonly kind: 'warm_soil'; readonly day: number | null; readonly never: boolean };

export function daysToFill(stored: CellDays, derived: CellDays): readonly DayToFill[] {
  return [warmNightsFill(stored, derived), warmSoilFill(stored, derived)].filter(
    (fill): fill is DayToFill => fill !== null,
  );
}

function warmNightsFill(stored: CellDays, derived: CellDays): DayToFill | null {
  if (stored.warm_nights_doy !== null || derived.warm_nights_doy === null) return null;
  return { kind: 'warm_nights', day: derived.warm_nights_doy };
}

function warmSoilFill(stored: CellDays, derived: CellDays): DayToFill | null {
  if (stored.warm_soil_never !== null || derived.warm_soil_never === null) return null;
  return { kind: 'warm_soil', day: derived.warm_soil_doy, never: derived.warm_soil_never };
}

export function lacksADay(stored: CellDays): boolean {
  return stored.warm_nights_doy === null || stored.warm_soil_never === null;
}
