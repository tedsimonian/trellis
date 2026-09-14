import { tokens } from '@trellis/design-tokens';
import type { ContainerKind } from '@trellis/domain';
import { StyleSheet, View } from 'react-native';

import { ONE_FEWER, ONE_MORE } from '../garden/copy';
import { countIsCapped, countWithin, COUNT_OPENS_AT } from '../onboarding/questions';
import { containerCountNoun } from '../onboarding/space';
import { ContainerRoom } from './container-room';
import { CountedField } from './counted-field';

const styles = StyleSheet.create({
  panel: {
    marginTop: tokens.space.md,
  },
});

export function CountAnswer({
  kind,
  count,
  room,
  onCount,
}: {
  readonly kind: ContainerKind | null;
  readonly count: number | null;
  readonly room: number | null;
  readonly onCount: (count: number) => void;
}): React.JSX.Element {
  const value = countWithin(count ?? COUNT_OPENS_AT, room);
  const capped = countIsCapped(value, room);
  return (
    <>
      <ContainerRoom count={value} room={room} />
      <View style={styles.panel}>
        <CountedField
          fewerDisabled={value <= COUNT_OPENS_AT}
          fewerLabel={ONE_FEWER}
          moreDisabled={capped}
          moreLabel={ONE_MORE}
          noun={containerCountNoun(kind, value)}
          onFewer={() => {
            onCount(countWithin(value - 1, room));
          }}
          onMore={() => {
            onCount(countWithin(value + 1, room));
          }}
          value={value}
        />
      </View>
    </>
  );
}
