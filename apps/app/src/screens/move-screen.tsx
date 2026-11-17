import type { MoveScreenModel, MoveSpaceScreenModel } from '../garden/move';
import { AskedScreen } from '../garden/asked-screen';
import { BACK } from '../ui/copy';

export function MoveScreen({
  title,
  state,
  onAnswer,
  onAdd,
  onBack,
}: {
  readonly title: string;
  readonly state: MoveScreenModel;
  readonly onAnswer: (containerId: string) => void;
  readonly onAdd?: () => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  return (
    <AskedScreen
      backLabel={BACK}
      {...(state.add === null || onAdd === undefined
        ? {}
        : { add: { label: state.add, onPress: onAdd } })}
      body={state.body}
      choices={state.choices.map((choice) => ({
        key: choice.containerId,
        label: choice.label,
        ...(choice.caption === null ? {} : { caption: choice.caption }),
        selected: choice.standing,
        disabled: !choice.available,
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

export function MoveSpaceScreen({
  title,
  state,
  onAnswer,
  onAdd,
  onBack,
}: {
  readonly title: string;
  readonly state: MoveSpaceScreenModel;
  readonly onAnswer: (spaceId: string) => void;
  readonly onAdd: () => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  return (
    <AskedScreen
      backLabel={BACK}
      add={{ label: state.add, onPress: onAdd }}
      body={state.body}
      choices={state.choices.map((choice) => ({
        key: choice.spaceId,
        label: choice.label,
        selected: choice.standing,
      }))}
      onAnswer={onAnswer}
      onBack={onBack}
      promise={state.promise}
      question={state.question}
      reason={null}
      subject={title}
    />
  );
}
