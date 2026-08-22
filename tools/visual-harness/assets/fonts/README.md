# The pinned face

One file, and it never reaches a phone.

`src/pinned-face.ts` serves it over loopback to both sides of the comparison, so that the app and the prototype are drawn in one face rather than each resolving a family name against whatever the capture machine has installed.
That module says why the pin exists and what it measured; this file says where the file came from.

Nothing in `apps/app` reads it, nothing is bundled with it, and no build output carries it.
The phone's own faces are in `apps/app/assets/fonts` and are a separate matter.

## Roboto, the variable cut

|         |                                                                                                                                    |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Family  | Roboto, the variable font on the `wdth` and `wght` axes                                                                            |
| Version | 3.015                                                                                                                              |
| Source  | [google/fonts, `ofl/roboto`](https://github.com/google/fonts/tree/main/ofl/roboto), `Roboto[wdth,wght].ttf`, downloaded 2026-08-14 |
| SHA-256 | `d7598e12c5dbef095ff8272cfc55da0250bd07fbdecbac8a530b9b277872a134`                                                                 |
| Axes    | `wght` 100 to 900, default 400. `wdth` 75 to 100, default 100.                                                                     |
| Licence | SIL Open Font Licence 1.1, quoted verbatim in `Roboto-OFL.txt`                                                                     |

The file keeps Google's own name, brackets and all, because it is quoted rather than authored.

### Why this face

Roboto is what both sides already resolve to on a real Android handset.
The app's text steps declare no family and take the platform sans, which on Android is Roboto, and the design system's own text stack names Roboto before it reaches the generic.
So pinning Roboto makes the two pictures agree on the face the product actually draws, rather than on a third face chosen for a capture tool's convenience.

### Why the variable cut and not the static family

The text steps of the type scale ask for weights 400, 600 and 700, and Roboto publishes no static semi-bold.
Given a static set, Chrome would answer 600 with the 700 cut, which is neither what the token document asks for nor what a handset draws: Android 12 and later carry this same variable file and render a true 600.
One file also means one fetch and one checksum.

### The licence, and what it asks for

The same Open Font Licence the app's two bundled faces ship under, and it asks for the same two things.

The copyright notice travels with the font.
`Roboto-OFL.txt` is Google's own licence file, byte for byte, and it carries the notice at the top: `Copyright 2011 The Roboto Project Authors (https://github.com/googlefonts/roboto-classic)`.

The Reserved Font Name is `Roboto`, and nothing here modifies the file.
The harness declares it in a browser under a family name of its own, `Trellis Harness Sans`, which is a name the stylesheet gives it at capture time rather than a change to the font.

`docs/licensing.md` records it with the project's other outside terms.
It is not a release gate, because nothing about it ships: this file exists so that two pictures taken on this machine can be compared.
