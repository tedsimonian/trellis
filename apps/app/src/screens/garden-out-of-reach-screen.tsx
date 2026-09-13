import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { TRY_YOUR_GARDEN_AGAIN, TRYING_YOUR_GARDEN_AGAIN } from '../garden/copy';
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
import { StandingScreen, type EndTheSession } from '../ui/way-out';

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
 * control that would retry is already on the screen, and nothing else on this
 * one would retry the read. The way out under the card is about the product
 * rather than about the failure, so it is not that control. The day's own failed
 * notice is drawn exactly this way.
 *
 * **It draws one statement of a closed set and decides none of it.** Which sentence,
 * which hue and whether the card carries the retry are all read off the case, in
 * `garden/read-failure.ts`, which is the split this app keeps everywhere: the
 * decisions are a pure module and the drawing holds no rule of its own. The
 * retry is genuinely absent on the one case waiting cannot clear rather than
 * shut, because `text.disabled` means a control the gardener could open and that
 * one could never work.
 *
 * **The way out is under it, and it is not this screen's to leave out.** The
 * captain met this screen on a fresh build on 13 September 2026 and could do
 * nothing at all from it: no tab bar, because the four destinations are not
 * drawn until there is a garden, no bar over it, because nothing pushed it, and
 * on the case his read reached, a retry that met the same answer every time.
 * `ui/way-out.tsx` is the frame that answers that, and `way-out.ts` is the rule:
 * signing out is the floor under every surface the app draws in place of the
 * four destinations, and the frame requires the call rather than trusting a
 * screen to draw the control.
 *
 * The card is centred in whatever the foot leaves rather than pinned to one,
 * because there is one thing on the screen and nothing above it to be the
 * subject. The sign-in screen's arrangement, a stage and a foot, exists to put
 * a control under a thumb on a tall phone while a title stays at the top; there
 * is no title here.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The block stops growing at the design system's own measure, and the
    // gutter is on it rather than on the canvas: the canvas is the ground and
    // runs the whole screen. It centres in whatever the frame's foot leaves
    // rather than in the whole glass, which is the same arrangement the Account
    // screen draws its list in above the same control.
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
 * @param props.rereading - Whether the read that press started is still in the
 *        air, which is what the control draws its working state from. The screen
 *        stays up while it runs rather than giving way to the shared canvas; see
 *        `garden/use-restore.ts`.
 * @param props.onSignOut - Ends the session, which is the way out of a screen a
 *        gardener cannot get past. Required rather than optional, because the
 *        frame it is handed to is what makes that impossible to forget.
 * @returns The screen.
 */
export function GardenOutOfReachScreen({
  failure,
  onRetry,
  rereading = false,
  onSignOut,
}: {
  readonly failure: GardenReadCase;
  readonly onRetry: () => void;
  readonly rereading?: boolean;
  readonly onSignOut: EndTheSession;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const statement = statementForReadFailure(failure);
  return (
    <StandingScreen onSignOut={onSignOut} surface="garden-out-of-reach">
      <View style={styles.page} testID={GARDEN_OUT_OF_REACH_ID}>
        <ContentBlock style={styles.block}>
          {/* Standing, because this card is the whole of what the screen has to
              say: it is drawn where setting up would be, and letting it go under
              a finger would leave the gardener a canvas with the way out on it
              and nothing saying why. */}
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
