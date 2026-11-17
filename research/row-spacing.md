# Do the sources already cited for the 35 crops publish a between-rows spacing?

The research behind issue #538, and what a crop record's `row_spacing_cm` and
`block_spacing_cm` rest on.

## The answer

**Yes, for 30 of the 35 crops. 29 state it plainly. Zinnia's is one ambiguous
sentence. The 5 with nothing are all flowers: celosia, cosmos, marigold,
nasturtium, sunflower.**

No new source was consulted. Every figure below comes from a source already
listed in that crop's own `sources` block in `data/crops`.

**The bigger finding is that the sources publish two different quantities and
call them both spacing.**

1. **A walk-between row distance.** Utah State's "Planting and spacing", the
   Clemson crop factsheets, the `Between-row` half of Clemson `HGIC 1256`. This
   is a path a person walks down. Carrot: **12 to 18 inches** (Utah State),
   **30** (Clemson `HGIC 1256`).
2. **An equal-distance block spacing.** Colorado State `CMG GardenNotes #720`,
   and NC State chapter 16's Table 16-1. One figure applied in every direction,
   including between rows, for a bed nobody walks in. Carrot: **2-3 inches**
   (Colorado State).

For the same crop these run from about the same figure — aubergine, cauliflower,
cabbage, the squashes and the melons — up to ten to one for carrot. They are
not a conflict to resolve. They are answers to two different questions, and
#537's open question — a reach-across bed versus ground you walk between — is
exactly the question that picks which one applies. Details in §3.

Colorado State says so itself, in the footnote under both its tables:

> "Plant spacing – Spacings given are equal-distance spacing for crops grown in
> block or close-row style beds. For example, beets, with a spacing of six
> inches are thinned to six inches between plants in all directions. In other
> words, beets are thinned to six inches between beets in the row and six inches
> between rows."

Two smaller surprises:

- **Clemson `HGIC 1256` publishes the row distance in the same cell the in-row
  distance was already taken from.** Its column heading is
  `Spacing Between-row x In-row (inches)` and the carrot row is `30 x 1`.
  `carrot.yaml` already cites that source, with the locator
  "Vegetables Planting Chart, carrots row", and takes the `1` for
  `spacing_in_row_cm`. The `30` was in the cell the whole time.
- **NC State chapter 16 never publishes a row distance**, although 27 of the 35
  crops cite it. Its two tables are headed
  `Intensive Planting Distance (inches) Between Plants` and
  `Distance Between Plants (inches)`. It is a between-plants source only.

---

## 1. The table

One row per crop. "Figure" is verbatim, in the units the publisher used, before
any conversion. Where more than one consulted source states a distance, the cell
gives the crop-specific factsheet first; §2 lists every figure found.

