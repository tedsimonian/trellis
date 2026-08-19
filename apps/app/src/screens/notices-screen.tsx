import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { SectionList, StyleSheet, Text, View } from 'react-native';

import { HIDE_THE_TERMS, NOTICES_LEAD, NOTICES_TITLE, READ_THE_TERMS } from '../notices/copy';
import { noticeSections, type NoticeEntry } from '../notices/notices';
import { textStyle, useThemed } from '../theme';
import { BackBar } from '../ui/app-bar';
import { ContentBlock } from '../ui/block';
import { Disclosure } from '../ui/controls';
import { useFootPadding } from '../ui/screen-edges';
import { BACK_TO_YOU } from '../you/copy';

/**
 * The notices screen: everything the app carries that somebody else owns, and
 * the terms it is carried under.
 *
 * `docs/licensing.md` is why it exists. Two faces are bundled inside the binary
 * under the Open Font Licence, which asks for the copyright notice and the
 * licence to travel with the file wherever it goes; Google's mark is carried
 * under branding rules that app verification checks; and every weather number
 * comes from a service that asks for attribution where its data is shown. Until
 * this screen existed an installed build carried all four and stated none of
 * them, and the document named that as a gate on any public release.
 *
 * **It is a document, not a list of destinations.** Nothing on it leads
 * anywhere, so nothing on it is a control and nothing carries a chevron, which
 * is the captain's rule of 2026-08-12: a mark that promises a destination is
 * drawn only where the destination exists. The addresses under each notice are
 * stated as facts for the same reason, because the app opens no browser.
 *
 * **Each notice's terms open in place, and are shut to begin with.** That is
 * the design system's own disclosure, the one the task detail view puts the
 * technique and the reason behind. Five hundred licences drawn out in full is
 * two thousand lines of law between a gardener and the next name on the list,
 * so the list states what each thing is and the terms are one press away.
 *
 * **A `SectionList` rather than a `ScrollView`.** Five hundred notices cannot
 * all be mounted at once, and the list is read by looking one thing up rather
 * than by scrolling from end to end. Nothing about the drawing changes: each
 * notice is the same block of type whichever way the rows arrive.
 *
 * What the screen states is decided in `notices/notices.ts`, off the generated
 * list in `generated/notices.ts`. Nothing here decides anything.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The one block the screen is drawn in: the bar and everything under it take
    // the same left edge and the same width.
    block: {
      flex: 1,
    },
    // The copyright line, and the address the terms are published at. Both are
    // quiet facts under the name rather than sentences the screen exists to
    // say, so both take the smallest supporting step.
    fact: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      marginTop: tokens.space['2xs'],
    },
    // The heading over a group. The same step and ink the You tab sets a group
    // heading at and the place screen sets a panel title at: a legend over a
    // block, muted, never a heading that competes with the screen's own.
    //
    // Inset less than the notices under it, which is how `component-surfaces.html`
    // draws a group heading: a little left of what it labels, so it reads as a
    // division of the list rather than as the first row of it.
    groupLabel: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      paddingBottom: tokens.space['2xs'],
      paddingHorizontal: tokens.space.xs,
      paddingTop: tokens.space.md,
    },
    // What the screen says above the list, in the reading size the design system
    // sets prose at.
    lead: {
      ...textStyle('bodyLarge'),
      color: color('text.secondary', scheme),
      paddingBottom: tokens.space.sm,
      paddingHorizontal: tokens.space.xs,
    },
    // The scroll's own content. The card pads a list `0 12px 16px`, which is the
    // geometry the You tab and both screens behind it already draw. The 16 at
    // the foot is added to whatever the phone reserved, because the tab bar is
    // not drawn over this screen. See `useFootPadding`.
    list: {
      paddingHorizontal: tokens.space.sm,
      paddingTop: tokens.space['2xs'],
    },
    // What the app says about a notice: which of the four bundled things this is,
    // or that the package publishes no licence text. The prose ink rather than
    // the muted one, because these are the product's own sentences and the
    // quoted terms under them are not.
    note: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      marginTop: tokens.space['2xs'],
    },
    // One notice. The gap is what separates it from the next, and there is no
    // hairline between them: a licence text is already a block of its own and a
    // rule between two of them would read as a table.
    notice: {
      paddingVertical: tokens.space.sm,
    },
    // The name, at the step the token document states for a heading inside
    // something else.
    name: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    // The release and the terms, on one line under the name.
    terms: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    // The gap over the control that opens a notice's terms, so it reads as
    // belonging to the block above it rather than to the one below.
    termsDisclosure: {
      marginTop: tokens.space['2xs'],
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The whole list, worked out once at module load.
 *
 * It is a pure function of a generated constant, so it answers the same thing
 * on every render and there is nothing for a component to recompute.
 */
