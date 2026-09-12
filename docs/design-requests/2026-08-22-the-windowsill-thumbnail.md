# The windowsill thumbnail, drawn three ways in the design project and once more outside it

**A record of what was asked on 22 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 22 August 2026, bringing the copies of the `th-sill` thumbnail into line.
The per-element digests, the base checksums and the staged files are in `data/trellis-ds-sill-tones/report.md` on the firstmate box.

## What was wrong

Three cards define their own copy of the windowsill thumbnail: `garden-plot.html`, `garden-scale.html` and `screens-at-every-width.html`.
The symbol's geometry is identical across all three, and so is the plant on the right, which is `g-rosette-growing` at x=29.
Two things were not.

The two garden cards painted the four surfaces with raw hex values rather than with the palette colours the token document publishes for them.
`screens-at-every-width.html` already painted all four from the palette, and stood `g-rosette-growing` on the left where the other two stand `g-herb-growing`.

The four surfaces are the ground behind the picture, the glass, the glazing bar across it, and the stone shelf.
Each raw value was near a published colour without being it: `#EDE7DA` for `bg.sunken`, `#D8E6F0` for `earth.glass`, `#BFCEDA` for `earth.glazingBar`, and `#C9BCA4` for `earth.stone`.
So the same drawing came out in four slightly different shades depending on which card it was read on.

The ground was the one that showed.
Every box a thumbnail sits in is already filled with `bg.sunken`, and the symbol's ground rect covers the whole viewBox, so a fixed `#EDE7DA` painted a light patch over a `#110e07` box in the dark theme.

## What changed

All three copies now carry the four named colours and `g-herb-growing` on the left.
Every replacement byte was lifted from a card that already writes it correctly rather than retyped: the four colour declarations from `screens-at-every-width.html`, and the herb from `garden-scale.html`.
The viewBox, every rect and path coordinate, the stroke width and both `<use>` geometries are untouched, and the three symbols are now byte-identical.

`screens-at-every-width.html` gained one thing outside the symbol.
It defines no `g-herb-growing`, so the left-plant swap alone would have drawn nothing.
The glyph came across with it, lifted from `garden-scale.html`, in the single-line form that card's own defs block uses and in the same position after `g-rosette-growing`.

The picture does change colour, which is the point.
The thumbnail carries no `.scene` class, so the dark theme does not dim it: the three earth tones are the same in both themes and only `bg.sunken` flips, from `#EDE4D6` to `#110e07`.
That is the behaviour `screens-at-every-width.html` already had, so the three now agree.

## Two findings that were not touched

**The fourth copy could not be reached.**
The task names a fourth copy in the prototype's `Trellis App.dc.html`.
That file is in neither design project and no copy survives on this box, so it was left alone rather than guessed at.
It is the one part of the target still outstanding.

**Three more thumbnails carry raw hex, and none of them has a correct copy to read.**
`garden-scale.html` also defines `th-green`, `th-ground` and `th-tray`, and each holds values the palette does not publish.
`th-tray` uses `#EDE7DA` for its ground, which is the same wrong value `th-sill` had, so a gardener reading that card still sees one thumbnail's ground disagree with the box behind it.
No card draws any of those three correctly, so there is nothing to lift and the right colour is a decision for the system rather than an edit here.

Nothing else on these cards had drifted.
`th-bed` and `th-pots` are already drawn from the palette on all three cards, and the full-size greenhouse scene on `garden-plot.html` already draws its glass and its glazing bar from it.
So `th-sill` was the only thumbnail on the two garden cards writing raw hex where a published colour for it exists, which is what made `screens-at-every-width.html` the right card to read the correct form off.

## Nothing in the app changed, and nothing needed to

The app carried no hand-drawn thumbnail symbols.
It drew every thumbnail through the same drawing the full-size plot used, and that drawing read every colour off `@trellis/design-tokens` with no hex literal in it.
The box behind a thumbnail was already `bg.sunken`.
So the app was already drawing what the cards are now corrected to.

**The app draws no thumbnail at all from 3 September 2026**, when the captain's playtest took the drawing off the Garden tab: an index row is words alone and the space switcher became a row of pills, which the overview of 11 September 2026 then replaced outright.
So the three corrected cards keep a symbol the app no longer has a counterpart for, which is one row of the `Design system catch-up` list in `docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md`.
Nothing above is withdrawn by that: the three copies of `th-sill` still had to agree with each other and with the palette, and they still do.
