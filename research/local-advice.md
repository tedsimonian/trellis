# What local insects, diseases and wildlife do the curated places rest on?

The evidence behind `data/local-advice/*.yaml`. The original five places were read
on 2026-12-24. The places added later were read on 2026-12-26 from fetched text.
A fact is stored only when that page states it. A place with no file is thin
sources, never a guessed pest list.

How a pest warning interrupts the day is still undecided, so these records are
stored for later coaching and do not become cards.

## The places

| File                 | Match                      | Why that match                                                                                              |
| -------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `44.98_-93.26.yaml`  | climate cell and Minnesota | University of Minnesota Extension writes for Minnesota vegetable crops and gardens                          |
| `35.14_-111.67.yaml` | climate cell only          | The Arizona pages name northern Arizona, Flagstaff, and elevations above 6,000 feet, not the whole state    |
| `33.45_-112.07.yaml` | climate cell only          | Maricopa County pages write for Phoenix-area gardens; Arizona vegetable pages are not applied to Flagstaff  |
| `37.39_-5.98.yaml`   | climate cell only          | RAIF writes for Andalucía protected crops, and the 2026 rabbit resolution names the municipality of Sevilla |
| `37.57_126.98.yaml`  | climate cell and Seoul     | Seoul Agricultural Technology Center and Seoul city hall write for Seoul                                    |
| `49.28_-123.12.yaml` | climate cell only          | City of Vancouver and Lower Mainland pages name Vancouver, not the rest of British Columbia                 |
| `kr.yaml`            | country KR                 | The Rural Development Administration pest pages say nationwide                                              |
| `bc.yaml`            | admin1 British Columbia    | The provincial Home and Garden Pest Management Guide writes for British Columbia                            |
| `ga.yaml`            | admin1 Georgia             | University of Georgia Extension writes for Georgia and the Southeast                                        |
| `ma.yaml`            | admin1 Massachusetts       | UMass Extension fact sheets write for Massachusetts home gardens                                            |
| `or.yaml`            | admin1 Oregon              | Oregon State University Extension writes for Oregon gardens                                                 |
| `co.yaml`            | admin1 Colorado            | Colorado State University Extension writes for Colorado gardens                                             |

A Phoenix garden in Arizona does not receive the Flagstaff records. A Flagstaff
garden does not receive the Phoenix records. A Busan garden receives the Korea
records and not the Seoul wild-boar record. A Kelowna garden receives the
British Columbia records and not the Vancouver Japanese-beetle record.

## Minnesota

University of Minnesota Extension, _Common insects in vegetable crops_:
cabbage maggot, flea beetle, diamondback moth, imported cabbage worm, cabbage
looper, striped cucumber beetle, squash bug, squash vine borer. The page says
cabbage loopers do not overwinter in Minnesota and migrate north around
midsummer. The printed scientific name under striped cucumber beetle is the
flea-beetle name, so that record stores no scientific name.

University of Minnesota Extension, _Disease and insect management for vegetable
crops_: clubroot on brassicas; powdery mildew and bacterial wilt on cucurbits;
early blight and late blight on tomato; Colorado potato beetle and tomato
hornworm on solanaceous crops.

University of Minnesota Extension, _How to manage deer damage on trees and other
plants_: white-tailed deer feed on gardens; rabbits browse with a neat angled
cut.

## Flagstaff and high-elevation Arizona

University of Arizona Cooperative Extension az2209b: aphids, grasshoppers, flea
beetles and squash bugs are common in northern Arizona; deer, elk, pocket
gophers and squirrels may eat plants or dig. Flagstaff is named at or above
7,000 feet.

AZ1282, _Growing Tomatoes Above 6000 Foot Elevations in Arizona_: few tomato
diseases; nematodes in old garden soils; aphids; tomato hornworms and tomato
fruitworms.

AZ1033, _Powdery Mildew_: at higher elevations the fungi appear with new spring
foliage and may continue until late fall; cucurbit powdery mildew is named in
vegetable gardens, including cantaloupe, squashes and other cucurbits.

Yavapai County pages on vegetable pests, cottontails and garden critters were
read and not stored. Those pages write for Yavapai County, not Flagstaff and
not Phoenix.

## Phoenix and Maricopa County

University of Arizona Cooperative Extension az1005, _Vegetable Planting Calendar
for Maricopa County_: delay fall planting until whitefly populations decline;
tomato marks V, F, T and N for Verticillium wilt, Fusarium wilt, tobacco mosaic
virus and nematodes.

AZ2157, _Organic-Allowed Insecticide Options for the Management of Six Major
Insect Pests in Arizona's Vegetable Crops_: diamondback moth, beet armyworm,
pale striped flea beetle, _Bemisia tabaci_, green peach aphid and western
flower thrips on Arizona vegetable crops. Trials were at the Yuma Agricultural
Center. The records match the Phoenix climate cell and are not applied to
Flagstaff or the rest of Arizona.

AZ1187, _Root-knot Nematode_: the most widespread plant-parasitic nematodes on
Arizona landscape and garden plants; swellings on squash roots and chile
pepper.

