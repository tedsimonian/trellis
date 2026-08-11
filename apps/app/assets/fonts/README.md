# The bundled display face

`SourceSerif4-Semibold.ttf` is the one typeface this app carries.
The design system sets everything that narrates in it, and everything that asks for an action in the platform sans, which is already on the phone.
`src/display-font.tsx` registers it and `src/theme.tsx` is what asks for it.

## Where it came from

|         |                                                                                                                                                                               |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Family  | Source Serif 4, the Text optical size, Semibold                                                                                                                               |
| Version | 4.005, released 2023-01-21                                                                                                                                                    |
| Source  | [adobe-fonts/source-serif release 4.005R](https://github.com/adobe-fonts/source-serif/releases/tag/4.005R), `source-serif-4.005_Desktop.zip`, `TTF/SourceSerif4-Semibold.ttf` |
| SHA-256 | `36db62940cb5728b12b1802476dc7fcf4c6c519a7bdd476ba23a4e555fc4655f`                                                                                                            |
| Licence | SIL Open Font Licence 1.1, quoted verbatim in `LICENSE.md`                                                                                                                    |

Downloaded from the release rather than from Google Fonts, which publishes this family as a variable font.
A variable font would have to be instanced to weight 600 before React Native could use it, and instancing it here would make the file something this project modified rather than something it quotes.

## Why this cut and not another

Every display step in the scale asks for weight 600, so the semi-bold cut is bundled and the renderer is never asked to thicken a regular.
Synthesised weight is what makes a serif look like a different typeface on Android.

Adobe ships five optical sizes: Caption, SmText, the unqualified Text cut, Subhead and Display.
The token document names the face `SourceSerif4-SemiBold` with no optical qualifier, and the display steps run from 20 to 32 dp, which is the Text cut's range.
One file covers all three steps.

The registered name is the token's spelling, `SourceSerif4-SemiBold`, which is what a style asks for on both platforms.
The file keeps Adobe's own spelling, `Semibold`, because it is quoted rather than authored.
`expo-font` registers a face under the name it is given, so the two never have to match.

## The licence, and what it asks for

The Open Font Licence lets this file be bundled inside an application and asks for two things in return: the copyright notice and the licence travel with it, and the Reserved Font Name `Source` is not used for a modified version.
Nothing here modifies the font.

`LICENSE.md` is that notice, byte for byte out of the release, and `.prettierignore` keeps it that way.
It is committed beside the font rather than left in a download, and `docs/licensing.md` records it with the project's other outside terms.

The app has no screen that lists third-party notices, so the notice reaches a reader through this repository alone.
That is enough while Trellis is one gardener's own build, and `docs/licensing.md` names it as one of the things a public release has to settle first.
