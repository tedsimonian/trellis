import { tokens } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { CONTAINER_ROOM_NOTE, roomHeading } from '../../entitlement/copy';
import { countIsCapped } from '../questions';
import { Card } from '../setup/onboarding-frame';

function createStyles() {
  return StyleSheet.create({
    capped: {
      marginTop: tokens.space.md,
    },
  });
}

const STYLES = createStyles();

export function ContainerRoom({
  count,
  room,
}: {
  readonly count: number;
  readonly room: number | null;
}): React.JSX.Element | null {
  if (room === null || !countIsCapped(count, room)) return null;
  return (
    <View style={STYLES.capped}>
      <Card body={CONTAINER_ROOM_NOTE} heading={roomHeading('containers', room)} />
    </View>
  );
}