const SECTIONS = noticeSections().map((section) => ({
  label: section.label,
  data: section.entries,
}));

/**
 * One notice: what it is, what it is carried under, and the terms in full.
 *
 * @param props.entry - The notice, as `notices/notices.ts` states it.
 * @returns The block.
 */
function NoticeBlock({ entry }: { readonly entry: NoticeEntry }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.notice}>
      <Text style={styles.name}>{entry.name}</Text>
      <Text style={styles.terms}>{entry.terms}</Text>
      {entry.note === null ? null : <Text style={styles.note}>{entry.note}</Text>}
      {entry.copyright === null ? null : <Text style={styles.fact}>{entry.copyright}</Text>}
      {entry.origin === null ? null : <Text style={styles.fact}>{entry.origin}</Text>}
      {entry.text === null ? null : (
        <View style={styles.termsDisclosure}>
          <Disclosure closed={READ_THE_TERMS} open={HIDE_THE_TERMS} text={entry.text} />
        </View>
      )}
    </View>
  );
}

/**
 * The heading over one group.
 *
 * @param props.label - The heading.
 * @returns The heading.
 */
function GroupHeading({ label }: { readonly label: string }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return <Text style={styles.groupLabel}>{label}</Text>;
}

/** What the screen says above the list. */
function Lead(): React.JSX.Element {
  const styles = useThemed(THEMES);
  return <Text style={styles.lead}>{NOTICES_LEAD}</Text>;
}

/** Drawn once rather than inline, so the list does not remount its rows each render. */
function renderNotice({ item }: { readonly item: NoticeEntry }): React.JSX.Element {
  return <NoticeBlock entry={item} />;
}

/** The same, for a group heading. */
function renderGroupHeading({
  section,
}: {
  readonly section: { readonly label: string };
}): React.JSX.Element {
  return <GroupHeading label={section.label} />;
}

/** What identifies one notice, which is its name and its version together. */
function noticeKey(entry: NoticeEntry): string {
  return entry.key;
}

/**
 * The notices screen.
 *
 * @param props.onBack - The way back to the You tab.
 * @returns The screen.
 */
export function NoticesScreen({ onBack }: { readonly onBack: () => void }): React.JSX.Element {
  const styles = useThemed(THEMES);
  // The same reading every screen pushed over a tab takes of the same 16dp: it
  // is measured from whatever the phone reserved for its own navigation rather
  // than from the edge of the glass, and nothing else is paying it here because
  // the tab bar is not drawn over this screen.
  const footPadding = useFootPadding(tokens.space.md);

  return (
    <View style={styles.page}>
      <ContentBlock style={styles.block}>
        <BackBar backLabel={BACK_TO_YOU} onBack={onBack} title={NOTICES_TITLE} />
        <SectionList
          ListHeaderComponent={Lead}
          contentContainerStyle={[styles.list, { paddingBottom: footPadding }]}
          keyExtractor={noticeKey}
          renderItem={renderNotice}
          renderSectionHeader={renderGroupHeading}
          sections={SECTIONS}
        />
      </ContentBlock>
    </View>
  );
}
