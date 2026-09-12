# What the Back beds hold: three places in the system say three different things

**A record of what was asked on 15 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 15 August 2026, bringing the visual harness's fixture garden into line with `garden-plot.html`.

## 1. The card's scene and the card's own header disagree about the containers

`garden-plot.html` draws the Back beds space twice, once on the phone specimen and once in the outdoors panel, and both drawings are the same scene: two raised beds across the top, two terracotta pots below them, and a caption block reading `Bed one`, `Bed two`, `Porch step`.
The job on the card is `Move the tomato seedlings under cover`, its body is `The two pots on the porch step`, its chip row ends `Tomato 2`, and the two pots are the containers wearing the cold ring.
So the scene is unambiguous: that space holds three containers.

The same card's app bar reads `Outdoors · two raised beds · south · 6 h sun`.
The same card's carousel lists `Porch step` as a space of its own, beside Back beds and Kitchen sill, with `2 pots` under it.
`garden-scale.html`'s index says `Back beds`, `2 beds`.

Three readings, and the app can only draw one.

The harness fixture now holds what the scene draws, on the captain's instruction of 15 August 2026: a third container of two pots, captioned `Porch step`, holding two cherry tomato seedlings.
`apps/app/src/garden/harness-garden.ts` says so where it is made.

**What the system needs to settle.** Whether the porch step's pots stand inside the Back beds space or beside it as their own space.
If they stand inside it, the app bar line and the index row are both stale and the carousel lists the same containers twice.
If they stand beside it, the scene is drawing a neighbouring space's containers, which is a rule the system does not state anywhere else and which the app has no way to express.

## 2. The prototype writes the space's meta line without the containers

`Trellis App.dc.html` heads the same screen `Outdoors · south · 6 h sun`.
`garden-plot.html` heads it `Outdoors · two raised beds · south · 6 h sun`.

The app follows the card, which `apps/app/src/garden/copy.ts` says where it is written, so it draws `Outdoors · 4 containers · south · 7 hours of sun`.
That is long enough to wrap onto a second line at the one width the system draws, which pushes the plot box and everything under it about 30dp lower than the prototype's.

That offset is the whole of what the `garden-space` pair now measures.
It moves the plot, the captions, the card and the chips together, so no region of the picture below the app bar lands where the prototype puts it, and neither score can separate a real difference from the shift.

**Settled on 20 August 2026, and the app has moved.** The container count does not belong on that line.
Where a card's words and its own drawing disagree, the drawing is the claim about what the screen looks like, so the app drew the prototype's three facts and dropped the count into the screen body, over the block that names every container.
No design file changed for it.
`apps/app/src/garden/copy.ts` carries the reasoning where the line is written.
Section 1 above is still open, because which containers the Back beds hold is a different question from how many of them the bar states.

## 3. What the beds hold: settled on 18 August 2026, except for the carrots

The card's Back beds hold `Lettuce 2` in bed one and `Radish sown` in bed two, five plants in all by its carousel's own count.

This was recorded on 15 August as two different gardens, on the ground that the repository curates neither lettuce nor carrot.
That was wrong when it was written: both records were added on 12 August 2026 with the rest of the catalogue, and `apps/app/src/generated/crop-catalogue.ts` has carried them since.
The fixture now plants two lettuce seedlings in bed one and one sown radish in bed two, so on 18 August 2026 the app drew the card's own scene and its chip row read `Lettuce 2` and `Radish sown`.
See `docs/visual-comparison-garden-2026-08-18.md`.
The fixture is unchanged and both of those labels are unchanged; what draws them is a plain list of plants rather than a chip row under a scene, since the captain's playtest of 3 September 2026 took the drawing off the Garden tab.
`docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md` is what the tab draws now, and it lists every card of that garden the app no longer follows.

**What the system still needs to settle.** The index card names the same space `lettuce, radish, carrots`, and the space card's own scene draws no carrot in either bed.
The fixture follows the scene, because the scene is what the space screen is judged against.
One of the two lists is wrong and only the system can say which.
