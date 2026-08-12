# Validating the derived frost dates and hardiness zone

Every frost-anchored date the task engine produces is an offset from two numbers in a climate cell: the last spring frost and the first autumn frost.
Until now those numbers had never been compared with an authoritative published source, and the tests pinned the derivation against itself, so a systematic skew would have moved every date in the product without failing anything.

This is that comparison.
Measured 2026-08-09.
It is reproduced offline by `packages/climate/src/validation.test.ts` against the committed recordings in `data/fixtures/climate-validation/`.
What the product does about the one location it fails at is "The terrain guard", below.

**Result: the derivation is correct at every lowland location tested, and it fails in mountain terrain.**
Minneapolis, the location the product's own example garden sits in, derives a p50 last frost of 21 April against a published 23 April, and hardiness zone 5a against a published 5a.

## The sources

| Figure                                                         | Source                                                                                     | Product                                                                                                                                               | Retrieved  |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| Last spring freeze, first autumn freeze, growing season length | NOAA NCEI U.S. Climate Normals                                                             | 1991-2020 Annual/Seasonal normals, per-station access files at `https://www.ncei.noaa.gov/data/normals-annualseasonal/1991-2020/access/<station>.csv` | 2026-08-09 |
| Mean annual extreme minimum temperature, hardiness zone        | USDA Plant Hardiness Zone Map 2023, prepared by the PRISM Group at Oregon State University | CONUS 30 arc-second grid, `https://prism.oregonstate.edu/phzm/data/2023/phzm_us_grid_2023.zip`, sampled at the station coordinate                     | 2026-08-09 |
| Hardiness cross-check                                          | The same 2023 release                                                                      | ZIP code listing, `https://prism.oregonstate.edu/phzm/data/2023/phzm_us_zipcode_2023.csv`                                                             | 2026-08-09 |
| Derived values                                                 | Open-Meteo ERA5-Land reanalysis archive                                                    | Daily `temperature_2m_min`, 1991-01-01 to 2020-12-31, at the station coordinate                                                                       | 2026-08-09 |

The NOAA fields are `ANN-TMIN-PRBLST-T32FP50`, `ANN-TMIN-PRBFST-T32FP50`, `ANN-TMIN-PRBFST-T36FP50` and `ANN-TMIN-PRBGSL-T32FP50`: the 50 % probability dates of the last spring and first autumn daily minimum at or below 32 F, the first autumn occurrence at or below 36 F, and the 50 % probability growing season length.
The zone read off the PHZM grid agreed with the same release's ZIP code listing at every station where the airport ZIP appears in it, which is how the grid reader was checked.

Two conventions differ between the sources and both matter.

NOAA's probability levels run in opposite directions for the two seasons.
For the first autumn freeze, P10 is the early tail and P90 the late one.
For the last spring freeze it is reversed: P10 is the **late** tail and P90 the early one, because the level states the probability that a freeze still occurs on or after that date.
A Trellis band always runs early to late, so `last_spring_frost.p10_day_of_year` is the counterpart of NOAA's LST **P90**, not its P10.

The two also cover different windows.
NOAA's normal is 1991-2020; the derivation's window is the last thirty complete years, currently 1995-2024.
This comparison uses 1991-2020 on both sides so that the only difference left is method.
The window choice is worth at most four days at any lowland location tested, and the sensitivity is tabulated below.

## The locations

Seven, chosen to be unlike each other rather than convenient: 3 m to 2135 m of elevation, a 115 day growing season to a year-round one, five USDA zones, and a marine, a continental, a subtropical, a high-plains, a mountain and a desert climate.
Minneapolis is included because it is the recorded example.

## Frost dates

Derived at the NOAA station coordinate over 1991-2020, against the published 1991-2020 normal.
"Raw crossing" is the first autumn day at or below 0 C with no safety margin, which is the like-for-like counterpart of NOAA's 32 F date.
"Shipped" is what the derivation actually writes: a 1.5 C crossing with a seven day safety margin subtracted.

