# What does each crop's minimum daily sun rest on?

The evidence behind `sun_hours_min` and `sun_requirement` in `data/crops/*.yaml`,
and behind the `partial_shade` and `full_shade` bands in
`packages/crop-schema/src/bounds.ts`. Every page was read on 2026-11-19 from its
fetched text.

## The answer

Fourteen crops take a lower floor than six hours. The other twenty-five keep it.

| Floor   | Band            | Crops                                                   |
| ------- | --------------- | ------------------------------------------------------- |
| 3 hours | `partial_shade` | lettuce, spinach, Swiss chard, mustard                  |
| 4 hours | `partial_sun`   | kale, beet, radish, turnip, kohlrabi, parsley, cilantro |
| 5 hours | `partial_sun`   | cabbage, carrot, green onion                            |

Every fruiting crop, bean, pea, broccoli, cauliflower, parsnip, basil, dill and
flower keeps its floor. Celosia keeps 8.

The app counts its four sun answers as 2, 5, 7 and 8 hours, the middle of each
band. A floor of 3, 4 or 5 therefore behaves the same, and only the 2 hour answer
stays without a crop that fits. No two tier 1 sources support a crop at 2 hours.

The `partial_shade` band is 2 to 4 hours and `full_shade` is under 2. Illinois and
Iowa State define them so. The enum values do not change.

## The sources define the bands differently

| Publisher                                     | Full sun          | Partial sun / light shade | Partial / moderate shade | Shade                     |
| --------------------------------------------- | ----------------- | ------------------------- | ------------------------ | ------------------------- |
| Iowa State [S2]                               | 6+                | light shade 4–6           | moderate shade 2–4       | heavy shade under 2       |
| Illinois, quoted by UC Master Gardeners [S30] | 6+                | partial sun 4–6           | partial shade 2–4        | under 2                   |
| NC State toolbox [S10]                        | 6+                | —                         | partial shade 2–6        | —                         |
| Maryland crop pages [S7]                      | 6+ (prefers 8–10) | "partial shade" 4–6       | —                        | —                         |
| **Trellis `bounds.ts`, now**                  | 6–24              | partial_sun 4–6           | partial_shade 2–4        | full_shade 0–2 (reserved) |

Trellis used to define `partial_shade` as 4 to 6 hours, which disagrees with Illinois and Iowa State. It now defines it as 2 to 4 and `full_shade` as under 2.

## 5. How I chose a value when sources disagree

1. **Does the crop crop in under 6 hours?** Count the tier-1 publishers that speak to the crop. If most say it tolerates partial or light shade, yes. On a tie, follow the rule every general source states: leaves and roots tolerate shade, fruit, seed and flowers do not.
2. **If yes, which number?** Take the lowest figure that at least two publishers give for that crop, reading a range by its bottom. If only one publisher gives a figure, take it. If none does, take 4, the bottom of the 4–6 band that Iowa State, Maryland, Oregon State and Illinois call light shade.
3. **If no,** keep the full-sun floor of 6. Celosia keeps 8, because its only crop-specific figures say 8.

This matches the records' own rule, the lowest floor the sources support (see zinnia: "the six both support"). It adds one guard: two publishers must agree before a crop drops below 6, so one generous list cannot move a pod crop.

## How a value was chosen when sources disagree

1. **Does the crop crop in under 6 hours?** Count the tier 1 publishers that speak to the crop. If most say it tolerates partial or light shade, yes. On a tie, follow the rule every general source states: leaves and roots tolerate shade, fruit, seed and flowers do not.
2. **If yes, which number?** Take the lowest figure that at least two publishers give for that crop, reading a range by its bottom. If only one publisher gives a figure, take it. If none does, take 4, the bottom of the 4–6 band that Iowa State, Maryland, Oregon State and Illinois call light shade.
3. **If no,** keep the full-sun floor of 6. Celosia keeps 8, because its only crop-specific figures say 8.

This matches the records' own rule, the lowest floor the sources support (see zinnia: "the six both support"). It adds one guard: two publishers must agree before a crop drops below 6, so one generous list cannot move a pod crop.

## Per-crop table

Source IDs are listed below. "6 (8–10)" means "at least 6, prefers 8 to 10".

