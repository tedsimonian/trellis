# 0032 — A kind is a planter or a bed

On screen the two container kinds are a **planter** and a **bed**. `container` and `plot` stay the
enum values and `Container` stays the row. Only the words a gardener reads move.

Picked on [Say what a kind is, in a gardener's words](https://github.com/tedsimonian/trellis/issues/572),
part of [Say what you are growing in](https://github.com/tedsimonian/trellis/issues/570).

## The words

| Where                                  | `container`                        | `plot`                        |
| -------------------------------------- | ---------------------------------- | ----------------------------- |
| Counted, and in a label                | planter, planters                  | bed, beds                     |
| In a sentence (`CONTAINER_KIND_NAMES`) | a planter                          | a bed                         |
| The choice on the containers step      | Planters, like pots, tubs or trays | Beds, in the ground or raised |
| The crop card condition                | Planter or bed                     | Planter or bed                |
| A space holding both                   | Planters and beds                  | Planters and beds             |

Where a phrase means either kind, or the kind is not answered yet, it still says container. A kind
nobody chose is not a planter.

## Why not pot

Pot is the plainer word, but a container is about to gain a type, and pot is one of the types. A
tub would then be a pot whose type is tub, which is the two-meanings problem this change exists to
end. Planter covers a pot, a tub, a tray and a grow bag without being any one of them.

## Why bed, although bed already means a space

Bed is the word a gardener uses for ground they dig, raised or not. The same screens also call a
whole space "this bed". That was already true, and a space of beds is the common case, so the two
agree far more often than they clash. A space of planters called "this bed" was odd before this
change and is no worse after it. Renaming the space is its own change.

## It fits the name ceiling

`decisions/0021` puts the depth in a container's label and measured the longest at twenty-two
characters, `three 15 cm containers`. The longest label now is `three 15 cm planters`, twenty
characters, eight under `NAME_MAX_CHARS`. The inch figures are no longer than the centimetre ones,
and bed is shorter than planter.

## What this rules out

Rewriting a stored label. A label is a name, not a derivation (`decisions/0021`), so a container
written before this change keeps `one 15 cm container`, and a new one beside it reads
`one 15 cm planter`. Nothing checks a label, and a rename is the gardener's to make.
