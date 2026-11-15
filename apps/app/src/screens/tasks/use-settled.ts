import { dayCountLine } from '../../day/copy';
import type { DayScreenModel, Stage } from '../../day/day-screen-model';
import type { Season } from '../../model/season';
import { useObserved } from './observed';

export interface Settled {
  readonly countLine: string;
}

type ListStage = Extract<Stage, { readonly kind: 'list' }>;

function countLineOf(screen: DayScreenModel, stage: ListStage, seen: boolean): string {
  if (seen && stage.first === null && stage.waitingCount === 0)
    return dayCountLine(0, stage.countedTotal, false);
  return screen.countLine;
}

export function useSettled(screen: DayScreenModel, season: Season): Settled {
  const observed = useObserved(season);
  const stage = screen.stage;
  if (stage.kind !== 'list') return { countLine: screen.countLine };
  const seen = stage.rows.some((row) => row.answer === 'done' && observed(row.id));
  return { countLine: countLineOf(screen, stage, seen) };
}