| Crop          | Now | Value | Band          | Confidence  | Evidence                                                                                                                                                             |
| ------------- | --- | ----- | ------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lettuce       | 4   | **3** | partial_shade | High        | 3–4: S1, S3, S10 (in summer), S6 (3–5). 4–6: S7, S4, S2, S8. PS: S15. 6: S11, S16                                                                                    |
| Spinach       | 4   | **3** | partial_shade | High        | 2–4: S2. 3–4: S1, S3, S10. 3–5: S6. 4–6: S7, S4, S8. 6: S11, S16                                                                                                     |
| Swiss chard   | 6   | **3** | partial_shade | Medium      | 3–4: S1, S3. 4–6: S7 ("grows best in 6-8"), S4, S2, S8. Light shade: S20, S21, S12, S17, S15, S10. 6: S11, S16                                                       |
| Mustard       | 6   | **3** | partial_shade | Medium      | 2–4: S2. 3–5 "Asian greens": S6. PS: S15. 4–6: S5, S8. Part shade: S10, S14. 6: S11                                                                                  |
| Kale          | 6   | **4** | partial_sun   | High        | 3–4: S1 only. 4–6: S5, S4, S2, S8. Light shade: S20, S14, S15, S12. 6: S11, S10 (full sun only). 8: S16                                                              |
| Beet          | 6   | **4** | partial_sun   | High        | 4–6: S7, S2, S8. 5–6: S3. Tolerates: S10, S13, S14, S15, S17. 6: S11. 8: S16. Sunny: S20                                                                             |
| Radish        | 6   | **4** | partial_sun   | Medium-high | "at least 4 to 5": S10. 4–6: S2, S8, S4. 5–6: S3. Tolerates: S13, S14, S20 (midsummer). 6 (8–10): S7. 6: S11. 8: S16                                                 |
| Turnip        | 6   | **4** | partial_sun   | Medium      | 4–6: S5, S8. Tolerates: S14, S15, S9. 6: S11. Full sun: S10, S17, S20. 8: S16                                                                                        |
| Kohlrabi      | 6   | **4** | partial_sun   | Medium      | Partial shade: S1. 4–6: S2 (summer), S8. 5–6: S4. Some varieties: S20. Full sun: S10, S17. 8: S16                                                                    |
| Cabbage       | 6   | **5** | partial_sun   | Medium      | 5–6: S4. Tolerates: S14, S15, S10 (light field), S17, S9. 6: S11. 6 (8–10): S7. Sunny: S20. 8: S16                                                                   |
| Carrot        | 6   | **5** | partial_sun   | Medium-low  | 5–6: S3. Tolerates: S10, S14, S15. 6 (8–10): S7. 6: S11. Sunny: S13, S20. 8: S16                                                                                     |
| Green onion   | 6   | **5** | partial_sun   | Medium      | "will grow with 5 hours": S7. Scallions 4–6: S2. Onions 5–6: S3. FS/PS: S15. 8: S16. Full sun: S10                                                                   |
| Parsley       | 6   | **4** | partial_sun   | Medium-high | 4–6: S2. Part shade: S22, S23, S25, S10 (text), S14. 6: S11                                                                                                          |
| Cilantro      | 6   | **4** | partial_sun   | Medium      | 4–6: S2. Partial shade: S22, S25, S10, S21. Record: Maryland and Oregon State lean shade. 6+: Clemson (record). Full sun: Utah State and Illinois herb page (record) |
| Basil         | 6   | 6     | full_sun      | Medium      | 4–6: S2. "full or partial sun": S24. 6+: S7. Full sun: S22, S10                                                                                                      |
| Dill          | 6   | 6     | full_sun      | Medium-high | Full sun: S22, S10 (text: "extra shade can be lanky"), Utah State and Wisconsin (record). PS: S10 (light field only)                                                 |
| Pea           | 6   | 6     | full_sun      | Medium-low  | 4–6: S2, S8. Light shade: S17. Needs full sun to set pods: S10. Bright sun: S14. Sunny: S20. Full sun: Utah State (record)                                           |
| Bush bean     | 6   | 6     | full_sun      | High        | 4–6: S2, S8. 6 (8–10): S7. 7–8: S3. 8: S11. Bright sun: S14. FS: S15. Full sun: S10, S17, S20. 6–8: S9                                                               |
| Broccoli      | 6   | 6     | full_sun      | Medium      | Tolerates: S1, S2 (summer), S8, S4 (5–6), S20 ("very light shade"). Full sun: S7, S10, S17. 8: S11, S16. Bright sun: S14                                             |
| Cauliflower   | 6   | 6     | full_sun      | Medium-low  | Tolerates: S1, S2 (summer), S8, S4 (5–6), S17. Full sun: S7, S10, S20. 8: S11, S16. Bright sun: S14                                                                  |
| Parsnip       | 6   | 6     | full_sun      | Medium      | Full sun or sunny: S10, S13, S17, S20. No source lists shade                                                                                                         |
| Cherry tomato | 6   | 6     | full_sun      | High        | 6 (8–10): S7. 6+: S10. 6–8: S6, S8. 7–8: S3. 8+: S4, S11, S15, S17                                                                                                   |
| Chili         | 6   | 6     | full_sun      | High        | 6 (8–10): S7. 6+: S10. 6–8: S6, S8. 7–8: S3. 8+: S4, S11                                                                                                             |
| Bell pepper   | 6   | 6     | full_sun      | High        | As chili                                                                                                                                                             |
| Eggplant      | 6   | 6     | full_sun      | High        | 6 (8–10): S7. 6+: S10. 6–8: S6. 8: S11. Full sun: S20                                                                                                                |
| Zucchini      | 6   | 6     | full_sun      | High        | 6+: S10. 8+: S4. 7–8: S3. 8: S11. FS: S15. Sunny: S20                                                                                                                |
| Cucumber      | 6   | 6     | full_sun      | High        | 6 (8–10): S7. 6+: S10. 7–8: S3. 8: S11, S17. FS: S15                                                                                                                 |
| Winter squash | 6   | 6     | full_sun      | High        | 6 (8–10): S7. 6+: S10. 7–8: S3. 8: S11                                                                                                                               |
| Cantaloupe    | 6   | 6     | full_sun      | High        | 6 (8–10): S7 (melons). 6+: S10. 8: S11. Full sun: S17                                                                                                                |
| Watermelon    | 6   | 6     | full_sun      | High        | 6 (8–10): S7 (melons page covers watermelon). 6+: S10. 8: S11                                                                                                        |
| Sweet corn    | 6   | 6     | full_sun      | High        | 6 (8–10): S7. 6+: S10. 8: S11, S17. "unlikely to ripen if not in full sun": S20                                                                                      |
| Calendula     | 6   | 6     | full_sun      | Medium-high | Full sun: S27, New Hampshire (record). "leggy in too much shade": S10. Not in Clemson's shade list: S19                                                              |
| Celosia       | 8   | 8     | full_sun      | Medium      | 8+: Minnesota (record), S29 (cut-flower field). Full sun: S10, S26                                                                                                   |
| Cosmos        | 6   | 6     | full_sun      | High        | Full sun: S26. "at least a half-day": S10. 6: Illinois (record). 8: Utah State (record)                                                                              |
| Marigold      | 6   | 6     | full_sun      | High        | Full sun: S26. 6+: Clemson (record). 6–8: Wisconsin (record). Full sun to part shade: S10                                                                            |
| Nasturtium    | 6   | 6     | full_sun      | Medium-low  | Partial sun/shade: S26, S10. "will not bloom well" in shade: S27. Not in Clemson's shade list: S19. A tie, so the flower rule keeps 6                                |
| Sunflower     | 6   | 6     | full_sun      | High        | Full sun: S10. More than 6: Missouri (record)                                                                                                                        |
| Sweet pea     | 6   | 6     | full_sun      | Medium-high | "won't flower well in shade": S28 (species page allows "light dappled shade"). Full sun: S10                                                                         |
| Zinnia        | 6   | 6     | full_sun      | High        | Full sun: S26, S10. 6: Clemson (record). 8: Minnesota (record)                                                                                                       |

