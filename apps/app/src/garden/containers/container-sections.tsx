import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { ADD_A_PLANT, SEE_WHAT_THIS_CONTAINER_IS } from '../copy';
import type { ContainerSection } from '../garden-screen-model';
import { OutlineButton } from '../../ui/controls';
import { ChevronIcon } from '../../ui/icons';
import { Pressable } from '../../ui/pressable';
import { textStyle, useScheme, useThemed } from '../../ui/theme';
import { PlantCards } from '../plants-list';
import { ShownAnchor } from '../scroll-to-shown';

const CHEVRON_SIZE = tokens.icon.size.sm;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    caption: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      flexShrink: 1,
      textAlign: 'right',
    },
    head: {
      alignItems: 'center',
      borderRadius: tokens.radius.sm,
      flexDirection: 'row',
      gap: tokens.space.sm,
      minHeight: tokens.touch.control,
    },
    headPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    label: {
      ...textStyle('titleLarge'),
      color: color('text.primary', scheme),
      flexGrow: 1,
      flexShrink: 1,
    },
    pair: {
      alignItems: 'baseline',
      columnGap: tokens.space.sm,
      flexDirection: 'row',
      flexGrow: 1,
      flexShrink: 1,
      flexWrap: 'wrap',
    },
    section: {
      gap: tokens.space.xs,
    },
    sections: {
      gap: tokens.space.lg,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function SectionHead({
  section,
  onOpen,
}: {
  readonly section: ContainerSection;
  readonly onOpen: ((containerId: string) => void) | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  const body = (
    <>
      <View style={styles.pair}>
        <Text style={styles.label}>{section.label}</Text>
        <Text style={styles.caption}>{section.caption}</Text>
      </View>
      {onOpen === null ? null : (
        <ChevronIcon color={color('text.muted', scheme)} size={CHEVRON_SIZE} />
      )}
    </>
  );
  if (onOpen === null) return <View style={styles.head}>{body}</View>;
  return (
    <Pressable
      accessibilityHint={SEE_WHAT_THIS_CONTAINER_IS}
      accessibilityLabel={`${section.label}, ${section.caption}`}
      accessibilityRole="button"
      onPress={() => {
        onOpen(section.containerId);
      }}
      style={({ pressed }) => [styles.head, pressed && styles.headPressed]}
    >
      {body}
    </Pressable>
  );
}

export function ContainerSections({
  sections,
  onOpenContainer,
  onOpenPlant,
  onAddPlant,
}: {
  readonly sections: readonly ContainerSection[];
  readonly onOpenContainer: ((containerId: string) => void) | null;
  readonly onOpenPlant: ((plantingId: string) => void) | null;
  readonly onAddPlant: ((containerId: string) => void) | null;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (sections.length === 0) return null;
  return (
    <View style={styles.sections}>
      {sections.map((section) => (
        <ShownAnchor
          key={section.containerId}
          shown={{ kind: 'container', id: section.containerId }}
        >
          <View style={styles.section}>
            <SectionHead onOpen={onOpenContainer} section={section} />
            <PlantCards onOpenPlant={onOpenPlant} plants={section.plants} />
            {section.plants.length > 0 || onAddPlant === null ? null : (
              <OutlineButton
                label={ADD_A_PLANT}
                onPress={() => {
                  onAddPlant(section.containerId);
                }}
              />
            )}
          </View>
        </ShownAnchor>
      ))}
    </View>
  );
}
