import { tokens } from '@trellis/design-tokens';
import type { ContainerKind } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ONE_FEWER, ONE_MORE } from '../copy';
import { countIsCapped, countWithin, COUNT_OPENS_AT } from '../questions';
import { containerCountNoun } from '../space';
import { ContainerRoom } from './container-room';
import { AnswerStack } from '../../ui/answer-choices';
import { PrimaryButton } from '../../ui/controls';
import { CountedField } from '../../ui/counted-field';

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
  onBlank,
}: {
  readonly kind: ContainerKind | null;
  readonly count: number | null;
  readonly room: number | null;
  readonly onCount: (count: number) => void;
  readonly onBlank: (blank: boolean) => void;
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
          onBlank={onBlank}
          noun={containerCountNoun(kind, value)}
          onFewer={() => {
            onCount(countWithin(value - 1, room));
          }}
          onMore={() => {
            onCount(countWithin(value + 1, room));
          }}
          onType={(typed) => {
            onCount(countWithin(typed, room));
          }}
          value={value}
        />
      </View>
    </>
  );
}

export function CountConfirm({
  kind,
  standing,
  room,
  confirm,
  onConfirm,
}: {
  readonly kind: ContainerKind | null;
  readonly standing: number | null;
  readonly room: number | null;
  readonly confirm: string;
  readonly onConfirm: (value: string) => void;
}): React.JSX.Element {
  const [count, setCount] = useState(standing ?? COUNT_OPENS_AT);
  const [blank, setBlank] = useState(false);
  return (
    <>
      <CountAnswer count={count} kind={kind} onBlank={setBlank} onCount={setCount} room={room} />
      <AnswerStack>
        <PrimaryButton
          disabled={blank}
          label={confirm}
          onPress={() => {
            onConfirm(String(count));
          }}
        />
      </AnswerStack>
    </>
  );
}
