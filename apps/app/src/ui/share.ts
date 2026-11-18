const AS_PERCENT = 100;

export function share(fraction: number): `${number}%` {
  return `${fraction * AS_PERCENT}%`;
}
