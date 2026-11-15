import { useState } from 'react';

import type { ChangeCountForm } from '../garden/change-count';
import { BACK_FROM_CHANGE_COUNT, THAT_IS_HOW_MANY_NOW } from '../garden/copy';
import { PrimaryButton } from '../ui/controls';
import { ListedBlock } from '../ui/listed-block';
import { PushedScreen } from '../ui/pushed-screen';
import { CountedBody } from './counted-body';

export function ChangeCountScreen({
  form,
  onStep,
  onType,
  onSave,
  onBack,
}: {
  readonly form: ChangeCountForm;
  readonly onStep: (step: number) => void;
  readonly onType: (count: number) => void;
  readonly onSave: () => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const [blank, setBlank] = useState(false);
  return (
    <PushedScreen
      backLabel={BACK_FROM_CHANGE_COUNT}
      foot={<PrimaryButton disabled={blank} label={THAT_IS_HOW_MANY_NOW} onPress={onSave} />}
      listed
      onBack={onBack}
      title={form.question}
    >
      <ListedBlock>
        <CountedBody
          fields={form}
          onBlank={setBlank}
          onStep={onStep}
          onType={onType}
          value={form.total}
        />
      </ListedBlock>
    </PushedScreen>
  );
}
