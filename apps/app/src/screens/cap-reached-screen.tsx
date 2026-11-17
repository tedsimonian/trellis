import type { GardenCeiling } from '@trellis/domain';

import { BACK } from '../ui/copy';
import { capHeading } from '../entitlement/copy';
import { Card } from '../garden/setup/onboarding-frame';
import { PushedScreen } from '../ui/pushed-screen';

export function CapReachedScreen({
  title,
  body,
  cap,
  ceiling,
  onBack,
}: {
  readonly title: string;
  readonly body: string;
  readonly cap: GardenCeiling;
  readonly ceiling: number;
  readonly onBack: () => void;
}): React.JSX.Element {
  return (
    <PushedScreen backLabel={BACK} onBack={onBack} title={title}>
      <Card body={body} heading={capHeading(cap, ceiling)} />
    </PushedScreen>
  );
}