| Location            | Climate             | Last frost | NOAA     | Δ       | Raw autumn crossing | NOAA     | Δ       | Shipped autumn | Δ   | Season | NOAA |
| ------------------- | ------------------- | ---------- | -------- | ------- | ------------------- | -------- | ------- | -------------- | --- | ------ | ---- |
| Minneapolis MSP, MN | cold continental    | 21 Apr     | 23 Apr   | **-2**  | 24 Oct              | 18 Oct   | **+6**  | 13 Oct         | -5  | 175    | 176  |
| Denver DIA, CO      | high plains, 1650 m | 01 May     | 05 May   | **-4**  | 10 Oct              | 09 Oct   | **+1**  | 01 Oct         | -8  | 153    | 156  |
| Atlanta ATL, GA     | humid subtropical   | 16 Mar     | 15 Mar   | **+1**  | 19 Nov              | 20 Nov   | **-1**  | 05 Nov         | -15 | 234    | 252  |
| Boston BOS, MA      | coastal north-east  | 07 Apr     | 04 Apr   | **+3**  | 13 Nov              | 09 Nov   | **+4**  | 28 Oct         | -12 | 204    | 218  |
| Portland PDX, OR    | marine west coast   | 18 Mar     | 13 Mar   | **+5**  | 20 Nov              | 19 Nov   | **+1**  | 01 Nov         | -18 | 228    | 247  |
| Flagstaff FLG, AZ   | mountain, 2135 m    | 01 May     | 04 Jun   | **-34** | 27 Oct              | 28 Sep   | **+29** | 15 Oct         | +17 | 167    | 115  |
| Phoenix PHX, AZ     | hot desert          | 31 Jan     | (05 Jan) | n/a     | 15 Dec              | (03 Jan) | n/a     | 29 Nov         | n/a | 302    | 365  |

The shipped autumn column reads as consistently early against the 32 F date, and that is the wrong anchor for it.
NOAA publishes a second first-frost date, at 36 F, which is what a 1.5 C crossing is actually aiming at.
"Where the autumn date actually lands", below, is that comparison.

Phoenix is excluded from the frost comparison, not quietly dropped from it.
NOAA's own `ANN-TMIN-PRBOCC-LSTH032` records that a freeze occurs there in 17.5 % of years, so the published freeze dates are an extrapolation from a handful of events rather than a summary of what happens, and the first-autumn normal falls in January of the following year, which no day-of-year scale can hold alongside an October date.
Its hardiness figure is still comparable and is included below.

## Hardiness

Derived mean annual extreme minimum against the USDA 2023 grid value at the same coordinate.

| Location            | Derived | USDA 2023 | Δ         | Derived zone | USDA 2023 zone |
| ------------------- | ------- | --------- | --------- | ------------ | -------------- |
| Minneapolis MSP, MN | -19.8 F | -17.0 F   | -2.8      | 5a           | **5a**         |
| Denver DIA, CO      | -10.8 F | -9.2 F    | -1.7      | 5b           | 6a             |
| Atlanta ATL, GA     | 17.4 F  | 15.6 F    | +1.9      | 8b           | **8b**         |
| Boston BOS, MA      | 1.0 F   | 2.1 F     | -1.0      | 7a           | **7a**         |
| Portland PDX, OR    | 20.7 F  | 20.8 F    | -0.1      | 9a           | **9a**         |
| Phoenix PHX, AZ     | 29.3 F  | 31.0 F    | -1.7      | 9b           | 10a            |
| Flagstaff FLG, AZ   | 3.0 F   | -7.7 F    | **+10.7** | 7a           | 6a             |

Six of seven land inside three degrees Fahrenheit, which is well inside one half-zone, and four of them land on the published half-zone exactly.
The two that miss by a half-zone are both cities, both in the cold direction, and both are the urban heat island the 9 km grid cannot see.
This is the documented reason `hardiness_zone` takes the official value wherever one exists and keeps the derived value beside it rather than instead of it.

## The tolerance, and why

A station thermometer and a reanalysis grid point are not the same measurement, so some disagreement is correct and expected.
Deciding what size of gap is a defect needs a yardstick that is not arbitrary.

**The yardstick is how much the quantity moves on its own.**
At Minneapolis the last frost falls anywhere in the 29 day band between its 10th and 90th percentile, so one standard deviation of the annual date is around eleven days.
A grid-versus-station gap well inside that cannot be called an error, because the gardener's own last frost varies by more than the disagreement does.

**Last spring frost: ±7 days.**
Roughly two thirds of one standard deviation of the interannual spread at the coldest location tested.
It is also the granularity every extension service states sowing guidance at, and the same size as the safety margin the derivation already applies deliberately in autumn.

**Hardiness: ±5 F.**
One USDA half-zone, which is the finest distinction the published map itself makes.
Claiming agreement to better than the map's own quantum would be claiming precision the comparison cannot support.

**First autumn frost: inside the window the published figures themselves span.**
"The first frost" has two published definitions and the derivation deliberately sits between them, so a single number is the wrong thing to compare against.
NOAA states both: `ANN-TMIN-PRBFST-T32FP50` is the first air freeze at two metres, and `ANN-TMIN-PRBFST-T36FP50` is the first occurrence at 2.2 C, which is the published proxy for a frost on the ground under a clear still sky.
The derivation crosses at 1.5 C, between the two, and then subtracts a safety margin.

The late end of the window is hard: the derived date must never fall later than the air freeze, and the derived growing season must never be longer than the published one, because both would promise a gardener growing days the station never saw.
The early end carries the same ±7 days as spring, and it is what stops the safety margin quietly growing until the product throws away a month of season.

