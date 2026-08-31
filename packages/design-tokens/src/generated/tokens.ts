// GENERATED FILE. DO NOT EDIT.
// Source of truth: the Trellis design system project,
// 815381a1-3be3-429e-a89c-153cd81223b5.
// Regenerate with: pnpm design:pull
// A value this file does not carry is a value the design system does not
// define. Extend the system there, never here.

export const tokens = {
  $schema: 'https://trellis.app/schemas/design-tokens-1.json',
  name: 'trellis-design-system',
  version: '4.0.0',
  description:
    'Design tokens for Trellis. Values are React Native ready: colours are hex strings and every size is a density-independent pixel.',
  referenceTheme: 'light',
  color: {
    neutral: {
      'paper-0': '#FFFFFF',
      'paper-50': '#F7F0E5',
      'paper-100': '#EDE4D6',
      'paper-200': '#E0D6C6',
      'paper-300': '#CAC0AF',
      'ink-050': '#9D9588',
      'ink-100': '#827B70',
      'ink-300': '#686259',
      'ink-500': '#524D46',
      'ink-700': '#38342F',
      'ink-900': '#191715',
    },
    status: {
      late: {
        ink: '#792418',
        base: '#792418',
        surface: '#FDE6E1',
        line: '#EBBFB5',
      },
      cold: {
        ink: '#004F81',
        base: '#13588B',
        surface: '#E2ECFC',
        line: '#B5CBEA',
      },
      due: {
        ink: '#6D3E00',
        base: '#925C0A',
        surface: '#F9E8D8',
        line: '#E3C4A5',
      },
      growth: {
        ink: '#2C5519',
        base: '#588242',
        surface: '#E4EEDE',
        line: '#BCCFB0',
      },
      rest: {
        ink: '#424F59',
        base: '#7D8B96',
        surface: '#E7ECF0',
        line: '#C1CBD2',
      },
    },
    earth: {
      soilDry: '#8A6746',
      soilWet: '#4B3626',
      soilRim: '#A07C55',
      soilBed: '#5E4630',
      ground: '#E7E0D0',
      terracotta: '#B4744A',
      stone: '#CFC7B8',
      timber: '#9A7A54',
      sky: '#CBDFEA',
      sunPath: '#A9BCC8',
      wall: '#EFE9DE',
      glass: '#DAE7EE',
      glazingBar: '#A9BAC3',
      seed: '#8A6A45',
      leaf1: '#93C46E',
      leaf2: '#6FA950',
      leaf3: '#4E8B39',
      leaf4: '#37662A',
      leafLit: '#6E9450',
      bloom: '#D9963A',
      bloomCentre: '#8A5A16',
      fruit: '#C0503F',
      root: '#C0503F',
      bulb: '#F0EADB',
      spent: '#A79E8A',
    },
    light: {
      'bg.canvas': '#F7F0E5',
      'bg.raised': '#FFFFFF',
      'bg.sunken': '#EDE4D6',
      'bg.inverse': '#191715',
      'text.primary': '#191715',
      'text.secondary': '#524D46',
      'text.muted': '#686259',
      'text.disabled': '#9D9588',
      'text.onInverse': '#F7F0E5',
      'border.hairline': '#E0D6C6',
      'border.strong': '#CAC0AF',
      'action.primaryFill': '#191715',
      'action.primaryFillPressed': '#524D46',
      'action.primaryLabel': '#F7F0E5',
      'action.outline': '#827B70',
      'action.secondaryLabel': '#191715',
      'action.quietLabel': '#524D46',
      'focus.ring': '#191715',
      'focus.halo': '#FFFFFF',
      'status.growth.ink': '#2C5519',
      'status.growth.base': '#588242',
      'status.growth.surface': '#E4EEDE',
      'status.growth.line': '#BCCFB0',
      'status.due.ink': '#6D3E00',
      'status.due.base': '#925C0A',
      'status.due.surface': '#F9E8D8',
      'status.due.line': '#E3C4A5',
      'status.late.ink': '#792418',
      'status.late.base': '#792418',
      'status.late.surface': '#FDE6E1',
      'status.late.line': '#EBBFB5',
      'status.cold.ink': '#004F81',
      'status.cold.base': '#13588B',
      'status.cold.surface': '#E2ECFC',
      'status.cold.line': '#B5CBEA',
      'status.rest.ink': '#424F59',
      'status.rest.base': '#7D8B96',
      'status.rest.surface': '#E7ECF0',
      'status.rest.line': '#C1CBD2',
    },
    dark: {
      'bg.canvas': '#181511',
      'bg.raised': '#201d18',
      'bg.sunken': '#110e07',
      'bg.inverse': '#F7F0E5',
      'text.primary': '#f1eadf',
      'text.secondary': '#bdb5a9',
      'text.muted': '#8c857a',
      'text.onInverse': '#191715',
      'text.disabled': '#5a544b',
      'border.hairline': '#2d2923',
      'border.strong': '#49443b',
      'action.primaryFill': '#f1eadf',
      'action.primaryFillPressed': '#bdb5a9',
      'action.primaryLabel': '#191715',
      'action.outline': '#787166',
      'action.secondaryLabel': '#f1eadf',
      'action.quietLabel': '#bdb5a9',
      'focus.ring': '#f1eadf',
      'focus.halo': '#181511',
      'status.late.ink': '#fbae9c',
      'status.late.base': '#fbae9c',
      'status.late.surface': '#331e1a',
      'status.late.line': '#633d34',
      'status.cold.ink': '#9ebee8',
      'status.cold.base': '#8babd4',
      'status.cold.surface': '#172534',
      'status.cold.line': '#2e4865',
      'status.due.ink': '#e5b27a',
      'status.due.base': '#b98a54',
      'status.due.surface': '#2f2111',
      'status.due.line': '#5b4225',
      'status.growth.ink': '#a6c493',
      'status.growth.base': '#6c895b',
      'status.growth.surface': '#1d2617',
      'status.growth.line': '#3a4c2f',
      'status.rest.ink': '#b2bdc5',
      'status.rest.base': '#656e76',
      'status.rest.surface': '#1f2428',
      'status.rest.line': '#3e484f',
    },
  },
  type: {
    fontFamily: {
      display: {
        token: 'SourceSerif4-SemiBold',
        web: "'Source Serif 4', 'Iowan Old Style', Georgia, serif",
        note: 'Bundled via expo-font. Never fall back to a system serif: iOS has Georgia, Android does not.',
      },
      text: {
        token: 'System',
        web: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
        note: 'San Francisco on iOS, Roboto on Android. Both have the x-height a squint needs.',
      },
    },
    scale: {
      displayLarge: {
        family: 'display',
        size: 32,
        lineHeight: 38,
        weight: '600',
        letterSpacing: -0.4,
        usage:
          "A screen that is only a title: the app's name on first open, and the welcome on a return.",
      },
      displayStage: {
        family: 'display',
        size: 28,
        lineHeight: 34,
        weight: '600',
        letterSpacing: -0.4,
        usage: "The one thing on the day's stage: the task in hand, or the reason there is none.",
      },
      displayMedium: {
        family: 'display',
        size: 25,
        lineHeight: 31,
        weight: '600',
        letterSpacing: -0.3,
        usage: 'Screen titles on narrative surfaces.',
      },
      displayHeader: {
        family: 'display',
        size: 22,
        lineHeight: 28,
        weight: '600',
        letterSpacing: -0.3,
        usage:
          "The header of a surface inside a screen: the date at the top of the day, and a sheet's title.",
      },
      displaySmall: {
        family: 'display',
        size: 20,
        lineHeight: 26,
        weight: '600',
        letterSpacing: -0.2,
        usage: 'The diary: its month, its dates, and an entry heading.',
      },
      actionTitle: {
        family: 'text',
        size: 28,
        lineHeight: 34,
        weight: '700',
        letterSpacing: -0.6,
        usage: 'The action moment. The one thing being asked for.',
      },
      titleLarge: {
        family: 'text',
        size: 20,
        lineHeight: 26,
        weight: '600',
        letterSpacing: -0.3,
        usage:
          'The answer a screen exists to give, when that answer is a judgement rather than a job: a diagnosis verdict.',
      },
      titleMedium: {
        family: 'text',
        size: 17,
        lineHeight: 23,
        weight: '600',
        letterSpacing: -0.2,
        usage:
          "A heading inside something else, and the primary and choice controls' labels: a task card in a list, a section within a card, a row name, a filled or choice button.",
      },
      titleSmall: {
        family: 'text',
        size: 15,
        lineHeight: 21,
        weight: '600',
        letterSpacing: -0.1,
        usage:
          'The label on a secondary control: the outlined button, which stands on its own rather than in a row of equals, and is a step under the primary and choice labels.',
      },
      bodyLarge: {
        family: 'text',
        size: 17,
        lineHeight: 25,
        weight: '400',
        letterSpacing: 0,
        usage: 'Instructions. The reading size, and the outdoor floor for prose.',
      },
      bodyMedium: {
        family: 'text',
        size: 15,
        lineHeight: 22,
        weight: '400',
        letterSpacing: 0,
        usage: 'Secondary prose and card bodies.',
      },
      counted: {
        family: 'text',
        size: 13.5,
        lineHeight: 19,
        weight: '600',
        letterSpacing: 0,
        usage:
          'The counted line, which names how much the season is holding back, and the chip in both its roles.',
      },
      label: {
        family: 'text',
        size: 13,
        lineHeight: 16,
        weight: '700',
        letterSpacing: 0.8,
        transform: 'uppercase',
        usage: 'Dates in the diary lane, kickers, and status words.',
      },
      legend: {
        family: 'text',
        size: 13,
        lineHeight: 16,
        weight: '700',
        letterSpacing: 0,
        usage:
          "The window bar's legend: how long is left, and the word for the window it stands under. Sentence case, where label is the same size in capitals.",
      },
      labelSmall: {
        family: 'text',
        size: 12,
        lineHeight: 15,
        weight: '700',
        letterSpacing: 0.9,
        transform: 'uppercase',
        usage:
          'The smallest supporting words, never the sentence a surface exists to say: window bar end dates, field names on a container spec, the setup step counter, a note on a crop row, and the word on a small control such as the garden pill.',
      },
    },
  },
  space: {
    '2xs': 4,
    xs: 8,
    sm: 12,
    md: 16,
    lg: 24,
    xl: 32,
    '2xl': 48,
    '3xl': 64,
  },
  layout: {
    screenGutter: 20,
    containerMin: 300,
    proseMeasureMax: 460,
    bandNarrowFrom: 360,
    bandMediumFrom: 600,
    bandWideFrom: 840,
    navRailWidth: 80,
    spineGutter: 68,
    spineWidth: 2,
    windowBarTrack: 14,
    dayPipHeight: 4,
    labelChipHeight: 32,
    drawnBoxAspect: 1.2857,
    drawnBoxMinWidth: 388,
    spaceCarouselVisible: 4,
    spaceCarouselPeek: 24,
    maxMeasureChars: 62,
    sheetMaxHeightShare: 0.82,
  },
  touch: {
    min: 48,
    control: 56,
    primary: 64,
    gap: 8,
  },
  focus: {
    ringWidth: 3,
    ringOffset: 2,
    haloWidth: 2,
  },
  radius: {
    xs: 6,
    sm: 10,
    md: 14,
    lg: 18,
    xl: 24,
    pill: 999,
  },
  border: {
    hairline: 1,
    meaningful: 2,
    heavy: 4,
  },
  elevation: {
    flat: {
      color: 'transparent',
      opacity: 0,
      radius: 0,
      offsetY: 0,
      elevation: 0,
      usage: 'Everything on the day and in the sheet. A hairline and a tonal step do the work.',
    },
    raised: {
      color: '#141109',
      opacity: 0.08,
      radius: 3,
      offsetY: 1,
      elevation: 1,
      usage: 'A card that sits above the canvas, such as a task card.',
    },
    sheet: {
      color: '#141109',
      opacity: 0.16,
      radius: 14,
      offsetY: -4,
      elevation: 8,
      usage: 'A bottom sheet. The only upward shadow in the product.',
    },
    moment: {
      color: '#141109',
      opacity: 0.2,
      radius: 24,
      offsetY: 6,
      elevation: 16,
      usage: 'The action moment, which covers the surface it interrupts.',
    },
  },
  scrim: {
    color: '#191715',
    opacity: 0.34,
    usage:
      'The dimmed surface behind a sheet or a moment. Ink in both palettes, so it darkens the screen rather than washing it out, and it is also how a sheet is dismissed without a control that competes with the answers.',
  },
  motion: {
    duration: {
      feedback: 120,
      transition: 200,
      sheet: 320,
      settle: 480,
    },
    easing: {
      standard: [0.2, 0, 0, 1],
      exit: [0.4, 0, 1, 1],
    },
    reducedDuration: 1,
  },
  icon: {
    size: {
      sm: 20,
      md: 24,
      lg: 28,
      xl: 40,
      '2xl': 44,
    },
    stroke: 2,
    strokeHeavy: 2.4,
  },
  renderRule: {
    dayMaxCards: 4,
    seasonSheetUndimmedPastDays: 7,
    plotMaxGlyphsPerContainer: 12,
    plotPortraitThreshold: 3,
    plotMatureScale: 1.35,
    plotGlyphMaxSize: 30,
    plotGlyphMinSize: 12,
    plotDetailGlyphMaxSize: 72,
    confirmationMaxDegrees: 3,
    completionBackstopDays: 14,
    digestPerDay: 1,
    kickerMaxChars: 31,
    taskHeadlineMaxChars: 48,
    cardBodyMaxChars: 140,
    notificationMaxChars: 90,
  },
  theme: {
    autoLightAboveLux: 10000,
    autoDarkBelowLux: 3000,
    autoLightAboveBrightness: 0.85,
    switchDuration: 200,
    sceneOpacity: {
      light: 1,
      dark: 0.88,
    },
  },
  sunlight: {
    displayPeakNits: 1000,
    screenReflectance: 0.045,
    cases: [
      {
        key: 'indoors',
        lux: 500,
        label: 'Indoors, a kitchen windowsill',
      },
      {
        key: 'shade',
        lux: 10000,
        label: 'Open shade, a north-facing wall',
      },
      {
        key: 'overcast',
        lux: 25000,
        label: 'Bright overcast, no shadow',
      },
      {
        key: 'directSun',
        lux: 80000,
        label: 'Direct summer sun on the screen',
      },
    ],
    floors: {
      body: {
        wcag: 7,
        overcast: 2.6,
      },
      large: {
        wcag: 4.5,
        overcast: 2.2,
      },
      statusMark: {
        wcag: 3,
        overcast: 1.8,
      },
      control: {
        wcag: 3,
        overcast: 1.8,
      },
      decorative: {
        wcag: 1.03,
        overcast: 0,
      },
    },
    statusLightnessSeparation: 6,
    statusGreyContrast: 1.2,
    gate: {
      light: 'overcast',
      dark: 'shade',
    },
    gateFloorSearch: {
      startLux: 500,
      stopLux: 120000,
      stepLux: 250,
    },
  },
} as const;

/** The whole token document, as a type. */
export type Tokens = typeof tokens;

/** A semantic colour role, such as `text.primary`. Both themes declare every role. */
export type ColorRole = keyof typeof tokens.color.light;

/** One step of the type scale, such as `bodyLarge`. */
export type TypeToken = keyof typeof tokens.type.scale;

/** One step of the spacing scale, such as `md`. */
export type SpaceToken = keyof typeof tokens.space;

/** Which palette a surface is drawn in. */
export type ColorScheme = 'light' | 'dark';

/**
 * Resolves a colour role for a theme.
 *
 * @param role - The semantic role, such as `text.primary`.
 * @param scheme - Which theme to read.
 * @returns The hex colour.
 */
export function color(role: ColorRole, scheme: ColorScheme): string {
  return tokens.color[scheme][role];
}
