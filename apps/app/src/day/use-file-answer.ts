import type { CalendarDay, Task } from '@trellis/domain';
import { bundledTaskIds } from '@trellis/task-engine';

import type { AnswerDraft } from '../model/answer-log';
import { cardsOf } from '../model/season';
import { useAnswerLog } from '../store/answer-log';
import { useSeason, useSeasonStore } from '../store/season';
import { useSnackbar } from '../ui/snackbar';
import type { FiledAnswer } from './answer-drafts';
import type { Confirmation } from './confirmation';
import { ANSWER_SAID } from './copy';
import { watchesFlowers } from './flower-watch';
import { isOnLastDay } from './window';

type SaidKey = keyof typeof ANSWER_SAID;

interface SaidOfTheTask {
  readonly done: SaidKey;
  readonly notToday: SaidKey;
}

export type FileAnswer = (filed: FiledAnswer) => void;

function settlingEveryBuy(drafts: readonly AnswerDraft[], task: Task): readonly AnswerDraft[] {
  const buys = bundledTaskIds(task);
  return drafts.flatMap((draft) =>
    draft.taskId === task.id ? buys.map((taskId) => ({ ...draft, taskId })) : [draft],
  );
}

function keptTaskIds(settled: readonly AnswerDraft[], filed: FiledAnswer): readonly string[] {
  return settled
    .filter((draft) => draft.answer === 'done' || filed.startsAgain === true)
    .map((draft) => draft.taskId);
}

function observes(task: Task, confirmation: Confirmation | null): boolean {
  return confirmation?.asks === 'plant' || watchesFlowers(task.template_id);
}

function saidOfTheTask(
  task: Task,
  today: CalendarDay,
  confirmation: Confirmation | null,
): SaidOfTheTask {
  return {
    done: observes(task, confirmation) ? 'seen' : 'done',
    notToday: isOnLastDay(task, today) ? 'not-today-last-day' : 'not-today',
  };
}

function saidKeyOf(first: AnswerDraft, said: SaidOfTheTask): SaidKey {
  if ('sowAgain' in first) return 'sow-again';
  if (first.answer === 'done') return said.done;
  return first.answer === 'not-today' ? said.notToday : first.answer;
}

function sentenceOf(filed: FiledAnswer, said: SaidOfTheTask): string {
  if (filed.saying !== undefined) return filed.saying;
  if (filed.startsAgain === true) return ANSWER_SAID['started-again'];
  return ANSWER_SAID[saidKeyOf(filed.drafts[0], said)];
}

export function useFileAnswer(
  task: Task,
  today: CalendarDay,
  confirmation: Confirmation | null,
): FileAnswer {
  const answerLog = useAnswerLog();
  const seasonStore = useSeasonStore();
  const season = useSeason();
  const say = useSnackbar();
  const said = saidOfTheTask(task, today, confirmation);
  return (filed) => {
    const settled = settlingEveryBuy(filed.drafts, task);
    const pending = answerLog.hold(settled);
    const kept = keptTaskIds(settled, filed);
    say(sentenceOf(filed, said), {
      write: () => {
        answerLog.answerCards(cardsOf(season, kept));
        seasonStore.keepBefore(kept, today);
        pending.write();
        filed.afterWrite?.();
      },
      undo: pending.undo,
    });
  };
}
