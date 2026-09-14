# The bundled faces

Two, and only one of them is this design system's.

`src/bundled-fonts.tsx` registers both, behind one gate, because React Native substitutes a family it cannot find rather than failing.

## Source Serif 4 Semibold, the display face

The design system sets everything that narrates in it, and everything that asks for an action in the platform sans, which is already on the phone.
`src/theme.tsx` is what asks for it, off the family each step of the type scale declares.

### Where it came from

|         |                                                                                                                                                                               |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Family  | Source Serif 4, the Text optical size, Semibold                                                                                                                               |
| Version | 4.005, released 2023-01-21                                                                                                                                                    |
| Source  | [adobe-fonts/source-serif release 4.005R](https://github.com/adobe-fonts/source-serif/releases/tag/4.005R), `source-serif-4.005_Desktop.zip`, `TTF/SourceSerif4-Semibold.ttf` |
| SHA-256 | `36db62940cb5728b12b1802476dc7fcf4c6c519a7bdd476ba23a4e555fc4655f`                                                                                                            |
| Licence | SIL Open Font Licence 1.1, quoted verbatim in `SourceSerif4-LICENSE.md`                                                                                                       |

Downloaded from the release rather than from Google Fonts, which publishes this family as a variable font.
A variable font would have to be instanced to weight 600 before React Native could use it, and instancing it here would make the file something this project modified rather than something it quotes.

### Why this cut and not another

Every display step in the scale asks for weight 600, so the semi-bold cut is bundled and the renderer is never asked to thicken a regular.
Synthesised weight is what makes a serif look like a different typeface on Android.

Adobe ships five optical sizes: Caption, SmText, the unqualified Text cut, Subhead and Display.
The design system names the face `SourceSerif4-SemiBold` with no optical qualifier, in `tokens.type.fontFamily.display` in `packages/design-tokens/src/index.ts`, and the display steps run from 20 to 32 dp, which is the Text cut's range.
One file covers all three steps.

The registered name is the token's spelling, `SourceSerif4-SemiBold`, which is what a style asks for on both platforms.
The file keeps Adobe's own spelling, `Semibold`, because it is quoted rather than authored.
`expo-font` registers a face under the name it is given, so the two never have to match.

### The licence, and what it asks for

The Open Font Licence lets this file be bundled inside an application and asks for two things in return: the copyright notice and the licence travel with it, and the Reserved Font Name `Source` is not used for a modified version.
Nothing here modifies the font.

`SourceSerif4-LICENSE.md` is that notice, byte for byte out of the release, and `.prettierignore` keeps it that way.
It is committed beside the font rather than left in a download, and `docs/licensing.md` records it with the project's other outside terms.

The notice also reaches a reader inside the installed app, in the file itself.
Clause 2 of the licence accepts delivery "in the appropriate machine-readable metadata fields within text or binary files as long as those fields can be easily viewed by the user", and this release carries the copyright line at name 0, the licence at name 13 and its address at name 14.
`bundled-fonts.tsx` registers the file byte for byte, so a face swapped for a newer cut brings its own notice with it and nothing about it is written down twice.
There was a notices screen that stated it as well, from 19 August 2026 until 3 September 2026; `docs/licensing.md` records why it went and what each obligation rests on now.

## Google Sans Medium, on Google's own button

Not this design system's face at all, and used on exactly one control.

Google names Google Sans Medium 14 / 20 for the Sign in with Google button, and following its branding rules is required for app verification.
The family went to the Open Font Licence this year, which it had not when that screen was first drawn, so the face Google names is now the face that is drawn rather than one approximated with Roboto.
`src/ui/google-button.tsx` is the only thing that asks for it.

### Where it came from

|         |                                                                               |
| ------- | ----------------------------------------------------------------------------- |
| Family  | Google Sans, Medium, the unqualified optical size                             |
| Version | 13.002                                                                        |
| Source  | Google Fonts, the Google Sans family download, `static/GoogleSans-Medium.ttf` |
| SHA-256 | `b12e6ff46a55a968f0169e384c02c23ba91c418e1ea1b07676ad383755c2b130`            |
| Licence | SIL Open Font Licence 1.1, quoted verbatim in `GoogleSans-OFL.txt`            |

Google publishes Google Sans as a variable font on three axes and ships a set of static cuts beside it, in its own words, for the readers that cannot use a variable one.
React Native is one of those, so the static Medium is taken as published rather than instanced here.
Taking the unqualified cut rather than the `17pt` one follows the same rule the serif does: the design system and Google's own rule both name the family with no optical qualifier.

The file is 2.0 MB, which is most of what this app's binary carries in assets, because Google publishes one file covering every script it supports and offers no smaller cut.
Subsetting it here would make it a file this project modified rather than one it quotes.

### The licence, and what it asks for

The same Open Font Licence the serif ships under, and it asks for the same two things.

`GoogleSans-OFL.txt` is Google's own licence file, byte for byte, and it carries no copyright line of its own: the notice is in the font, and it reads
`Copyright 2025 The Google Sans Project Authors (github.com/googlefonts/googlesans)`.

The Reserved Font Name is `Google Sans`, and nothing here modifies the font.

**The branding rules are separate from the licence and are the stricter of the two.**
The licence would let this face be used anywhere; Google's guidelines do not.
It is drawn on the one control they govern and nowhere else in the product.
