import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { StageKey } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type {
  CheckIn,
  CheckInAnswer,
  CheckInPick,
  CheckInRow,
  EndedAnswer,
  PresumedEndedRow,
} from './check-in';
import {
  CHECK_IN_CHANGE_LATER,
  CHECK_IN_LEFT_ALONE,
  FURTHER_ALONG,
  DIDNT_MAKE_IT,
  HARVESTED,
  HIDE_THE_STAGES,
  I_THINK_THESE_ENDED,
  STILL_GROWING,
  spokenForPlant,
} from './copy';
import type { CheckInHandle } from './use-check-in';
import { ChoiceList } from '../ui/answer-choices';
import { ChoiceButton, ChoiceRow, DisclosureButton, QuietButton } from '../ui/controls';
import { PROSE_MEASURE } from '../ui/prose';
import { RaisedCard } from '../ui/raised-card';
import { textStyle, useThemed } from '../ui/theme';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    body: {
      gap: tokens.space.lg,
    },
    lead: {
      ...textStyle('bodyLarge'),
      ...PROSE_MEASURE,
      color: color('text.primary', scheme),
    },
    note: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
    },
    space: {
      gap: tokens.space.sm,
    },
    spaceName: {
      ...textStyle('titleSmall'),
      color: color('text.secondary', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

const ANSWERS: readonly { readonly answer: CheckInAnswer; readonly label: string }[] = [
  { answer: 'growing', label: STILL_GROWING },
  { answer: 'harvested', label: HARVESTED },
  { answer: 'gone', label: DIDNT_MAKE_IT },
];

function presumedEndedAnswers(endedAs: EndedAnswer): typeof ANSWERS {
  return ANSWERS.filter(({ answer }) => answer === 'growing' || answer === endedAs);
}

function PresumedEndedRowView({
  row,
  pick,
  onAnswer,
}: {
  readonly row: PresumedEndedRow;
  readonly pick: CheckInPick | undefined;
  readonly onAnswer: (answer: CheckInAnswer) => void;
}): React.JSX.Element {
  const standing = pick?.answer ?? row.endedAs;
  return (
    <RaisedCard heading={row.name} lines={row.lines}>
      <ChoiceRow alwaysStacked>
        {presumedEndedAnswers(row.endedAs).map(({ answer, label }) => (
          <ChoiceButton
            key={answer}
            label={label}
            onPress={() => {
              onAnswer(answer);
            }}
            selected={standing === answer}
            spokenLabel={spokenForPlant(row.name, label)}
          />
        ))}
      </ChoiceRow>
    </RaisedCard>
  );
}

function StagePicker({
  row,
  pick,
  onStage,
}: {
  readonly row: CheckInRow;
  readonly pick: CheckInPick;
  readonly onStage: (stage: StageKey) => void;
}): React.JSX.Element | null {
  const [open, setOpen] = useState(pick.stage !== null);
  if (row.stages.length === 0) return null;
  const options = row.stages.map((stage) => ({ value: stage.stageKey, label: stage.label }));
  if (row.stages.length === 1) {
    return <ChoiceList onPick={onStage} options={options} standing={pick.stage} />;
  }
  return (
    <View>
      <DisclosureButton
        expanded={open}
        label={open ? HIDE_THE_STAGES : FURTHER_ALONG}
        name={spokenForPlant(row.name, FURTHER_ALONG)}
        onPress={() => {
          setOpen((was) => !was);
        }}
      />
      {open ? <ChoiceList onPick={onStage} options={options} standing={pick.stage} /> : null}
    </View>
  );
}

function CheckInRowView({
  row,
  pick,
  onAnswer,
  onStage,
}: {
  readonly row: CheckInRow;
  readonly pick: CheckInPick | undefined;
  readonly onAnswer: (answer: CheckInAnswer) => void;
  readonly onStage: (stage: StageKey) => void;
}): React.JSX.Element {
  return (
    <RaisedCard heading={row.name} lines={row.lines}>
      <ChoiceRow alwaysStacked={pick?.answer !== undefined}>
        {ANSWERS.map(({ answer, label }) => (
          <ChoiceButton
            key={answer}
            label={label}
            onPress={() => {
              onAnswer(answer);
            }}
            selected={pick?.answer === answer}
            spokenLabel={spokenForPlant(row.name, label)}
          />
        ))}
      </ChoiceRow>
      {pick?.answer === 'growing' ? <StagePicker onStage={onStage} pick={pick} row={row} /> : null}
    </RaisedCard>
  );
}

export function CheckInBody({
  checkIn,
  handle,
}: {
  readonly checkIn: CheckIn;
  readonly handle: CheckInHandle;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const named = checkIn.spaces.length > 1;
  const changeableLater = checkIn.spaces.every((space) => space.presumedEnded.length === 0);
  return (
    <View style={styles.body}>
      <Text style={styles.lead}>{checkIn.lead}</Text>
      {checkIn.spaces.map((space) => (
        <View key={space.spaceId} style={styles.space}>
          {named ? <Text style={styles.spaceName}>{space.spaceName}</Text> : null}
          {space.rows.map((row) => (
            <CheckInRowView
              key={row.plantingId}
              onAnswer={(answer) => {
                handle.answer(row.plantingId, answer);
              }}
              onStage={(stage) => {
                handle.stage(row.plantingId, stage);
              }}
              pick={handle.picks.get(row.plantingId)}
              row={row}
            />
          ))}
          {space.rows.length > 0 ? (
            <QuietButton
              label={space.fresh}
              onPress={() => {
                handle.allGone(space);
              }}
            />
          ) : null}
          {space.presumedEnded.length > 0 ? (
            <Text style={styles.spaceName}>{I_THINK_THESE_ENDED}</Text>
          ) : null}
          {space.presumedEnded.map((row) => (
            <PresumedEndedRowView
              key={row.plantingId}
              onAnswer={(answer) => {
                handle.answer(row.plantingId, answer);
              }}
              pick={handle.picks.get(row.plantingId)}
              row={row}
            />
          ))}
        </View>
      ))}
      <Text style={styles.note}>
        {changeableLater ? `${CHECK_IN_LEFT_ALONE} ${CHECK_IN_CHANGE_LATER}` : CHECK_IN_LEFT_ALONE}
      </Text>
    </View>
  );
}
