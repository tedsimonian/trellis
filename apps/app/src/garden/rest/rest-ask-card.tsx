import type { RestAsk } from '../../model/notice';
import { restAskWords } from './rest-ask';
import { OutlineButton, PrimaryButton } from '../../ui/controls';
import { RaisedCard } from '../../ui/raised-card';

export function RestAskCard({
  ask,
  onYes,
  onNo,
}: {
  readonly ask: RestAsk;
  readonly onYes: () => void;
  readonly onNo: () => void;
}): React.JSX.Element {
  const words = restAskWords(ask);
  return (
    <RaisedCard heading={words.heading} lines={words.lines}>
      <PrimaryButton label={words.yes} onPress={onYes} />
      <OutlineButton label={words.no} onPress={onNo} />
    </RaisedCard>
  );
}