| Crop          | Row distance published? | Figure as published                     | Publisher                                 | Locator                                                                             |
| ------------- | ----------------------- | --------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------- |
| aubergine     | yes                     | `rows 24 inches apart`                  | Utah State University Extension           | _Eggplant in the Garden_, Planting and spacing                                      |
| basil         | yes                     | `3 feet between rows`                   | Clemson Cooperative Extension             | `HGIC 1327: Basil`, Planting                                                        |
| beetroot      | yes                     | `rows 12-18 inches apart`               | Utah State University Extension           | _Beets in the Garden_, Planting and spacing                                         |
| broccoli      | yes                     | `rows 2-3 feet apart`                   | Utah State University Extension           | _Broccoli in the Garden_, Planting and Spacing                                      |
| bush-bean     | yes                     | `rows 18-24 inches apart`               | Utah State University Extension           | _Beans in the Garden_, Planting and spacing                                         |
| cabbage       | yes                     | `rows 2-3 feet apart`                   | Utah State University Extension           | _Cabbage in the Garden_, Planting and Spacing                                       |
| calendula     | yes                     | `Row Spacing: 16 inches`                | University of New Hampshire Extension     | _How to grow calendula_, the Profile box                                            |
| cantaloupe    | yes                     | `rows 4-6 feet apart`                   | Utah State University Extension           | _Cantaloupe in the Garden_, Planting and spacing                                    |
| carrot        | yes                     | `rows 12-18 inches apart`               | Utah State University Extension           | _Carrots in the Garden_, Planting and spacing                                       |
| cauliflower   | yes                     | `rows 2-3 feet apart`                   | Utah State University Extension           | _Cauliflower in the Garden_, Planting and Spacing                                   |
| celosia       | **no**                  | —                                       | —                                         | Neither Mississippi State factsheet nor the UMN page states a row distance. See §4. |
| cherry-tomato | yes                     | `rows 2-3 feet apart`                   | Utah State University Extension           | _Tomatoes in the Garden_, Planting and spacing                                      |
| cosmos        | **no**                  | —                                       | —                                         | No consulted source states a row distance. See §4.                                  |
| courgette     | yes                     | `rows spaced 3 feet apart`              | Clemson Cooperative Extension             | _Summer Squash_, Planting                                                           |
| cucumber      | yes                     | `rows 4 feet apart`                     | Utah State University Extension           | _How to Grow Cucumber in Your Garden_, Planting and Spacing                         |
| kale          | yes                     | `rows 2 feet apart`                     | Utah State University Extension           | _How to Grow Kale in Your Garden_, Planting and Spacing                             |
| kohlrabi      | yes                     | `rows 1 foot apart`                     | Utah State University Extension           | _Kohlrabi in the Garden_, Planting and Spacing                                      |
| lettuce       | yes                     | `12-18 inches between rows`             | Utah State University Extension           | _Lettuce in the Garden_, Planting and Spacing                                       |
| marigold      | **no**                  | —                                       | —                                         | No consulted source states a row distance. See §4.                                  |
| mustard       | yes                     | `rows 12 inches apart`                  | Utah State University Extension           | _Mustard in the Garden_, Planting and Spacing                                       |
| nasturtium    | **no**                  | —                                       | —                                         | No consulted source states a row distance. See §4.                                  |
| parsnip       | yes                     | `Rows are spaced 18 to 24 inches apart` | Clemson Cooperative Extension             | `HGIC 1305`, Parsnip Planting                                                       |
| pea           | yes                     | `rows 12-24 inches apart`               | Utah State University Extension           | _Peas in the Garden_, Planting and spacing                                          |
| radish        | yes                     | `rows 10-12 inches apart`               | Utah State University Extension           | _Radishes in the Garden_, Planting and Spacing                                      |
| spinach       | yes                     | `rows 12 inches apart`                  | Utah State University Extension           | _Spinach in the Garden_, Planting and Spacing                                       |
| spring-onion  | yes                     | `rows 8-16 inches apart`                | Utah State University Extension           | _Onions in the Garden_, Planting and Spacing                                        |
| squash        | yes                     | `rows that are about 6 to 8 feet apart` | University of Maryland Extension          | _Growing Winter Squash in a Home Garden_, Spacing                                   |
| sunflower     | **no**                  | —                                       | —                                         | No consulted source states a row distance. See §4.                                  |
| sweet-pea     | yes                     | `rows 4 to 6 ft. apart`                 | Cornell University High Tunnel Production | _Cut flower crops: Sweet peas_, Plant spacing                                       |
| sweet-pepper  | yes                     | `rows 18-24 inches apart`               | Utah State University Extension           | _Peppers in the Garden_, Planting and Spacing                                       |
| sweetcorn     | yes                     | `24-30 inches between rows`             | Utah State University Extension           | _Sweet Corn in the Garden_, Planting and Spacing                                    |
| swiss-chard   | yes                     | `rows 12 inches apart`                  | Utah State University Extension           | _Swiss Chard in the Garden_, Planting and Spacing                                   |
| turnip        | yes                     | `rows that are 14 to 18 inches apart`   | Clemson Cooperative Extension             | _Turnips & Rutabagas_, Planting                                                     |
| watermelon    | yes                     | `rows 4- 6 feet apart`                  | Utah State University Extension           | _Watermelon in the Garden_, Planting and spacing                                    |
| zinnia        | **ambiguous**           | `space them 12 to 18 inches apart`      | Clemson Cooperative Extension             | _How to Grow Zinnias_, Spacing & Air Circulation. See §4.                           |

Count: **29 plain yes, 1 ambiguous, 5 no.**

---

## 2. Every figure found, per crop

