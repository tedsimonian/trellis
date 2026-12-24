export function absentToNull<T>(value: T | null | undefined): T | null {
  return value === undefined ? null : value;
}
