import { BACK_FROM_RESTING } from '../garden/copy';
import type { RestAnswer, RestingScreen as RestingScreenState } from '../garden/resting';
import { AskedScreen } from '../garden/asked-screen';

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
