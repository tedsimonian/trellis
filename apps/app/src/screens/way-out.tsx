import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { logFailure } from '../crash/log';
import { SIGN_OUT_NOT_ANSWERED } from '../account/budget';
import type { SignOutOutcome } from '../account/sign-out';
import { useThemed } from '../ui/theme';
import type { SurfaceHeldByTheApp, SurfaceWithItsOwnWayOn } from '../ui/standing-surface';
import {
  COULD_NOT_SIGN_YOU_OUT,
  SIGNING_YOU_OUT,
  SIGN_OUT,
  SIGN_OUT_AND_LOSE_ANSWERS,
  SIGN_OUT_LOSES_UNSAVED_ANSWERS,
  STAY_SIGNED_IN,
} from '../you/copy';
import { ActionSheet } from '../ui/action-sheet';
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

export function WayOut({
  onSignOut,
  answersStillOnThisPhone,
}: {
  readonly onSignOut: EndTheSession;
  readonly answersStillOnThisPhone: boolean;
}): React.JSX.Element {
  const [signingOut, setSigningOut] = useState(false);
  const [asking, setAsking] = useState(false);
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
          if (answersStillOnThisPhone) setAsking(true);
          else void handleSignOut();
        }}
        working={signingOut}
      />
      {asking ? (
        <ActionSheet
          actions={[
            {
              action: 'sign-out',
              label: SIGN_OUT,
              caption: SIGN_OUT_LOSES_UNSAVED_ANSWERS,
            },
          ]}
          dismissLabel={STAY_SIGNED_IN}
          heading={SIGN_OUT_AND_LOSE_ANSWERS}
          onDismiss={() => {
            setAsking(false);
          }}
          onPick={() => {
            setAsking(false);
            void handleSignOut();
          }}
        />
      ) : null}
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
      readonly answersStillOnThisPhone: boolean;
      readonly children: React.ReactNode;
    };

export function StandingScreen(props: StandingScreenProps): React.JSX.Element {
  const styles = useThemed(THEMES);

  const footPadding = useFootPadding(tokens.space.md);

  const wayOut = 'onSignOut' in props ? props : null;
  return (
    <View style={styles.page}>
      <View style={styles.surface}>{props.children}</View>
      {wayOut === null ? null : (
        <View testID={WAY_OUT_FOOT_ID}>
          <ContentBlock style={[styles.foot, { paddingBottom: footPadding }]}>
            <WayOut
              answersStillOnThisPhone={wayOut.answersStillOnThisPhone}
              onSignOut={wayOut.onSignOut}
            />
          </ContentBlock>
        </View>
      )}
    </View>
  );
}
