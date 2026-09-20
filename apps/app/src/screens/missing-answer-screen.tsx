import { useEffect } from 'react';

import {
  hueForMissing,
  noteMissingAnswer,
  statementForMissing,
  type MissingAnswerCase,
} from '../garden/missing-answer';
import { PushedScreen } from '../ui/pushed-screen';
import { StandingFailure } from '../message/statements';

export function MissingAnswerScreen({
  missing,
  title,
  backLabel,
  onBack,
}: {
  readonly missing: MissingAnswerCase;
  readonly title: string;
  readonly backLabel: string;
  readonly onBack: () => void;
}): React.JSX.Element {
  const { heading, sentence } = statementForMissing(missing);
  useEffect(() => {
    noteMissingAnswer(missing);
  }, [missing]);
  return (
    <PushedScreen backLabel={backLabel} onBack={onBack} title={title}>
      <StandingFailure heading={heading} hue={hueForMissing(missing)} sentence={sentence} />
    </PushedScreen>
  );
}
