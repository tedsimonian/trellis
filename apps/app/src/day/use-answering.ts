import type { Task } from '@trellis/domain';
import { useState } from 'react';

import type { AnswerDraft, CompletionSource } from '../record/answers';
import type { Confirmation, ConfirmationDegree } from './confirmation';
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
 * The words on the two controls are not the same, and that is the one thing the
 * two surfaces do not share: the day says "Done" and the detail view says the
 * job's own verb, settled by the captain on 2026-08-17. It is a label, not a
 * behaviour, so it is decided in `day/copy.ts` and never here.
 *
 * **The question of which day is part of answering, not part of the day.** A
 * job answered after its window has closed is asked when it happened, and that
 * question has to be asked wherever the answer was given: a detail view that
 * filed a late completion on today without asking would be quietly wrong about
 * the one thing this product keeps a record of.
 *
 * **A question about a job is answered about the job underneath it, and never
 * about itself.** `observe.confirm.missed_job` is a task in its own right, so
 * answering it completes it, but the fact being recorded belongs to the job
 * whose window closed with nothing said. So a degree files two answers: the
 * question is done, and the job it asks about is either done or declined. The
 * second is the one the diary reads and the one the outbox sends, and it is why
 * a confirmation carries no diary lines of its own.
 *
 * **The question of which day is asked against the day the gardener is standing
 * in, which is the day on the screen.** The Tasks screen fell back to the last
 * day the plan reached until 25 August 2026, and a job whose window closed in
 * that fallback day still looked open, so nothing was asked and the answer was
 * filed on the real today regardless. The screen shows today now, so there is
 * one instant and one day: see `DayScreen.at`.
 *
 * **A question about a plant is answered about itself, and there is no day to
 * ask for.** Nothing sits underneath it: the fact is where the plant stands, and
 * a plant is not a task. So one answer is filed, against the question, on today.
 * Today rather than a day the gardener names, because what they are reporting is
 * what they can see now, and asking which morning the shoots first showed would
 * be asking them to remember something they were not watching for. The day the
 * question is answered is the day the stage was entered, and every
 * `elapsed_days` gate after it counts from there; see `season/observed.ts`.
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
  /**
   * The same completion, carrying the gardener saying that was the last of it.
   *
   * One control and not two answers: the work happened either way, so this files
   * the same Done and asks the same question of which day. What it adds is a
   * second fact, about the plant rather than about the job, which
   * `season/worked.ts` reads and `season/harvested` writes onto the planting.
   * Which jobs offer it is `day/last-of-it.ts`, and neither footer decides.
   */
  readonly finish: () => void;
  /**
   * The gardener saying the crop is finished, on the question that asks.
   *
   * The same completion `finish` files, and for the same reason: the flag on it
   * is the gardener having said a plant is over, and `season/picking.ts` reads
   * it to end the plant. What it does not do is take the plant out, which is a
   * second question with a second answer; `voice-is-it-finished.html` is
   * emphatic that the two are different and that a gardener leaving a bolted
   * crop standing for the seed answers yes to the first and no to the second.
   * The screen opens the confirmation after this, and it is that screen's own
   * answer which removes anything.
   *
   * No question of which day, for the reason a question about a plant asks none:
   * what the gardener is reporting is what they can see now.
   */
  readonly sayFinished: () => void;
  /**
   * The gardener saying the crop is still going.
   *
   * A completion without the flag, which is the whole of the difference. It is
   * kept rather than discarded because saying no has to mean something: the day
   * is written on the plant and it is what stops the same question coming back
   * off the calendar next week.
   */
  readonly sayMoreToCome: () => void;
  /** The quiet one. Deferral is the pressure valve, so it is always there. */
  readonly defer: () => void;
  /** One of the three answers to the question of which day. */
  readonly answerWhen: (answer: CompletionDay) => void;
  readonly pickADay: () => void;
  readonly dismissPicker: () => void;
  /**
   * One of the two degrees of either question.
   *
   * On a question about a job, "I did" goes on to ask which day, because the job
   * it asks about is by definition past its own window, and "I did not" settles
   * it there and then: there is no day to name, because nothing happened on any
   * of them. On a question about a plant, both answers settle it on today.
   */
  readonly answerDegree: (degree: ConfirmationDegree) => void;
}

/**
 * What an answer is about.
 *
 * On ordinary work that is the job on the screen. On a question it is the job
 * the question asks about, and the question itself is only ever marked answered.
 * A question whose subject the season no longer holds is drawable and
 * unanswerable, which is why this can be null while the task is not.
 *
 * @param task - The job on the surface, or null where it has none.
 * @param confirmation - The question that job is, or null on ordinary work.
 * @returns What an answer would be filed against.
 */
function subjectOf(task: Task | null, confirmation: Confirmation | null): Task | null {
  return confirmation === null ? task : confirmation.subject;
}

/**
 * What a question about a plant files, which is one answer against itself.
 *
 * Both degrees are stamped on today. The Yes says the plant has reached the
 * stage the question named, and the day it is filed on is the day that stage was
 * entered. The not-yet says it has not, which is a fact about the same day and
 * settles the card in front of the gardener without closing the question: the
 * engine raises it again when the window it set runs out.
 *
 * @param question - The question on the surface.
 * @param degree - The answer the gardener gave.
 * @param today - Today, as the phone's own calendar states it.
 * @returns The answer to append.
 */
