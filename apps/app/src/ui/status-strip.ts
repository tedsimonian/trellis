/**
 * The strip every screen card is drawn under, in dp.
 *
 * `.statusbar` in the design system's shared stylesheet is `height: 34px`, and
 * every screen card puts one over the screen. It is the least the app may sit
 * from the top of the glass, and where a surface can read what the phone
 * reserved it is a floor rather than an addition: on a punch-hole camera, or
 * with a status bar the gardener has brought back, the phone's own figure
 * stands. `useHeadPadding` in `screen-edges.ts` is that reading.
 *
 * **The captain settled who keeps this on 17 August 2026**, which
 * `docs/design-requests/2026-08-14-running-full-screen.md` item 1 records: the
 * navigation rail reclaims the strip and screen content keeps it. The system has
 * still never drawn a screen with the bars hidden, so the figure itself is read
 * off `.statusbar` rather than stated for this configuration.
 *
 * It is a module of its own so that the two surfaces that need it can each
 * reach it. `screen-edges.ts` reads the phone's inset and so imports
 * `react-native-safe-area-context`; the crash screen draws outside every
 * provider this app mounts, so it can read no inset at all and takes this
 * figure flat. One constant rather than two, because a second spelling of 34
 * would drift the day the system draws a screen with the bars hidden.
 */
export const STATUS_BAR_STRIP = 34;