Each line is a distinct consulted source. `[block]` marks an equal-distance
figure, which by its publisher's own definition also applies between rows but
describes a bed nobody walks in. Everything else is a walk-between row distance.

Two sources cover most of the catalogue, so their rows are quoted once here and
referred to by name below.

**Colorado State, `CMG GardenNotes #720`, Tables 1 and 2, `Plant Spacing`
column.** Equal-distance. Cited by 24 of the 35 crops.

| Its row label        | Figure                             | Crop here     |
| -------------------- | ---------------------------------- | ------------- |
| Beets                | `4-6"`                             | beetroot      |
| Broccoli             | `18"`                              | broccoli      |
| Carrots              | `2-3"`                             | carrot        |
| Cauliflower          | `18"`                              | cauliflower   |
| Cabbage              | `18"`                              | cabbage       |
| Kohlrabi             | `7-9"`                             | kohlrabi      |
| Lettuce (leaf types) | `7-9"`                             | lettuce       |
| Onions, green        | `2-3"`                             | spring-onion  |
| Parsnips             | `5-6"`                             | parsnip       |
| Peas                 | `4-6" or 3×8"`                     | pea           |
| Radishes             | `2-3"`                             | radish        |
| Spinach              | `4-6"`                             | spinach       |
| Swiss Chard          | `7-9"`                             | swiss-chard   |
| Turnips              | `4-6"`                             | turnip        |
| Beans, snap          | `6" or 4"×12"`                     | bush-bean     |
| Cantaloupe           | `36"-48"`                          | cantaloupe    |
| Corn                 | `12"×30" or 9"×36"`                | sweetcorn     |
| Cucumbers            | `6" trellised, 24-36" untrellised` | cucumber      |
| Eggplant             | `18-24"`                           | aubergine     |
| Pepper               | `15-18"`                           | sweet-pepper  |
| Tomato               | `24" trellised`                    | cherry-tomato |
| Squash, Summer       | `36-48"`                           | courgette     |
| Squash, Winter       | `36-48"`                           | squash        |
| Watermelons          | `36-48"`                           | watermelon    |

**Clemson `HGIC 1256: Planning a Garden`, Table 2 Vegetables Planting Chart,
column `Spacing Between-row x In-row (inches)`.** The first number is the row
distance. Cited by 16 of the 35 crops.

| Its row label    | Figure    | Crop here    |
| ---------------- | --------- | ------------ |
| Beans, Snap      | `36 x 2`  | bush-bean    |
| Beets            | `30 x 2`  | beetroot     |
| Broccoli         | `36 x 18` | broccoli     |
| Cabbage*         | `36 x 12` | cabbage      |
| Cantaloupe       | `60 x 24` | cantaloupe   |
| Carrots          | `30 x 1`  | carrot       |
| Eggplant*        | `36 x 18` | aubergine    |
| Kale             | `36 x 1`  | kale         |
| Lettuce, Mustard | `30 x 2`  | mustard      |
| Onions, Green    | `30 x 2`  | spring-onion |
| Peas, Garden     | `36 x 1`  | pea          |
| Pepper*          | `36 x 18` | sweet-pepper |
| Radish           | `24 x 1`  | radish       |
| Spinach          | `30 x 2`  | spinach      |
| Sweet Corn       | `36 x 10` | sweetcorn    |
| Turnips          | `30 x 2`  | turnip       |
| Watermelon       | `60 x 60` | watermelon   |

`*` is Clemson's own footnote, meaning transplants. The label
`Lettuce, Mustard` is the chart's own, sitting after `Lettuce, Leaf` and
`Lettuce, Head`; it is the only mustard row in the chart.

### Per crop

**aubergine**

- Utah State, _Eggplant in the Garden_: "Transplants should be planted 24 inches apart in the row, with rows 24 inches apart."
- University of Minnesota, _Growing eggplant in home gardens_: "Space eggplants 18 inches apart, in rows 30 to 36 inches apart"
- Clemson `HGIC 1256`: `36 x 18`
- Colorado State `#720`: `18-24"` `[block]`

**basil**

