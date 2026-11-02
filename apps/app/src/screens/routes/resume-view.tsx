import { BACK_FROM_CHECK_IN, CHECK_IN_TITLE } from '../../garden/copy';
import { useResumeCheckIn } from '../../garden/use-resume';
import { ResumeCheckInScreen } from '../check-in-screen';
import { MissingAnswerScreen } from '../missing-answer-screen';
import { useHeldSpace } from './use-held-space';

export function ResumeView({
  spaceId,
  onBack,
}: {
  readonly spaceId: string;
  readonly onBack: () => void;
}): React.JSX.Element {
  const space = useHeldSpace(spaceId);
  const asked = useResumeCheckIn(spaceId);
  if (space === undefined || asked.checkIn === null) {
    return (
      <MissingAnswerScreen
        backLabel={BACK_FROM_CHECK_IN}
        missing="space"
        onBack={onBack}
        title={CHECK_IN_TITLE}
      />
    );
  }
  return (
    <ResumeCheckInScreen
      checkIn={asked.checkIn}
      onBack={onBack}
      onDone={() => {
        asked.resume();
        onBack();
      }}
      title={space.name}
    />
  );
}
