import type { ContainerKind } from '@trellis/domain';

/**
 * One settled question, asked again about something the gardener already has.
 *
 * The shape rather than the drawing: `screens/ask-screen.tsx` is the one surface
 * that draws it, and this is what every caller of that surface builds. It lives
 * beside the modules that build one rather than inside the screen, for the reason
 * every other decision in this app does: what a question is and how it is
 * answered is a rule, and where the words sit on the glass is not.
 */

/** One answer on offer, and the value pressing it records. */
export interface AskOption {
  readonly value: string;
  readonly label: string;
}

/**
 * How one of those questions is answered.
 *
 * **Two shapes, and which one a question takes is a fact about the answer rather
 * than about the screen.** A closed set of answers is a list of controls, which
 * is what `garden-space-settings.html` and `garden-containers.html` both draw. A
 * count is the design system's own counting panel, which `component-inputs.html`
 * calls "the product's answer to every count a gardener owns": it has a floor of
 * one and no ceiling, because the only thing that may ever cap what a gardener
 * builds is the plan they are on.
 */
export type AskAnswers =
  | {
      readonly kind: 'list';
      /** The answers, in the card's own order. */
      readonly options: readonly AskOption[];
      /** The answer that stands, or null where nobody has answered. */
      readonly standing: string | null;
    }
  | {
      readonly kind: 'count';
      /**
       * What is being counted, which names the thing under the number.
       *
       * Null where the caller has nothing more specific to call it than a
       * container, which is the same fallback setting up takes before the kind
       * has been answered.
       */
      readonly counting: ContainerKind | null;
      /** What the count stands at when the screen opens. */
      readonly standing: number;
      /**
       * The words on the control that records it.
       *
       * A counting panel records nothing per press, so unlike a list it needs a
       * control to close the screen with, and the verb belongs to the caller for
       * the reason `CALL_IT_THAT` does: it is a verb the gardener would say
       * about the thing they are answering.
       */
      readonly confirm: string;
    };

/** One of those questions, drawn. */
export interface Ask {
  /** The question itself, in the words the module that owns it asks it in. */
  readonly title: string;
  /** The line under it, or null where the question carries none. */
  readonly body: string | null;
  /** How it is answered. */
  readonly answered: AskAnswers;
  /** A line under the answers, or null where the question adds none. */
  readonly note: string | null;
}
