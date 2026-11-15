import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useEffect, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAppleSignInOffered } from '../account/apple-auth';
import type { IdTokenProvider, SignInOutcome } from '../account/id-token-sign-in';
import type { SignIn } from '../account/sign-in-with';
import {
  RETURNING_BODY,
  RETURNING_ANY_PROVIDER_LINE,
  RETURNING_PROVIDER_LINE,
  RETURNING_TITLE,
  START_A_NEW_GARDEN,
  START_NEW_KEEPS_YOUR_GARDEN,
} from '../sign-in/copy';
import { textStyle, useThemed } from '../ui/theme';
import { BackControl } from '../ui/app-bar';
import { QuietButton } from '../ui/controls';
import { BACK } from '../ui/copy';
import { AppMark } from '../ui/app-mark';
import { ContentBlock } from '../ui/block';
import { useFootPadding } from '../ui/screen-edges';
import { Band } from '../ui/band';
import { SignInButton } from './sign-in-button';
import { StandingScreen } from './way-out';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    body: {
      ...textStyle('bodyLarge'),
      color: color('text.secondary', scheme),
      marginTop: tokens.space.sm,
    },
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

export type SignInExit =
  | { readonly kind: 'back'; readonly onBack: () => void }
  | { readonly kind: 'start-new'; readonly onStart: () => void };

export interface SignInScreenProps {
  readonly returning: boolean;
  readonly onSignIn: SignIn;
  readonly exit: SignInExit;
  readonly notice?: string | null;
}

function FootBands({
  notice,
  returning,
}: {
  readonly notice: string | null;
  readonly returning: boolean;
}): React.JSX.Element {
  const offersApple = useAppleSignInOffered();
  return (
    <>
      {notice === null ? null : <Band hue="rest" mark="leaf" sentence={notice} />}
      {returning ? (
        <Band
          hue="rest"
          mark="leaf"
          sentence={offersApple ? RETURNING_ANY_PROVIDER_LINE : RETURNING_PROVIDER_LINE}
        />
      ) : null}
    </>
  );
}

function StartNewGarden({ onStart }: { readonly onStart: () => void }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      <QuietButton label={START_A_NEW_GARDEN} onPress={onStart} />
      <Text style={styles.note}>{START_NEW_KEEPS_YOUR_GARDEN}</Text>
    </>
  );
}

export function SignInScreen({
  returning,
  onSignIn,
  exit,
  notice = null,
}: SignInScreenProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [problem, setProblem] = useState<string | null>(null);

  const signIn = async (provider: IdTokenProvider): Promise<SignInOutcome> => {
    const outcome = await onSignIn(provider);
    setProblem(outcome.kind === 'failed' ? outcome.message : null);
    return outcome;
  };

  // Android gesture navigation and three-button navigation reserve different amounts on one device, so a fixed number is wrong on half of them.
  const footPadding = useFootPadding(tokens.space.md);

  const onBack = exit.kind === 'back' ? exit.onBack : null;
  useEffect(() => {
    if (onBack === null) return undefined;
    const watch = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => {
      watch.remove();
    };
  }, [onBack]);

  return (
    <StandingScreen surface="signing-in">
      <View style={styles.page}>
        <ContentBlock style={styles.block}>
          <View>{onBack === null ? null : <BackControl label={BACK} onPress={onBack} />}</View>
          <ScrollView contentContainerStyle={styles.stage} style={styles.scroll}>
            <AppMark />
            <Text accessibilityRole="header" style={styles.title}>
              {RETURNING_TITLE}
            </Text>
            <Text style={styles.body}>{RETURNING_BODY}</Text>
          </ScrollView>
          <View style={[styles.foot, { paddingBottom: footPadding }]}>
            <FootBands notice={notice} returning={returning} />
            <SignInButton
              onProblemGone={() => {
                setProblem(null);
              }}
              onSignIn={signIn}
              problem={problem}
            />
            {exit.kind === 'start-new' ? <StartNewGarden onStart={exit.onStart} /> : null}
          </View>
        </ContentBlock>
      </View>
    </StandingScreen>
  );
}
