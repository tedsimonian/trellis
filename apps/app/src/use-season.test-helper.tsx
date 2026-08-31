import { loadSeason } from './day/season';
import { SeasonContextForTests } from './use-season';

/**
 * The seeded season, for a test that renders something behind the gate.
 *
 * A test about the garden store or a screen is not a test about onboarding, and
 * every one of them needs a season to be under. This is the seeded one, which is
 * the same garden every other test in this app reads.
 *
 * @param props.children - Whatever is under test.
 */
export function SeededSeasonProvider({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  return (
    <SeasonContextForTests.Provider
      value={{
        season: loadSeason(),
        reading: false,
        plant: () => undefined,
        setPurpose: () => undefined,
        setSpaceName: () => undefined,
        setContainerLabel: () => undefined,
        rest: () => undefined,
        restContainer: () => undefined,
        restWhileAway: () => undefined,
        sayRestOffered: () => undefined,
        sayStillTending: () => undefined,
        setSun: () => undefined,
        setFitting: () => undefined,
        setContainerSize: () => undefined,
        setContainerCount: () => undefined,
        setContainerFilled: () => undefined,
        addContainer: () => undefined,
        movePlanting: () => undefined,
        setCount: () => undefined,
        addPlanting: () => undefined,
        sow: () => undefined,
        stock: () => undefined,
        setSupplyMark: () => undefined,
        observe: () => undefined,
        work: () => undefined,
        settle: () => undefined,
        pick: () => undefined,
        water: () => undefined,
        shade: () => undefined,
        grow: () => undefined,
        addSpace: () => undefined,
        refreshForecast: () => undefined,
        remove: () => undefined,
        sayPlanMoved: () => undefined,
        saveFailed: false,
      }}
    >
      {children}
    </SeasonContextForTests.Provider>
  );
}