## Sources and quotes

Blocked sources: the University of Minnesota (bot check) and Missouri Extension and three Clemson pages (403) could not be fetched. Figures from them that the records already cite are taken from the records.

All others read 2026-11-19 from the fetched page text.

- **S1** Iowa State, Yard and Garden FAQ, "Which vegetables will grow in partial shade?" (updated 2025-06-04). https://yardandgarden.extension.iastate.edu/faq/which-vegetables-will-grow-partial-shade
  - "Most vegetables require at least 6 hours of direct sun each day to produce a good crop. Leafy vegetables, such as leaf lettuce, spinach, collards, Swiss chard, and kale, can be successfully grown in areas that receive 3 to 4 hours of sun. Other possibilities for partial shade include radishes, kohlrabi, beets, cauliflower, and broccoli."
- **S2** Iowa State, "Growing Edible Plants in Shady Areas" (reviewed June 2025). https://yardandgarden.extension.iastate.edu/how-to/growing-edible-plants-shady-areas
  - "if you have an area that receives partial sun (4 to 6 hours of direct sunlight daily), you may be able to grow some edibles with moderate success." "No vegetable, fruit, or herb will be productive in full shade." "vegetables and edible plants where leaves are harvested will be more productive in part shade than those that must flower and develop fruit."
  - Table "Vegetables for Part Shade", Light Shade (4-6 hours direct sunlight): Arugula, Beans, Beets, Bok Choi, Kale, Lettuce, Mustard Greens, Peas, Radish, Rhubarb, Sorrel, Spinach, Swiss Chard. Moderate Shade (2-4 hours) as well: Bok Choi, Mustard Greens, Spinach.
  - "Vegetables for Part Shade During the Hot Summer Months", light shade: Broccoli, Cauliflower, Kale, Kohlrabi, Peas, Radish, Swiss Chard.
  - "Herbs for Part Shade", light shade: Basil, Chervil, Chives, Coriander (Cilantro), Mint (also moderate), Parsley, Pineapple Sage, Sage, Scallions, Tarragon.