Against that: **six of seven locations agree, and Flagstaff fails every check.**

## Where the autumn date actually lands

This is the part that changes what the derivation's own comments used to say about itself.

| Location            | Shipped autumn | NOAA 36 F, ground frost | Δ       | NOAA 32 F, air freeze | Δ   |
| ------------------- | -------------- | ----------------------- | ------- | --------------------- | --- |
| Minneapolis MSP, MN | 13 Oct         | 06 Oct                  | **+7**  | 18 Oct                | -5  |
| Denver DIA, CO      | 01 Oct         | 01 Oct                  | **0**   | 09 Oct                | -8  |
| Atlanta ATL, GA     | 05 Nov         | 07 Nov                  | **-2**  | 20 Nov                | -15 |
| Boston BOS, MA      | 28 Oct         | 29 Oct                  | **-1**  | 09 Nov                | -12 |
| Portland PDX, OR    | 01 Nov         | 02 Nov                  | **-1**  | 19 Nov                | -18 |
| Flagstaff FLG, AZ   | 15 Oct         | 19 Sep                  | **+26** | 28 Sep                | +17 |

**The shipped autumn date is the published ground-frost date.**
It sits within a week of NOAA's own 36 F first-occurrence normal at every lowland location, mean +0.6 days, and it is the ground frost that kills a tomato rather than the air freeze at the top of a Stevenson screen.
Read against the 32 F air freeze it looks 5 to 18 days conservative; read against the definition it is actually targeting it is nearly unbiased.
The derivation was aiming at the right thing and simply had no published counterpart written down for it.

Two things about the underlying series are worth recording alongside that.

The raw 0 C crossing needs almost no correction against the 32 F normal: across the five lowland locations it sits +1 to +6 days, mean +2.2.
The figures the threshold was originally calibrated against, in the sourcing report's section 4.2, put that bias at +2 to +14 days with Minneapolis at +14, resting on a Minneapolis first-freeze figure of 10 October.
The published 1991-2020 NCEI normal for that station is 18 October, and the measured bias there is +6.
So the 1.5 C threshold is a definition of frost rather than a correction of a bias, which is what the constant's comment now says.

The threshold's cost in days is not constant, which is worth knowing before anyone tunes it.
It moves the crossing 4 days earlier at Minneapolis, 2 at Denver, 7 at Atlanta, 9 at Boston and 12 at Portland, because a fixed temperature offset buys more days where the autumn cools slowly.
Changing it by a degree does not change every location by the same amount.

## Where the derivation fails: complex terrain

Flagstaff is not a near miss.
The derived last frost is 34 days early, the derived first frost is 17 days late, and the derived season is 52 days longer than the published one.
The derived hardiness is 10.7 F warm, more than two half-zones.
The autumn error is in the unsafe direction: it would tell a Flagstaff gardener their tomatoes have until the middle of October when the station says the end of September.

The cause is measurable and it is not an elevation mismatch: the ERA5-Land cell sits at 2132 m against the station's 2135 m.

**ERA5-Land's mean daily minimum against the station's published annual minimum normal, 1991-2020:**

| Location            | ERA5-Land | NOAA `ANN-TMIN-NORMAL` | Δ         |
| ------------------- | --------- | ---------------------- | --------- |
| Boston BOS, MA      | 6.96 C    | 6.94 C                 | +0.01     |
| Minneapolis MSP, MN | 3.75 C    | 3.56 C                 | +0.19     |
| Atlanta ATL, GA     | 11.85 C   | 12.28 C                | -0.43     |
| Portland PDX, OR    | 7.37 C    | 7.89 C                 | -0.52     |
| Denver DIA, CO      | 3.66 C    | 2.89 C                 | +0.77     |
| Phoenix PHX, AZ     | 15.50 C   | 17.83 C                | -2.34     |
| Flagstaff FLG, AZ   | 5.06 C    | -0.06 C                | **+5.12** |

The reanalysis nights at Flagstaff are five degrees too warm, and everywhere the derivation works they are within one.
A 9 km grid cell cannot reproduce nocturnal radiative decoupling in high, dry, calm terrain, which is exactly the mechanism that produces frost in a mountain basin.
Phoenix's -2.34 C is the same failure with the sign reversed: the grid cannot see the asphalt either, so it freezes in 19 of 30 springs where the station freezes in fewer than one year in five.

**The practical consequence.** A derived climate cell is trustworthy where the terrain is simple and untrustworthy where it is not, and the product has no way to tell the two apart at derivation time.
The disagreement between the derived and the official hardiness value is a usable proxy, because the cell already carries both: every location whose derived hardiness lands within one half-zone of the official map also has frost dates inside tolerance, and the one that misses by two half-zones has frost dates 34 days out.
That proxy is now acted on.
See "The terrain guard" below.

