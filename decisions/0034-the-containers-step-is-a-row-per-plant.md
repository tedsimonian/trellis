# 0034 — The containers step is a row per plant

The containers step reads plant first. Each plant is a card with its total, "Basil · 8 plants", and
one line for each place it grows. The containers are a short list below it, each one plain sentence.
[The containers screen, with several plants and several
containers](https://github.com/tedsimonian/trellis/issues/574) picked this shape, and
[The containers step becomes a row per plant](https://github.com/tedsimonian/trellis/issues/582)
built it.

## The two counts

A plant count is plants. It is never asked: it is what setup will store as the planting's quantity,
worked out the same way. The screen and the stored garden cannot disagree, because both read one
function.

An object count is how many pots or beds. It is asked, and it lives in the container's sentence,
"Six pots, about 20 cm deep, terracotta." Neither count is called a quantity on screen, and the two
never sit in one card.

## A container sentence

A sentence says the count and the type, or the kind where no type is said, then only what has been
said: a depth, then a material. A container with only a kind and a type says only that: "One raised
bed." Depth, material, the object count and every other question sit behind one tap on the
container's card.

## A split

A crop in two containers is two plantings, and it reads as two lines under one plant. The screen
renders one when the plan holds one. Nothing here lets a gardener make one; setup still recommends
one container for each depth group.

## What this does not change

The recommendation still arrives first and filled in. Finishing still needs only a kind for every
group (`decisions/0033`).
