# 0088 — Frost and heat cards are never cut from the day

Amends `decisions/0064`. Also sharpens the order in `decisions/0043`.

A frost or heat card shared the top rank with every weather task, and sorted among them by deadline.
A frost card due in two days sat below watering due today, and with four other tasks it was cut to
behind the More button.

## What changes

- Frost and heat cards rank above every other task. Watering and hardening keep the weather rank,
  under them.
- The day's list holds every frost and heat card the phone can draw, even past `DAY_MAX_CARDS`.
  The list is `DAY_MAX_CARDS` long, or as long as those cards, whichever is more.
- The morning digest counts the list the same way, so its "and 3 more" matches the day.

## What this rules out

- A frost or heat card behind the More button.
- A frost or heat card below a routine task on the same day.
