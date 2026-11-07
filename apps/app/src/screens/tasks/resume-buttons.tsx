import { RESUME, resumeSpaceLabel } from '../../day/copy';
import { resumableOn, type DayScreenModel } from '../../day/day-screen-model';
import { ChoiceButton } from '../../ui/controls';

export function ResumeButtons({
  screen,
  onResume,
}: {
  readonly screen: DayScreenModel;
  readonly onResume: (spaceId: string) => void;
}): React.JSX.Element {
  const single = screen.paused.spaces.length === 1;
  return (
    <>
      {resumableOn(screen).map(({ id, name }) => (
        <ChoiceButton
          key={id}
          label={single ? RESUME : resumeSpaceLabel(name)}
          onPress={() => {
            onResume(id);
          }}
        />
      ))}
    </>
  );
}
