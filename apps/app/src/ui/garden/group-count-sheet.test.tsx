import { fireEvent, render, screen } from '@testing-library/react-native';
import { describe, expect, it, vi } from 'vitest';

import { CLOSE_AND_KEEP_THE_COUNT } from '../../garden/copy';
import { SEEDED_CLIMATE, cropOf, cropsOf, gardenSpaceOf } from '../../garden/garden.test-helper';
import { plantGroups, type PlantGroup } from '../../garden/group';
import { ThemeProvider } from '../../theme';
import { GroupCountSheet } from './group-count-sheet';

/**
 * The sheet the counted field is asked on, proved to name its own way out.
 *
 * This sheet carries no close control and no confirm: the scrim is the whole of
 * the way off it, and each press of the counted field is already the change. So
 * a gardener who cannot see the sheet edge has the scrim's own name and nothing
 * else, and until 2026-08-22 that name was absent and a screen reader announced
 * the only way out as an unnamed button.
 *
 * The name is read off the accessibility tree rather than off the source,
 * because a label sitting beside the control rather than on it reads the same in
 * a file and announces nothing on a handset.
 */

/** The palette the sheet is drawn in. Nothing here is a colour claim. */
vi.mock('../../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** The one crop the bed below holds. */
const CROPS = cropsOf([cropOf('radish', 'Radish', 'root')]);

/** A day inside the seeded season, so no group is judged against a silent year. */
const TODAY = '2027-04-15';

/** How many radishes stand in the bed, which is what the field opens on. */
const PLANTED = 40;

/** The group a tap on the chip would act on: one crop, in one container. */
function theGroup(): PlantGroup {
  const space = gardenSpaceOf({
    id: 'space',
    containers: [{ id: 'bed' }],
    plantings: [{ id: 'april', container: 'bed', crop: 'radish', quantity: PLANTED }],
  });
  const group = plantGroups(space, CROPS, SEEDED_CLIMATE, TODAY)[0];
  if (group === undefined) {
    throw new Error('the bed states one planting, so it states one group');
  }
  return group;
}

describe('the sheet a group is counted on', () => {
  it('names the scrim by what pressing it does, because it is the only way off', async () => {
    const dismissed = vi.fn();
    const counted = vi.fn();
    await render(
      <ThemeProvider>
        <GroupCountSheet group={theGroup()} onCount={counted} onDismiss={dismissed} />
      </ThemeProvider>,
    );

    const scrim = screen.getByRole('button', { name: CLOSE_AND_KEEP_THE_COUNT });
    await fireEvent.press(scrim);

    expect(dismissed).toHaveBeenCalledTimes(1);
    // "and keep the count" is a claim as well as a name: leaving takes nothing
    // back, so the press that closes the sheet moves no count.
    expect(counted).not.toHaveBeenCalled();
  });
});
