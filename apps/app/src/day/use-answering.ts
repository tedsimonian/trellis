import type { CalendarDay, Task } from '@trellis/domain';
import { isFrostCheck } from '@trellis/task-engine';
import { useState } from 'react';

import type { AnswerDraft, CompletionSource } from '../model/answer-log';
import type { Confirmation, ConfirmationDegree } from './confirmation';
import { useRecord } from '../store/answer-record';
import type { Ending } from '../store/ended';
import { cardsOf } from '../model/season';
import { useSeason, useSeasonStore } from '../store/season';
import { useSnackbar } from '../ui/snackbar';
import { ANSWER_SAID, countedDays, FROST_CHECK } from './copy';
import { watchesFlowers } from './flower-watch';
import {
  asksWhen,
  completionPicker,
  filedOn,
  type CompletionDay,
  type CompletionPicker,
} from './completion';
import { isOnLastDay } from './window';

const SOURCE_OF: Readonly<Record<CompletionDay['kind'], CompletionSource>> = {
  'just-now': 'just-now',
  yesterday: 'yesterday',
  picked: 'picker',
};

export interface Answering {
  readonly asking: boolean;
  readonly askingToSowAgain: boolean;
  readonly picker: CompletionPicker | null;
  readonly done: () => void;
  readonly finish: () => void;
  readonly everyDay: () => void;
  readonly keptGoing: () => void;
  readonly startAgain: () => void;
  readonly alreadyPlanted: () => void;
  readonly sayFinished: () => void;
  readonly sayMoreToCome: () => void;
  readonly endThePlanting: () => void;
  readonly defer: () => void;
  readonly answerWhen: (answer: CompletionDay) => void;
  readonly pickADay: () => void;
  readonly dismissPicker: () => void;
  readonly answerDegree: (degree: ConfirmationDegree) => void;
  readonly answerSowAgain: (sowAgain: boolean) => void;
}

function subjectOf(task: Task | null, confirmation: Confirmation | null): Task | null {
  return confirmation === null ? task : confirmation.subject;
}

function countedMessageOf(task: Task): string | undefined {
  const missed = task.slot_values['missed_days'];
  return typeof missed === 'number' ? countedDays(missed) : undefined;
}

type SaidKey = keyof typeof ANSWER_SAID;

function observingOf(confirmation: Confirmation | null | undefined, task: Task | null): boolean {
  return confirmation?.asks === 'plant' || (task !== null && watchesFlowers(task.template_id));
}

function doneKeyOf(confirmation: Confirmation | null | undefined, task: Task | null): SaidKey {
  return observingOf(confirmation, task) ? 'seen' : 'done';
}

function deferKeyOf(answer: AnswerDraft['answer'], lastDay: boolean): SaidKey {
  return answer === 'not-today' && lastDay ? 'not-today-last-day' : answer;
}

function saidKeyOf(
  draft: AnswerDraft,
  confirmation: Confirmation | null | undefined,
  task: Task | null,
  lastDay: boolean,
): SaidKey {
  if ('sowAgain' in draft) return 'sow-again';
  return draft.answer === 'done'
    ? doneKeyOf(confirmation, task)
    : deferKeyOf(draft.answer, lastDay);
}

function observationDraft(
  question: Task,
  degree: ConfirmationDegree,
  today: CalendarDay,
): AnswerDraft {
  if (degree.settles === 'done') {
    return {
      answer: 'done',
      taskId: question.id,
      effectiveOn: today,
      answeredOn: today,
      source: 'just-now',
    };
  }
  return { answer: 'not-yet', taskId: question.id, answeredOn: today };
}

type Recorded = readonly [
  readonly [AnswerDraft, ...AnswerDraft[]],
  (() => void)?,
  boolean?,
  string?,
];

interface EndsPlantings {
  readonly end: (ending: Ending, on: CalendarDay) => void;
}

function frostEndingOf(question: Task, today: CalendarDay): Ending | null {
  const plantingId = question.planting_id;
  return plantingId === null
    ? null
    : { spaceId: question.garden_space_id, plantingId, ending: 'died', on: today };
}

