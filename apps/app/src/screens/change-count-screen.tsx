import { useState } from 'react';

import type { ChangeCountForm } from '../garden/change-count';
import { THAT_IS_HOW_MANY_NOW } from '../garden/copy';
import { PrimaryButton } from '../ui/controls';
import { ListedBlock } from '../ui/listed-block';
import { PushedScreen } from '../ui/pushed-screen';
import { CountedBody } from './counted-body';
import { BACK } from '../ui/copy';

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
      backLabel={BACK}
      foot={<PrimaryButton disabled={blank} label={THAT_IS_HOW_MANY_NOW} onPress={onSave} />}
      body="listed"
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