- Clemson `HGIC 1327: Basil`: "With a spacing of 2 feet between plants and 3 feet between rows, a 100 square foot garden space has room for 16 plants."
- University of Maryland, _Basil_: "If planted in rows, thin seedlings (remove extra plants) to a spacing of 12 inches between plants and 18 inches between rows."
- UMass, _Basil_: no row distance. It gives "6" to 12" between plants in double-rows on black plastic mulch on beds 2' to 4' wide", which is a bed width, not a row distance.

**beetroot**

- Utah State, _Beets in the Garden_: "Seeded beets should be spaced 3-4 inches between plants in the row with rows 12-18 inches apart."
- Clemson `HGIC 1305`: "Plant beets in rows 10 to 30 inches apart and place the seed ½ inch deep with about 2 inches between the seeds."
- Clemson `HGIC 1256`: `30 x 2`
- Colorado State `#720`: `4-6"` `[block]`

**broccoli**

- Utah State, _Broccoli in the Garden_: "Seeded or transplanted broccoli should be spaced 12-18 inches between plants in the row with rows 2-3 feet apart."
- Clemson, _Broccoli_: "Plant broccoli in rows 3 feet apart with plants spaced 1½ to 2 feet apart within each row."
- Clemson `HGIC 1256`: `36 x 18`
- Colorado State `#720`: `18"` `[block]`
- University of Minnesota, _Growing broccoli in home gardens_: no row distance ("Place the seedlings eight to 10 inches apart").

**bush-bean**

- Utah State, _Beans in the Garden_: "When soils are above 60ºF, space rows 18-24 inches apart and plant seeds 1 inch deep and 2-3 inches apart in the row."
- Clemson `HGIC 1256`: `36 x 2`
- Colorado State `#720`: `6" or 4"×12"` `[block]`

**cabbage**

- Utah State, _Cabbage in the Garden_: "Seeded or transplanted cabbage should be spaced 12-18 inches between plants in the row and rows 2-3 feet apart."
- University of Minnesota, _Growing cabbage in home gardens_: "Leave 24 to 30 inches between hand-cultivated rows, and 18 inches between plants"
- Clemson `HGIC 1256`: `36 x 12`
- Colorado State `#720`: `18"` `[block]`

**calendula**

- University of New Hampshire, _How to grow calendula_: "Plant Spacing: 16 inches Row Spacing: 16 inches". The only source in the whole catalogue with a field literally called Row Spacing.
- Utah State, _How to Grow Calendula in Your Garden_: in-row only. "After emergence, thin seedlings to 8 to 12 inches apart in the row."

**cantaloupe**

- Utah State, _Cantaloupe in the Garden_: "Transplants should be planted 2 feet apart in row, with rows 4-6 feet apart."
- Clemson `HGIC 1256`: `60 x 24`
- Colorado State `#720`: `36"-48"` `[block]`

**carrot**

- Utah State, _Carrots in the Garden_: "Seeded carrots should be spaced 2-3 inches between plants in the row with rows 12-18 inches apart."
- Clemson `HGIC 1305`: "Plant carrots in rows 12 to 18 inches apart with a quarter-inch between the seeds."
- Clemson `HGIC 1256`: `30 x 1`
- Colorado State `#720`: `2-3"` `[block]`

**cauliflower**

- Utah State, _Cauliflower in the Garden_: "Seeded or transplanted cauliflower should be spaced 12-18 inches between plants in the row with rows 2-3 feet apart."
- Clemson `HGIC 1256`: `36 x 18`
- Colorado State `#720`: `18"` `[block]`

**celosia** — nothing. See §4.

**cherry-tomato**

- Utah State, _Tomatoes in the Garden_: "Transplants should be planted 2 feet apart in row, with rows 2-3 feet apart."
- Clemson `HGIC 1323: Tomato`: "Space plants 24 inches apart on rows that are 3 feet apart."
- University of Georgia `Bulletin 1312`: "On bare ground, space rows 48 to 72 inches apart with 18 inches to 24 inches between plants in the row." And: "for production of determinate varieties on plastic mulch, a minimum of 5 feet between rows is used with an in-row spacing of 18 to 24 inches."
- Alabama `ANR-2955`: "Spacing should result in 16 inches of in-row spacing between plants and 5 feet of spacing between rows." Greenhouse production.
- Colorado State `#720`: `24" trellised` `[block]`

**cosmos** — nothing. See §4.

