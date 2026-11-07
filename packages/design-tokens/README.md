# @trellis/design-tokens

Every value a gardener sees: colour, type, spacing, touch size, shadow and motion. It is one
hand-maintained TypeScript module, read by the phone app and by `packages/app-mark`.

## What it does

`packages/design-tokens/src/index.ts` exports one object, `tokens`, in thirteen groups. Nothing here is generated, so a value is added by editing that file.

| Group       | What it holds                                                                                                                        |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `color`     | `neutral`, `status`, `earth`, and the `light` and `dark` palettes                                                                    |
| `type`      | `fontFamily`, and `scale`: fifteen steps, each with size, line height and weight                                                     |
| `space`     | The spacing step, `2xs` to `3xl`                                                                                                     |
| `layout`    | Screen gutter, container minimum, content and sheet maximums, prose measure in points and in characters, three width bands, nav rail |
| `touch`     | Minimum target, control, primary, and the gap between two                                                                            |
| `focus`     | Ring width, ring offset, halo width                                                                                                  |
| `radius`    | `xs` to `xl`, and `pill`                                                                                                             |
| `border`    | Hairline, meaningful, heavy                                                                                                          |
| `elevation` | `flat`, `raised`, `sheet`, `moment`: a shadow and what it is for                                                                     |
| `scrim`     | The dim behind a sheet or a moment                                                                                                   |
| `opacity`   | The fade of a pressed control and of a planned pot                                                                                   |
| `working`   | The size and fades of the three pips that show a control is working                                                                  |
| `motion`    | Four durations, two easing curves, and the reduced-motion duration                                                                   |
| `icon`      | Five sizes, and the two stroke weights                                                                                               |

`color(role, scheme)` returns the hex string for one role in one palette. `ColorRole` is a key of
`tokens.color.light` and `ColorScheme` is `'light' | 'dark'`. Both palettes declare the same thirty-nine
roles, so a role is never missing from one. `TypeToken` is a key of `tokens.type.scale`. There is no command.

## Contributing

Add or change a value in `packages/design-tokens/src/index.ts`. A figure that belongs to one
component lives beside it as a named constant, as in `apps/app/src/ui/google-button.tsx`.

Two rules in `eslint.config.mjs` hold the line, so `pnpm lint` is the check. `no-restricted-syntax`
over `apps/app/**/*.tsx` refuses a hex colour, a raw number on a size property such as `fontSize`,
`padding` or `gap`, and a size worked out by arithmetic; that button is the one file those
selectors come off. `no-restricted-imports` over `apps/app/index.ts` and `apps/app/src/**` refuses
React Native's own `Pressable` and `useWindowDimensions`, so a control takes the focus ring from
`apps/app/src/ui/pressable.tsx` and a surface takes its width from `apps/app/src/layout/use-width.ts`.
