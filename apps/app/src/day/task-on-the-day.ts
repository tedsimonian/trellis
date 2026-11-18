import type { CalendarDay, Task, UnitPreferences } from '@trellis/domain';

import type { Season } from '../model/season';
import type { Removal } from '../model/what-goes';

export interface TaskOnTheDay {
  readonly task: Task;
  readonly at: Date;
  readonly today: CalendarDay;
  readonly season: Season;
  readonly units: UnitPreferences;
}

export interface TaskWaysOut {
  readonly onOpenTask: (taskId: string) => void;
  readonly onMovePlant: (taskId: string) => void;
  readonly onTakeOut: (removal: Removal) => void;
}
