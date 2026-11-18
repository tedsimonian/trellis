import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import type { CheckIn } from '../garden/check-in';
import { CheckInBody } from '../garden/check-in-view';
import { CHECK_IN_DONE, CHECK_IN_TITLE } from '../garden/copy';
import { useCheckInAnswers } from '../garden/use-check-in';
import { ContentBlock } from '../ui/block';
import { PrimaryButton } from '../ui/controls';
import { ListedBlock } from '../ui/listed-block';
import { PushedScreen } from '../ui/pushed-screen';
import { useTabBottomInset } from '../ui/screen-edges';
import { textStyle, useThemed } from '../ui/theme';
import { BACK } from '../ui/copy';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    block: {
      flex: 1,
    },
    footer: {
      paddingBottom: tokens.space.md,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space.sm,
    },
    list: {
      gap: tokens.space.md,
      paddingBottom: tokens.space.lg,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space.md,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    title: {
      ...textStyle('titleLarge'),
      color: color('text.primary', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function AwayCheckInScreen({
  checkIn,
  onDone,
}: {
  readonly checkIn: CheckIn;
  readonly onDone: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const tabInset = useTabBottomInset();
  const handle = useCheckInAnswers(checkIn);
  return (
    <View style={[styles.page, { paddingBottom: tabInset }]}>
      <ContentBlock style={styles.block}>
        <ScrollView contentContainerStyle={styles.list}>
          <Text accessibilityRole="header" style={styles.title}>
            {CHECK_IN_TITLE}
          </Text>
          <CheckInBody checkIn={checkIn} handle={handle} />
        </ScrollView>
        <View style={styles.footer}>
          <PrimaryButton
            label={CHECK_IN_DONE}
            onPress={() => {
              handle.save();
              onDone();
            }}
          />
        </View>
      </ContentBlock>
    </View>
  );
}

export function ResumeCheckInScreen({
  checkIn,
  title,
  onDone,
  onBack,
}: {
  readonly checkIn: CheckIn;
  readonly title: string;
  readonly onDone: () => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const handle = useCheckInAnswers(checkIn);
  return (
    <PushedScreen
      backLabel={BACK}
      foot={
        <PrimaryButton
          label={CHECK_IN_DONE}
          onPress={() => {
            handle.save();
            onDone();
          }}
        />
      }
      body="listed"
      onBack={onBack}
      title={title}
    >
      <ListedBlock>
        <CheckInBody checkIn={checkIn} handle={handle} />
      </ListedBlock>
    </PushedScreen>
  );
}
