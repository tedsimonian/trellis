export interface DayBarWidths {
  readonly block: number;
  readonly date: number;
  readonly weather: number;
  readonly control: number;
  readonly gap: number;
}

export function weatherTakesItsOwnRow(widths: DayBarWidths): boolean {
  if (widths.block <= 0) return false;
  const wanted = widths.date + widths.gap + widths.weather + widths.gap + widths.control;
  return wanted > widths.block;
}