## The terrain guard

The captain settled on 2026-08-09 that the product warns the gardener and widens its safety margin where the dates are untrustworthy, rather than saying nothing or refusing to give dates at all.
`packages/climate/src/frost-confidence.ts` is that decision in code, and `frost-confidence.test.ts` is its regression test over the same seven locations.

**The detector is the hardiness disagreement, and it fires above one half-zone.**
The threshold is the finest distinction the published map itself makes, and the validation set above is what calibrates it: every location inside one half-zone had frost dates inside tolerance, and the one that missed by two was 34 days out.
Denver and Phoenix are each exactly one half-zone cold, so neither fires, which is where their measured dates put them.
A coordinate with no official figure carries only one hardiness value, so nothing can disagree and nothing fires; a mountain garden outside the published maps therefore gets no warning, which is a known limit of the proxy rather than a judgement that the place is fine.

**The margin is 34 days at each end.**
That is the largest single-ended error measured at the only location that fires, the Flagstaff spring date, and it is used at both ends rather than the smaller 26 day autumn error because one mountain station is no basis for claiming the two ends fail by different amounts.

| Flagstaff              | Derived | Guarded | NOAA published       |
| ---------------------- | ------- | ------- | -------------------- |
| Last spring frost p50  | 01 May  | 04 Jun  | 04 Jun               |
| First autumn frost p50 | 15 Oct  | 11 Sep  | 19 Sep, ground frost |
| Growing season         | 167     | 99      | 115                  |

Every remaining error is now the safe one: the gardener plants on the station's own last freeze date, expects frost eight days before the station's own first ground frost, and is promised sixteen fewer growing days than the station saw.

**The guard runs where a cell is read, not where it is derived.**
`data/climate` keeps recording what the archive measured, so the comparison above stays repeatable, and the margin is applied on the way into the engine.
The whole percentile band moves, not only the median, because a tender crop is anchored on the ninetieth percentile of the spring band.

## Sensitivity to the window

The derivation reads the last thirty complete years rather than NOAA's fixed 1991-2020.
Deriving both ways at each station coordinate, in days of shift:

| Location            | last frost | first frost |
| ------------------- | ---------- | ----------- |
| Minneapolis MSP, MN | 0          | +1          |
| Denver DIA, CO      | +1         | +2          |
| Atlanta ATL, GA     | 0          | +4          |
| Boston BOS, MA      | -3         | 0           |
| Portland PDX, OR    | 0          | +3          |
| Flagstaff FLG, AZ   | -2         | 0           |
| Phoenix PHX, AZ     | -3         | +6          |

At most four days at any lowland location, and in the expected direction for a warming record.
The moving window is not what any of the agreement above rests on.

## The shipped cell

`data/climate/44.98_-93.26.yaml` is derived at the city coordinate, 11 km from the airport the normals are published for, and over 1995-2024 rather than 1991-2020.
Both differences are working against it, and it still agrees:

|                        | Shipped cell | NOAA / USDA                        | Δ                |
| ---------------------- | ------------ | ---------------------------------- | ---------------- |
| Last spring frost p50  | 21 Apr       | 23 Apr                             | -2 days          |
| First autumn frost p50 | 14 Oct       | 06 Oct ground frost, 18 Oct freeze | +8 days, -4 days |
| Growing season         | 176 days     | 176 days                           | 0                |
| Hardiness zone         | 5a           | 5a                                 | none             |
| Derived hardiness zone | 5a           | 5a                                 | none             |

The autumn date sits between the two published definitions, which is where a 1.5 C crossing minus a safety margin belongs.
It is a day further from the ground-frost figure than the station-coordinate derivation is, and both differences push that way: the city is warmer than the airport, and 1995-2024 is warmer than 1991-2020.

## What the test pins

`packages/climate/src/validation.test.ts` runs the real derivation over the committed recordings and pins, for all seven locations, the full spring and autumn bands, the mean annual extreme minimum, the derived zone and the season length, together with the published figure and its citation.
The seven locations and their published figures live in `validation-cases.test-helper.ts`, shared with the terrain guard's suite so that both are judging the same evidence.
It then re-applies the tolerances above to the freshly derived cell and asserts the recorded verdict, so a location cannot silently change from agreeing to disagreeing or back.

Three deliberate mutations show it bites.
Moving the autumn safety margin by one day fails seven pins; widening it to twenty days fails eleven assertions including four verdicts; raising the spring threshold to 2 C fails ten.

The recordings hold daily minimum air temperature only.
Soil temperature is deliberately absent, because no published source states a soil-temperature normal at the reference depth to check the soil gate against, and the soil gate is therefore still unvalidated.