function observationDraft(question: Task, degree: ConfirmationDegree, today: string): AnswerDraft {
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

/**
 * The two things a surface can read off the job before anything is answered.
 *
 * Both are about the subject rather than about the question, which is why they
 * are derived together: a question is by definition past the window of the job
 * underneath it, and the picker it opens lists that job's days and not its own.
 *
 * @param subject - What an answer would be filed against, or null.
 * @param answeringAt - The instant the gardener is answering at.
 * @param today - Today, as the phone's own calendar states it.
 * @param picking - True while the bounded list of days is up.
 * @returns The picker and whether the window has closed.
 */
function stateOf(
  subject: Task | null,
  answeringAt: Date,
  today: string,
  picking: boolean,
): Pick<Answering, 'picker' | 'windowClosed'> {
  if (subject === null) return { picker: null, windowClosed: false };
  return {
    picker: picking ? completionPicker(subject, today) : null,
    windowClosed: asksWhen(subject, answeringAt),
  };
}

/**
 * Wires one job to the record.
 *
 * @param task - The job being answered, or null where the surface has none.
 * @param answeringAt - The instant the gardener is answering at, which is the
 *        day the screen is drawing. `DayScreen.at`.
 * @param today - Today, as the phone's own calendar states it.
 * @param onFiled - What happens once an answer has been filed, if anything. The
 *        day stays where it is and moves on to the next job; the detail view
 *        goes back to it, because the job it was about has been answered.
 * @returns The state of the question, and every way to answer it.
 */
export function useAnswering(
  task: Task | null,
  answeringAt: Date,
  today: string,
  onFiled?: () => void,
  confirmation?: Confirmation | null,
): Answering {
  const record = useRecord();
  const [asking, setAsking] = useState(false);
  const [picking, setPicking] = useState(false);
  const [filed, setFiled] = useState<string | null>(null);
  // Held rather than passed, because the two presses that finish a plant can be
  // a day apart on the screen: "That was the last of it" on a job whose window
  // has closed opens the question of which day, and the answer is filed by
  // whichever of the three targets is pressed after it. Cleared by `settle`, so
  // the next job on the stack never inherits it.
  const [lastOfIt, setLastOfIt] = useState(false);

  // Normalised once, because the parameter is optional and every reader below
  // cares only whether there is a question at all.
  const asked = confirmation ?? null;
  const subject = subjectOf(task, asked);

  /**
   * Marks the question itself answered, where there is one, and closes it down.
   *
   * Filed on today and never on the day the work happened, because those are two
   * different facts: the job happened when the gardener says it did, and the
   * question was answered this morning. It files no diary entry, because the
   * template carries no diary lines.
   */
  const settle = (): void => {
    if (asked !== null) {
      record.append({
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
      // Absent rather than false on the ordinary answer, which is what the log's
      // own schema asks for: the field is the gardener having said something,
      // and a stored false would be a claim nobody made.
      ...(lastOfIt ? { lastOfIt: true } : {}),
    };
    record.append(draft);
    settle();
    // The consequence, made visible. It is stated only when the day it was filed
    // on is not today, because on today it would be saying nothing.
    setFiled(effectiveOn === today ? null : effectiveOn);
    onFiled?.();
  };

  /**
   * Either answer to the question about a crop being finished.
   *
   * One helper rather than two, because the two answers differ in one flag: the
   * gardener went out and looked either way, so both are a completion filed on
   * today and both settle the card.
   *
   * @param finished - True where they said the crop is over.
   */
  const answerAboutThePlant = (finished: boolean): void => {
    if (task === null) return;
    record.append({
      answer: 'done',
      taskId: task.id,
      effectiveOn: today,
      answeredOn: today,
      source: 'just-now',
      // Absent rather than false, which is what the log's own schema asks for: the
      // field is the gardener having said something, and a stored false would be a
      // claim nobody made.
      ...(finished ? { lastOfIt: true } : {}),
    });
    settle();
    setFiled(null);
    onFiled?.();
  };

  return {
    ...stateOf(subject, answeringAt, today, picking),
    asking,
    filed,
    done: () => {
      if (subject === null) return;
      // The question is only asked once the window has closed. A job finished
      // inside its window is filed on today and never asked, because asking
      // would make being on time cost more than being late.
      if (asksWhen(subject, answeringAt)) setAsking(true);
      else file({ kind: 'just-now' });
    },
    finish: () => {
      if (subject === null) return;
      // The same two roads the primary takes, with the second fact carried down
      // whichever one is taken. Inside the window the answer is filed at once,
      // so the flag is passed rather than held: React has not re-rendered yet
      // and reading the state this render was drawn with would file the plain
      // completion.
      if (!asksWhen(subject, answeringAt)) {
        record.append({
          answer: 'done',
          taskId: subject.id,
          effectiveOn: today,
          answeredOn: today,
          source: 'just-now',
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
      if (asked?.asks === 'plant') {
        record.append(observationDraft(asked.question, degree, today));
        setAsking(false);
        setPicking(false);
        setFiled(null);
        onFiled?.();
        return;
      }
      if (subject === null) return;
      if (degree.settles === 'done') {
        setAsking(true);
        return;
      }
      record.append({ answer: 'declined', taskId: subject.id, answeredOn: today });
      settle();
      setFiled(null);
      onFiled?.();
    },
  };
}