- **S3** Cornell CALS, Steve Reiners, "Sunlight: The Key to Great Vegetables" (2020-04-03). https://cals.cornell.edu/school-integrative-plant-science/school-sections/horticulture-section/outreach-and-extension/pandemic-vegetable-gardening/pandemic-vegetable-gardening-2020-archive/sunlight-key-great-vegetables
  - "3 - 4 hours of sun This is the minimum! If that's all you get you will only be growing leafy crops like lettuce, spinach, Swiss chard, collards, and endive. 5 - 6 hours of sun Think about root crops like carrots, radishes, beets, onions and potatoes, in addition to the leafy crops. 7 - 8 hours of sun You can grow fruiting crops like tomatoes, peppers, squash, cucumbers, and beans."
- **S4** Illinois Extension blog, "Use the whole garden and grow a salad in the shade" (2022-06-24). https://extension.illinois.edu/blogs/flowers-fruits-and-frass/2022-06-24-use-whole-garden-and-grow-salad-shade
  - "tomato, pepper, zucchini and others indeed will not grow well without at least 8 hours sun. On the other hand, spinach, arugula, all types of kale, Swiss chard, and head lettuce grow well with about 4 hours of full sun."
  - "cauliflower, broccoli, kohlrabi, beets, and cabbage. These crops prefer just a tad more sun than the greens previously mentioned, ideally around 5-6 hours of direct sun."
  - "stick to leafy greens and the ultimate beginner crop – radishes … If you have that key 4-6 hours of sun in your otherwise shady spot, you'll be fine."
- **S5** Maryland Extension, "Growing Leafy Greens in a Home Garden" (section "collards, kale, mustard, turnips, and pac choi"). https://extension.umd.edu/resource/leafy-greens
  - "Tolerates partial shade (4-6 hours of direct light/day)."
- **S6** Maryland Extension, "Growing Vegetables in Containers and Salad Tables". https://extension.umd.edu/resource/growing-vegetables-containers-and-salad-tables
  - "You'll need 6 to 8 hours of direct sun for warm-season crops (tomato, pepper, eggplant, squash) and 3 to 5 hours of direct sun for cool-season crops (lettuce, spinach, Asian greens)."
- **S7** Maryland Extension crop pages, `https://extension.umd.edu/resource/growing-<crop>-home-garden` for lettuce, spinach, swiss-chard, beets, onions, radishes, carrots, broccoli, cabbage, cauliflower, beans, tomatoes, peppers, eggplant, cucumbers, melons, winter-squash, sweet-corn and basil.
  - Lettuce and spinach: "Tolerates partial shade (4-6 hours of direct light/day) but grows well with full sun in spring and fall."
  - Swiss chard: "Tolerates partial shade (4-6 hours of direct light/day); grows best in 6-8 hours of direct sunlight."
  - Beets: "Tolerates partial shade, grows well with 4-6 hours of direct light/day."
  - Onions: "Full sun requires at least 6 hours direct light/day; prefers 8 - 10 hours/day. Green onions will grow with 5 hours of sun per day."
  - Radishes, carrots, broccoli, cauliflower, cucumbers, melons, sweet corn, tomatoes, peppers, winter squash: "Full sun requires direct light at least 6 hours/day; prefers 8 - 10 hours/day." Cabbage and eggplant say the same with a comma. Beans: "Full sun requires at least 6 hours direct light/day; prefers 8 - 10 hours/day."
  - Basil: "Plant basil in a full sun location, where it receives 6 or more hours of direct sun daily in summer."
