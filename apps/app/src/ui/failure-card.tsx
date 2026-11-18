import { QuietButton } from './controls';
import { CLOSE } from './copy';
import { Message, useCloseMessage } from './message';
import { RuledCard, RuledSentence, type RuledHue } from './ruled-card';

const FAILURE_CARD_ID = 'failure-card';

export type FailureHue = Exclude<RuledHue, 'due'>;

export function FailureCard({
  heading,
  sentence,
  hue = 'late',
  onGone = null,
  children = null,
}: {
  readonly heading: string;
  readonly sentence: string;
  readonly hue?: FailureHue;
  readonly onGone?: (() => void) | null;
  readonly children?: React.ReactNode;
}): React.JSX.Element {
  return (
    <Message key={`${heading}\n${sentence}`} onGone={onGone}>
      <StandingFailure heading={heading} hue={hue} sentence={sentence}>
        {children ?? <CloseFailure />}
      </StandingFailure>
    </Message>
  );
}

function CloseFailure(): React.JSX.Element | null {
  const close = useCloseMessage();
  if (close === null) return null;
  return <QuietButton label={CLOSE} onPress={close} />;
}

export function StandingFailure({
  heading,
  sentence,
  hue = 'late',
  children = null,
}: {
  readonly heading: string;
  readonly sentence: string;
  readonly hue?: FailureHue;
  readonly children?: React.ReactNode;
}): React.JSX.Element {
  return (
    <RuledCard heading={heading} hue={hue} testID={FAILURE_CARD_ID}>
      <RuledSentence>{sentence}</RuledSentence>
      {children}
    </RuledCard>
  );
}
