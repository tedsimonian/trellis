import type { ReadinessMark } from '@trellis/domain';

import { BACK_FROM_SETUP } from '../garden/copy';
import type { SetupScreen } from '../garden/setup';
import { ContainerSpecList } from '../ui/garden/container-spec-card';
import { NothingPlanted } from '../ui/garden/nothing-planted';
import { PushedScreen } from '../ui/pushed-screen';

/**
 * Setting one bed up: what each plant in it needs to grow in.
 *
 * The list was a block at the foot of the opened space until 3 September 2026,
 * under the drawing, the chips and the jobs. The captain's playtest of that day
 * refused it in those terms: "instead of showing a huge list of things that they
 * need to do it is messy hard to read and hard to follow". So the space carries
 * one control saying that setting up is not finished, and this is the screen
 * behind it, where each card is named.
 *
 * **Nothing about the list itself changed.** `ContainerSpecList` draws the same
 * cards it has drawn since 10 August 2026, keeps its own heading, and counts
 * what is outstanding in its own foot; `garden/spec.ts` still decides every
 * figure on every card. What moved is where the list is, which is the whole of
 * what was asked for: the space says there is something to do, and the screen
 * that opens says what.
 *
 * It is a list rather than an answer, so the block starts at the top of the page
 * rather than centring in it, which is what `listed` is for.
 */

/**
 * The screen the one setup control opens.
 *
 * A bed with nothing in it says so rather than drawing a bar over an empty page.
 * The control that opens this screen is drawn only where something is
 * outstanding, so the case is a garden that changed under a screen that was
 * already standing, which is exactly the state a plant taken out on another
 * handset leaves.
 *
 * @param props.setup - The bed, its cards and what is outstanding.
 * @param props.onMark - What tapping a card's mark does.
 * @param props.onBack - The way back to the bed.
 */
export function SpaceSetupScreen({
  setup,
  onMark,
  onBack,
}: {
  readonly setup: SetupScreen;
  readonly onMark: (plantingId: string, current: ReadinessMark) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  return (
    <PushedScreen backLabel={BACK_FROM_SETUP} listed onBack={onBack} title={setup.name}>
      {setup.specs.length === 0 ? (
        <NothingPlanted />
      ) : (
        <ContainerSpecList onMark={onMark} outstanding={setup.outstanding} specs={setup.specs} />
      )}
    </PushedScreen>
  );
}
