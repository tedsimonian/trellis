import { BACK_FROM_MOVE } from '../garden/copy';
import type { MoveScreen as MoveScreenState } from '../garden/move';
import { AskedScreen } from '../garden/asked-screen';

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