- **S8** Oregon State, EM 9032 "An educator's guide to vegetable gardening", p. 7. https://extension.oregonstate.edu/sites/extd8/files/catalog/auto/EM9032.pdf
  - "Plants grown for fruit need at least six to eight hours of sun each day. Plants grown for leaves, stems or buds can be grown in partial shade. No vegetable will grow in full, dense shade, but the following crops will do well with 4 to 6 hours of sun each day or with constant, dappled shade: Salad greens (e.g., leaf lettuce, arugula, endive and cress) Leafy greens (e.g., chard, collard greens, mustard greens, spinach and kale) Kohlrabi, broccoli and cauliflower Peas and beans Turnips, radishes and beets Rhubarb"
- **S9** Oregon State news, "No yard? Grow vegetables in containers". https://extension.oregonstate.edu/news/no-yard-grow-vegetables-containers
  - "Root and leaf crops (beets, turnips, lettuce, cabbage, mustard greens) can tolerate light shade. Vegetables grown for fruit — tomatoes, green beans and peppers — need six to eight hours of direct sun each day."
- **S10** NC State Extension Gardener Plant Toolbox, `https://plants.ces.ncsu.edu/plants/<slug>/`. The Light field reads "Full sun (6 or more hours of direct sunlight a day)", and some pages add "Partial Shade (Direct sunlight only part of the day, 2-6 hours)".
  - The Light field lists **Partial Shade too** for beet, cabbage, calendula, carrot, cilantro, cosmos, dill, lettuce, marigold, mustard, nasturtium, pea, radish, spinach and chard. It lists **full sun only** for the rest, including kale, kohlrabi, broccoli, turnip, parsley and Allium cepa.
  - Slugs used: solanum-melongena, beta-vulgaris-garden-beet-group, brassica-oleracea-cauliflower-broccoli-group, phaseolus-vulgaris, brassica-oleracea-cabbage-group, calendula-officinalis, cucumis-melo, daucus-carota-subsp-sativus, celosia-argentea, solanum-lycopersicum, capsicum-annuum-longum-group, coriandrum-sativum, cosmos-bipinnatus, cucurbita-pepo, cucumis-sativus, anethum-graveolens, brassica-oleracea-kale-group, brassica-oleracea-kohlrabi-group, lactuca-sativa, tagetes-patula, brassica-juncea, tropaeolum-majus, petroselinum-crispum, pastinaca-sativa, lathyrus-oleraceus, raphanus-raphanistrum-subsp-sativus, spinacia-oleracea, allium-cepa, cucurbita-maxima, helianthus-annuus, lathyrus-odoratus, capsicum-annuum-grossum-group, zea-mays, beta-vulgaris-leaf-beet-group, brassica-rapa-rapifera-group, citrullus-lanatus, zinnia-elegans, ocimum-basilicum.
  - Spinach: "It can tolerate 3 to 4 hours of sun a day, and some shade can be beneficial in hot weather."
  - Lettuce: "If grown during summer, give the plant 3 to 4 hours of sun daily and shade the rest of the day."
  - Radish: "While they can grow in partial shade, at least 4 to 5 hours a day, it will take longer for the root to grow to a harvestable size."
  - Beet: "Although they can still grow well in partial shade, it will take longer for the plant to mature to harvestable size."
  - Carrot: "Carrots grow best in full sun, tolerating partial shade".
  - Chard: "These cultivars do best in full sun to partial shade".
  - Mustard: "Mustard grows best in full sun to part shade … Some shade is appreciated as the weather turns hot".
  - Kale: "Kale can grow 2-4 feet tall and wide and do best in full sun".
  - Pea: "While they can tolerate partial shade, they need full sun to properly develop flowers and set fruit."
  - Parsley: "full sun or light shade".
  - Cilantro: "full sun to light shade".
  - Dill: "plants that get too much water or extra shade can be lanky and flop over".
  - Basil: "Sweet basil prefers full sun".
  - Nasturtium: "full sun, but with some afternoon shade in hot summers".
  - Calendula: "do well with some shade during hot summers, but become leggy in too much shade".
  - Cosmos: "at least a half-day of direct sunlight".
  - Marigold: "French marigold prefers full sun to partial shade".
  - Fruiting crops, broccoli, kohlrabi, turnip, sunflower, zinnia, celosia: full sun.
