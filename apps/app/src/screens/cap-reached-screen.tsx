import { BACK } from '../ui/copy';
import type { CapReached } from '../entitlement/caps';
import { capHeading } from '../entitlement/copy';
import { Card } from '../garden/setup/onboarding-frame';
import { PushedScreen } from '../ui/pushed-screen';

export function CapReachedScreen({
  title,
  body,
  reached,
  onBack,
}: {
  readonly title: string;
  readonly body: string;
  readonly reached: CapReached;
  readonly onBack: () => void;
}): React.JSX.Element {
  return (
    <PushedScreen backLabel={BACK} onBack={onBack} title={title}>
      <Card body={body} heading={capHeading(reached)} />
    </PushedScreen>
  );
}
