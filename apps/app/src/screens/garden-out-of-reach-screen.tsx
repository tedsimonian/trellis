import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { TRY_YOUR_GARDEN_AGAIN, TRYING_YOUR_GARDEN_AGAIN } from '../garden/copy';
import {
  hueForReadFailure,
  retryIsOffered,
  statementForReadFailure,
  type GardenReadCase,
} from '../garden/sync/read-failure';
import { useThemed } from '../ui/theme';
import { ContentBlock } from '../ui/block';
import { ChoiceButton } from '../ui/controls';
import { StandingFailure } from '../message/statements';
import { StandingScreen, type EndTheSession } from './way-out';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    block: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: tokens.layout.screenGutter,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

const GARDEN_OUT_OF_REACH_ID = 'garden-out-of-reach';

export function GardenOutOfReachScreen({
  failure,
  onRetry,
  rereading = false,
  onSignOut,
  answersStillOnThisPhone,
}: {
  readonly failure: GardenReadCase;
  readonly onRetry: () => void;
  readonly rereading?: boolean;
  readonly onSignOut: EndTheSession;
  readonly answersStillOnThisPhone: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const statement = statementForReadFailure(failure);
  return (
    <StandingScreen
      answersStillOnThisPhone={answersStillOnThisPhone}
      onSignOut={onSignOut}
      surface="garden-out-of-reach"
    >
      <View style={styles.page} testID={GARDEN_OUT_OF_REACH_ID}>
        <ContentBlock style={styles.block}>
          <StandingFailure
            heading={statement.heading}
            sentence={statement.sentence}
            hue={hueForReadFailure(failure)}
          >
            {retryIsOffered(failure) ? (
              <ChoiceButton
                label={rereading ? TRYING_YOUR_GARDEN_AGAIN : TRY_YOUR_GARDEN_AGAIN}
                onPress={onRetry}
                working={rereading}
              />
            ) : null}
          </StandingFailure>
        </ContentBlock>
      </View>
    </StandingScreen>
  );
}
