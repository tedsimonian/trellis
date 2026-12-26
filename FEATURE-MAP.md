# Feature map

Every feature a gardener can use in the Trellis journal, every product API route the phone talks to, and every admin dashboard page, how they are reached, and what proves they work. Start at "You open Trellis" and follow the arrows. An arrow's words are what the gardener taps or what happens.

Each box ends with its proof:

- ✓ names one proof per line: a test file, a check you run with `pnpm`, or a step in a verification skill under `.claude/skills`, written skill › feature › step.
- ✗ unproven means nothing checks it yet. That is a gap, not a promise. These boxes have a dashed orange border.

`pnpm feature-map:check` fails when a journal route in `native/shared/src/commonMain/kotlin/app/trellis/Route.kt`, a product API route in `apps/api`, or an admin dashboard view in `admin/public/app.js` is missing from this map, or when a proof it names does not exist. A box whose id is a journal route with dots turned to underscores, such as `setup_location` for `setup.location`, stands for that route. A `click` line names the screen file behind a journal box.

Sign-in is the cover, in flight. Clerk is being replaced, so this map does not describe cover sign-in behaviour.

The rebuild keeps each account's plants, garden spaces, credits, and any other offering limit in `rebuild.add_ons`. A signed-up account starts on the free tier: one garden space and up to 10 plants. An admin can raise a free account's limits from the admin dashboard with no payment and no plan upgrade. An upgrade keeps the higher of the new plan and the limit the account already holds.

