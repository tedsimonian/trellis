import { calendarDay, type CalendarDay } from '@trellis/domain';

export const SEED: {
  readonly spaceFile: string;
  readonly firstDay: CalendarDay;
} = {
  spaceFile: 'fixtures/minneapolis-app-seed.yaml',
  firstDay: calendarDay('2026-08-18'),
};
