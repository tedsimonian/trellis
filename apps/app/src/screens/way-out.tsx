import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { logFailure } from '../crash/log';
import { SIGN_OUT_NOT_ANSWERED } from '../removal/budget';
import type { SignOutOutcome } from '../account/sign-out';
import { useThemed } from '../ui/theme';
import type { SurfaceHeldByTheApp, SurfaceWithItsOwnWayOn } from '../ui/standing-surface';
import { COULD_NOT_SIGN_YOU_OUT, SIGNING_YOU_OUT, SIGN_OUT } from '../you/copy';
import { ContentBlock } from '../ui/block';
import { OutlineButton } from '../ui/controls';
import { useFootPadding } from '../ui/screen-edges';
import { FailureCard } from '../message/statements';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    foot: {
      gap: tokens.space.sm,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    surface: {
      flex: 1,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

const WAY_OUT_FOOT_ID = 'way-out-foot';

export type EndTheSession = () => Promise<SignOutOutcome>;

function theWaitRanOut(outcome: SignOutOutcome): boolean {
  return outcome.kind === 'failed' && outcome.message === SIGN_OUT_NOT_ANSWERED;
}

export function WayOut({ onSignOut }: { readonly onSignOut: EndTheSession }): React.JSX.Element {
  const [signingOut, setSigningOut] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const handleSignOut = async (): Promise<void> => {
    setSigningOut(true);
    try {
      const outcome = await onSignOut();
      if (theWaitRanOut(outcome)) {
        logFailure('sign-out', SIGN_OUT_NOT_ANSWERED);
        setProblem(null);
      } else {
        setProblem(outcome.kind === 'failed' ? outcome.message : null);
      }
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <>
      {problem === null ? null : (
        <FailureCard
          heading={COULD_NOT_SIGN_YOU_OUT}
          onGone={() => {
            setProblem(null);
          }}
          sentence={problem}
        />
      )}
      <OutlineButton
        label={signingOut ? SIGNING_YOU_OUT : SIGN_OUT}
        onPress={() => {
          void handleSignOut();
        }}
        working={signingOut}
      />
    </>
  );
}

export type StandingScreenProps =
  | {
      readonly surface: SurfaceWithItsOwnWayOn;
      readonly children: React.ReactNode;
    }
  | {
      readonly surface: SurfaceHeldByTheApp;
      readonly onSignOut: EndTheSession;
      readonly children: React.ReactNode;
    };

export function StandingScreen(props: StandingScreenProps): React.JSX.Element {
  const styles = useThemed(THEMES);

  const footPadding = useFootPadding(tokens.space.md);

  const endTheSession = 'onSignOut' in props ? props.onSignOut : null;
  return (
    <View style={styles.page}>
      <View style={styles.surface}>{props.children}</View>
      {endTheSession === null ? null : (
        <View testID={WAY_OUT_FOOT_ID}>
          <ContentBlock style={[styles.foot, { paddingBottom: footPadding }]}>
            <WayOut onSignOut={endTheSession} />
          </ContentBlock>
        </View>
      )}
    </View>
  );
}
