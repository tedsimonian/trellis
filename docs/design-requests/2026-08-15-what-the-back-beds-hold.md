# What the Back beds hold: three places in the system say three different things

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

The harness fixture now draws what the scene draws, on the captain's instruction of 15 August 2026: a third container of two pots, captioned `Porch step`, holding two cherry tomato seedlings.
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

**What the system needs to settle.** Whether the container count belongs on that line at all.
It is the only line on the screen that is decided twice, and it is the one that decides where every other row sits.

## 3. What the beds hold is still two different gardens

Out of scope for the change that raised this, and recorded so it is not found twice.

The card's Back beds hold `Lettuce 2` in bed one and `Radish sown` in bed two, five plants in all by its carousel's own count.
The repository curates neither lettuce nor carrot, so the fixture plants radish and cherry tomato instead, eight and three, and its carousel would count thirteen.
The index card names the same space `lettuce, radish, carrots`, which is a third list again.

Bringing those into line is a fixture change of the same kind as the pots and is worth making once the system has settled item 1, because whichever way that lands moves which container each planting sits in.
