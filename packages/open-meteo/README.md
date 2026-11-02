# @trellis/open-meteo

One function that reads a URL from Open-Meteo and hands back what came out of it.
It holds the retry rule and the names Open-Meteo gives each daily series, and nothing else. `@trellis/climate` and `@trellis/weather`
read it, and nothing in it knows what a forecast is.

## What it does

`readOpenMeteo(url, timeoutMs)` takes a `URL` and a per-attempt timeout and returns the
parsed JSON body as `unknown`. The caller builds the URL and the caller gives the body a
shape. It calls the platform `fetch` and declares no dependency of its own.

It reads up to three times, pausing only before the last attempt.

| What comes back                 | What it does   |
| ------------------------------- | -------------- |
| No answer, the timeout included | Reads again    |
| 500, 502 or 504                 | Reads again    |
| A body that is not JSON         | Reads again    |
| Any other status, 429 included  | Throws at once |

When every attempt fails it throws, naming the path it asked for and what went wrong last.

It calls no endpoint on its own. `packages/climate/src/archive.ts` builds `/v1/archive`,
`packages/weather/src/observed.ts` reuses that same builder, and
`packages/weather/src/open-meteo.ts` builds `/v1/forecast` twice and reads both at once.
The hosts they start from are in `packages/config/src/env.ts`.

The free plan of [Open-Meteo](https://open-meteo.com/) is for non-commercial use only,
which gates releasing rather than being a preference.

## Contributing

The read is `packages/open-meteo/src/read.ts`, the names are
`packages/open-meteo/src/daily-variables.ts`, and `packages/open-meteo/src/index.ts` only
re-exports them. `RETRYABLE_STATUSES` says what is
worth another read and `READ_ATTEMPTS` says how many. Anything about what a response means
belongs in the caller that parses it, not here. There is no command. `pnpm typecheck` and
`pnpm lint` both cover this package.
