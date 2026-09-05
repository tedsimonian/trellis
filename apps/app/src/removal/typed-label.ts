import type { TypedName } from './typed-name';

/**
 * How the field's own label marks out the words that have to be typed.
 *
 * The captain playtested the account confirmation on 5 September 2026: "The
 * delete my account text is hard to realise that's what you have to type in,
 * because it blends in with the background in dark mode." The label was one
 * sentence on one line, and nothing in it said where the instruction stopped and
 * the phrase began, so a gardener read a sentence rather than a thing to copy.
 *
 * **The phrase stands on a line of its own, above the field.** That is the half
 * of the hierarchy ink cannot carry: `text.primary` separates from
 * `text.secondary` by 2.14:1 in the light palette and by 1.70:1 in the dark one,
 * so a mark made by ink alone is faintest in exactly the palette the captain
 * reported. Position does not vary by palette at all, so the phrase alone on a
 * line reads as the thing to copy in both.
 *
 * **The marking is still ink and never weight**, which is the captain's own
 * decision of 24 August 2026 about the figures table: the row name is
 * `text.secondary`, the figure is `text.primary`, and the weight is one
 * throughout, because following a card that marks with weight needed a semibold
 * body step the scale does not publish. Nothing here adds a weight, a size or a
 * token; the line is the whole of what was added.
 *
 * **The convention this follows from other applications is GitHub's own
 * delete-repository dialog**, which writes the instruction, puts the words to
 * type on their own line under it, and then the field. Vercel and Stripe draw
 * the same shape.
 *
 * **The lines are derived rather than written.** `typedNameFor` builds the label
 * around the phrase, so the phrase is a substring of the label by construction
 * and splitting it back out invents nothing and changes no word the gardener
 * types. `typeToBeSure` closes its sentence on the phrase for that reason, so
 * the split gives the instruction and then the phrase rather than a third line
 * of words trailing after it.
 *
 * The whole sentence stays the field's name for a screen reader, because the
 * marking is a thing a reader can see and nothing a reader hears; splitting the
 * name would take the instruction off the field.
 */

/** One line of the label, and whether it is the phrase. */
export interface LabelLine {
  /** The words. */
  readonly text: string;
  /** True where these are the words to type. */
  readonly marked: boolean;
}

/**
 * The label split into the instruction around the phrase and the phrase itself.
 *
 * Empty lines are dropped, so a label that opens or closes on the phrase draws
 * two lines rather than three with nothing on one of them.
 *
 * @param typed - What this caller asks to be typed.
 * @returns The lines, in reading order.
 */
export function typedNameLines(typed: TypedName): readonly LabelLine[] {
  const at = typed.label.indexOf(typed.phrase);
  // A label that does not hold its own phrase cannot be marked, and saying
  // nothing is the honest answer: the sentence is still the instruction, and
  // inventing a place to mark would mark the wrong words.
  if (at < 0) return [{ text: typed.label, marked: false }];
  const lines = [
    { text: typed.label.slice(0, at), marked: false },
    { text: typed.phrase, marked: true },
    { text: typed.label.slice(at + typed.phrase.length), marked: false },
  ];
  return lines.filter((line) => line.text !== '');
}
