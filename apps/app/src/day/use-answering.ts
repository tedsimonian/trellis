import type { Task } from '@trellis/domain';
import { useState } from 'react';

import type { AnswerDraft, CompletionSource } from '../record/answers';
import { useRecord } from '../record/provider';
import {
  asksWhen,
  completionPicker,
  filedOn,
  type CompletionDay,
  type CompletionPicker,
} from './completion';

/**
 * Answering one job, wherever the gardener is standing when they answer it.
 *
 * Two surfaces file an answer now: the card on the day, and the task detail
 * view behind it. The design system is explicit that they are the same action -
 * "the same primary control as the card, and tapping it here does exactly what
 * tapping it there does" - so they are the same code rather than two readings
 * of one rule that drift the first time either is edited.
 *
 * **The question of which day is part of answering, not part of the day.** A
 * job answered after its window has closed is asked when it happened, and that
 * question has to be asked wherever the answer was given: a detail view that
 * filed a late completion on today without asking would be quietly wrong about
 * the one thing this product keeps a record of.
 *
 * Nothing here reads a clock. The instant and today's date come from the screen
 * above, which got them from the app's one clock.
 */

/** Which target an answer came from, which the record keeps and nothing reads yet. */
const SOURCE_OF: Readonly<Record<CompletionDay['kind'], CompletionSource>> = {
  'just-now': 'just-now',
  yesterday: 'yesterday',
  picked: 'picker',
};

/** Everything a surface needs in order to answer the job it is showing. */
export interface Answering {
  /** True while the question of which day is up, which replaces the footer's controls. */
  readonly asking: boolean;
  /** The bounded list of days, or null while nothing is being filed late. */
  readonly picker: CompletionPicker | null;
  /**
   * The day an answer was filed on, or null.
   *
   * Only ever a day that is not today, because on today the sentence it feeds
   * would be saying nothing.
   */
  readonly filed: string | null;
  /** True once the job is past its own window, which renames the primary. */
  readonly windowClosed: boolean;
  /** The primary: files today, or opens the question once the window has closed. */
  readonly done: () => void;
  /** The quiet one. Deferral is the pressure valve, so it is always there. */
  readonly defer: () => void;
  /** One of the three answers to the question of which day. */
  readonly answerWhen: (answer: CompletionDay) => void;
  readonly pickADay: () => void;
  readonly dismissPicker: () => void;
}

/**
 * Wires one job to the record.
 *
 * @param task - The job being answered, or null where the surface has none.
 * @param at - The instant the surface is being drawn at.
 * @param today - Today, as the phone's own calendar states it.
 * @param onFiled - What happens once an answer has been filed, if anything. The
 *        day stays where it is and moves on to the next job; the detail view
 *        goes back to it, because the job it was about has been answered.
 * @returns The state of the question, and every way to answer it.
 */
export function useAnswering(
  task: Task | null,
  at: Date,
  today: string,
  onFiled?: () => void,
): Answering {
  const record = useRecord();
  const [asking, setAsking] = useState(false);
  const [picking, setPicking] = useState(false);
  const [filed, setFiled] = useState<string | null>(null);

  const file = (answer: CompletionDay): void => {
    if (task === null) return;
    const effectiveOn = filedOn(answer, today);
    const draft: AnswerDraft = {
      answer: 'done',
      taskId: task.id,
      effectiveOn,
      answeredOn: today,
      source: SOURCE_OF[answer.kind],
    };
    record.append(draft);
    setAsking(false);
    setPicking(false);
    // The consequence, made visible. It is stated only when the day it was filed
    // on is not today, because on today it would be saying nothing.
    setFiled(effectiveOn === today ? null : effectiveOn);
    onFiled?.();
  };

  return {
    asking,
    picker: picking && task !== null ? completionPicker(task, today) : null,
    filed,
    windowClosed: task !== null && asksWhen(task, at),
    done: () => {
      if (task === null) return;
      // The question is only asked once the window has closed. A job finished
      // inside its window is filed on today and never asked, because asking
      // would make being on time cost more than being late.
      if (asksWhen(task, at)) setAsking(true);
      else file({ kind: 'just-now' });
    },
    defer: () => {
      if (task === null) return;
      record.append({ answer: 'not-today', taskId: task.id, answeredOn: today });
      setAsking(false);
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
  };
}
