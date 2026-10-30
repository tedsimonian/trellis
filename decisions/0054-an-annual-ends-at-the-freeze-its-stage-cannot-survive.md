# 0054 — An annual ends at the freeze its stage cannot survive

Extends `decisions/0046`. Picked on the scenario audit, gap 3.

0046 ended only tender annuals, at the first autumn frost. A half-hardy, hardy or very hardy annual
never ended. In a Minneapolis second year a lettuce was given a frost-cover card every night through
winter at -2°F, kale and lettuce were harvested through January, and the bed was watered on
Dec 31. The season had no end and the next one had no start.

## What changes

An annual outdoors, or in an unheated greenhouse, ends on the first night whose low is at or below
the killing low of its stage's frost tolerance. Nights before the middle of the frost-free months
do not count.

| Frost tolerance | Killing low |
| --------------- | ----------- |
| `half_hardy`    | -2°C        |
| `hardy`         | -4°C        |
| `very_hardy`    | -8°C        |

The figures sit near the published extension ranges for each group and are a plan, not a
measurement. They live in `KILLING_LOW_C` in `@trellis/domain`.

The night is found as 0046 finds the frost night: the weather the phone holds and the forecast
ahead, a day with no frost answer skipped, the gardener's away nights read the same way. The plant
ends the morning after, with the same status rule: harvested if it had reached its picking stage,
failed if not.

When no night in the weather is cold enough, the plant ends the night after the last answered day,
and never before 21 days after the average first autumn frost.

A place whose coldest year, on average, never reaches the killing low ends nothing. Seville's
annual lettuce goes on through winter.

Once every annual in a space has ended, the planner raises no card for it. Perennials, bulbs and
anything indoors or under heated glass carry on as before.

## Plan this year

In late winter the Tasks screen shows "Plan this year" for each space whose annuals ended in an
earlier year and which has nothing planned for this one. It opens the same add-a-plant steps the
gardener used in setup, for that space.

It shows from ten weeks before the space's average last spring frost, which is when the first
indoor sowings open, to the average first autumn frost. Before that, the planner is silent. A
resting space is not asked.

## What this rules out

- Carrying last year's crops forward on their own. The gardener chooses again.
- A hard-freeze date in the climate cell. It would need a new column and a re-derivation of every
  stored cell. The weather the phone holds, with a fixed lag, stands in for it.
