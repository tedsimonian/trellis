import { tokens } from '@trellis/design-tokens';
import type { ContainerKind, ContainerForm } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ONE_FEWER, ONE_MORE } from '../copy';
import { countIsCapped, countWithin, COUNT_OPENS_AT } from '../questions';
import { containerCountNoun, objectNoun } from './container-names';
import { ContainerRoom } from './container-room';
import { AnswerStack } from '../../ui/answer-choices';
import { PrimaryButton } from '../../ui/controls';
import { CountedField } from '../../ui/counted-field';
import { color, type ColorScheme } from '@trellis/design-tokens';
import { textStyle, useThemed } from '../../ui/theme';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    panel: {
      marginTop: tokens.space.md,
    },
    consequence: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
      paddingTop: tokens.space.md,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function noun(kind: ContainerKind | null, type: ContainerForm | null, count: number): string {
  return kind === null ? containerCountNoun(null, count) : objectNoun(kind, type, count);
}

function CountAnswer({
  kind,
  type = null,
  count,
  room,
  onCount,
  onBlank,
  consequence = null,
}: {
  readonly kind: ContainerKind | null;
  readonly type?: ContainerForm | null;
  readonly count: number | null;
  readonly room: number | null;
  readonly onCount: (count: number) => void;
  readonly onBlank: (blank: boolean) => void;
  readonly consequence?: string | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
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
          noun={noun(kind, type, value)}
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
        {consequence === null ? null : (
          <Text accessibilityLiveRegion="polite" style={styles.consequence}>
            {consequence}
          </Text>
        )}
      </View>
    </>
  );
}

export function CountConfirm({
  kind,
  type = null,
  standing,
  room,
  confirm,
  onConfirm,
  consequenceOf,
}: {
  readonly kind: ContainerKind | null;
  readonly type?: ContainerForm | null;
  readonly standing: number | null;
  readonly room: number | null;
  readonly confirm: string;
  readonly onConfirm: (value: string) => void;
  readonly consequenceOf?: ((count: number) => string | null) | undefined;
}): React.JSX.Element {
  const [count, setCount] = useState(standing ?? COUNT_OPENS_AT);
  const [blank, setBlank] = useState(false);
  return (
    <>
      <CountAnswer
        consequence={consequenceOf?.(count) ?? null}
        count={count}
        kind={kind}
        type={type}
        onBlank={setBlank}
        onCount={setCount}
        room={room}
      />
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
