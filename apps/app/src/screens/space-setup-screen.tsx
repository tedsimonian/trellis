import type { ReadinessMark } from '@trellis/domain';

import { BACK_FROM_SETUP } from '../garden/copy';
import type { SetupScreen } from '../garden/setup';
import { ContainerSpecList } from '../ui/garden/container-spec-card';
import { NothingPlanted } from '../ui/garden/nothing-planted';
import { PushedScreen } from '../ui/pushed-screen';

export function SpaceSetupScreen({
  setup,
  onMark,
  onBack,
}: {
  readonly setup: SetupScreen;
  readonly onMark: (plantingId: string, current: ReadinessMark) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  return (
    <PushedScreen backLabel={BACK_FROM_SETUP} listed onBack={onBack} title={setup.name}>
      {setup.specs.length === 0 ? (
        <NothingPlanted />
      ) : (
        <ContainerSpecList onMark={onMark} outstanding={setup.outstanding} specs={setup.specs} />
      )}
    </PushedScreen>
  );
}
