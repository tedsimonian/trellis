# 0030 — The crop card speaks in sentences

A crop card sorts its eight conditions into three groups and says each group as words. Problems come
first, one line each, with a cross and the reason. Then one sentence for what works. Then one
sentence for what is not answered yet. The same card serves the shortlist and the full catalogue.

Picked on [The crop card a gardener can read](https://github.com/tedsimonian/trellis/issues/553),
from a prototype of three takes.

## The names

| Condition        | On the card                     |
| ---------------- | ------------------------------- |
| `season_length`  | Time before frost               |
| `space_type`     | Outdoors, Indoors or Greenhouse |
| `starting_route` | How you start it                |
| `container_kind` | Pot or bed                      |
| `rooting_depth`  | Depth for roots                 |
| `growing_medium` | Soil                            |
| `sunlight`       | Sun                             |
| `sowing_window`  | Time to sow                     |

`space_type` says the gardener's own space rather than a phrase about it. The condition keys did not
change.

## Not asked yet is its own mark

Containers come last in setup, so pot, depth and soil are unanswered on every card the plants step
draws. The card says that once: "Pot or bed, depth for roots and soil are asked when you choose
containers."

To say it truthfully the card has to know why a condition is blank. So a condition blank because no
container exists yet is marked `not_asked_yet`, and `not_said` is left for a question that was
reached and not answered. A not said condition is only listed. The card never says "you said you
don't know", because adding a space draws the list before sun is asked.

## What this rules out

- A mark per condition in a run of labels. Nobody could tell which one was the problem.
- A tally with the rows folded behind a tap. A tap per card adds up across a catalogue.
- A list per group with every row shown. It spent three rows on the container gap on every card.

## What this does not change

Sun still narrows only where it was answered. That is `decisions/0028`.