**courgette**

- Clemson, _Summer Squash_: "Plant squash in full sun in rows spaced 3 feet apart." And, for hills: "Rows should be spaced 4 to 6 feet apart, with hills 3 to 4 feet apart within the row."
- Utah State, _How to Grow Summer and Winter Squash_: "Transplants should be planted 2 feet apart in the row with rows 4-6 feet apart."
- Iowa State, _Growing Squash in Iowa_: "Hills and rows of summer squash should be 3 to 4 feet apart."
- University of Georgia `Circular 527`: "a spacing of 3 to 4 ft between rows and 12 to 18 in. within rows". Commercial.
- Colorado State `#720`: `36-48"` `[block]`

**cucumber**

- Utah State, _How to Grow Cucumber in Your Garden_: "Plant 4-6 seeds every 12-18 inches in rows 4 feet apart."
- Clemson, _Cucumber_: "For non-trellised cucumbers, space plants 8 to 10 inches apart in rows that are 5 feet apart." And: "If cucumbers are trellised, plant four to five seeds per foot in rows spaced 3 feet apart."
- University of Georgia `Circular 1034`: "If cucumbers are trellised, plant four to five seeds per foot in rows 30 in. apart."
- Colorado State `#720`: `6" trellised, 24-36" untrellised` `[block]`
- University of Minnesota, _Growing cucumbers in home gardens_: no row distance.

**kale**

- Utah State, _How to Grow Kale in Your Garden_: "Seeded or transplanted kale should be spaced 12 inches between plants in the row with rows 2 feet apart."
- Clemson `HGIC 1256`: `36 x 1`

**kohlrabi**

- Utah State, _Kohlrabi in the Garden_: "Seeded or transplanted kohlrabi should be spaced 6 inches between plants in the row with rows 1 foot apart."
- Colorado State `#720`: `7-9"` `[block]`

**lettuce**

- Utah State, _Lettuce in the Garden_: "Seeded or transplanted lettuce should be spaced 8-12 inches between plants in the row with 12-18 inches between rows."
- Colorado State `#720`: `7-9"` `[block]`
- University of Maryland, _Lettuce_: no row distance.

**marigold** — nothing. See §4.

**mustard**

- Utah State, _Mustard in the Garden_: "Seeded or transplanted mustard should be spaced 3 inches between plants in the row with rows 12 inches apart."
- Clemson `HGIC 1256`: `30 x 2`

**nasturtium** — nothing. See §4.

**parsnip**

- Clemson `HGIC 1305`: "Parsnips are seeded into the garden at 2 to 3 seeds per inch of row and covered to ½ inch deep. Rows are spaced 18 to 24 inches apart."
- Colorado State `#720`: `5-6"` `[block]`

**pea**

- Utah State, _Peas in the Garden_: "When soils are above 40ºF, space rows 12-24 inches apart and plant seeds ½-1 inch deep and 1-2 inches apart in the row."
- Clemson `HGIC 1256`: `36 x 1`
- Colorado State `#720`: `4-6" or 3×8"` `[block]`

**radish**

- Utah State, _Radishes in the Garden_: "Radishes should be thinned to 1-2 inches between plants in the row with rows 10-12 inches apart."
- Clemson `HGIC 1305`: "Plant radish seed in rows 12 to 24 inches apart and place the seed ½-inch deep with about 1 inch between seeds."
- Clemson `HGIC 1256`: `24 x 1`
- Colorado State `#720`: `2-3"` `[block]`
- University of Maryland, _Radishes_: no row distance, and it names the alternative directly: "Plant seeds 1 - 2 inches apart in-rows and ¼ - ½ inch deep, or equidistantly in wide rows or beds".
- UMass, _New England Vegetable Management Guide: Radish_: no distance. "Radishes are often planted in 4-ft-wide raised beds, in 3–6 rows per bed", which is a count per bed, not a distance.

**spinach**

- Utah State, _Spinach in the Garden_: "Seeded or transplanted spinach should be spaced 3 inches between plants in the row with rows 12 inches apart." Restated under Plant Productivity: "A 10-foot row at 3 inches apart with 12 inches between rows will produce 4-6 pounds of spinach."
- Clemson `HGIC 1256`: `30 x 2`
- Colorado State `#720`: `4-6"` `[block]`
- University of Maryland, _Spinach_: no row distance.