```mermaid
flowchart LR
  classDef unproven fill:#fff3e6,stroke:#e8730c,stroke-dasharray:4 3,color:#1c1c1c
  open([You open Trellis])

  subgraph start [Getting started]
    cover["Cover, in flight<br/>✓ RouteTest.kt<br/>✓ CoverLayoutTest.kt"]
    setup_location["Where is your garden? Use phone location<br/>✓ PlaceLookupTest.kt"]
    setup_location_typed["Location: type a real place<br/>✓ PlaceLookupTest.kt"]
    setup_space["Outdoors, indoors, or greenhouse<br/>✓ RouteTest.kt"]
    setup_space_outdoors["What kind of outdoor place<br/>✗ unproven"]:::unproven
    setup_space_greenhouse["Glass house, lean-to, or polytunnel<br/>✗ unproven"]:::unproven
    setup_plants["Plants, written like a grocery list<br/>✗ unproven"]:::unproven
    setup_plants_add["Add a plant: recommended, then the catalogue<br/>✗ unproven"]:::unproven
    setup_plants_catalogue["The rest of the catalogue by name<br/>✓ pnpm catalogue:validate"]
    setup_container["One container: name, shape, material, place<br/>✓ writes.test.ts"]
    setup_spaces["Spaces, each with its containers and plants<br/>✗ unproven"]:::unproven
    setup_time["How much time, a number and a period<br/>✓ writes.test.ts"]
    setup_review["Is this correct?<br/>✗ unproven"]:::unproven
    setup_loading["Loading, while the first jobs are prepared<br/>✗ unproven"]:::unproven
    existing_garden["An existing garden, described by voice or text<br/>✗ unproven"]:::unproven
    restore["The garden comes back on a new phone<br/>✗ unproven"]:::unproven
  end

  open -->|signed out| cover
  open -->|signed in, no saved garden| setup_location
  open -->|signed in, garden saved| today
  cover -->|in flight, then setup or today| setup_location
  setup_location -->|Use phone location, or Next with no place| setup_location_typed
  setup_location -->|a place is chosen| setup_space
  setup_location_typed -->|choose a matching place, Next| setup_space
  setup_space -->|Outdoors, Next| setup_space_outdoors
  setup_space -->|Greenhouse, Next| setup_space_greenhouse
  setup_space -->|Indoors, Next| setup_plants
  setup_space_outdoors -->|Next| setup_plants
  setup_space_greenhouse -->|Next| setup_plants
  setup_plants -->|Add a plant| setup_plants_add
  setup_plants_add -->|the rest of the catalogue| setup_plants_catalogue
  setup_plants_catalogue -->|Next| setup_plants
  setup_plants_add -->|Next| setup_plants
  setup_plants -->|Next| setup_container
  setup_container -->|Next| setup_spaces
  setup_spaces -->|Add a space| setup_space
  setup_spaces -->|Next| setup_time
  setup_time -->|Next| setup_review
  setup_review -->|Yes| setup_loading
  setup_loading -->|the garden is saved| today
  setup_location -->|describe a garden already underway| existing_garden
  cover -->|in flight, garden already on the account| restore
  restore --> today

  subgraph journal [Today's journal]
    today["Today: one pending task, date, weather<br/>✓ JournalTaskTest.kt"]
    see_more["See more<br/>✗ unproven"]:::unproven
    how_to["How to, named for the task<br/>✗ unproven"]:::unproven
    footnote["An unfamiliar word opens a footnote<br/>✗ unproven"]:::unproven
    did_it["Did it, by a swipe or a button<br/>✓ JournalTaskTest.kt"]
    not_done["Not done: a sticky-note dialog asks why<br/>✗ unproven"]:::unproven
    next_task["The next task replaces the one just answered<br/>✓ JournalTaskTest.kt"]
    photos["A photo taped to the task<br/>✗ unproven"]:::unproven
    offline["Offline: mark tasks already generated<br/>✓ OfflineQueueTest.kt<br/>✓ JournalTaskTest.kt"]
    diary["Diary: every past day<br/>✗ unproven"]:::unproven
    past["A past page, which can be changed<br/>✗ unproven"]:::unproven
    past_change["Changing a past page warns that later tasks may be redone<br/>✗ unproven"]:::unproven
  end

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
    settings["Settings: themes, units, notifications, this garden, delete account<br/>✗ unproven"]:::unproven
    settings_themes["Journal themes<br/>✗ unproven"]:::unproven
    settings_units["Units for temperature and length<br/>✗ unproven"]:::unproven
    settings_notifications["Notifications on or off<br/>✗ unproven"]:::unproven
    garden_book["This garden: spaces, containers, and plants<br/>✗ unproven"]:::unproven
    add_after_setup["Add a plant, container, or space after setup<br/>✗ unproven"]:::unproven
    free_ceiling["Free plan: one space and up to 10 plants<br/>✗ unproven"]:::unproven
    delete_account["Delete account: Are you sure, I agree, hold<br/>✗ unproven"]:::unproven
    about_pages["Privacy, help, and licences, open in the browser<br/>✗ unproven"]:::unproven
    sign_out["Sign out, back to the cover<br/>✗ unproven"]:::unproven
  end

  today -->|Settings| settings
  settings -->|Journal themes| settings_themes
  settings -->|Units| settings_units
  settings -->|Notifications| settings_notifications
  settings -->|This garden| garden_book
  garden_book -->|Add a plant, container, or space| add_after_setup
  add_after_setup -->|past the free plan| free_ceiling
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
    api_get_garden["GET /garden<br/>✗ unproven"]:::unproven
    api_get_flags["GET /flags<br/>✓ FlagReadingTest.kt<br/>✓ reading.test.ts"]
    api_get_flags_key["GET /flags/:key<br/>✓ reading.test.ts"]
    api_get_account_limits["GET /account/limits<br/>✗ unproven"]:::unproven
    api_post_garden_place["POST /garden/place<br/>✗ unproven"]:::unproven
    api_post_garden_time["POST /garden/time<br/>✓ writes.test.ts"]
    api_post_garden_spaces["POST /garden/spaces<br/>✓ writes.test.ts"]
    api_post_garden_containers["POST /garden/containers<br/>✓ writes.test.ts"]
    api_post_garden_plantings["POST /garden/plantings<br/>✗ unproven"]:::unproven
    api_get_journal_today["GET /journal/today<br/>✗ unproven"]:::unproven
    api_delete_account["DELETE /account<br/>✗ unproven"]:::unproven
  end

  setup_plants_catalogue -->|names from the public catalogue| api_get_catalogue
  setup_location_typed -->|place lookup| api_get_places
  today -->|today's page, once a session is accepted| api_get_journal_today

  subgraph admin [Admin dashboard]
    admin_sign_in["Staff sign-in, in flight<br/>✗ unproven"]:::unproven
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

  admin_sign_in -->|in flight| admin_overview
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
  click setup_space "native/androidApp/src/main/java/app/trellis/android/screens/SetupScreens.kt"
  click setup_space_outdoors "native/androidApp/src/main/java/app/trellis/android/screens/SetupScreens.kt"
  click setup_space_greenhouse "native/androidApp/src/main/java/app/trellis/android/screens/SetupScreens.kt"
  click setup_plants "native/androidApp/src/main/java/app/trellis/android/screens/SetupScreens.kt"
  click setup_plants_add "native/androidApp/src/main/java/app/trellis/android/screens/SetupScreens.kt"
  click setup_plants_catalogue "native/androidApp/src/main/java/app/trellis/android/screens/SetupScreens.kt"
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
```
