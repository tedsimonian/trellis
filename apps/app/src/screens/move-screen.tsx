import { BACK_FROM_MOVE } from '../garden/copy';
import type { MoveScreen as MoveScreenState } from '../garden/move';
import { AskedScreen } from '../ui/asked-screen';

/**
 * Where a plant is standing now, asked from the card that moved it.
 *
 * **The design system draws no card for this.** `garden-containers.html` covers
 * adding a container, taking one out and the rows a container carries, and says
 * nothing about a plant changing which one it stands in, so there is no drawing
 * to follow. Rather than invent a component, this is the shape the system does
 * publish for a question with a closed set of answers, which is the one
 * `garden-paused-space.html` draws and `ui/asked-screen.tsx` is the one drawing
 * of: the question at the top in `actionTitle`, the line under it saying what
 * the answer changes, choice controls with the standing answer marked, and the
 * promise under them. Every string is an extension marked as one in
 * `garden/copy.ts` and staged for hand-back in
 * `docs/design-requests/2026-08-24-moving-a-plant-from-the-card-that-asks.md`.
 *
 * **Nothing is confirmed**, and it is the same reason resting a bed is not:
 * `component-confirm-destructive.html` names four callers and all four are acts
 * that cannot be undone. A move takes nothing away and can be made again the
 * next time a card asks, and a screen that asks *are you sure* about something
 * reversible teaches a gardener to press through the ones that are not.
 *
 * Which containers are on it, and whether the screen says none of them looks
 * right, is `garden/move.ts`'s decision and not this file's.
 */

/**
 * The screen a card that moves a plant opens.
 *
 * @param props.title - What the gardener calls the bed, which the bar carries.
 * @param props.state - What `moveScreen` decided.
 * @param props.onAnswer - What a press does, which is to move the plant.
 * @param props.onBack - The way back.
 */
export function MoveScreen({
  title,
  state,
  onAnswer,
  onBack,
}: {
  readonly title: string;
  readonly state: MoveScreenState;
  readonly onAnswer: (containerId: string) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  return (
    <AskedScreen
      backLabel={BACK_FROM_MOVE}
      body={state.body}
      choices={state.choices.map((choice) => ({
        key: choice.containerId,
        label: choice.label,
        selected: choice.standing,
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