**spring-onion**

- Utah State, _Onions in the Garden_: "Plant seeds ¼-½ inch deep in rows 8-16 inches apart."
- Clemson `HGIC 1256`: `30 x 2`
- Colorado State `#720`: `2-3"` `[block]`

**squash**

- University of Maryland, _Growing Winter Squash in a Home Garden_: "Seeds should be planted every 3 ft. to 4 ft. apart in rows that are about 6 to 8 feet apart, depending on the type."
- Clemson, _Pumpkins & Winter Squash_: "Plant bush or short-vined varieties 2 to 3 feet apart in rows 3 to 5 feet apart. Large-vined varieties should be planted 3 to 5 feet apart in rows that are 6 to 8 feet apart."
- University of Minnesota, _Growing pumpkins and winter squash_: "Spacing between rows should be 5 to 6 feet"
- Iowa State, _Growing Squash in Iowa_: "Hills of winter squash should be spaced 4 to 5 feet apart, with 5 to 7 feet between rows."
- University of Georgia `Circular 527`: "vining squash types that are planted with 5 to 8 ft between rows and 2.5 to 5 ft within rows". Commercial.
- Utah State, _How to Grow Summer and Winter Squash_: "Transplants should be planted 2 feet apart in the row with rows 4-6 feet apart."
- Colorado State `#720`: `36-48"` `[block]`

**sunflower** — nothing. See §4.

**sweet-pea**

- Cornell High Tunnel Production, _Cut flower crops: Sweet peas_: "Plant spacing: 2 to 4 plants per foot on a trellis, with rows 4 to 6 ft. apart."
- Oregon State, _Sweet peas add color and fragrance_: no row distance ("Thin seedlings to 5–6 inches apart").

**sweet-pepper**

- Utah State, _Peppers in the Garden_: "Transplants should be planted 18 inches apart in row, with rows 18-24 inches apart."
- Clemson `HGIC 1256`: `36 x 18`
- Colorado State `#720`: `15-18"` `[block]`

**sweetcorn**

- Utah State, _Sweet Corn in the Garden_: "Seeds should be spaced 7-9 inches apart in the row with 24-30 inches between rows."
- Clemson `HGIC 1256`: `36 x 10`
- Colorado State `#720`: `12"×30" or 9"×36"` `[block]`

**swiss-chard**

- Utah State, _Swiss Chard in the Garden_: "Seeded or transplanted Swiss chard should be spaced 6 inches between plants in the row with rows 12 inches apart."
- Colorado State `#720`: `7-9"` `[block]`

**turnip**

- Clemson, _Turnips & Rutabagas_: "Plant in rows that are 14 to 18 inches apart."
- Clemson `HGIC 1256`: `30 x 2`
- Colorado State `#720`: `4-6"` `[block]`

**watermelon**

- Utah State, _Watermelon in the Garden_: "Transplants should be planted 2 feet apart in the row with rows 4- 6 feet apart."
- Clemson `HGIC 1256`: `60 x 60`
- Colorado State `#720`: `36-48"` `[block]`

**zinnia**

- Clemson, _How to Grow Zinnias_: "When planting multiple rows of zinnias, space them 12 to 18 inches apart." Ambiguous. See §4.

---

## 3. The disagreements

Almost every crop with more than one figure has a spread, and the spread is not
random. It tracks the growing system the publisher had in mind, not the crop.

Worked example, carrot, all four consulted sources:

| Source                              | Row distance      | What it is describing                   |
| ----------------------------------- | ----------------- | --------------------------------------- |
| Utah State, _Carrots in the Garden_ | `12-18 inches`    | a home row you walk between             |
| Clemson `HGIC 1305`                 | `12 to 18 inches` | the same                                |
| Clemson `HGIC 1256` chart           | `30`              | a South Carolina garden row, cultivated |
| Colorado State `#720`               | `2-3 inches`      | a block bed, all directions             |

Ten to one, between two tier-1 sources, for the same plant. Colorado State's
2-3 inches is not wrong and Clemson's 30 is not wrong. One is the distance to
the next carrot in a bed; the other is the width of a path.

