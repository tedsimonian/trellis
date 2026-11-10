import { BACK_FROM_RESTING } from '../garden/copy';
import type { RestAnswer, RestingScreenModel } from '../garden/rest/resting-model';
import { AskedScreen } from '../garden/asked-screen';

export function RestingScreen<Answer extends string = RestAnswer>({
  title,
  state,
  onAnswer,
  onBack,
}: {
  readonly title: string;
  readonly state: RestingScreenModel<Answer>;
  readonly onAnswer: (answer: Answer) => void;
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
      subject={title}
    />
  );
}
