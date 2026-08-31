import { tokens } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { CONTAINER_ROOM_NOTE, roomHeading } from '../entitlement/copy';
import { countIsCapped } from '../onboarding/questions';
import { Card } from './onboarding';

/**
 * What the agent says over a count the plan has bounded.
 *
 * One drawing rather than two, for the reason `ui/purpose-choices.tsx` is one:
 * setting up asks how many containers a bed holds and so does the flow that adds
 * one afterwards, and two copies of one note is how two surfaces come to say
 * different things about the same ceiling. It was drawn inside
 * `screens/onboarding/space.tsx` until 25 August 2026 and the second caller had
 * nothing at all, so a gardener adding a container to an existing bed was
 * offered four when their plan held one.
 *
 * It sits inside `ui/count-answer.tsx` rather than in either screen, which is
 * that same fix carried one step further: the note travels with the panel it is
 * about, so a surface earns it by drawing the question rather than by
 * remembering to draw the note beside it.
 *
 * Above the panel and never under it, which is the placement rule the failure
 * card sets: the panel is what the note is about, and a reason printed after it
 * is a reason read too late. It is drawn only once the increment has actually
 * gone quiet, so a question no ceiling has touched carries nothing extra.
 *
 * It read `offeredWithin` until the count question became a panel on
 * 25 August 2026, because what a ceiling did then was take an answer off a
 * list. A panel has no list to shorten, so what it does now is shut one target,
 * and `countIsCapped` is the same question asked of the shape that replaced it.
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
 * The note, or nothing at all where the plan has not shut the increment.
 *
 * @param props.count - What the panel stands at.
 * @param props.room - How many containers the plan has room for, or null.
 * @returns The note, or null.
 */
export function ContainerRoom({
  count,
  room,
}: {
  readonly count: number;
  readonly room: number | null;
}): React.JSX.Element | null {
  if (room === null || !countIsCapped(count, room)) return null;
  return (
    <View style={STYLES.capped}>
      <Card body={CONTAINER_ROOM_NOTE} heading={roomHeading('containers', room)} />
    </View>
  );
}
