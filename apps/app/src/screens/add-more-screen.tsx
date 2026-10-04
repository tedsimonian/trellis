import type { AddMoreForm } from '../garden/add-more';
import { BACK_FROM_ADD_MORE, HOW_MANY_MORE, THAT_IS_HOW_MANY_MORE } from '../garden/copy';
import { PrimaryButton } from '../ui/controls';
import { PushedScreen } from '../ui/pushed-screen';
import { CountedBody } from './counted-body';

export function AddMoreScreen({
  form,
  onAdding,
  onAdd,
  onBack,
}: {
  readonly form: AddMoreForm;
  readonly onAdding: (step: number) => void;
  readonly onAdd: () => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  return (
    <PushedScreen
      backLabel={BACK_FROM_ADD_MORE}
      foot={<PrimaryButton label={THAT_IS_HOW_MANY_MORE} onPress={onAdd} />}
      onBack={onBack}
      title={HOW_MANY_MORE}
    >
      <CountedBody fields={form} onStep={onAdding} value={form.adding} />
    </PushedScreen>
  );
}
