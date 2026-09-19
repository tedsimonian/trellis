# 0005 — A derived climate cell is untrustworthy in mountain terrain

## The question

Every frost-anchored date the task engine produces is an offset from two numbers in a climate cell: the last spring frost and the first autumn frost.
Both are derived from a reanalysis archive, and neither had ever been compared with an authoritative published source.
A systematic skew would have moved every date in the product without failing anything.

Is the derivation right, and if it is wrong somewhere, how does the product tell?

## What we found

The derivation was measured against NOAA NCEI's 1991-2020 U.S. Climate Normals and the USDA 2023 Plant Hardiness Zone Map, at seven locations chosen to be unlike each other: 3 m to 2135 m of elevation, a 115 day growing season to a year-round one, five USDA zones, and marine, continental, subtropical, high-plains, mountain and desert climates.
The recordings it was measured from are tracked at `data/fixtures/climate-validation/`, one file per location.
They hold daily minimum air temperature and nothing else, so no soil temperature was ever read here.

**It is correct at every lowland location, and it fails in mountain terrain.**

Minneapolis, the recorded example garden, derives a last frost of 21 April against a published 23 April, and hardiness zone 5a against a published 5a.
Six of seven locations land inside three degrees Fahrenheit on hardiness, well inside one half-zone, and four land on the published half-zone exactly.

**The autumn date was aiming at the right thing and had no published counterpart written down for it.**
NOAA states two first-frost dates: an air freeze at 32 F and a first occurrence at 36 F, the published proxy for a ground frost under a clear still sky.
The derivation crosses at 1.5 C, between the two, then subtracts a safety margin.
Read against the air freeze it looks 5 to 18 days conservative; read against the ground frost it sits within a week at every lowland location, mean +0.6 days.
The ground frost is what kills a tomato.

**Flagstaff is not a near miss.**
The last frost is 34 days early, the first frost 17 days late against the 32 F air freeze, the season 52 days too long, and the hardiness 10.7 F warm — more than two half-zones.
The autumn error is in the unsafe direction: it would tell a gardener their tomatoes have until mid-October when the station says the end of September.

The cause is not an elevation mismatch; the grid cell sits at 2132 m against the station's 2135 m.
ERA5-Land's nights at Flagstaff are 5.12 C warmer than the station's published normal, where every location the derivation works at is inside 1 C.
A 9 km grid cell cannot reproduce nocturnal radiative decoupling in high, dry, calm terrain, which is the mechanism that makes frost in a mountain basin.
Phoenix is the same failure with the sign reversed — the grid cannot see the asphalt either — which is why it is excluded from the frost comparison rather than quietly dropped: NOAA records a freeze there in 17.5 % of years, so its published dates are an extrapolation from a handful of events.

## The decision

**The product warns the gardener and widens its safety margin where the dates are untrustworthy**, rather than saying nothing or refusing to give dates at all.
`packages/climate/src/frost-confidence.ts` is that decision in code.

**The detector is the hardiness disagreement, and it fires above one half-zone.**
A cell already carries both the official and the derived value, so the disagreement costs nothing to read.
One half-zone is the finest distinction the published map itself makes.
Every location inside it had frost dates inside tolerance; the one that missed by two was 34 days out.
Denver and Phoenix are each exactly one half-zone cold, so neither fires, which is where their measured dates put them.

**The margin is 34 days at each end.**
That is the largest single-ended error measured at the only location that fires.
It is used at both ends rather than the smaller 26 day autumn error against the 36 F ground frost, because one mountain station is no basis for claiming the two ends fail by different amounts.

Guarded, Flagstaff plants on the station's own last freeze date, expects frost eight days before the station's own first ground frost, and is promised sixteen fewer growing days than the station saw.
Every remaining error is the safe one.

**The guard runs where a cell is read, not where it is derived.**
`data/climate` keeps recording what the archive measured, so the comparison stays repeatable, and the margin is applied on the way into the engine.
The whole percentile band moves, not only the median, because a tender crop is anchored on the ninetieth percentile of the spring band.

**`hardiness_zone` takes the official value wherever one exists and keeps the derived value beside it**, rather than instead of it.
The two locations that miss by a half-zone are both cities, both in the cold direction, and both are the urban heat island the grid cannot see.

## What we refused

**Refusing to give dates in complex terrain.** A gardener with no dates plants on guesswork, which is worse than planting on dates that are deliberately early and say so.

**A different margin at each end.** The autumn error at Flagstaff is 26 days against the ground frost and the spring error 34. Splitting them would claim the two ends fail differently on the evidence of a single mountain station.

**Tuning the 1.5 C threshold to close the autumn gap.** The gap is a definition, not a bias: the raw 0 C crossing sits +1 to +6 days against the 32 F normal, mean +2.2. The threshold also does not cost a constant number of days — 4 at Minneapolis, 2 at Denver, 7 at Atlanta, 9 at Boston, 12 at Portland — because a fixed offset buys more days where autumn cools slowly. Moving it by a degree does not move every location alike.

**Treating the moving window as a source of doubt.** The derivation reads the last thirty complete years rather than a fixed 1991-2020. Deriving both ways shifts any lowland location by at most four days, in the direction a warming record predicts.

**Claiming the soil gate is validated.** No published source states a soil-temperature normal at the reference depth, so there is nothing to check it against. It remains unvalidated.

## What this leaves open

A coordinate with no official hardiness figure carries only one value, so nothing can disagree and nothing fires.
A mountain garden outside the published maps therefore gets no warning.
That is a known limit of the proxy, not a judgement that the place is fine.
