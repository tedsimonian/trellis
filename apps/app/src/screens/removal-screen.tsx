import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { RemovalAsk } from '../removal/ask';
import { ALREADY_GONE, BACK_TO_YOUR_GARDEN, NOTHING_TO_TAKE_OUT } from '../removal/copy';
import { typedNameLines } from '../removal/typed-label';
import type { TypedName } from '../removal/typed-name';
import type { RemovalHandle } from '../removal/use-removal';
import { textStyle, useScheme, useThemed } from '../ui/theme';
import { ContentBlock } from '../ui/block';
import { useSnackbarClearance } from '../ui/snackbar';
import { ChoiceButton, DangerButton } from '../ui/controls';
import { FiguresTable } from '../ui/figures-table';
import { KeyboardClear } from '../ui/keyboard-clear';
import { useFootPadding, useHeadPadding } from '../ui/screen-edges';
import { FailureCard, RuledCard, RuledSentence } from '../message/statements';
import { TextField } from '../ui/text-field';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    block: {
      flex: 1,
    },
    foot: {
      gap: tokens.touch.gap,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    goes: {
      marginTop: tokens.space.md,
    },
    head: {
      paddingHorizontal: tokens.layout.screenGutter,
      paddingVertical: tokens.space.lg,
    },
    middle: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: tokens.layout.screenGutter,
      paddingVertical: tokens.space.lg,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    question: {
      ...textStyle('actionTitle'),
      color: color('text.primary', scheme),
    },
    scroll: {
      flexGrow: 1,
    },
    typed: {
      marginTop: tokens.space.md,
    },
    vanished: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: tokens.layout.screenGutter,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

const REMOVAL_SCREEN_ID = 'removal-screen';

const TYPING_STEP_ID = 'removal-typing-step';

const TYPING_STEP_COLUMN_ID = 'removal-typing-step-column';

function dismissesTheKeyboard(): void {
  // React Native blurs a single-line field on submit by itself, so the keyboard goes.
}

function useHardwareBack(keep: () => void): void {
  useEffect(() => {
    const watch = BackHandler.addEventListener('hardwareBackPress', () => {
      keep();
      return true;
    });
    return () => {
      watch.remove();
    };
  }, [keep]);
}

function Choices({
  ask,
  removal,
  onAct,
  shut,
}: {
  readonly ask: RemovalAsk;
  readonly removal: RemovalHandle;
  readonly onAct: () => void;
  readonly shut: boolean;
}): React.JSX.Element {
  return (
    <>
      {removal.failed ? (
        <FailureCard heading={ask.failure.heading} sentence={ask.failure.sentence} />
      ) : null}
      <ChoiceButton disabled={removal.working} label={ask.wayBack} onPress={removal.keep} />
      <DangerButton
        disabled={shut || removal.working}
        label={removal.working ? ask.working : ask.act}
        onPress={onAct}
      />
    </>
  );
}

function TypingStep({
  removal,
  typedName,
}: {
  readonly removal: RemovalHandle;
  readonly typedName: TypedName;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  const headPadding = useHeadPadding();
  const footPadding = useFootPadding(tokens.space.md);
  const { ask } = removal;
  if (ask === null) return null;
  return (
    <Modal
      animationType="slide"
      // React Native paints its own modal container white whatever palette is drawn, and it shows for the length of the slide.
      backdropColor={color('bg.canvas', scheme)}
      onRequestClose={removal.stopTyping}
      testID={TYPING_STEP_ID}
      visible
    >
      <KeyboardClear
        style={[styles.page, { paddingTop: headPadding }]}
        testID={TYPING_STEP_COLUMN_ID}
      >
        <ContentBlock style={styles.block}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={styles.head}>
              <Text accessibilityRole="header" style={styles.question}>
                {ask.ask}
              </Text>
              <View style={styles.typed}>
                <TextField
                  label={typedName.label}
                  labelLines={typedNameLines(typedName)}
                  onChange={removal.type}
                  onSubmit={dismissesTheKeyboard}
                  returnKeyType="done"
                  value={removal.typed}
                  verbatim
                />
              </View>
              <WhatGoes ask={ask} />
            </View>
          </ScrollView>
          <View style={[styles.foot, { paddingBottom: footPadding }]}>
            <Choices ask={ask} onAct={removal.act} removal={removal} shut={!removal.armed} />
          </View>
        </ContentBlock>
      </KeyboardClear>
    </Modal>
  );
}

function WhatGoes({ ask }: { readonly ask: RemovalAsk }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.goes}>
      <RuledCard heading={ask.heading} hue="due">
        {ask.rows.length === 0 ? null : <FiguresTable columns="nameLed" rows={ask.rows} />}
        <RuledSentence>{ask.closing}</RuledSentence>
      </RuledCard>
    </View>
  );
}

function useClearOfHeldUndo(): {
  readonly page: React.RefObject<View | null>;
  readonly onPageLayout: () => void;
  readonly clearance: number;
} {
  const page = useRef<View>(null);
  const [edgeInWindow, setEdgeInWindow] = useState<number | null>(null);
  const clearance = useSnackbarClearance(edgeInWindow);
  const onPageLayout = useCallback(() => {
    page.current?.measureInWindow((_x, y, _width, height) => {
      setEdgeInWindow(y + height);
    });
  }, []);
  return { page, onPageLayout, clearance };
}

export function RemovalScreen({ removal }: { readonly removal: RemovalHandle }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const headPadding = useHeadPadding();
  const footPadding = useFootPadding(tokens.space.md);
  const { page, onPageLayout, clearance } = useClearOfHeldUndo();
  useHardwareBack(removal.keep);
  const { ask } = removal;

  if (removal.reading) {
    return <View style={[styles.page, { paddingTop: headPadding }]} testID={REMOVAL_SCREEN_ID} />;
  }

  if (ask === null) {
    return (
      <View style={[styles.page, { paddingTop: headPadding }]} testID={REMOVAL_SCREEN_ID}>
        <ContentBlock style={styles.vanished}>
          <RuledCard heading={ALREADY_GONE} hue="rest">
            <RuledSentence>{NOTHING_TO_TAKE_OUT}</RuledSentence>
            <ChoiceButton label={BACK_TO_YOUR_GARDEN} onPress={removal.keep} />
          </RuledCard>
        </ContentBlock>
      </View>
    );
  }

  return (
    <View
      onLayout={onPageLayout}
      ref={page}
      style={[styles.page, { paddingTop: headPadding }]}
      testID={REMOVAL_SCREEN_ID}
    >
      <ContentBlock style={styles.block}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.middle}>
            <Text accessibilityRole="header" style={styles.question}>
              {ask.ask}
            </Text>
            <WhatGoes ask={ask} />
          </View>
          {removal.typing ? null : (
            <>
              <View style={[styles.foot, { paddingBottom: footPadding }]}>
                <Choices ask={ask} onAct={removal.begin} removal={removal} shut={false} />
              </View>
              <View style={{ height: clearance }} />
            </>
          )}
        </ScrollView>
      </ContentBlock>
      {removal.typing && ask.typedName !== null ? (
        <TypingStep removal={removal} typedName={ask.typedName} />
      ) : null}
    </View>
  );
}
