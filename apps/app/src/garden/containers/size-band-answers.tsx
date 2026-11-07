import type { UnitPreferences } from '@trellis/domain';

import { bandChoicesFor } from './size-band-choices';
import type { Question } from '../questions';
import { ChoiceList } from '../../ui/answer-choices';

export function BandAnswers({
  question,
  units,
  standing,
  onAnswer,
}: {
  readonly question: Question;
  readonly units: UnitPreferences;
  readonly standing: string;
  readonly onAnswer: (value: string) => void;
}): React.JSX.Element {
  return (
    <ChoiceList onPick={onAnswer} options={bandChoicesFor(question, units)} standing={standing} />
  );
}