The same shape repeats. Selected crops where two consulted sources disagree, both
figures given:

| Crop          | Lower figure                                                    | Higher figure                                                                             |
| ------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| beetroot      | `4-6"` Colorado State `[block]`                                 | `30` Clemson `HGIC 1256`; `10 to 30 inches` Clemson `HGIC 1305`                           |
| radish        | `2-3"` Colorado State `[block]`                                 | `24` Clemson `HGIC 1256`                                                                  |
| spring-onion  | `2-3"` Colorado State `[block]`                                 | `30` Clemson `HGIC 1256`                                                                  |
| pea           | `4-6" or 3×8"` Colorado State `[block]`                         | `36` Clemson `HGIC 1256`                                                                  |
| turnip        | `4-6"` Colorado State `[block]`                                 | `30` Clemson `HGIC 1256`; `14 to 18 inches` Clemson _Turnips & Rutabagas_                 |
| spinach       | `4-6"` Colorado State `[block]`                                 | `30` Clemson `HGIC 1256`                                                                  |
| kale          | `2 feet` Utah State                                             | `36` Clemson `HGIC 1256`                                                                  |
| cabbage       | `18"` Colorado State `[block]`                                  | `2-3 feet` Utah State; `36` Clemson `HGIC 1256`                                           |
| cucumber      | `30 in.` UGA, trellised; `3 feet` Clemson, trellised            | `5 feet` Clemson, non-trellised; `60` Clemson `HGIC 1256`                                 |
| cherry-tomato | `24" trellised` Colorado State `[block]`; `2-3 feet` Utah State | `48 to 72 inches` UGA on bare ground; `5 feet` UGA on plastic and Alabama in a greenhouse |
| courgette     | `3 feet` Clemson; `3 to 4 feet` Iowa State                      | `4-6 feet` Utah State                                                                     |
| squash        | `3 to 5 feet` Clemson, bush types                               | `6 to 8 feet` Clemson large-vined and Maryland; `5 to 7 feet` Iowa State                  |
| watermelon    | `36-48"` Colorado State `[block]`                               | `60` Clemson `HGIC 1256`; `4-6 feet` Utah State                                           |
| basil         | `18 inches` Maryland                                            | `3 feet` Clemson `HGIC 1327`                                                              |

Two disagreements are worth calling out on their own, because they are not the
block-versus-row split:

- **Turnip.** Two Clemson documents disagree with each other. _Turnips &
  Rutabagas_ says `14 to 18 inches`; the `HGIC 1256` chart says `30`. Same
  publisher, no note reconciling them.
- **Basil.** Clemson `HGIC 1327` says `3 feet between rows`, Maryland says
  `18 inches between rows`. Both are home-garden row advice with no trellis or
  machinery involved, so the block-versus-row explanation does not cover it.
  Two to one, unexplained.

Also worth flagging for whoever writes #541: several Clemson `HGIC 1256` in-row
figures look surprising beside the crop factsheets, notably `Kale 36 x 1` and
`Peas, Garden 36 x 1`. One inch in the row for kale is what the chart publishes.
That is the chart's in-row number, not the row number, so it does not affect the
row figure — but it argues against reading the chart as a single trusted pair.

---

## 4. The five with nothing, and the one that is ambiguous

These are answers, not gaps. Per #537, no figure may be invented and none may be
taken from a source the crop file does not already cite.

**celosia.** Both Mississippi State factsheets publish a grid, not a row
distance: "Plants may be transplanted to a 6-by-6-inch spacing if grown as a
single-harvest, single-stem crop" and "Plants may also be grown on 12-inch
centers, 8-by-12-inch spacing, or even 18-inch spacing". `8-by-12-inch` has two
dimensions, but neither document says which of them is between rows, and neither
uses the word row. Minnesota's _Celosia_ gives "Plants should be spaced about
8-12 inches apart depending on cultivar", between plants. Clemson's _Growing
Annuals_ publishes no spacing figure at all.

**cosmos.** Utah State: "A plant spacing of 1-2 feet apart is recommended."
University of Georgia: "Thin the seedlings or space transplants 12 to 36 inches
apart depending on your variety." Both between plants. Illinois and Iowa State
give none.

