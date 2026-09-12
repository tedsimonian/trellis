import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { TRY_YOUR_GARDEN_AGAIN } from '../garden/copy';
import {
  hueForReadFailure,
  retryIsOffered,
  statementForReadFailure,
  type GardenReadCase,
} from '../garden/read-failure';
import { useThemed } from '../theme';
import { ContentBlock } from '../ui/block';
import { ChoiceButton } from '../ui/controls';
import { StandingFailure } from '../ui/statements';

/**
 * What a gardener sees when the app cannot read the garden they already have.
 *
 * The one thing a phone with no season on it must not do is offer to set a
 * garden up before it knows whether there is one. So this stands in the place
 * setting up would otherwise take, and it is drawn out of the components
 * `component-states.html` already gives a failure: the ruled late card, the
 * agent's own heading, the sentence that says what is still true, and one
 * action. Nothing here is a new component and nothing here is a new colour.
 *
 * The action sits inside the card rather than under it, which is that card's own
 * rule read the other way round: a failure card carries no action where the
 * control that would retry is already on the screen, and here there is no other
 * control at all. The day's own failed notice is drawn exactly this way.
 *
 * **It draws one statement of a closed set and decides none of it.** Which sentence,
 * which hue and whether there is a control at all are all read off the case, in
 * `garden/read-failure.ts`, which is the split this app keeps everywhere: the
 * decisions are a pure module and the drawing holds no rule of its own. The
 * control is genuinely absent on the one case waiting cannot clear rather than
 * shut, because `text.disabled` means a control the gardener could open and that
 * one could never work; a control that cannot work is worse than no control,
 * since it turns a dead end into an invitation to keep pressing.
 *
 * It is centred on the canvas rather than pinned to a foot, because there is one
 * thing on the screen and nothing above it to be the subject. The sign-in
 * screen's arrangement, a stage and a foot, exists to put a control under a
 * thumb on a tall phone while a title stays at the top; there is no title here.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The block stops growing at the design system's own measure, and the
    // gutter is on it rather than on the canvas: the canvas is the ground and
    // runs the whole screen.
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

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** How the surface is found in a test. */
export const GARDEN_OUT_OF_REACH_ID = 'garden-out-of-reach';

/**
 * The surface, and the control on it where there is one.
 *
 * @param props.failure - Which case the read met.
 * @param props.onRetry - Asks the database for the garden again.
 * @returns The screen.
 */
export function GardenOutOfReachScreen({
  failure,
  onRetry,
}: {
  readonly failure: GardenReadCase;
  readonly onRetry: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const statement = statementForReadFailure(failure);
  return (
    <View style={styles.page} testID={GARDEN_OUT_OF_REACH_ID}>
      <ContentBlock style={styles.block}>
        {/* Standing, because this card is the whole screen: it is drawn where
            setting up would be, and a gardener whose garden could not be read has
            nothing else in front of them. Letting it go would put them on an
            empty canvas with no way to ask again. */}
        <StandingFailure
          heading={statement.heading}
          sentence={statement.sentence}
          hue={hueForReadFailure(failure)}
        >
          {retryIsOffered(failure) ? (
            <ChoiceButton label={TRY_YOUR_GARDEN_AGAIN} onPress={onRetry} />
          ) : null}
        </StandingFailure>
      </ContentBlock>
    </View>
  );
}
