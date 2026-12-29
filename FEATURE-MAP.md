# Feature map

Every feature a gardener can use in the Trellis journal, every product API route the phone talks to, and every admin dashboard page, how they are reached, and what proves they work. Start at "You open Trellis" and follow the arrows. An arrow's words are what the gardener taps or what happens.

Each box ends with its proof:

- ✓ names one proof per line: a test file, a check you run with `pnpm`, or a step in a verification skill under `.claude/skills`, written skill › feature › step.
- ✗ unproven means nothing checks it yet. That is a gap, not a promise. These boxes have a dashed orange border.

`pnpm feature-map:check` fails when a journal route in `native/shared/src/commonMain/kotlin/app/trellis/Route.kt`, a product API route in `apps/api`, or an admin dashboard view in `admin/public/app.js` is missing from this map, or when a proof it names does not exist. A box whose id is a journal route with dots turned to underscores, such as `setup_location` for `setup.location`, stands for that route. A `click` line names the screen file behind a journal box.

A gardener signs in on the cover with email and password or with Google. Sign-in stores a Supabase session.

The rebuild keeps each account's plants, garden spaces, credits, and any other offering limit in `rebuild.add_ons`. A signed-up account starts on the free tier: one garden space and up to 10 plants. Friends and family, a Trellis role stored on the person, hold unlimited garden spaces and plants. An admin can raise a free account's limits from the admin dashboard with no payment and no plan upgrade. An upgrade keeps the higher of the new plan and the limit the account already holds.

Today's page shows the tasks the account wrote for the garden's local day, one at a time, and the weather only when a reading for that day is present. The phones make up no tasks. A task shows only on the day it was written for, so an old frost task is never shown as tonight's. When no task is left to show, the page says one of three things: nothing is written for today yet, when the account has no page for the day; today's written tasks are done, when a page was written and every task on it was answered; or today's tasks could not be loaded, when the phone could not ask. While the app is open, the phone asks again every five minutes for a page that has not come, and at once when the signal returns, the app is reopened or a new day starts. An unanswered setup fact stays unanswered, and today opens only after the garden is saved on the phone.

The rebuild API keeps a signed-in gardener's journal photos in a private bucket. Each photo belongs to one day's page and, when it has one, to a task on that page. Only its owner can read or delete it, and the place it was taken is dropped before it is stored. Deleting the garden or the account deletes its photos. The phones do not send photos yet. Proof: `photo-routes.test.ts` and `photo-image.test.ts`.

