import type { CalendarDay, Task } from '@trellis/domain';
import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import type { AnswerDraft, CompletionSource } from '../model/answer-log';
import type { Confirmation, ConfirmationDegree } from './confirmation';
import { useRecord } from '../store/answers';
import { ANSWER_HEARD } from './copy';
import {
  asksWhen,
  completionPicker,
  filedOn,
  type CompletionDay,
  type CompletionPicker,
} from './completion';

const SOURCE_OF: Readonly<Record<CompletionDay['kind'], CompletionSource>> = {
  'just-now': 'just-now',
  yesterday: 'yesterday',
  picked: 'picker',
};

export interface Answering {
  readonly asking: boolean;
  readonly askingToSowAgain: boolean;
  readonly picker: CompletionPicker | null;
  readonly filed: CalendarDay | null;
  readonly windowClosed: boolean;
  readonly done: () => void;
  readonly finish: () => void;
  readonly sayFinished: () => void;
  readonly sayMoreToCome: () => void;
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

function stateOf(
  subject: Task | null,
  answeringAt: Date,
  today: CalendarDay,
  picking: boolean,
): Pick<Answering, 'picker' | 'windowClosed'> {
  if (subject === null) return { picker: null, windowClosed: false };
  return {
    picker: picking ? completionPicker(subject, today) : null,
    windowClosed: asksWhen(subject, answeringAt),
  };
}

export function useAnswering(
  task: Task | null,
  answeringAt: Date,
  today: CalendarDay,
  onFiled?: () => void,
  confirmation?: Confirmation | null,
): Answering {
  const store = useRecord();
  const record = {
    append: (draft: AnswerDraft): void => {
      store.append(draft);
      AccessibilityInfo.announceForAccessibility(
        ANSWER_HEARD['sowAgain' in draft ? 'sow-again' : draft.answer],
      );
    },
  };
  const [asking, setAsking] = useState(false);
  const [askingToSowAgain, setAskingToSowAgain] = useState(false);
  const [picking, setPicking] = useState(false);
  const [filed, setFiled] = useState<CalendarDay | null>(null);
  const [lastOfIt, setLastOfIt] = useState(false);

  const asked = confirmation ?? null;
  const subject = subjectOf(task, asked);

  const settle = (): void => {
    if (asked !== null) {
      store.append({
        answer: 'done',
        taskId: asked.question.id,
        effectiveOn: today,
        answeredOn: today,
        source: 'just-now',
      });
    }
    setAsking(false);
    setPicking(false);
    setLastOfIt(false);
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
    };
    record.append(draft);
    settle();
    setFiled(effectiveOn === today ? null : effectiveOn);
    onFiled?.();
  };

  const answerAboutThePlant = (finished: boolean): void => {
    if (task === null) return;
    record.append({
      answer: 'done',
      taskId: task.id,
      effectiveOn: today,
      answeredOn: today,
      source: 'just-now',
      ...(finished ? { lastOfIt: true } : {}),
    });
    settle();
    setFiled(null);
    onFiled?.();
  };

  const answerAboutThePlantDegree = (question: Confirmation, degree: ConfirmationDegree): void => {
    if (asksToSowAgain(question, degree)) {
      setAskingToSowAgain(true);
      return;
    }
    record.append(observationDraft(question.question, degree, today));
    setAsking(false);
    setPicking(false);
    setFiled(null);
    onFiled?.();
  };

  const answerAboutTheJobDegree = (degree: ConfirmationDegree): void => {
    if (subject === null) return;
    if (degree.settles === 'done') {
      setAsking(true);
      return;
    }
    record.append({ answer: 'declined', taskId: subject.id, answeredOn: today });
    settle();
    setFiled(null);
    onFiled?.();
  };

  return {
    ...stateOf(subject, answeringAt, today, picking),
    asking,
    askingToSowAgain,
    filed,
    done: () => {
      if (subject === null) return;
      if (asksWhen(subject, answeringAt)) setAsking(true);
      else file({ kind: 'just-now' });
    },
    finish: () => {
      if (subject === null) return;
      if (!asksWhen(subject, answeringAt)) {
        record.append({
          answer: 'done',
          taskId: subject.id,
          effectiveOn: today,
          answeredOn: today,
          source: 'just-now',
          // A React state update is not visible to the render that scheduled it:
          // https://react.dev/reference/react/useState
          lastOfIt: true,
        });
        settle();
        setFiled(null);
        onFiled?.();
        return;
      }
      setLastOfIt(true);
      setAsking(true);
    },
    sayFinished: () => {
      answerAboutThePlant(true);
    },
    sayMoreToCome: () => {
      answerAboutThePlant(false);
    },
    defer: () => {
      if (task === null) return;
      record.append({ answer: 'not-today', taskId: task.id, answeredOn: today });
      setAsking(false);
      setLastOfIt(false);
      setFiled(null);
      onFiled?.();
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
      record.append(sowAgainDraft(asked.question, sowAgain, today));
      setAskingToSowAgain(false);
      setFiled(null);
      onFiled?.();
    },
  };
}