**marigold.** Clemson: "French Marigold Spacing – 8 to 10 inches apart",
"African Marigold Spacing – 12 to 16 inches apart". Penn State: "Plant French and
signet types 8 to 10 inches apart, while the larger African marigolds should be
12 inches apart." All between plants. Penn State's _Sowing Annual Seeds_ does
mention rows, but only as seed furrows in a flat: "a furrow for small seeds may
be 2 inches apart and somewhat shallow, while rows of large seeds would be 3
inches apart". That is a propagation tray, not a garden bed, and it is not
marigold-specific.

**nasturtium.** Wisconsin: "Sow seeds ½ inch deep (they need darkness to
germinate) and 10 to 12 inches apart." Between plants. NC State's Plant Toolbox
gives "Available Space To Plant: Less than 12 inches 12 inches-3 feet", a mature
footprint, not a row distance.

**sunflower.** Missouri gives in-row only, by height class: "Varieties 2 to 5
feet tall, plant 6 inches apart", "Varieties over 5 feet, plant 12 inches apart",
"Giant varieties, plant 24 inches apart". It says "Plant in rows; make a trench
1-inch deep" and never states how far apart the trenches go. Iowa State: "Plants
should be spaced about 2 feet apart." Minnesota: "Space taller sunflowers at
least 1 foot apart and giant sunflowers 2 feet apart." Mississippi State: "I pop
my 8- to 10-day-old seedlings in the ground 6 inches apart." Illinois mentions
"Planting two staggered rows will make the walls denser" with no distance.

**zinnia, ambiguous.** Clemson's _How to Grow Zinnias_ says, under
`Spacing & Air Circulation`: "When planting multiple rows of zinnias, space them
12 to 18 inches apart." The nearest noun to "them" is rows, which would make this
a row distance. But the same section already gives a between-plants figure —
"thin them 8 to 24 inches apart", "Dwarf cultivars should be planted or thinned 8
to 9 inches apart, whereas taller 2- to 3-foot zinnia cultivars should be spaced
a foot apart" — and `12 to 18 inches` sits inside that band. Read either way the
sentence is consistent with the rest of the page. Minnesota's _Zinnia_ gives
"Plant spacing can be anywhere from 8 to 24 inches depending on the plant habit",
between plants, and does not settle it. My reading is that it is a row distance,
but it is one clause and the curation bar in #537 asks for a figure a reader can
check. Treating zinnia as absent is the defensible call.

---

## 5. What was not consulted, and what could not be re-read

No source outside the crop files was used. The web was searched only to retrieve
the exact URLs already recorded in `data/crops/*.yaml`.

All 121 distinct URLs across the 35 files carry `tier: 1`, so every figure above
is from a tier-1 source by the repository's own definition.

Two sources could not be retrieved and are reported as unread rather than as
absent:

- **University of Missouri Extension, _Planting wonderful sweet peas_** — the
  host returns 403 to every client tried and the Internet Archive holds no
  snapshot. Sweet pea already has a row distance from Cornell, so this does not
  change the answer for that crop.
- The Missouri sunflower publication, _Growing Sunflowers_ (`ym102`), was read
  through the Internet Archive rather than live, for the same 403. Snapshot
  `20260612011255`.

Minnesota Extension and UMass block direct requests; those pages were read
through a text-extraction proxy. Their content is quoted above and agrees with
what the crop files already record, so nothing here rests on an unverified read.

## 6. What this does not decide

This ticket found a fact. It did not pick a figure. These were open for #540
and #541; #541 chose to carry both, as `row_spacing_cm` and `block_spacing_cm`,
and which of the two a plot's width picks is #542's:

- Which of the two quantities `row_spacing_cm` holds. If it holds the
  walk-between distance, a raised bed's capacity will be understated, because
  Colorado State's block figure is the one that describes a bed. If it holds the
  block figure, ground you walk between will be overstated. #537 already says a
  plot's width is what distinguishes the two.
- What to do for the five flowers with no figure. Following `carrot.yaml`'s
  `sow_spacing_cm`, the field is absent with an `unresolved` conflict note.
  `footprintCm2` then has no row figure for those five and needs a stated
  fallback, which is a decision, not a fact.
- Whether zinnia's one ambiguous clause clears the bar. My reading: no.
