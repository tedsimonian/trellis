import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import type { SignInOutcome } from '../account/google-auth';
import {
  CONTINUE_WITH_GOOGLE,
  COULD_NOT_SIGN_YOU_IN,
  FIRST_RUN_NOTE,
  FIRST_RUN_PROMISE,
  FIRST_RUN_TITLE,
  RETURNING_PROVIDER_LINE,
  RETURNING_TITLE,
  SIGNING_YOU_IN,
} from '../sign-in/copy';
import { textStyle, useThemed } from '../ui/theme';
import { AppMark } from '../ui/app-mark';
import { ContentBlock } from '../ui/block';
import { useFootPadding } from '../ui/screen-edges';
import { GoogleButton } from '../ui/google-button';
import { FailureCard } from '../message/statements';
import { Band } from '../ui/band';
import { PROSE_MEASURE } from '../ui/prose';
import { StandingScreen } from './way-out';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    block: {
      flex: 1,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    foot: {
      gap: tokens.space.sm,
    },
    note: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
      textAlign: 'center',
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    promise: {
      ...textStyle('bodyLarge'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
      marginTop: tokens.space.sm,
    },
    scroll: {
      flex: 1,
    },
    stage: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingVertical: tokens.space.lg,
    },
    title: {
      ...textStyle('displayLarge'),
      color: color('text.primary', scheme),
      marginTop: tokens.space.md,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export interface SignInScreenProps {
  readonly returning: boolean;
  readonly onSignIn: () => Promise<SignInOutcome>;
  readonly landingNote?: string | null;
}

export function SignInScreen({
  returning,
  onSignIn,
  landingNote = null,
}: SignInScreenProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [signingIn, setSigningIn] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // Android gesture navigation and three-button navigation reserve different amounts on one device, so a fixed number is wrong on half of them.
  const footPadding = useFootPadding(tokens.space.md);

  const handleSignIn = async (): Promise<void> => {
    setSigningIn(true);
    try {
      const outcome = await onSignIn();
      setProblem(outcome.kind === 'failed' ? outcome.message : null);
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <StandingScreen surface="signing-in">
      <View style={styles.page}>
        <ContentBlock style={styles.block}>
          <ScrollView contentContainerStyle={styles.stage} style={styles.scroll}>
            <AppMark />
            <Text accessibilityRole="header" style={styles.title}>
              {returning ? RETURNING_TITLE : FIRST_RUN_TITLE}
            </Text>
            {returning ? null : <Text style={styles.promise}>{FIRST_RUN_PROMISE}</Text>}
          </ScrollView>
          <View style={[styles.foot, { paddingBottom: footPadding }]}>
            {returning || landingNote !== null ? (
              <Band hue="rest" mark="question" sentence={landingNote ?? RETURNING_PROVIDER_LINE} />
            ) : null}
            {problem === null ? null : (
              <FailureCard
                heading={COULD_NOT_SIGN_YOU_IN}
                onGone={() => {
                  setProblem(null);
                }}
                sentence={problem}
              />
            )}
            {/* Google's branding rules govern the whole button rather than its mark alone, and following them is required for app verification. */}
            <GoogleButton
              label={CONTINUE_WITH_GOOGLE}
              onPress={() => {
                void handleSignIn();
              }}
              working={signingIn}
              workingLabel={SIGNING_YOU_IN}
            />
            {returning ? null : <Text style={styles.note}>{FIRST_RUN_NOTE}</Text>}
          </View>
        </ContentBlock>
      </View>
    </StandingScreen>
  );
}
