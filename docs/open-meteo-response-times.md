# What the two Open-Meteo hosts answer in, and what onboarding may wait

Onboarding reads two hosts and a gardener waits for both.
`climateFor` derives a climate cell from the reanalysis archive when the place question is answered, and `forecastFor` reads the live forecast when the flow finishes.
Each read is bounded by a per-attempt ceiling in `apps/app/src/onboarding/season-for.ts`, and the shared retry policy in `packages/open-meteo/src/read.ts` asks three times, so what a gardener actually sits through is that ceiling three times over plus 400 ms of backoff.

Both ceilings had been reasoned about rather than measured.
Thirty seconds for the archive and ten for the forecast were set from the size of what was being asked for, which is the right instinct and the wrong resolution: it says the archive is bigger than the forecast without saying how much slower either one is.
PR #159 gave the forecast the same retry the archive had, which turned each ceiling into a third of a gardener's wait, and named this as the thing it had deliberately not decided.

This is the measurement that decides it.
Taken 2026-08-18 from Seoul over a fixed line, round trip 137 ms to both hosts.

**Result: the archive is genuinely slow and the forecast is genuinely fast, and the two ceilings were provisioned the other way round.**
The archive answered a cold coordinate in up to 16.95 s against a 30 s ceiling, so it had 1.8 times its measured worst.
The forecast answered every one of sixteen requests within 40 ms of 1.13 s against a 10 s ceiling, so it had 8.6 times its measured worst.

## What was asked for

The two URLs the app itself builds, with the same variables, the same window and the same models.

| Read                | Endpoint                                | What it asks for                                                                                 |
| ------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Archive             | `archive-api.open-meteo.com/v1/archive` | `temperature_2m_min` and `soil_temperature_0_to_7cm_mean`, `era5_land`, 1995-01-01 to 2024-12-31 |
| Forecast, aggregate | `api.open-meteo.com/v1/forecast`        | nine daily variables, 7 days                                                                     |
| Forecast, members   | `api.open-meteo.com/v1/forecast`        | two daily variables across four national models, 7 days                                          |

The archive window is `climateNormalWindow` on the day of the measurement, which is the last thirty complete years the archive is guaranteed to hold.
The two forecast requests are the pair `fetchForecast` issues together, so the read costs one of them rather than both.

**A gardener's archive read is a cold read by construction.**
`climateFor` sends the coordinate it was given rather than the rounded cell key, and the vendor caches on the URL, so the first request for a garden is the first request for that URL.
That is why the derivation below reads the cold figures, and the repeated coordinates are recorded only to show what the vendor's own cache is worth.

## What the archive answered in

Nineteen coordinates, each asked for once, chosen to be unlike each other and spread across the archive's grid rather than clustered.
`total` is the whole request including DNS, connection, TLS and the body; `first byte` is where the host's own work ends.
Every body was between 241 kB and 252 kB.

| Coordinate                 | Total   | First byte |
| -------------------------- | ------- | ---------- |
| Seoul, 37.57 126.98        | 2.15 s  | 1.71 s     |
| Berlin, 52.52 13.40        | 2.83 s  | 2.36 s     |
| Delhi, 28.61 77.21         | 3.46 s  | 3.03 s     |
| Toronto, 43.65 -79.38      | 4.01 s  | 3.57 s     |
| Sao Paulo, -23.55 -46.63   | 5.10 s  | 4.64 s     |
| Mexico City, 19.43 -99.13  | 5.46 s  | 5.03 s     |
| Prague, 50.09 14.42        | 9.23 s  | 8.79 s     |
| Ottawa, 45.42 -75.70       | 9.87 s  | 9.39 s     |
| Paris, 48.86 2.35          | 10.72 s | 10.26 s    |
| Lima, -12.05 -77.04        | 11.18 s | 10.74 s    |
| Seville, 37.39 -5.99       | 11.52 s | 11.08 s    |
| Lisbon, 38.72 -9.14        | 12.28 s | 11.81 s    |
| Anchorage, 61.22 -149.90   | 14.55 s | 14.07 s    |
| Johannesburg, -26.20 28.05 | 14.62 s | 14.15 s    |
| Reykjavik, 64.13 -21.90    | 14.67 s | 14.23 s    |
| Wellington, -41.29 174.78  | 15.31 s | 14.86 s    |
| Singapore, 1.35 103.82     | 16.29 s | 15.86 s    |
| Nairobi, -1.29 36.82       | 16.40 s | 15.92 s    |
| Moscow, 55.75 37.62        | 16.95 s | 16.50 s    |

