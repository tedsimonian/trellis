import type { CalendarDay, Task } from '@trellis/domain';
import { useState } from 'react';

import { useSeason, useSeasonStore } from '../store/season';
import {
  alreadyPlantedAnswer,
  completionDraft,
  confirmedDrafts,
  COVERED_MARK,
  degreeAnswer,
  doneTodayDraft,
  endingOf,
  EVERY_DAY_MARK,
  keptGoingAnswer,
  LAST_OF_IT_MARK,
  notDoneDraft,
  notSowingAgainAnswer,
  sowingAgainAnswer,
  startAgainAnswer,
  UNMARKED,
  type AnswerContext,
  type DoneMark,
  type FiledAnswer,
} from './answer-drafts';
import {
  asksWhen,
  completionPicker,
  filedOn,
  type CompletionDay,
  type CompletionPicker,
} from './completion';
import type { Confirmation, ConfirmationDegree } from './confirmation';
import type { TaskOnTheDay } from './task-on-the-day';
import { useFileAnswer } from './use-file-answer';

export interface Answering {
  readonly asking: boolean;
  readonly askingToSowAgain: boolean;
  readonly picker: CompletionPicker | null;
  readonly done: () => void;
  readonly finish: () => void;
  readonly everyDay: () => void;
  readonly covered: () => void;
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

export interface AnsweringInput {
  readonly onTheDay: TaskOnTheDay;
  readonly confirmation: Confirmation | null;
  readonly onFiled: (filed: CalendarDay | null) => void;
}

function asksToSowAgain(asked: Confirmation, degree: ConfirmationDegree): boolean {
  return degree.settles === 'not-yet' && degree.exit === undefined && asked.offersSowAgain;
}

export function useAnswering({ onTheDay, confirmation, onFiled }: AnsweringInput): Answering {
  const { task, at, today } = onTheDay;
  const fileAnswer = useFileAnswer(task, today, confirmation);
  const context: AnswerContext = { today, season: useSeason(), seasonStore: useSeasonStore() };
  const [asking, setAsking] = useState(false);
  const [askingToSowAgain, setAskingToSowAgain] = useState(false);
  const [picking, setPicking] = useState(false);
  const [mark, setMark] = useState<DoneMark>(UNMARKED);
  const subject = confirmation === null ? task : confirmation.subject;
  const confirmed = confirmedDrafts(confirmation, today);

  const settle = (): void => {
    setAsking(false);
    setPicking(false);
    setMark(UNMARKED);
  };
  const askWhen = (marked: DoneMark): void => {
    setMark(marked);
    setAsking(true);
  };
  const fileThen = (
    filed: FiledAnswer,
    closeQuestions: () => void,
    filedOnDay: CalendarDay | null = null,
  ): void => {
    fileAnswer(filed);
    closeQuestions();
    onFiled(filedOnDay);
  };
  const doneToday = (done: Task, marked: DoneMark): FiledAnswer => ({
    drafts: [doneTodayDraft(done.id, today, marked), ...confirmed],
  });
  const doneWith = (marked: DoneMark): void => {
    if (subject === null) return;
    if (asksWhen(subject, at)) askWhen(marked);
    else fileThen(doneToday(subject, marked), settle);
  };
  const answerWhen = (when: CompletionDay): void => {
    if (subject === null) return;
    const effectiveOn = filedOn(when, today);
    fileThen(
      { drafts: [completionDraft({ taskId: subject.id, when, mark }, today), ...confirmed] },
      settle,
      effectiveOn === today ? null : effectiveOn,
    );
  };
  const answerAboutTheSubject =
    (answerOf: (about: Task, on: CalendarDay) => FiledAnswer) => (): void => {
      if (subject === null) return;
      fileAnswer(answerOf(subject, today));
      onFiled(null);
    };
  const answerAboutThePlantDegree = (asked: Confirmation, degree: ConfirmationDegree): void => {
    if (asksToSowAgain(asked, degree)) {
      setAskingToSowAgain(true);
      return;
    }
    fileThen(degreeAnswer(asked.question, degree, context), () => {
      setAsking(false);
      setPicking(false);
    });
  };
  const answerAboutTheJobDegree = (degree: ConfirmationDegree): void => {
    if (subject === null) return;
    if (degree.settles === 'done') askWhen(degree.covered === true ? COVERED_MARK : UNMARKED);
    else fileThen({ drafts: [notDoneDraft('declined', subject.id, today), ...confirmed] }, settle);
  };

  return {
    picker: subject !== null && picking ? completionPicker(subject, today) : null,
    asking,
    askingToSowAgain,
    done: () => {
      doneWith(mark);
    },
    finish: () => {
      doneWith(LAST_OF_IT_MARK);
    },
    everyDay: () => {
      doneWith(EVERY_DAY_MARK);
    },
    covered: () => {
      doneWith(COVERED_MARK);
    },
    keptGoing: answerAboutTheSubject(keptGoingAnswer),
    startAgain: answerAboutTheSubject(startAgainAnswer),
    alreadyPlanted: answerAboutTheSubject(alreadyPlantedAnswer),
    sayFinished: () => {
      fileThen(doneToday(task, LAST_OF_IT_MARK), settle);
    },
    sayMoreToCome: () => {
      fileThen(doneToday(task, UNMARKED), settle);
    },
    endThePlanting: () => {
      const ending = endingOf(task, 'pulled-out', today);
      if (ending === null) return;
      const afterWrite = (): void => {
        context.seasonStore.end(ending, today);
      };
      fileThen({ ...doneToday(task, UNMARKED), afterWrite }, settle);
    },
    defer: () => {
      fileThen({ drafts: [notDoneDraft('not-today', task.id, today)] }, () => {
        setAsking(false);
        setMark(UNMARKED);
      });
    },
    answerWhen,
    pickADay: () => {
      setPicking(true);
    },
    dismissPicker: () => {
      setPicking(false);
    },
    answerDegree: (degree) => {
      if (confirmation?.asks === 'plant') answerAboutThePlantDegree(confirmation, degree);
      else answerAboutTheJobDegree(degree);
    },
    answerSowAgain: (sowAgain) => {
      if (confirmation?.asks !== 'plant') return;
      const { question } = confirmation;
      const filed = sowAgain
        ? sowingAgainAnswer(question, today)
        : notSowingAgainAnswer(question, context);
      fileThen(filed, () => {
        setAskingToSowAgain(false);
      });
    },
  };
}
