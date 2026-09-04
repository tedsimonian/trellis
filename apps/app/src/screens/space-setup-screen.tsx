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
 * behind it, where each card is named. That control is drawn only where
 * something is outstanding, and a gardener who wants to read what their plants
 * are standing in reaches this same screen from the space's own settings, where
 * `space-settings.ts` draws the row for it under what is in the bed. That row is
 * there at every count, because it is about the record rather than about work
 * still owed.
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
 * The screen the setup control and the settings row both open.
 *
 * A bed with nothing in it says so rather than drawing a bar over an empty page,
 * and it is reached deliberately rather than only by a race. The control on the
 * space is drawn only where something is outstanding; the row on the bed's own
 * settings is there at every count, because it is about the record rather than
 * about work still owed, so a gardener with an empty bed opens that row and
 * meets `NothingPlanted`. A garden that changed under a screen that was already
 * standing arrives here too, which is exactly the state a plant taken out on
 * another handset leaves.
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