**The slow end is a shoulder rather than an open tail**, which is what makes the slowest measured figure safe to derive a ceiling from without a margin bolted on top of it.
Seven of the nineteen landed between 14.55 s and 16.95 s and none went past it, so the spread is bounded at the top even though it is a factor of nearly eight overall.
The seven sit on five continents, so it is not a regional effect either.

## What the forecast answered in

Sixteen reads at eight of the same coordinates, which is the pair `fetchForecast` issues together.
Every one of them landed between **1.120 s and 1.160 s**, and every body was between 1,168 and 1,228 bytes.

Three things come out of the two tables.

**The archive is a computation and the forecast is a lookup.**
The archive spends nearly all of its time before the first byte: 16.50 s of Moscow's 16.95 s, with the 248 kB body taking 0.45 s.
The forecast's whole 1.13 s is 0.98 s of DNS, connection, TLS and one round trip, so the host's own share is under 200 ms.
Sixteen forecast reads landed inside a 40 ms band while nineteen archive reads spread over a factor of nearly eight.

**A repeat of a completed archive read is about five times faster, and an abandoned one buys nothing.**
Paris took 10.72 s cold and 2.09 s six minutes later, and Minneapolis, requested three times, answered in 2.16 s, 1.85 s and 1.74 s, so the vendor does keep an answer it finished computing.
It was worth asking whether a first attempt cut off by the ceiling leaves the answer warm for the retry, because if it did, a ceiling set under the honest answer would cost one wasted attempt rather than a failure.
It does not.

| Coordinate                  | First attempt, cut off at 3 s | Retry, immediately after |
| --------------------------- | ----------------------------- | ------------------------ |
| Barcelona, 41.39 2.17       | abandoned                     | 1.72 s                   |
| Stockholm, 59.33 18.07      | abandoned                     | 12.40 s                  |
| Buenos Aires, -34.60 -58.38 | abandoned                     | 8.34 s                   |

Two of the three paid the full cold price a second time.
So a ceiling set below what the host honestly needs costs that ceiling **and then a whole cold read after it**, and it spends two of the free tier's heavy requests to do it.
That is what makes too low worse than too high here, and it is why neither figure below leans on the retry to succeed.

**A fifth archive request inside two minutes is refused.**
Four went through, and the fifth and every one after it came back 429 with a 94 byte body in 1.12 s.
The free tier weights a request by how much it asks for, and thirty years of two daily variables is a heavy one, so the whole sample was taken a minute apart.
`RETRYABLE_STATUSES` already excludes 429 for exactly this reason, so a refusal is a failure on the first attempt rather than after three.

## The link the measurement was taken on

Measured on the forecast host, twice, identical to a millisecond.

| Stage       | Cumulative | Cost    |
| ----------- | ---------- | ------- |
| DNS         | 0.145 s    | 0.145 s |
| TCP connect | 0.282 s    | 0.137 s |
| TLS         | 0.843 s    | 0.561 s |
| First byte  | 1.121 s    | 0.278 s |

The TCP handshake is one round trip, so the round trip to both hosts is **137 ms**.
Everything before the host's own work is 0.980 s, which is 7.2 round trips, and it is the same on the archive host: TLS completed at 0.860 s there.

## Deriving the two ceilings

