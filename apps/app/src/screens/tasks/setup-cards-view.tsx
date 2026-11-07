import type { ReadinessMark } from '@trellis/domain';

import { PlanterCard, SettledPlanterLine } from '../../garden/containers/planter-card';
import type { PlanYearCall } from '../../garden/plan-this-year';
import type { PlanterLine, PlanterQuestion } from '../../garden/space-setup';
import { SetupCard } from '../../garden/space-setup-card';

export interface SetupCards {
  readonly planters: PlanterQuestion | null;
  readonly settledPlanters: PlanterLine | null;
  readonly planYear: PlanYearCall | null;
  readonly onOpenSetup: (spaceId: string) => void;
  readonly onPlanYear: (spaceId: string) => void;
  readonly onAnswerPlanters: (mark: ReadinessMark) => void;
  readonly onHideSetup: () => void;
}

export function SetupCardsView({
  planters,
  settledPlanters,
  planYear,
  onOpenSetup,
  onPlanYear,
  onAnswerPlanters,
  onHideSetup,
}: SetupCards): React.JSX.Element {
  return (
    <>
      {planters === null ? null : (
        <PlanterCard
          onAnswerAll={onAnswerPlanters}
          onHide={onHideSetup}
          onOpenList={onOpenSetup}
          question={planters}
        />
      )}
      {settledPlanters === null ? null : (
        <SettledPlanterLine line={settledPlanters} onOpenList={onOpenSetup} />
      )}
      {planYear === null ? null : <SetupCard onOpenSetup={onPlanYear} setup={planYear} />}
    </>
  );
}
