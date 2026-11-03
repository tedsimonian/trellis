import { HIDE_THE_LIST } from './copy';
import type { SetupCall } from './space-setup';
import { OutlineButton, QuietButton } from '../ui/controls';
import { RaisedCard } from '../ui/raised-card';

export function SetupCard({
  setup,
  onOpenSetup,
  onHide = null,
}: {
  readonly setup: SetupCall;
  readonly onOpenSetup: (spaceId: string) => void;
  readonly onHide?: (() => void) | null;
}): React.JSX.Element {
  return (
    <RaisedCard heading={setup.heading} lines={[setup.caption]}>
      <OutlineButton
        label={setup.label}
        onPress={() => {
          onOpenSetup(setup.spaceId);
        }}
      />
      {onHide === null ? null : <QuietButton label={HIDE_THE_LIST} onPress={onHide} />}
    </RaisedCard>
  );
}