**A per-attempt ceiling bounds an honest answer. It is not a patience budget.**
Patience is spent on the whole read, and the retry policy fixes that at three attempts, so the ceiling is the only lever onboarding has and it moves the wait in threes.

That cuts both ways, which is why neither figure is chosen.

Above the slowest honest answer, every extra second buys nothing.
A host that answers has already answered; the seconds past that point are only ever spent on a host that was never going to answer, and they are spent three times.

Below it, a host that is alive and working is cut off, and that does not save the wait.
The gardener is handed the ruled failure card and their one move is to press the control again, so the whole wait is paid twice and a failure is added to it.
Too low is worse than too high, and that asymmetry is what sets the direction of the rounding below.

So each ceiling is the slowest that host was measured to answer, carried onto a mobile link, rounded up to the next whole second.

The mobile link is Chrome DevTools' Fast 3G profile, 562.5 ms round trip and 1.6 Mbit/s down, which is the industry's standard stand-in for a usable but poor mobile connection.
Carrying a measurement onto it means three terms, because they scale differently:

- **Setup and request**, 7.2 round trips, which becomes 7.2 x 0.5625 = **4.05 s**.
- **The host's own work**, which a link cannot change, taken at the slowest measured: **15.52 s** for the archive and **0.18 s** for the forecast.
- **The body**, at 1.6 Mbit/s, which is 200 kB/s: **1.24 s** for the archive's 248 kB, and nothing for the forecast's 1.2 kB, which is under one packet.

| Read     | Setup and request | Host's own work | Body   | Derived | Ceiling  |
| -------- | ----------------- | --------------- | ------ | ------- | -------- |
| Archive  | 4.05 s            | 15.52 s         | 1.24 s | 20.81 s | **21 s** |
| Forecast | 4.05 s            | 0.18 s          | 0.00 s | 4.23 s  | **5 s**  |

## What a gardener waits, before and after

Three attempts, so the worst case is the ceiling three times over plus 400 ms of backoff.

| Caller                                       | Per-attempt ceiling     | Worst case           |
| -------------------------------------------- | ----------------------- | -------------------- |
| Onboarding, the place question (archive)     | 30 s to 21 s            | 90.4 s to **63.4 s** |
| Onboarding, the finish (forecast)            | 10 s to 5 s             | 30.4 s to **15.4 s** |
| `pnpm climate:derive`, `pnpm weather:record` | 20 s default, unchanged | 60.4 s, unchanged    |

The command line is deliberately untouched.
It has nobody watching it, and its own default is `TRELLIS_REQUEST_TIMEOUT_MS` in `packages/config/src/env.ts`, which one number serves for both hosts because a script does not care which of them is slow.

**The forecast read is the one that could be made to fit an attention span, and now does.**
Ten seconds is the published limit for keeping somebody's attention on what they are doing, from Miller 1968 by way of Nielsen 1993, and it is the whole read that has to fit rather than one attempt.
The forecast reads in 1.16 s and survives one blink in 2.3 s, so the common case and the blink both sit inside that limit, and only a host that has gone dark takes it past.

**The archive read cannot be made to fit it, and shortening the ceiling further would not change that.**
Its own work is 15.5 s at the slowest coordinate measured, which is already past ten seconds before a phone has been reached.
That is why most of the ninety seconds was never slack.
What the product does about a wait that cannot fit is unchanged and is the design system's answer rather than this file's: the control that started the read carries its own working state for as long as it runs, and a host that stays dark ends on the ruled failure card with every answer kept.

## Reproducing it

Nothing in this file is checked by a test, because every figure in it is a live network measurement and this repository's suite deliberately needs no service and no credential.
What the tests do pin is the two ceilings themselves, in `apps/app/src/onboarding/season-for.test.ts`, so a later edit cannot lengthen a gardener's wait without failing.

To take the measurement again, request the three URLs at the top of this file with `curl -w '%{time_total} %{time_starttransfer} %{size_download}'` at coordinates nobody has asked for lately, and leave a minute between archive requests so the free tier does not refuse the fifth.
