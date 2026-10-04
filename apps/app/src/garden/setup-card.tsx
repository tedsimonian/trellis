import type { SetupCall } from './setup';
import { OutlineButton } from '../ui/controls';
import { RaisedCard } from '../ui/raised-card';

export function SetupCard({
  setup,
  onOpenSetup,
}: {
  readonly setup: SetupCall;
  readonly onOpenSetup: (spaceId: string) => void;
}): React.JSX.Element {
  return (
    <RaisedCard heading={setup.heading} lines={[setup.caption]}>
      <OutlineButton
        label={setup.label}
        onPress={() => {
          onOpenSetup(setup.spaceId);
        }}
      />
    </RaisedCard>
  );
}