- **S11** Virginia Cooperative Extension 426-312 (SPES-678), "Planning the Vegetable Garden" (2025), pp. 2–3. https://ext.vt.edu/content/dam/pubs_ext_vt_edu/426/426-312/SPES-678.pdf
  - "Require Bright Sunlight (8-hours full sun)": Beans, Broccoli, Cantaloupes, Cauliflower, Corn, Cucumbers, Eggplant, Okra, Onions, Peanuts, Peppers, Potatoes, Pumpkin, Squash, Strawberry, Sweet Potato, Tomatoes, Watermelons.
  - "Tolerate Partial Shade (6-hours full sun)": Beets, Brussels sprouts, Cabbage, Carrots, Celery, Chard, Collards, Spinach, Lettuce, Mustard, Parsley, Radish, Kale, Turnips. I checked the columns in the PDF layout text.
  - "Generally, fruit and seed crops need at least 8 hrs. direct sun. Leafy crops and some root crops need at least 6 hrs. of sun."
- **S12** Virginia 426-408, "Leafy Green Vegetables". https://www.pubs.ext.vt.edu/426/426-408/426-408.html
  - Lettuce: "Light: Sunny, tolerates shade; prefers shade in summer". Spinach: "Light: tolerates partial shade". Cooking greens: "Light: sunny, tolerates partial shade". Chards: "Light: tolerates light shade".
- **S13** Virginia 426-422, "Root Crops". https://www.pubs.ext.vt.edu/426/426-422/426-422.html
  - Beets and radish: "Light: Sunny, but tolerates partial shade". Carrots and parsnips: "Light: Sunny".
- **S14** Texas A&M EHT-077 (6/14), Table 2, p. 2. https://aggie-horticulture.tamu.edu/wp-content/uploads/sites/10/2013/09/EHT-077.pdf
  - "Require bright sunlight": Bean, Eggplant, Potato, Broccoli, Okra, Pumpkin, Cantaloupe, Onion, Squash, Cauliflower, Pea, Tomato, Cucumber, Pepper, Watermelon.
  - "Tolerate partial shade": Beet, Collard, Parsley, Brussels sprouts, Kale, Radish, Cabbage, Lettuce, Spinach, Carrot, Mustard, Turnip.
- **S15** New Hampshire Extension, Master Gardener Ch. 10 "Planting Vegetables". https://extension.unh.edu/sites/default/files/migrated_unmanaged_files/Resource003548_Rep5077.pdf
  - p. 26: "Generally, root crops and leaf crops can tolerate partial shade, but vegetables grown for their fruits generally need at least 8 hours of full, direct sunlight each day, and perform much better with 10 to 12 hours."
  - p. 29 container table: FS for bush beans, cucumbers, eggplant, bell peppers, summer squash, tomatoes and cherry tomatoes. FS/PS ("Full sun; tolerates partial shade") for beets, carrots, cabbage, Swiss chard, kale, green onions and turnips. PS ("Partial shade") for leaf lettuce and mustard greens.
- **S16** Colorado State, "Vegetable Gardening in Containers", Tables 1–2. https://extension.colostate.edu/resource/vegetable-gardening-in-containers/
  - "minimum direct sunlight per day": 8 hours for beets, broccoli, cabbage, cauliflower, kale, collards, carrots, kohlrabi, green onions, radish and turnips. 6 hours for chard, leaf lettuce and spinach. Full sun for all warm-season crops and peas.
  - Also: "Leafy and root vegetables prefer full sun but are tolerant of partial shade."
- **S17** Colorado State, "Colorado Vegetable Guide" 2.1. https://growgive.extension.colostate.edu/wp-content/uploads/sites/63/2021/01/Colorado-Vegetable-Guide-2.1.pdf
  - Beets: "need full sun but can tolerate partial shade". Cabbage: "full sun but can tolerate some shade". Cauliflower: "Sun, some shade can be tolerated". Lettuce: "Full sun to part shade". Peas: "Full sun to light shade". Swiss chard: "sun but can tolerate some shade".
  - Corn: "Minimum 8 hours of sun each day". Cucumber: "At least 8 hours of sun is necessary". Tomatoes: "at least eight hours of sunlight each day".
  - Full sun: broccoli, carrots, kohlrabi, onions, parsnips, radish, spinach, turnips, melons, eggplant, beans, squash.