```mermaid
flowchart LR
  classDef unproven fill:#fff3e6,stroke:#e8730c,stroke-dasharray:4 3,color:#1c1c1c
  open([You open Trellis])

  subgraph start [Getting started]
    cover["Cover: sign in or start a garden<br/>✓ RouteTest.kt<br/>✓ CoverLayoutTest.kt"]
    sign_in["Email and password on the cover. With no signal you stay signed in, and only a refusal from Supabase signs you out<br/>✓ SessionTest.kt<br/>✓ AuthSessionTest.kt"]
    google_sign_in["Sign in with Google on the cover<br/>✗ unproven"]:::unproven
    setup_location["Where is your garden? Use phone location<br/>✓ PlaceLookupTest.kt"]
    setup_location_typed["Location: type a real place<br/>✓ PlaceLookupTest.kt<br/>✓ SetupDraftTest.kt<br/>✓ SetupTruthTests.swift"]
    setup_start["Is this garden already growing?<br/>✓ SetupDraftTest.kt<br/>✓ RouteTest.kt"]
    setup_describe["Describe a garden already underway, by voice, text, or photo<br/>✗ unproven"]:::unproven
    setup_space["Outdoors, indoors, or greenhouse<br/>✓ RouteTest.kt"]
    setup_space_outdoors["What kind of outdoor place<br/>✗ unproven"]:::unproven
    setup_space_greenhouse["Glass house, lean-to, or polytunnel<br/>✗ unproven"]:::unproven
    setup_plants["Plants, written like a grocery list<br/>✗ unproven"]:::unproven
    setup_plants_add["Add a plant: recommended, then the catalogue<br/>✗ unproven"]:::unproven
    setup_plants_catalogue["The rest of the catalogue by name<br/>✓ pnpm catalogue:validate"]
    setup_plants_start["Seeds or young plants<br/>✓ SetupDraftTest.kt"]
    setup_container["One container: name, shape, material, place<br/>✓ writes.test.ts"]
    setup_spaces["Spaces, each with its containers and plants<br/>✗ unproven"]:::unproven
    setup_time["How much time, a number and a period, unanswered until chosen<br/>✓ writes.test.ts<br/>✓ SetupDraftTest.kt<br/>✓ SetupTruthTests.swift"]
    setup_review["Is this correct?<br/>✗ unproven"]:::unproven
    setup_loading["Loading: today opens once the garden is saved on the phone, and the account gets it as soon as there is signal<br/>✓ SetupDraftTest.kt<br/>✓ GardenSyncTest.kt"]
    restore["The garden and its past days, with each reason and note, come back on a new phone<br/>✓ GardenSyncTest.kt<br/>✓ AccountBookTest.kt<br/>✓ SetupTruthTests.swift"]
    account_unread["The account could not be read: Try again, before any setup question<br/>✓ GardenSyncTest.kt"]
    two_gardens["The phone and the account hold different gardens: choose one, then confirm<br/>✓ GardenSyncTest.kt"]
  end

  open -->|signed out| cover
  open -->|signed in, no saved garden| setup_location
  open -->|signed in, garden saved| today
  cover -->|email and password| sign_in
  cover -->|Continue with Google| google_sign_in
  sign_in -->|no saved garden| setup_location
  google_sign_in -->|no saved garden| setup_location
  setup_location -->|Use phone location, or Next with no place| setup_location_typed
  setup_location -->|a place is chosen, Next| setup_start
  setup_location_typed -->|choose a matching place, Next| setup_start
  setup_start -->|already growing, Next| setup_describe
  setup_start -->|a new garden, Next| setup_space
  setup_describe -->|Next| setup_space
  setup_space -->|Outdoors, Next| setup_space_outdoors
  setup_space -->|Greenhouse, Next| setup_space_greenhouse
  setup_space -->|Indoors, Next| setup_plants
  setup_space_outdoors -->|Next| setup_plants
  setup_space_greenhouse -->|Next| setup_plants
  setup_plants -->|Add a plant| setup_plants_add
  setup_plants_add -->|the rest of the catalogue| setup_plants_catalogue
  setup_plants_catalogue -->|Next| setup_plants
  setup_plants_add -->|Next| setup_plants
  setup_plants -->|Next| setup_plants_start
  setup_plants_start -->|Next| setup_container
  setup_container -->|Next| setup_spaces
  setup_spaces -->|Add a space| setup_space
  setup_spaces -->|Next| setup_time
  setup_time -->|Next| setup_review
  setup_review -->|Yes| setup_loading
  setup_loading -->|the garden is saved| today
  sign_in -->|a garden already on the account| restore
  google_sign_in -->|a garden already on the account| restore
  restore --> today
  sign_in -->|no answer from the account, and no garden on the phone| account_unread
  google_sign_in -->|no answer from the account, and no garden on the phone| account_unread
  account_unread -->|Try again, no saved garden| setup_location
  account_unread -->|Try again, a garden on the account| restore
  sign_in -->|a different garden on the account| two_gardens
  google_sign_in -->|a different garden on the account| two_gardens
  two_gardens --> today

  subgraph journal [Today's journal]
    today["Today: one task from the account, the garden day, weather only when known<br/>✓ JournalTaskTest.kt<br/>✓ HeldPageTest.kt<br/>✓ TodayPlanTests.swift<br/>✓ JournalPageTest.kt<br/>✓ GardenDayTest.kt<br/>✓ AccountJournalTest.kt"]
    today_empty["No task to show: nothing written yet, all done, or could not be loaded<br/>✓ JournalTaskTest.kt<br/>✓ TodayPlanTests.swift"]
    see_more["See more, when the task has more to say<br/>✗ unproven"]:::unproven
    how_to["How to, named for the task, when it has steps<br/>✗ unproven"]:::unproven
    footnote["An unfamiliar word opens a footnote<br/>✓ JournalPageTest.kt"]
    did_it["Did it, by a swipe or a button<br/>✓ JournalTaskTest.kt"]
    not_done["Not done: a sticky-note dialog asks why<br/>✗ unproven"]:::unproven
    next_task["The next task replaces the one just answered<br/>✓ JournalTaskTest.kt"]
    photos["A photo taped to the task<br/>✗ unproven"]:::unproven
    offline["Offline: answer the tasks already on the phone, and garden changes and marks are sent when signal returns<br/>✓ OfflineQueueTest.kt<br/>✓ JournalTaskTest.kt<br/>✓ GardenSyncTest.kt"]
    diary["Diary: every past day, older ones read from the account as it opens<br/>✓ AccountJournalTest.kt"]
    past["A past page, which can be changed<br/>✗ unproven"]:::unproven
    past_change["Changing a past page warns that later tasks may be redone<br/>✗ unproven"]:::unproven
  end

  today -->|no task to show| today_empty
  today -->|See more| see_more
  today -->|How to| how_to
  today -->|a dotted underline| footnote
  today -->|Did it| did_it
  today -->|Not done| not_done
  did_it --> next_task
  not_done --> next_task
  today -->|add a photo| photos
  today -->|no signal| offline
  today -->|Diary| diary
  diary -->|tap a day| past
  past -->|Change| past_change

  subgraph settings_pages [Settings]
    settings["Settings: themes, units, notifications, this garden, delete account, app version<br/>✗ unproven"]:::unproven
    settings_themes["Journal themes<br/>✗ unproven"]:::unproven
    settings_units["Units for temperature and length<br/>✗ unproven"]:::unproven
    settings_notifications["Notifications on or off<br/>✗ unproven"]:::unproven
    garden["This garden: spaces, containers, and plants, kept on the account<br/>✓ GardenSyncTest.kt"]
    garden_add_plant["Add a plant after setup<br/>✓ GardenSyncTest.kt"]
    garden_add_container["Add a container after setup<br/>✓ GardenSyncTest.kt"]
    garden_waiting["What the account does not hold yet: an old plant name to choose again, a container to finish<br/>✓ GardenSyncTest.kt<br/>✓ SetupTruthTests.swift"]
    garden_more_containers["Any more containers? Asked once<br/>✗ unproven"]:::unproven
    free_ceiling["Free plan: one space and up to 10 plants<br/>✗ unproven"]:::unproven
    delete_account["Delete account: Are you sure, I agree, hold<br/>✗ unproven"]:::unproven
    about_pages["Privacy, help, and licences, open in the browser<br/>✓ SitePagesTest.kt<br/>✓ SitePagesTests.swift"]
    sign_out["Sign out, back to the cover<br/>✗ unproven"]:::unproven
  end

  today -->|Settings| settings
  settings -->|Journal themes| settings_themes
  settings -->|Units| settings_units
  settings -->|Notifications| settings_notifications
  settings -->|This garden, the first time| garden_more_containers
  settings -->|This garden| garden
  garden_more_containers -->|Yes| garden_add_container
  garden_more_containers -->|Not now| garden
  garden -->|Add a plant| garden_add_plant
  garden -->|Add a container| garden_add_container
  garden -->|something is waiting| garden_waiting
  garden_waiting -->|choose the plant again| garden_add_plant
  garden_waiting -->|finish the container| garden_add_container
  garden_add_plant -->|the rest of the catalogue| setup_plants_catalogue
  garden -->|past the free plan| free_ceiling
  settings -->|Delete account| delete_account
  settings -->|Privacy, help, licences| about_pages
  settings -->|Sign out| sign_out
  sign_out --> cover
  delete_account --> cover

  subgraph api [Product API]
    api_get_health["GET /health<br/>✗ unproven"]:::unproven
    api_get_catalogue["GET /catalogue<br/>✓ pnpm catalogue:validate<br/>✓ advice.test.ts"]
    api_get_catalogue_id["GET /catalogue/:id<br/>✓ advice.test.ts"]
    api_get_places["GET /places<br/>✗ unproven"]:::unproven
    api_post_session["POST /session<br/>✗ unproven"]:::unproven
    api_get_garden["GET /garden<br/>✓ GardenSyncTest.kt"]
    api_post_garden["POST /garden: the whole garden at once, never a second one<br/>✓ writes.test.ts<br/>✓ listed-garden.test.ts<br/>✓ GardenSyncTest.kt"]
    api_delete_garden["DELETE /garden<br/>✓ GardenSyncTest.kt"]
    api_delete_garden_planting["DELETE /garden/plantings/:id<br/>✓ GardenSyncTest.kt"]
    api_get_flags["GET /flags<br/>✓ FlagReadingTest.kt<br/>✓ reading.test.ts"]
    api_get_flags_key["GET /flags/:key<br/>✓ reading.test.ts"]
    api_get_account_limits["GET /account/limits<br/>✗ unproven"]:::unproven
    api_post_garden_place["POST /garden/place<br/>✓ places.test.ts"]
    api_post_garden_time["POST /garden/time<br/>✓ writes.test.ts"]
    api_post_garden_spaces["POST /garden/spaces<br/>✓ writes.test.ts"]
    api_post_garden_containers["POST /garden/containers<br/>✓ writes.test.ts"]
    api_post_garden_plantings["POST /garden/plantings<br/>✓ writes.test.ts<br/>✓ GardenSyncTest.kt"]
    api_get_journal_today["GET /journal/today<br/>✓ AccountJournalTest.kt"]
    api_get_journal_days["GET /journal/days: past days with an answer<br/>✓ AccountJournalTest.kt"]
    api_post_journal_answers["POST /journal/answers: the first answer to a task is kept<br/>✓ journal-routes.test.ts<br/>✓ GardenSyncTest.kt"]
    api_delete_account["DELETE /account<br/>✗ unproven"]:::unproven
  end

  setup_plants_catalogue -->|names from the public catalogue| api_get_catalogue
  setup_location_typed -->|place lookup| api_get_places
  setup_loading -->|the finished garden| api_post_garden
  restore -->|the garden| api_get_garden
  restore -->|newest past days| api_get_journal_days
  diary -->|older past days| api_get_journal_days
  garden -->|a container added| api_post_garden_containers
  garden -->|a plant added| api_post_garden_plantings
  garden -->|a plant removed| api_delete_garden_planting
  settings -->|Delete garden| api_delete_garden
  today -->|today's page, once a session is accepted| api_get_journal_today
  did_it -->|now, or when signal returns| api_post_journal_answers
  not_done -->|now, or when signal returns| api_post_journal_answers

  subgraph admin [Admin dashboard]
    admin_sign_in["Staff sign-in with a Supabase account<br/>✗ unproven"]:::unproven
    admin_overview["Overview<br/>✗ unproven"]:::unproven
    admin_usage["Usage<br/>✗ unproven"]:::unproven
    admin_cost["Cost and tokens<br/>✗ unproven"]:::unproven
    admin_failures["Failures<br/>✗ unproven"]:::unproven
    admin_latency["Latency<br/>✗ unproven"]:::unproven
    admin_flags["Flags, read-only, linked to PostHog<br/>✗ unproven"]:::unproven
    admin_users["Users<br/>✗ unproven"]:::unproven
    admin_user["One user, notes, and add-on limits<br/>✗ unproven"]:::unproven
    admin_offerings["Offerings<br/>✗ unproven"]:::unproven
    admin_payments["Payments, read-only<br/>✗ unproven"]:::unproven
    admin_roles["Staff roles<br/>✗ unproven"]:::unproven
    admin_audit["Audit trail<br/>✗ unproven"]:::unproven
  end

  admin_sign_in -->|sign in as staff| admin_overview
  admin_overview -->|Usage| admin_usage
  admin_overview -->|Cost and tokens| admin_cost
  admin_overview -->|Failures| admin_failures
  admin_overview -->|Latency| admin_latency
  admin_overview -->|Flags| admin_flags
  admin_overview -->|Users| admin_users
  admin_users -->|tap a user| admin_user
  admin_user -->|raise a limit| admin_offerings
  admin_overview -->|Offerings| admin_offerings
  admin_overview -->|Payments| admin_payments
  admin_overview -->|Staff roles| admin_roles
  admin_overview -->|Audit trail| admin_audit

  click cover "native/androidApp/src/main/java/app/trellis/android/screens/CoverScreen.kt"
  click setup_location "native/androidApp/src/main/java/app/trellis/android/screens/SetupScreens.kt"
  click setup_location_typed "native/androidApp/src/main/java/app/trellis/android/screens/SetupScreens.kt"
  click setup_start "native/androidApp/src/main/java/app/trellis/android/screens/SetupBookScreens.kt"
  click setup_describe "native/androidApp/src/main/java/app/trellis/android/screens/SetupBookScreens.kt"
  click setup_space "native/androidApp/src/main/java/app/trellis/android/screens/SetupScreens.kt"
  click setup_space_outdoors "native/androidApp/src/main/java/app/trellis/android/screens/SetupScreens.kt"
  click setup_space_greenhouse "native/androidApp/src/main/java/app/trellis/android/screens/SetupScreens.kt"
  click setup_plants "native/androidApp/src/main/java/app/trellis/android/screens/SetupScreens.kt"
  click setup_plants_add "native/androidApp/src/main/java/app/trellis/android/screens/SetupScreens.kt"
  click setup_plants_catalogue "native/androidApp/src/main/java/app/trellis/android/screens/SetupScreens.kt"
  click setup_plants_start "native/androidApp/src/main/java/app/trellis/android/screens/SetupBookScreens.kt"
  click setup_container "native/androidApp/src/main/java/app/trellis/android/screens/SetupLaterScreens.kt"
  click setup_spaces "native/androidApp/src/main/java/app/trellis/android/screens/SetupLaterScreens.kt"
  click setup_time "native/androidApp/src/main/java/app/trellis/android/screens/SetupLaterScreens.kt"
  click setup_review "native/androidApp/src/main/java/app/trellis/android/screens/SetupLaterScreens.kt"
  click setup_loading "native/androidApp/src/main/java/app/trellis/android/screens/LoadingScreen.kt"
  click today "native/androidApp/src/main/java/app/trellis/android/screens/TodayScreen.kt"
  click past "native/androidApp/src/main/java/app/trellis/android/screens/TodayScreen.kt"
  click diary "native/androidApp/src/main/java/app/trellis/android/screens/DiarySettingsScreens.kt"
  click settings "native/androidApp/src/main/java/app/trellis/android/screens/DiarySettingsScreens.kt"
  click settings_themes "native/androidApp/src/main/java/app/trellis/android/screens/DiarySettingsScreens.kt"
  click settings_units "native/androidApp/src/main/java/app/trellis/android/screens/DiarySettingsScreens.kt"
  click settings_notifications "native/androidApp/src/main/java/app/trellis/android/screens/DiarySettingsScreens.kt"
  click garden "native/androidApp/src/main/java/app/trellis/android/screens/ConfirmScreens.kt"
  click garden_add_plant "native/androidApp/src/main/java/app/trellis/android/screens/SetupScreens.kt"
  click garden_add_container "native/androidApp/src/main/java/app/trellis/android/screens/SetupLaterScreens.kt"
  click garden_more_containers "native/androidApp/src/main/java/app/trellis/android/screens/SetupBookScreens.kt"
```
