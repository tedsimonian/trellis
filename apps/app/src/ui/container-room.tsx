import { tokens } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { CONTAINER_ROOM_NOTE, roomHeading } from '../entitlement/copy';
import { offeredWithin, type Question } from '../onboarding/questions';
import { Card } from './onboarding';

/**
 * What the agent says over a question the plan has narrowed.
 *
 * One drawing rather than two, for the reason `ui/purpose-choices.tsx` is one:
 * setting up asks how many containers a bed holds and so does the flow that adds
 * one afterwards, and two copies of one narrowing is how two surfaces come to
 * say different things about the same ceiling. It was drawn inside
 * `screens/onboarding/space.tsx` until 25 August 2026 and the second caller had
 * nothing at all, so a gardener adding a container to an existing bed was
 * offered four when their plan held one.
 *
 * Above the answers and never under them, which is the placement rule the
 * failure card sets: the answers are what the note is about, and a reason
 * printed after them is a reason read too late. It is drawn only where the plan
 * actually took an answer away, so a question no ceiling touched carries
 * nothing extra.
 */

function createStyles() {
  return StyleSheet.create({
    // The note about what the plan has room for, held off the question above it
    // by the same step the answers are held off whatever precedes them.
    capped: {
      marginTop: tokens.space.md,
    },
  });
}

/** One drawing, built once at module load. It reads no colour, so it needs no palette. */
const STYLES = createStyles();

/**
 * The note, or nothing at all where the plan took no answer away.
 *
 * @param props.question - The question being drawn.
 * @param props.choices - What it would offer with no ceiling on it.
 * @param props.room - How many containers the plan has room for, or null.
 * @returns The note, or null.
 */
export function ContainerRoom({
  question,
  choices,
  room,
}: {
  readonly question: Question;
  readonly choices: readonly { readonly value: string; readonly label: string }[];
  readonly room: number | null;
}): React.JSX.Element | null {
  if (room === null || offeredWithin(question, choices, room).length === choices.length) {
    return null;
  }
  return (
    <View style={STYLES.capped}>
      <Card body={CONTAINER_ROOM_NOTE} heading={roomHeading('containers', room)} />
    </View>
  );
}