- **S18** Clemson HGIC, "Planning a Garden". https://hgic.clemson.edu/factsheet/planning-a-garden/
  - "gardens should receive at least six hours of direct sun each day. Leafy vegetables can tolerate partial shade; vegetables that produce fruit, such as peppers and tomatoes, must be grown in full sun." "Plants grown for their leaves or roots can be grown in partial shade."
- **S19** Clemson HGIC, "Growing Annuals". https://hgic.clemson.edu/factsheet/growing-annuals/
  - "Most annuals need at least 6 hours of sun to flower well". Its "Annuals for Shade or Part Shade" list (ageratum, begonia, caladium, coleus, forget-me-not, impatiens, lobelia, monkey flower, New Guinea impatiens, woodland tobacco, pansy, wishbone flower) holds none of the eight Trellis flowers.
- **S20** RHS grow-your-own pages, `https://www.rhs.org.uk/vegetables/<crop>/grow-your-own`.
  - Kale: "It likes sun, but will also cope in light shade." Chard: "Choose a location in full sun, or with some light shade in summer." Spinach: "Choose a sowing site in sun or partial shade". Kohlrabi: "Some varieties will also grow in partial shade, especially in summer." Radishes: "Choose an open, sunny site, although light shade is acceptable for salad radishes in midsummer." Broccoli: "in sun or very light shade". Lettuce: "A sunny spot is usually best, but if sowing/planting in the middle of summer, some light shade is preferable during the hottest part of the day".
  - Peas: "Choose a warm, sunny, sheltered growing site". French beans: "Choose a warm, sunny growing site". Beetroot, cabbages, cauliflower: "Choose a sunny site". Carrots: "like sun". Parsnips: "open, sunny area". Turnips: "grow best in a sunny spot". Sweetcorn: "Cobs are unlikely to ripen if they're not in full sun." Aubergines: "need a warm, sheltered spot in full sun".
- **S21** RHS, "Best crops for shady garden spots". https://www.rhs.org.uk/garden-inspiration/grow-your-own/crops-for-shade
  - Coriander: "I now sow it in the cooling, humid shade of other plants, where it thrives." Chard: "will grow happily in light shade". Spinach: "spinach sown in spring for summer harvests will actually benefit from some shade".
- **S22** University of Georgia B1170, "Herbs in Southern Gardens". https://extension.uga.edu/publications/detail.html?number=B1170&title=herbs-in-southern-gardens
  - Light requirement: Basil "Full sun". Cilantro "Full sun, partial shade". Dill "Full sun". Parsley "Full sun, partial shade".
  - "Cilantro will tolerate either full sun or partial shade". "Dill requires full sun".
- **S23** Texas A&M EHT-094 (herbs), p. 3. https://aggie-horticulture.tamu.edu/wp-content/uploads/sites/10/2013/09/EHT094.pdf
  - "some, like parsley, accept partial shade". Parsley: "Bright sun to part shade".
- **S24** New Hampshire Extension, Ch. 16 "The Herb Garden", p. 11. https://extension.unh.edu/sites/default/files/migrated_unmanaged_files/Resource003548_Rep5083.pdf
  - "All basil can be grown in full or partial sun".
- **S25** Illinois Extension blog, "Herbs Offering Culinary and Habitat Enhancement" (2020-05-12). https://extension.illinois.edu/blogs/flowers-fruits-and-frass/2020-05-12-herbs-offering-culinary-and-habitat-enhancement
  - "Cilantro and Parsley should be planted in rich but well-drained soil, with full sun or partial sun (afternoon sun)." Parsley: "in full sun to part shade."
- **S26** Illinois Extension flower pages, `https://extension.illinois.edu/flowers/<name>`.
  - Celosia, cosmos, marigold, zinnia: "Exposure: Full Sun". Nasturtium: "Exposure: Full Sun, Partial Sun/Shade".
- **S27** Wisconsin Horticulture. https://hort.extension.wisc.edu/articles/nasturtium-tropaeolum-majus/ and https://hort.extension.wisc.edu/articles/calendula-calendula-officinalis/
  - Nasturtium: "Plant nasturtiums in well-drained soil in full sun. They will grow in partial shade but will not bloom well under those conditions."
  - Calendula: "Calendula is easy to grow in any well-drained soil in full sun."
