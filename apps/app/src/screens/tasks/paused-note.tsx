import { tasksPausedLine } from '../../day/copy';
import type { PausedSpaces } from '../../day/day';
import { BodyText } from '../../ui/body-text';

export function PausedNote({
  paused,
}: {
  readonly paused: PausedSpaces;
}): React.JSX.Element | null {
  if (paused.spaces.length === 0) return null;
  return <BodyText>{tasksPausedLine(paused.spaces.map(({ name }) => name))}</BodyText>;
}
