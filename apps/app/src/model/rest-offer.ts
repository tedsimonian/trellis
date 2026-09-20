import type { CalendarDay } from '@trellis/domain';

export interface RestOffer {
  readonly spaceId: string;
  readonly spaceName: string;
  readonly jobs: number;
  readonly since: CalendarDay;
}
