# 0089 — An autumn sowing is planned only when it can be carried through

Amends `decisions/0061`.

Parsley in Seattle was told to buy seed for a September sowing. The sowing card was then refused every
day, because an overwintering window is dated off `germination_days` and parsley marks it low. Sweet pea
in Seattle was sown in September, covered twelve times, and ended by a −2 °C night, because the window
never asked whether a half hardy plant lives through the place's winter.

## What changes

- A crop gets an overwintering window only when none of the fields its overwintering card cites is
  low confidence, the place is in or above `autumn_sowing_overwinters_from_zone`, and the engine would
  not end it in the place's winter.
- Otherwise the crop is planned for spring.
- The cold limit is the killing low of `decisions/0054`: an annual is not sown in autumn where the
  mean annual extreme minimum reaches it. A crop that carries over between seasons has no cold limit
  here. Tender and very tender never overwinter.

## What stays

- The zone check in `decisions/0061`.
- A crop with no `late_sowing_habit` of `overwinters_from_autumn_sowing` is untouched.

## Open

Whether sweet pea is half hardy is a question for a curator. Its record says it is.
