export interface CellDays {
  readonly warm_nights_doy: number | null;
  readonly warm_soil_doy: number | null;
}

export type DayColumn = keyof CellDays;

export interface DayToFill {
  readonly column: DayColumn;
  readonly day: number;
}

const DAY_COLUMNS: readonly DayColumn[] = ['warm_nights_doy', 'warm_soil_doy'];

export function daysToFill(stored: CellDays, derived: CellDays): readonly DayToFill[] {
  return DAY_COLUMNS.flatMap((column) => {
    const day = derived[column];
    return stored[column] === null && day !== null ? [{ column, day }] : [];
  });
}

export function lacksADay(stored: CellDays): boolean {
  return DAY_COLUMNS.some((column) => stored[column] === null);
}
