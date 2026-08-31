import { BACK_FROM_RESTING } from '../garden/copy';
import type { RestAnswer, RestingScreen as RestingScreenState } from '../garden/resting';
import { AskedScreen } from '../ui/asked-screen';

/**
 * Whether the product is planning for one bed, asked as two answers.
 *
 * `garden-paused-space.html` draws it, in the shape the daily message already
 * uses for a question with exactly two answers: the question at the top in
 * `actionTitle`, the line under it, two choice controls with the standing answer
 * marked, and the promise under them. `ui/asked-screen.tsx` is that drawing,
 * shared with the one other surface built on the same card.
 *
 * **Two answers and no switch anywhere**, which is this system's rule rather
 * than this screen's: nothing in the product draws a toggle, and the mark on the
 * answer that stands is an outline and a tick rather than colour alone.
 *
 * **Nothing is confirmed**, and the card names the reason: the four callers of
 * `component-confirm-destructive.html` are acts that cannot be undone, and a
 * screen that asks *are you sure* about something reversible teaches a gardener
 * to press through the ones that are not. One press on the same row undoes this.
 *
 * The same screen serves the offer the product raises after a month of silence,
 * with two sentences of its own and neither answer marked. Which of the two it
 * is drawing is `garden/resting.ts`'s decision and not this file's.
 */

/**
 * The screen the resting row opens, and the screen the offer opens.
 *
 * @param props.title - What the gardener calls the bed, which the bar carries.
 * @param props.state - What `restingScreen` or `restOfferScreen` decided.
 * @param props.onAnswer - What a press does, which is to fold that answer in.
 * @param props.onBack - The way back.
 */
export function RestingScreen({
  title,
  state,
  onAnswer,
  onBack,
}: {
  readonly title: string;
  readonly state: RestingScreenState;
  readonly onAnswer: (answer: RestAnswer) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  return (
    <AskedScreen
      backLabel={BACK_FROM_RESTING}
      body={state.body}
      choices={state.choices.map((choice) => ({
        key: choice.answer,
        label: choice.label,
        // Absent rather than false where nothing has been answered, so the offer
        // draws two plain controls: a screen the product raised marking one of
        // them would be putting words in the gardener's mouth.
        ...(state.standing === null ? {} : { selected: state.standing === choice.answer }),
      }))}
      onAnswer={onAnswer}
      onBack={onBack}
      promise={state.promise}
      question={state.question}
      reason={state.reason}
      title={title}
    />
  );
}
