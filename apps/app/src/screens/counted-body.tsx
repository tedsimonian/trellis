import { tokens } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import type { AddMoreNote } from '../garden/add-more';
import { ONE_FEWER, ONE_MORE, PLANTS_COUNTED, plantStandsIn } from '../garden/copy';
import { GROUP_STEP, stepIsSpent } from '../garden/group';
import { Callout } from '../ui/callout';
import { CountedField } from '../ui/counted-field';
import { PROSE_MEASURE } from '../ui/prose';
import { BodyText } from '../ui/body-text';

const styles = StyleSheet.create({
  body: {
    gap: tokens.space.lg,
  },
});

export interface CountedBodyFields {
  readonly spaceName: string;
  readonly containerLabel: string;
  readonly cropName: string;
  readonly note: AddMoreNote | null;
}

export function CountedBody({
  fields,
  value,
  onStep,
  onType,
  onBlank,
}: {
  readonly fields: CountedBodyFields;
  readonly value: number;
  readonly onStep: (step: number) => void;
  readonly onType: (count: number) => void;
  readonly onBlank: (blank: boolean) => void;
}): React.JSX.Element {
  return (
    <View style={styles.body}>
      <BodyText style={PROSE_MEASURE}>
        {plantStandsIn(fields.spaceName, fields.containerLabel)}
      </BodyText>
      <CountedField
        fewerDisabled={stepIsSpent(value, -GROUP_STEP)}
        fewerLabel={ONE_FEWER}
        moreLabel={ONE_MORE}
        noun={PLANTS_COUNTED}
        onFewer={() => {
          onStep(-GROUP_STEP);
        }}
        onBlank={onBlank}
        onMore={() => {
          onStep(GROUP_STEP);
        }}
        onType={onType}
        value={value}
      />
      {fields.note === null ? null : (
        <Callout hue={fields.note.hue} mark={fields.note.mark} sentence={fields.note.sentence} />
      )}
    </View>
  );
}
