import { tokens } from '@trellis/design-tokens';
import type { StageKey } from '@trellis/domain';
import { StyleSheet, View } from 'react-native';

import { HOW_FAR_ALONG, IT_HAS_REACHED, PICK_THE_STAGE, plantAndPlace } from '../garden/copy';
import type { PlantDetail } from '../garden/plant';
import { ListedBlock } from '../ui/listed-block';
import { PickGroup } from '../ui/pick-row';
import { PROSE_MEASURE } from '../ui/prose';
import { PushedScreen } from '../ui/pushed-screen';
import { BACK } from '../ui/copy';
import { BodyText } from '../ui/body-text';

const styles = StyleSheet.create({
  body: {
    gap: tokens.space.lg,
    paddingBottom: tokens.layout.screenGutter,
  },
});

export function StageScreen({
  plant,
  onPick,
  onBack,
}: {
  readonly plant: PlantDetail;
  readonly onPick: (stage: StageKey) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  return (
    <PushedScreen
      backLabel={BACK}
      body="listed"
      onBack={onBack}
      subtitle={plantAndPlace(plant.cropName, plant.spaceName, plant.container?.label ?? null)}
      title={HOW_FAR_ALONG}
    >
      <View style={styles.body}>
        <ListedBlock>
          <BodyText style={PROSE_MEASURE}>{PICK_THE_STAGE}</BodyText>
        </ListedBlock>
        <PickGroup
          label={IT_HAS_REACHED}
          rows={plant.stages.map((stage) => ({
            label: stage.label,
            ...(stage.helper === null ? {} : { caption: stage.helper }),
            ...(stage.current
              ? { selected: true }
              : {
                  selected: false,
                  onPress: () => {
                    onPick(stage.stageKey);
                  },
                }),
          }))}
        />
      </View>
    </PushedScreen>
  );
}
