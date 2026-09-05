import type { TypedName } from './typed-name';

/**
 * How the field's own label marks out the words that have to be typed.
 *
 * The captain playtested the account confirmation on 5 September 2026: "The
 * delete my account text is hard to realise that's what you have to type in,
 * because it blends in with the background in dark mode." The label is one
 * sentence, `Type Delete my account to be sure`, and nothing in it says where
 * the instruction stops and the phrase begins, so a gardener reads a sentence
 * rather than a thing to copy.
 *
 * **The marking is ink and never weight**, which is the captain's own decision
 * of 24 August 2026 about the figures table: the row name is `text.secondary`,
 * the figure is `text.primary`, and the weight is one throughout, because
 * following a card that marks with weight needed a semibold body step the scale
 * does not publish. That is the system's published answer to marking one value
 * out inside a run of text, and it is the answer here.
 *
 * **The convention this follows from other applications is GitHub's own
 * delete-repository dialog**, which writes one sentence and marks the phrase
 * inside it rather than putting it on a line of its own. Vercel and Stripe draw
 * the same shape. It is the convention that costs no new words, which is what
 * lets this change no sentence at all: `typedNameFor` builds the label by
 * putting the phrase inside it, so the phrase is a substring of the label by
 * construction and the runs are derived rather than written.
 *
 * The whole sentence stays the field's name for a screen reader, because the
 * marking is a thing a reader can see and nothing a reader hears; splitting the
 * name would take the instruction off the field.
 */

/** One run of the label, and whether it is the phrase. */
export interface LabelRun {
  /** The words. */
  readonly text: string;
  /** True where these are the words to type. */
  readonly marked: boolean;
}

/**
 * The label split into the instruction around the phrase and the phrase itself.
 *
 * Empty runs are dropped, so a label that opens or closes on the phrase draws
 * two runs rather than three with nothing in one of them.
 *
 * @param typed - What this caller asks to be typed.
 * @returns The runs, in reading order.
 */
export function typedNameRuns(typed: TypedName): readonly LabelRun[] {
  const at = typed.label.indexOf(typed.phrase);
  // A label that does not hold its own phrase cannot be marked, and saying
  // nothing is the honest answer: the sentence is still the instruction, and
  // inventing a place to mark would mark the wrong words.
  if (at < 0) return [{ text: typed.label, marked: false }];
  const runs = [
    { text: typed.label.slice(0, at), marked: false },
    { text: typed.phrase, marked: true },
    { text: typed.label.slice(at + typed.phrase.length), marked: false },
  ];
  return runs.filter((run) => run.text !== '');
}