- **S28** RHS sweet peas. https://www.rhs.org.uk/plants/lathyrus/sweet-peas and https://www.rhs.org.uk/plants/25520/lathyrus-odoratus/details
  - "Sweet peas are easy to grow in any fertile soil that drains easily, in full sun. They also won't flower well in shade."
  - Species page: "Grow in humus-rich, fertile, well-drained soil in full sun or light dappled shade."
- **S29** Maryland Extension, "Production of Celosia as a Cut Flower". https://extension.umd.edu/resource/production-celosia-cut-flower
  - "For cut flower field production, pick a location with a rich, deep, loamy soil and at least 8 hours of sunlight."
- **S30** UC Master Gardeners of Placer County (UC ANR), "Definitions of light requirements", quoting Illinois Extension. https://ucanr.edu/site/uc-master-gardeners-placer-county/article/definitions-light-requirements
  - "full sun is six or more hours of direct sunlight per day … Partial sun … Most references put this between 4-6 hours of sun a day. Partial shade … we will define it as 2-4 hours of sun per day. Shade … less than two hours of sunlight a day."

## Where sources disagree

- **Iowa State disagrees with itself.** The FAQ gives 3–4 hours for kale, chard and leaf lettuce. The 2025 guide gives 4–6 for those three, and 2–4 only for spinach and mustard. Kale has no second publisher at 3 (Cornell names collards, not kale), so kale goes to 4. Chard has Cornell as a second source, so it goes to 3.
- **"Full sun" on a crop page often means "best", not "only".** Maryland gives two figures in one sentence: "tolerates 4–6" and "grows best 6–8". The record should take the tolerated figure. The app's own word for falling short is "may struggle", not "fits".
- **Colorado State's container table (S16) is the strict outlier.** It gives 8 hours for kale, beets, carrots, radish, turnips and green onions. Colorado's own vegetable guide (S17) lets beets, cabbage, cauliflower, lettuce, peas and chard take some shade.
- **Virginia Tech (S11) uses "partial shade" for 6 hours.** Its scale is 8 hours for fruit and 6 for the "shade-tolerant" crops. It agrees with the leaf/fruit split but not with any figure below 6.
- **Fruiting crops: 6 or 8?** Most sources say 8 or more for fruit (Illinois, New Hampshire, Virginia, Colorado, Cornell 7–8). Maryland, NC State, Oregon State and Clemson give 6 as the floor. Keep 6. That is the floor the records already use, and the app's "6 to 8 hours" answer counts as 7.
- **Peas, broccoli and cauliflower are close calls.** About half the sources allow light shade, often only for summer. The pod or flower-head crop needs sun (NC State on peas: "need full sun to properly develop flowers and set fruit"). Keep 6 and add a conflict note.
- **Cilantro.** The record took Clemson's 6 because it was "the only one with hours behind it". Iowa State now gives 4–6 for coriander. With Maryland, NC State, Oregon State, Georgia, Illinois (blog) and the RHS leaning to shade, the record moves to 4.
- **Nasturtium** is a tie (Illinois and NC State allow shade; Wisconsin says it "will not bloom well"; Clemson leaves it off its shade list). It is grown for flowers, so it stays 6.
- **Celosia** keeps 8. Its only crop-specific figures are Minnesota's 8+ (from the record) and Maryland's 8 for cut-flower fields. NC State's and Illinois's "full sun" is their general definition, not a celosia figure.
- **How to write a disagreement in a record:** the existing `conflicts` list with `resolution: widened_range`, a note naming who said what, and the figure taken. Example: kale "3–4 (Iowa State FAQ) to 8 (Colorado State containers); the record takes 4, the figure Maryland, Illinois, Oregon State and Iowa State's 2025 guide share."

## What the old records got wrong

- **Swiss chard** read Maryland's sentence as "grows best" (6). Lettuce and spinach read the same pattern as "tolerates" (4). That inconsistency alone kept chard off the 4–6-hours list.
- **Kale, mustard and turnip** said no source publishes an hour count. Maryland's leafy-greens page gives 4–6 for collards, kale, mustard, turnips and pac choi (S5).
- **Beet** said Utah State "publishes no figure". Maryland's beet page gives 4–6 (S7).
- **Green onion** cited only Utah State's "grows best in full sun". Maryland says "Green onions will grow with 5 hours of sun per day" (S7).