No Phoenix wildlife fact is stored. The Arizona wildlife pages that were read
write for Yavapai County or for rural Arizona in general, not for a Phoenix
garden.

## Seville

Junta de Andalucía RAIF, whitefly on protected crops: _Bemisia tabaci_ and
_Trialeurodes vaporariorum_; sap feeding; _Bemisia tabaci_ transmits tomato
yellow leaf curl virus.

RAIF, tomato bacterial speck: _Pseudomonas syringae_ on greenhouse tomato;
20 to 25 °C and at least 24 hours of high humidity.

BOJA resolution of 28 May 2026 and the Junta news note: locally high wild-rabbit
populations damaged crops; Sevilla is a listed Sevilla municipality.

These pages speak for Andalucía or for listed municipalities, so the records
match the Seville climate cell and are not applied to the rest of Spain.

## Seoul and Korea

Seoul Agricultural Technology Center, 7 December 2026: no occurrence report of
tomato brown rugose fruit virus in Seoul. The companion page names tomato and
pepper as hosts and contact spread. The standing is `not_reported`.

Seoul city hall, 18 May 2026: wild boar appear in the city, especially around
Bukhansan; food waste and unauthorised cultivation are named among the causes.

NCPMS, striped flea beetle _Phyllotreta striolata_: nationwide on young brassica
seedlings, including napa cabbage, radish and cabbage.

NCPMS, mosaic of napa cabbage: CMV, TuMV and RMV; April through October. The
catalogue has no napa-cabbage record, so the fact stores no crop slug.

## Vancouver and British Columbia

City of Vancouver, _Japanese beetle_: first detected in the False Creek area of
Vancouver in 2017; the 2026 regulated area remains; adults feed on flowers,
foliage and fruit; fruit and vegetable gardens are named among the places the
beetle can damage. The record matches the Vancouver climate cell.

Province of British Columbia, _Pests of Vegetables_: aphids, flea beetles,
cabbage maggot, tomato hornworm, brown marmorated stink bug, cucurbit powdery
mildew and tomato spotted wilt. Clubroot occurs in the Lower Mainland, so that
fact matches the Vancouver climate cell.

Province of British Columbia, _Birds and Mammals around the Home_: mule deer
throughout most of the province and white-tailed deer in the Southern Interior;
eastern cottontails common in the Lower Fraser Valley and on Vancouver Island.
The cottontail fact matches the Vancouver climate cell. The deer fact matches
admin1 British Columbia.

## Georgia

University of Georgia Extension Circular 1054, _Troubleshooting Vegetable
Production Problems in the Southeast_: diamondback moth, imported cabbageworm,
squash vine borer, hornworms, spotted cucumber beetles, flea beetles, squash
bugs, early blight, late blight and cucurbit powdery mildew.

University of Georgia Extension, _Are deer eating your garden?_: Georgia
whitetail deer eat home garden plants; browsed stems look jagged or torn.

University of Georgia Extension, _Rabbits can be rascally foes in the garden_:
the eastern cottontail damages vegetables in Georgia gardens.

The circular writes for the Southeast and Georgia, so the records match admin1
Georgia.

## Massachusetts

UMass Extension, _Insect Management in the Home Vegetable Garden_: aphids,
Colorado potato beetle, flea beetle, Japanese beetle, cabbage looper, imported
cabbage worm, squash vine borer, squash bug and tomato hornworm.

UMass Extension, _Disease Management in the Home Vegetable Garden_: striped
cucumber beetle and bacterial wilt on cucurbits; early blight and late blight
on tomato; club root on cole crops; powdery mildew on cucurbits.

UMass Extension, _Wildlife, Excluding and Repelling Problem Wildlife from the
Garden_: deer, rabbits and woodchucks damage Massachusetts vegetable gardens.

## Oregon

Oregon State University Extension, _Growing Your Own_: cabbage maggot, flea
beetle, cutworm, aphids, cucumber beetle and cabbage worm in Oregon vegetable
gardens. Garden symphylans are named on that page and are not stored, because
local advice kinds are insect, disease and wildlife.

Oregon State University Extension, _Powdery Mildew on Vegetables_: first
appears in Oregon in spring and early summer; hosts include tomato, cucurbits,
brassicas and lettuce.

Oregon State University Extension, _Deer and Elk_: browsing damage in Pacific
Northwest gardens; vegetable gardens may need protection.

## Colorado

Colorado State University Extension, _Flea Beetles_: dozens of species in
Colorado; shotholes on foliage; hosts include tomatoes, cabbage, broccoli,
beans, radishes, beets and lettuce.

Colorado Vegetable Guide, for backyard gardeners in all regions of Colorado:
tomato hornworms alarm home gardeners by size and appetite.

Colorado State University Extension, _What's going on with my veggies?_:
powdery mildew on squash, cucumber, beans, peas and carrots; tomato blight;
tomato spotted wilt virus.

Colorado State University Extension, _Preventing Deer Damage_: browsing deer
damage plants; in urban areas home landscapes may become the major food
source. The Complete 7.248 Vegetable Gardening PDF returned HTTP 500 when
fetched, so no rabbit or other Colorado wildlife fact from that file is
stored.
