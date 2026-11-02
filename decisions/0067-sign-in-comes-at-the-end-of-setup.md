# 0067 — Sign-in comes at the end of setup

## What was chosen

A gardener who is not signed in lands on the first setup question, not on a sign-in screen. Setup
runs signed out. Its last screen is "Save your garden", with Continue with Google, and the first
task list comes after it. `apps/app/src/screens/onboarding-screen.tsx` draws both modes.

## Setup before an account

- Town search and the climate archive call Open-Meteo directly, so setup needs no account.
- The setup draft is already kept on the phone (`decisions/0060`), so the answers wait there until
  sign-in.
- Units come from the phone's region while signed out. The draft records the units it was answered
  in, and the garden is built in those units. An account with no garden takes them over when setup
  finishes.
- A sign-in that fails after the tree swap returns the gardener to "Save your garden" with the
  failure shown.
- The first step carries "Already have an account? Sign in" for a gardener who has a garden
  already. It opens a Welcome back screen with Continue with Google.
- A phone that has signed out opens Welcome back instead, with Continue with Google first and "Start a
  new garden" as the way into setup. A fresh install still opens setup. The phone remembers the
  sign-out until the next sign-in.

## Saving the garden

`create_garden` still runs after sign-in and still goes straight to Supabase. Signing in swaps the
signed-out tree for the signed-in one, so `apps/app/src/garden/setup-handoff.ts` carries the intent
across the swap. The signed-in tree writes the garden from the draft once `ensure_profile` has
finished, because `create_garden` needs the profile row.

## An account that already has a garden

The account's garden wins. The garden just set up is dropped, the draft is cleared, and a note says
"You already had a garden, so I kept that one." Nothing from the draft is merged into the account.
The same note shows when the phone already holds a garden for the account that signs in.

## What this rules out

A garden that lives only on the phone, with a later upload, is not built. Setup answers are the
only thing kept signed out.
