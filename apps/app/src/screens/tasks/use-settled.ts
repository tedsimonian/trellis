import { dayCountLine, settledHead } from '../../day/copy';
import { countedRows, type DayScreenModel, type Stage } from '../../day/day-screen-model';
import type { Season } from '../../model/season';
import { useObserved } from './observed';

export interface Settled {
  readonly head: string;
  readonly countLine: string;
}

type ListStage = Extract<Stage, { readonly kind: 'list' }>;

function countLineOf(screen: DayScreenModel, stage: ListStage, seen: boolean): string {
  if (seen && stage.first === null)
    return dayCountLine(0, countedRows(stage.rows).length, false, stage.moreCount);
  return screen.countLine;
}

export function useSettled(screen: DayScreenModel, season: Season): Settled {
  const observed = useObserved(season);
  const stage = screen.stage;
  if (stage.kind !== 'list') return { head: '', countLine: screen.countLine };
  const seen = stage.rows.some((row) => row.answer === 'done' && observed(row.id));
  return {
    head: settledHead(countedRows(stage.rows).length, stage.allDone && !seen),
    countLine: countLineOf(screen, stage, seen),
  };
}
