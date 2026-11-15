import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text } from 'react-native';

import { HIDE_THE_LIST } from './copy';
import type { PlanYearCall } from './plan-this-year';
import type { SetupCall } from './space-setup';
import { OutlineButton, QuietButton } from '../ui/controls';
import { Pressable } from '../ui/pressable';
import { RaisedCard } from '../ui/raised-card';
import { textStyle, useThemed } from '../ui/theme';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    link: {
      alignSelf: 'stretch',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.hairline,
      justifyContent: 'center',
      minHeight: tokens.touch.min,
      paddingHorizontal: tokens.space.md,
      paddingVertical: tokens.space.xs,
    },
    linkPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    linkLabel: {
      ...textStyle('titleSmall'),
      color: color('text.primary', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function SetupCard({
  setup,
  onOpenSetup,
  onHide = null,
}: {
  readonly setup: PlanYearCall;
  readonly onOpenSetup: (spaceId: string) => void;
  readonly onHide?: (() => void) | null;
}): React.JSX.Element {
  return (
    <RaisedCard heading={setup.heading} lines={[setup.caption]}>
      <OutlineButton
        label={setup.label}
        onPress={() => {
          onOpenSetup(setup.spaceId);
        }}
      />
      {onHide === null ? null : <QuietButton label={HIDE_THE_LIST} onPress={onHide} />}
    </RaisedCard>
  );
}

export function SetupLink({
  setup,
  onOpenSetup,
}: {
  readonly setup: SetupCall;
  readonly onOpenSetup: (spaceId: string) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityLabel={setup.label}
      accessibilityRole="link"
      onPress={() => {
        onOpenSetup(setup.spaceId);
      }}
      style={({ pressed }) => [styles.link, pressed && styles.linkPressed]}
    >
      <Text style={styles.linkLabel}>{setup.label}</Text>
    </Pressable>
  );
}
