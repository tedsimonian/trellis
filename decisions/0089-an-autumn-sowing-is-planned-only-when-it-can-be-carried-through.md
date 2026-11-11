# 0089 — An autumn sowing is planned only when it can be carried through

Amends `decisions/0061`.

Parsley in Seattle was told to buy seed for a September sowing. The sowing card was then refused every
day, because an overwintering window is dated off `germination_days` and parsley marks it low. Sweet pea
in Seattle was sown in September, covered twelve times, and ended by a −2 °C night, because the window
never asked whether a half hardy plant lives through the place's winter.

## What changes

- A crop gets an overwintering window only when `germination_days` is not low confidence, the place
  is in or above `autumn_sowing_overwinters_from_zone`, and the place's mean annual extreme minimum is
  no colder than the crop's frost tolerance survives.
- Otherwise the crop is planned for spring.
- Hardy and very hardy crops have no cold limit here. Half hardy survives down to −3.9 °C, the
  25 F at which Cornell has sweet pea seedlings covered. Tender and very tender never overwinter.

## What stays

- The zone check in `decisions/0061`.
- A crop with no `late_sowing_habit` of `overwinters_from_autumn_sowing` is untouched.

## Open

Whether sweet pea is half hardy is a question for a curator. Its record says it is.
