# Which catalogue records can support coach advice?

The evidence behind `started_as`, `place_needs`, `jobs`, `spacing` and `risks` in
`data/catalogue/*.yaml`. Every page was read on 2026-12-26 from its fetched text.
A figure is stored only when that page states it. A missing figure stays null.

Advice is withheld until a record holds a sourced start, place needs, and jobs.
Spacing and risks are optional. A listed plant may omit figures it does not yet
have.

## The answer

All 160 catalogue records now hold a sourced start, place needs, and jobs.
Spacing is stored on 79 records. Risks are stored on 14 records, and only where
a local-advice file already names that crop.

No horticultural figure was invented. Where a page gives a range, the stored
centimetre figure is the lower published bound, converted at 2.54 cm to the
inch. Where two sources, or two sentences on one page, disagree, spacing stays
null. Where a page splits spacing by type, spacing stays null.

## How a source was chosen

University of Minnesota Extension home-garden pages first, matching the 36
records that already supported advice. Then Utah State University Extension,
the Royal Horticultural Society, North Carolina State Extension, and UF/IFAS.
Kiwi uses NC State _Actinidia deliciosa_ and the RHS kiwi grow-your-own page.
The Minnesota kiwiberry page is _A. kolomikta_ and was not used.

Yam culture is the archival UF/IFAS HS686 page: tuber pieces, 18 inches apart
in 42 inch rows, vines on a trellis, harvest 10 to 11 months later.

## Spacing left null

These 81 records keep spacing null, because the consulted pages disagree,
split by type or method, or publish no single distance:

african-violet, aloe-vera, alyssum, apple, avocado, banana, basil, bay,
beetroot, borage, boston-fern, celeriac, celery, celosia, chamomile, chervil,
chrysanthemum, coconut, cornflower, cranberry, currant, dahlia, date, fennel,
fig, geranium, ginger, gladiolus, gooseberry, grapefruit, horseradish,
hyacinth, hydrangea, impatiens, lavender, lemon, lily, lime, lovage, lupin,
mango, marigold, marjoram, melon, mulberry, nasturtium, okra, olive, orange,
orchid, oregano, peace-lily, pear, peony, petunia, pineapple, pomegranate,
poppy, pothos, quince, raspberry, rhubarb, rose, rosemary, sage, savory,
shallot, snake-plant, snapdragon, southern-pea, spider-plant, stevia,
strawberry, sunflower, sweet-pea, taro, thyme, tulip, turmeric, watermelon,
zinnia.

Melon spacing stays null because Minnesota sows seed groups 18 to 24 inches
apart and plants potted seedlings about two feet apart. Watermelon spacing
stays null because Utah plants seed mounds 4 feet apart and transplants 2 feet
apart in the row.

Jerusalem artichoke stores 30 cm between plants. Row spacing stays null
because the same RHS page allows rows as close as 30 cm for a block, or at
least 1 m if access between rows is needed.

Elderberry stores the row layout: 2 feet between plants and 6 feet between
rows. The same page also allows about 4 feet in all directions as a landscape
plant.

## Risks

A risk group is stored only when a `data/local-advice` file already names the
crop in a `crops` array. Rebuild ids map from those older names: tomato from
cherry-tomato, pepper from sweet-pepper, chilli from chili, melon from
cantaloupe. Pumpkin is named in Minnesota fact text and omitted from the
crops arrays, so pumpkin keeps `risks: null`.

| Plant                       | Place records                        |
| --------------------------- | ------------------------------------ |
| tomato                      | Flagstaff, Seville, Seoul, Minnesota |
| pepper                      | Seoul, Minnesota                     |
| chilli                      | Seoul                                |
| melon                       | Flagstaff                            |
| kale, broccoli, cauliflower | Minnesota                            |
| cabbage                     | Minnesota, Korea                     |
| cucumber, courgette         | Flagstaff, Seville, Minnesota        |
| squash                      | Flagstaff, Minnesota                 |
| watermelon                  | Flagstaff                            |
| radish                      | Korea                                |
| aubergine                   | Minnesota                            |

Risk sources are the same extension pages those local-advice files already cite.
