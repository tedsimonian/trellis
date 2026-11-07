# What do the crop-record bounds rest on?

The evidence behind the figures in `packages/crop-schema/src/bounds.ts` and
`packages/task-engine/src/capacity.ts`, and what `decisions/0083` rests on.

## The answer

Each bound below sits just clear of the most extreme figure an extension source
publishes, converted to metric. Inches are converted at 25.4 mm, so 1 inch is
2.54 cm.

## Bounds with one source

| Bound                            | Figure                 | Source and reasoning                                                                                 |
| -------------------------------- | ---------------------- | ---------------------------------------------------------------------------------------------------- |
| `SUCCESSION_INTERVAL_DAYS_BOUND` | floor 3 days           | Maryland Extension gives radish five days, the shortest published interval. The floor sits under it. |
| `WATER_MM_PER_WEEK_BOUND`        | max 140 mm             | Utah State gives sweet corn up to 5.5 inches a week, which is 139.7 mm.                              |
| `SPACING_CM_BOUND`               | floor 1 cm, max 300 cm | Clemson sows radish seed an inch apart. A large-vined winter squash stands at five feet.             |

## `SOW_DEPTH_MM_BY_CATEGORY`

| Category           | Max   | Source and reasoning                                                                                                        |
| ------------------ | ----- | --------------------------------------------------------------------------------------------------------------------------- |
| `vegetable_fruit`  | 51 mm | Utah State plants watermelon seed 1 to 2 inches deep. Two inches is 50.8 mm.                                                |
| `legume`           | 80 mm | Utah State publishes half an inch to an inch for the garden pea. Half an inch is 12.7 mm, which the floor of 12 sits under. |
| `flowering_annual` | 51 mm | Iowa State direct seeds the sunflower 1 to 2 inches deep. Two inches is 50.8 mm.                                            |

## `FAMILY_MIN_ROOTING_DEPTH_CM`

Each floor is the shallowest depth NC State Extension's Table 18-1 publishes for
the family.

| Family          | Floor   | Source and reasoning                                                                                 |
| --------------- | ------- | ---------------------------------------------------------------------------------------------------- |
| `brassica`      | 10.2 cm | Radish and mustard greens, 4 to 6 inches. 4 inches is 10.2 cm.                                       |
| `solanaceae`    | 30.5 cm | Tomato, 12 to 24 inches. 12 inches is 30.5 cm.                                                       |
| `lamiaceae`     | 10.2 cm | Herbs generally, a 4 inch to 6 inch pot. 4 inches is 10.2 cm.                                        |
| `cucurbit`      | 20.3 cm | Cucumber, 8 inches, the shallowest cucurbit in the table. 8 inches is 20.3 cm.                       |
| `amaranthaceae` | 10.2 cm | Spinach, 4 to 6 inches. 4 inches is 10.2 cm.                                                         |
| `apiaceae`      | 15.2 cm | Celery, shallow rooted at 6 to 12 inches in the UC Master Gardener passage. 6 inches is 15.2 cm.     |
| `asteraceae`    | 15.2 cm | Lettuce, 6 to 8 inches. 6 inches is 15.2 cm.                                                         |
| `fabaceae`      | 20.3 cm | Beans, 8 to 10 inches, shallower than the 12 inches the table gives peas. 8 inches is 20.3 cm.       |
| `allium`        | 15.2 cm | Scallions, 6 inches, deeper than the 4 inches for green garlic. 6 inches is 15.2 cm.                 |
| `poaceae`       | 15.2 cm | Sweet corn, shallow rooted at 6 to 12 inches in the UC Master Gardener passage. 6 inches is 15.2 cm. |

## `DEPTH_ROUNDING_CM`

Curated depth minimums are whole inches from extension sources converted to
centimetres. The same twenty-four inches is written 60.96 in one table and 60 in
another. A tolerance of 1 cm covers the gap.
