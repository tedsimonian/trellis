import type { ReadinessMark } from '@trellis/domain';

import type { SetupScreenModel } from '../garden/space-setup';
import { ContainerSpecList } from '../garden/containers/container-spec-card';
import { NothingPlanted } from '../garden/nothing-planted';
import { ListedBlock } from '../ui/listed-block';
import { PushedScreen } from '../ui/pushed-screen';
import { BACK } from '../ui/copy';

export function SpaceSetupScreen({
  setup,
  onMark,
  onBack,
}: {
  readonly setup: SetupScreenModel;
  readonly onMark: (plantingIds: readonly string[], mark: ReadinessMark) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  return (
    <PushedScreen backLabel={BACK} body="listed" onBack={onBack} title={setup.name}>
      <ListedBlock>
        {setup.rows.length === 0 ? (
          <NothingPlanted />
        ) : (
          <ContainerSpecList onMark={onMark} outstanding={setup.outstanding} rows={setup.rows} />
        )}
      </ListedBlock>
    </PushedScreen>
  );
}
