# Google's own mark

`google-g.png` is not this project's asset and nothing here may change it.
It is the mark on the Sign in with Google button, and `src/ui/google-button.tsx` is the only thing that draws it.

## Where it came from

|         |                                                                                                                                      |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Source  | [`https://developers.google.com/static/identity/images/g-logo.png`](https://developers.google.com/static/identity/images/g-logo.png) |
| Size    | 200 by 204, transparent                                                                                                              |
| SHA-256 | `d1ce9c2af0b10a7333abc99bc706f9a6a199e5b65bf3e3009624f076b8638e6a`                                                                   |
| Terms   | [Sign in with Google Branding Guidelines](https://developers.google.com/identity/branding-guidelines)                                |

The same file is committed in the design system and in the app prototype, so the card and the phone show one picture rather than two drawings of it.

## Why a picture file and not a drawing

Google's current mark is one G masked over a conic gradient, which Google's own SVG carries in a `foreignObject`.
Inlined in a page it draws correctly.
Referenced through `<use>` it does not, because its mask and its blurs are `userSpaceOnUse` and resolve in the referring element's space rather than the symbol's.
Loaded as a CSS background or an `img` it does not either, because an SVG used as an image never renders the HTML inside a `foreignObject`.
`react-native-svg` draws none of it.
So the raster is the only correct route on a phone, and Google publishes it for exactly that.

The four flat colours anybody remembers appear nowhere in Google's 2026 asset bundle.
A mark rebuilt from four coloured paths would be what Google's own Don't column calls an outdated Google G.

## What the rules ask for

The mark is 200 by 204, a ratio of 0.980, which matches the 19.57 by 20 inside Google's own 20 by 20 box.
It is drawn `contain` inside a square box so that ratio survives, because Google's guidelines forbid stretching it.
Its size and its colours may not be changed, which is why the app also asks the platform not to invert it.

Following these rules is required for app verification.
`src/ui/google-button.tsx` carries the whole of the reasoning and names every figure.