function observationAnswer(
  question: Task,
  degree: ConfirmationDegree,
  today: CalendarDay,
  season: EndsPlantings,
): Recorded {
  if (!isFrostCheck(question.template_id) || degree.settles !== 'declined') {
    return [[observationDraft(question, degree, today)]];
  }
  const ending = frostEndingOf(question, today);
  const endIt = (): void => {
    if (ending !== null) season.end(ending, today);
  };
  return [
    [{ answer: 'declined', taskId: question.id, answeredOn: today }],
    endIt,
    false,
    FROST_CHECK.gone,
  ];
}

function asksToSowAgain(asked: Confirmation, degree: ConfirmationDegree): boolean {
  return degree.settles === 'not-yet' && asked.offersSowAgain;
}

function sowAgainDraft(question: Task, sowAgain: boolean, today: CalendarDay): AnswerDraft {
  const plantingId = question.planting_id;
  return {
    answer: 'not-yet',
    taskId: question.id,
    answeredOn: today,
    ...(sowAgain && plantingId !== null
      ? { sowAgain: { spaceId: question.garden_space_id, plantingId } }
      : {}),
  };
}

export function useAnswering(
  task: Task | null,
  answeringAt: Date,
  today: CalendarDay,
  onFiled?: (filed: CalendarDay | null) => void,
  confirmation?: Confirmation | null,
): Answering {
  const store = useRecord();
  const season = useSeasonStore();
  const plan = useSeason();
  const say = useSnackbar();
  const record = (
    drafts: readonly [AnswerDraft, ...AnswerDraft[]],
    afterWrite?: () => void,
    startingAgain = false,
    saying?: string,
  ): void => {
    const [first] = drafts;
    const held = store.hold(drafts);
    const kept = drafts
      .filter((draft) => draft.answer === 'done' || startingAgain)
      .map((draft) => draft.taskId);
    const lastDay = task !== null && isOnLastDay(task, today);
    const said = startingAgain ? 'started-again' : saidKeyOf(first, confirmation, task, lastDay);
    say(saying ?? ANSWER_SAID[said], {
      write: () => {
        store.answerCards(cardsOf(plan, kept));
        season.keepBefore(kept, today);
        held.write();
        afterWrite?.();
      },
      undo: held.undo,
    });
  };
  const [asking, setAsking] = useState(false);
  const [askingToSowAgain, setAskingToSowAgain] = useState(false);
  const [picking, setPicking] = useState(false);
  const [lastOfIt, setLastOfIt] = useState(false);
  const [everyDay, setEveryDay] = useState(false);

  const asked = confirmation ?? null;
  const subject = subjectOf(task, asked);

  const report = (filed: CalendarDay | null): void => {
    onFiled?.(filed);
  };

  const confirmed = (): readonly AnswerDraft[] => {
    if (asked === null) return [];
    return [
      {
        answer: 'done',
        taskId: asked.question.id,
        effectiveOn: today,
        answeredOn: today,
        source: 'just-now',
      },
    ];
  };

  const settle = (): void => {
    setAsking(false);
    setPicking(false);
    setLastOfIt(false);
    setEveryDay(false);
  };

  const file = (answer: CompletionDay): void => {
    if (subject === null) return;
    const effectiveOn = filedOn(answer, today);
    const draft: AnswerDraft = {
      answer: 'done',
      taskId: subject.id,
      effectiveOn,
      answeredOn: today,
      source: SOURCE_OF[answer.kind],
      ...(lastOfIt ? { lastOfIt: true } : {}),
      ...(everyDay ? { everyDay: true } : {}),
    };
    record([draft, ...confirmed()]);
    settle();
    report(effectiveOn === today ? null : effectiveOn);
  };

  const answerAboutThePlant = (finished: boolean, afterWrite?: () => void): void => {
    if (task === null) return;
    record(
      [
        {
          answer: 'done',
          taskId: task.id,
          effectiveOn: today,
          answeredOn: today,
          source: 'just-now',
          ...(finished ? { lastOfIt: true } : {}),
        },
        ...confirmed(),
      ],
      afterWrite,
    );
    settle();
    report(null);
  };

  const endThePlanting = (): void => {
    if (task === null) return;
    const plantingId = task.planting_id;
    if (plantingId === null) return;
    const ending: Ending = {
      spaceId: task.garden_space_id,
      plantingId,
      ending: 'pulled-out',
      on: today,
    };
    answerAboutThePlant(false, () => {
      season.end(ending, today);
    });
  };

  const answerAboutThePlantDegree = (question: Confirmation, degree: ConfirmationDegree): void => {
    if (asksToSowAgain(question, degree)) {
      setAskingToSowAgain(true);
      return;
    }
    record(...observationAnswer(question.question, degree, today, season));
    setAsking(false);
    setPicking(false);
    report(null);
  };

  const answerAboutTheJobDegree = (degree: ConfirmationDegree): void => {
    if (subject === null) return;
    if (degree.settles === 'done') {
      setAsking(true);
      return;
    }
    record([{ answer: 'declined', taskId: subject.id, answeredOn: today }, ...confirmed()]);
    settle();
    report(null);
  };

  return {
    picker: subject !== null && picking ? completionPicker(subject, today) : null,
    asking,
    askingToSowAgain,
    done: () => {
      if (subject === null) return;
      if (asksWhen(subject, answeringAt)) setAsking(true);
      else file({ kind: 'just-now' });
    },
    finish: () => {
      if (subject === null) return;
      if (!asksWhen(subject, answeringAt)) {
        record([
          {
            answer: 'done',
            taskId: subject.id,
            effectiveOn: today,
            answeredOn: today,
            source: 'just-now',
            // A React state update is not visible to the render that scheduled it:
            // https://react.dev/reference/react/useState
            lastOfIt: true,
          },
          ...confirmed(),
        ]);
        settle();
        report(null);
        return;
      }
      setLastOfIt(true);
      setAsking(true);
    },
    everyDay: () => {
      if (subject === null) return;
      if (!asksWhen(subject, answeringAt)) {
        record([
          {
            answer: 'done',
            taskId: subject.id,
            effectiveOn: today,
            answeredOn: today,
            source: 'just-now',
            everyDay: true,
          },
          ...confirmed(),
        ]);
        settle();
        report(null);
        return;
      }
      setEveryDay(true);
      setAsking(true);
    },
    keptGoing: () => {
      if (subject === null) return;
      const effectiveOn = filedOn({ kind: 'yesterday' }, today);
      record(
        [
          {
            answer: 'done',
            taskId: subject.id,
            effectiveOn,
            answeredOn: today,
            source: 'yesterday',
            everyDay: true,
          },
        ],
        undefined,
        false,
        countedMessageOf(subject),
      );
      report(null);
    },
    startAgain: () => {
      if (subject === null) return;
      record([{ answer: 'declined', taskId: subject.id, answeredOn: today }], undefined, true);
      report(null);
    },
    alreadyPlanted: () => {
      if (subject === null) return;
      record([
        {
          answer: 'done',
          taskId: subject.id,
          effectiveOn: today,
          answeredOn: today,
          source: 'just-now',
          lastOfIt: true,
        },
      ]);
      report(null);
    },
    sayFinished: () => {
      answerAboutThePlant(true);
    },
    sayMoreToCome: () => {
      answerAboutThePlant(false);
    },
    endThePlanting,
    defer: () => {
      if (task === null) return;
      record([{ answer: 'not-today', taskId: task.id, answeredOn: today }]);
      setAsking(false);
      setLastOfIt(false);
      setEveryDay(false);
      report(null);
    },
    answerWhen: file,
    pickADay: () => {
      setPicking(true);
    },
    dismissPicker: () => {
      setPicking(false);
    },
    answerDegree: (degree) => {
      if (asked?.asks === 'plant') answerAboutThePlantDegree(asked, degree);
      else answerAboutTheJobDegree(degree);
    },
    answerSowAgain: (sowAgain) => {
      if (asked?.asks !== 'plant') return;
      record([sowAgainDraft(asked.question, sowAgain, today)]);
      setAskingToSowAgain(false);
      report(null);
    },
  };
}
