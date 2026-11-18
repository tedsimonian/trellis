import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { StageKey } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';

import { HOW_FAR_ALONG, IT_HAS_REACHED, PICK_THE_STAGE, plantAndPlace } from '../garden/copy';
import type { PlantDetail } from '../garden/plant';
import { textStyle, useThemed } from '../ui/theme';
import { ListedBlock } from '../ui/listed-block';
import { PickGroup } from '../ui/pick-row';
import { PROSE_MEASURE } from '../ui/prose';
import { PushedScreen } from '../ui/pushed-screen';
import { BACK } from '../ui/copy';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    body: {
      gap: tokens.space.lg,
      paddingBottom: tokens.layout.screenGutter,
    },
    sentence: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function StageScreen({
  plant,
  onPick,
  onBack,
}: {
  readonly plant: PlantDetail;
  readonly onPick: (stage: StageKey) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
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
          <Text style={styles.sentence}>{PICK_THE_STAGE}</Text>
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
