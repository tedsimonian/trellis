# First setup

A gardener who has no account answers where the garden is, where it grows, how much sun it gets, which plants they want and how much time they have. The app derives frost dates and a plan for each answer, with no server. It stops at a prompt to sign in and save.

## Sub-features

- `place-find` turns a typed town into suggestions and then into frost dates.
- `space-pick` asks whether the garden is indoors, outdoors or in a greenhouse.
- `sun-answer` takes the sun hours, including "Not sure".
- `plants-pick` lists plants with a start date and adds three on "Pick 3 for me".
- `start-method` shows how each plant starts.
- `planters-pick` shows the planters chosen for the plants.
- `time-pick` asks for the weekly time and offers "Start growing".
- `save-prompt` asks the gardener to sign in before anything is kept.

## How to get to it (user POV)

- Open the app with no account on the phone. The first screen is "Where is your garden?".
- Choose "Already have an account? Sign in" from the first screen for the sign-in screen instead.

## Driving it with drive.sh

Preconditions:

- `trellis-verify.sh up web` printed `web ready`, and `trellis-verify.sh doctor` shows no `FAIL`.
- The machine can reach `geocoding-api.open-meteo.com`. The town search is a live call to a public read-only service.
- `drive.sh open` then `drive.sh reset` ran, so the page shows "Where is your garden?".

- **Place.** Type a town. Run `drive.sh fill textbox "Town or ZIP code" "Minneapolis"`. Buttons for each match appear, the first named "Minneapolis, Minnesota".
- **Choose the place.** Run `drive.sh click button "Minneapolis, Minnesota"`. The page shows `Last spring frost: about April` and `First fall frost: about October`, and a line ending "growing days". Run `drive.sh save first-setup place`.
- **Space.** Run `drive.sh click button "Next"`. The heading is "Where will it grow?". Run `drive.sh click button "Outdoors"`.
- **Sun.** The heading is "How much sun does it get?". Run `drive.sh click button "Not sure"`. This is the path that must leave the sun hours unanswered rather than defaulted.
- **Plants.** The heading is "Plan for spring". Run `drive.sh click button "Pick 3 for me"`, then `drive.sh expect "3 picked"`. Run `drive.sh save first-setup plants`.
- **Start method.** Run `drive.sh click button "3 picked · Next"`. The heading is "How will you start each plant?" and each of three plants has a line naming how it starts.
- **Planters.** Run `drive.sh click button "Next"`. The heading is "What will they grow in?" and the planters name how many plants each holds.
- **Time.** Run `drive.sh click button "Next"`. The heading is "How much time do you have?". Run `drive.sh click button "Start growing"`.
- **Save prompt.** The heading is "Save your garden", with the place, "3 planters" and "3 plants" listed and a "Continue with Google" button. Run `drive.sh expect "Save your garden"` and `drive.sh save first-setup save-prompt`.
- **Back out.** Run `drive.sh click button "Back"`. The time question returns with no sign-in attempted.

## Gotchas

- The frost dates come from the app's own derivation, not a read of `data/climate`. They sat one day from the committed Minneapolis cell. Assert the month and a growing-day line, not an exact date.
- The plan wording depends on today's date. Late in the year the page says the season is over and plans for spring. Do not assert the plant start dates.
- "Continue with Google" cannot complete on web: the sign-in module is not implemented there. The journey ends at the prompt, and the console shows the module warning. That is expected, not a failure.
- The first suggestion list needs a pause after typing. `drive.sh fill` waits 1.5 seconds. If the buttons are missing, run `drive.sh snap` again before retrying.
- The console shows `ERR_UNSAFE_PORT` errors for the analytics calls the launch script points at port 9, one `ERR_CONNECTION_REFUSED` for the local Supabase address nothing serves, a warning that no flags came back, and warnings from `expo-notifications` and the Google sign-in module. None changed an answer. Treat any other error as a finding.
- The app writes a no-break space inside some phrases, such as "3 planters". `drive.sh` turns each into a plain space, so type a plain space in an `expect`.
- The page keeps answers in browser storage. Run `drive.sh reset` before each recipe or a half-answered setup resumes.
