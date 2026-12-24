export type Clock = () => Date;

export function readWallClock(): Date {
  return new Date();
}
