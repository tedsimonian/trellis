# 0057 — The containers step is a row per container

This changes `decisions/0034`. The step no longer shows a card per plant above the containers. It
shows one row per container, and every question about a container sits in a sheet behind a tap.

## The row

The first line says the count and the kind, then the planter size where there is one: "2 planters ·
Medium". The second line says the soil depth, then each plant with the number it will hold in that
container: "6 in deep · Radish 21, Basil 1". The numbers are the same function the stored planting
reads, so the row and the stored garden cannot disagree.

## The sheet

A tap opens a sheet with planters or a bed, size, how many, soil depth, most like and name. A bed
swaps the size for length and width, and adds "Soil in it already?". The fields, the defaults and
the stored values are the ones the card and its Edit had.

## One size scale

A planter is Small, Medium or Large wherever the app asks for it or names one. The sheet shows the
inches or centimetres across as a note under the choice. "What you need to get" names the smallest
planter that holds a crop's volume floor at its setup depth, "Small planter or bigger", where it
used to say gallons or litres.

## What this does not change

The recommendation still arrives first and filled in. Finishing still needs only a kind for every
group (`decisions/0033`). A crop in two containers is still two plantings (`decisions/0034`).
