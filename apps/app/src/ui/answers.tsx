import { tokens } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { ChoiceButton } from './controls';

const styles = StyleSheet.create({
  stack: {
    gap: tokens.space.xs,
  },
  apart: {
    marginTop: tokens.space.md,
  },
});

export interface Choice<Value extends string> {
  readonly value: Value;
  readonly label: string;
}

export function AnswerStack({
  flush = false,
  children,
}: {
  readonly flush?: boolean;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  return <View style={[styles.stack, !flush && styles.apart]}>{children}</View>;
}

export function ChoiceList<Value extends string>({
  options,
  standing,
  leading = false,
  onPick,
}: {
  readonly options: readonly Choice<Value>[];
  readonly standing: Value | null;
  readonly leading?: boolean;
  readonly onPick: (value: Value) => void;
}): React.JSX.Element {
  return (
    <AnswerStack>
      {options.map((option) => (
        <ChoiceButton
          key={option.value}
          label={option.label}
          leading={leading}
          onPress={() => {
            onPick(option.value);
          }}
          selected={standing === option.value}
        />
      ))}
    </AnswerStack>
  );
}
