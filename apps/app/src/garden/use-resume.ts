import { useState } from 'react';

import { deviceDateOf } from '../model/calendar';
import { useClock } from '../device/use-clock';
import { useSeason, useSeasonStore } from '../store/season';
import { resumeCheckIn, type CheckIn } from './check-in';

export function useResume(
  openCheckIn: (spaceId: string) => void,
  onResumed: () => void = () => undefined,
): (spaceId: string) => void {
  const season = useSeason();
  const store = useSeasonStore();
  const today = deviceDateOf(useClock());
  return (spaceId) => {
    if (resumeCheckIn(season, spaceId, today) !== null) {
      openCheckIn(spaceId);
      return;
    }
    store.rest(spaceId, null, today);
    onResumed();
  };
}

export interface ResumeHandle {
  readonly checkIn: CheckIn | null;
  readonly resume: () => void;
}

export function useResumeCheckIn(spaceId: string): ResumeHandle {
  const season = useSeason();
  const store = useSeasonStore();
  const today = deviceDateOf(useClock());
  const [checkIn] = useState(() => resumeCheckIn(season, spaceId, today));
  return {
    checkIn,
    resume: () => {
      store.rest(spaceId, null, today);
    },
  };
}
