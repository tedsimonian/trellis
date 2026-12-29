---- MODULE GardenerJourney ----

VARIABLES screen, signedIn, signedOutHere, phoneGarden, accountGarden, setup, told

vars == <<screen, signedIn, signedOutHere, phoneGarden, accountGarden, setup, told>>

Init ==
    /\ screen = "opening"
    /\ signedIn \in BOOLEAN
    /\ signedOutHere \in IF signedIn THEN {FALSE} ELSE BOOLEAN
    /\ phoneGarden \in IF signedIn THEN BOOLEAN ELSE {FALSE}
    /\ accountGarden \in IF phoneGarden THEN {TRUE} ELSE BOOLEAN
    /\ setup = "none"
    /\ told = FALSE

Account == <<signedIn, signedOutHere, phoneGarden, accountGarden>>

TheAppOpens ==
    /\ screen = "opening"
    /\ screen' = CASE ~signedIn /\ ~signedOutHere -> "questions"
                   [] ~signedIn /\ signedOutHere -> "signIn"
                   [] signedIn /\ phoneGarden -> "app"
                   [] OTHER -> "reading"
    /\ UNCHANGED <<Account, setup, told>>

YouAnswerEveryQuestion ==
    /\ screen = "questions"
    /\ screen' = "save"
    /\ setup' = "answered"
    /\ UNCHANGED <<Account, told>>

YouTapBack ==
    /\ screen = "save"
    /\ screen' = "questions"
    /\ UNCHANGED <<Account, setup, told>>

YouAskToSignIn ==
    /\ screen = "questions"
    /\ screen' = "signIn"
    /\ UNCHANGED <<Account, setup, told>>

YouStartANewGarden ==
    /\ screen = "signIn"
    /\ screen' = "questions"
    /\ UNCHANGED <<Account, setup, told>>

YouSignInWithEmail ==
    /\ screen \in {"save", "signIn"}
    /\ screen' = "reading"
    /\ signedIn' = TRUE
    /\ signedOutHere' = FALSE
    /\ accountGarden' \in BOOLEAN
    /\ setup' = IF screen = "save" THEN "held" ELSE setup
    /\ UNCHANGED <<phoneGarden, told>>

YouSignInWithGoogle ==
    /\ screen \in {"save", "signIn"}
    /\ screen' = "reading"
    /\ signedIn' = TRUE
    /\ signedOutHere' = FALSE
    /\ accountGarden' \in BOOLEAN
    /\ setup' = IF screen = "save" THEN "held" ELSE setup
    /\ UNCHANGED <<phoneGarden, told>>

YouMustConfirmYourEmail ==
    /\ screen = "signIn"
    /\ screen' = "confirmEmail"
    /\ UNCHANGED <<Account, setup, told>>

YouOpenTheConfirmationLink ==
    /\ screen = "confirmEmail"
    /\ screen' = "reading"
    /\ signedIn' = TRUE
    /\ signedOutHere' = FALSE
    /\ accountGarden' \in BOOLEAN
    /\ UNCHANGED <<phoneGarden, setup, told>>

YouForgetYourPassword ==
    /\ screen = "signIn"
    /\ screen' = "resetEmail"
    /\ UNCHANGED <<Account, setup, told>>

YouOpenTheResetLink ==
    /\ screen = "resetEmail"
    /\ screen' = "newPassword"
    /\ UNCHANGED <<Account, setup, told>>

YouSaveANewPassword ==
    /\ screen = "newPassword"
    /\ screen' = "reading"
    /\ signedIn' = TRUE
    /\ signedOutHere' = FALSE
    /\ accountGarden' \in BOOLEAN
    /\ UNCHANGED <<phoneGarden, setup, told>>

YouGoBackToSignIn ==
    /\ screen \in {"confirmEmail", "resetEmail", "newPassword"}
    /\ screen' = "signIn"
    /\ UNCHANGED <<Account, setup, told>>

YourGardenComesBack ==
    /\ screen = "reading"
    /\ accountGarden
    /\ screen' = "app"
    /\ phoneGarden' = TRUE
    /\ setup' = IF setup = "held" THEN "setAside" ELSE setup
    /\ told' = (setup = "held")
    /\ UNCHANGED <<signedIn, signedOutHere, accountGarden>>

YourAccountHasNoGarden ==
    /\ screen = "reading"
    /\ ~accountGarden
    /\ screen' = "accountSetup"
    /\ UNCHANGED <<Account, setup, told>>

TheReadFails ==
    /\ screen = "reading"
    /\ screen' = "outOfReach"
    /\ UNCHANGED <<Account, setup, told>>

YouTryAgain ==
    /\ screen = "outOfReach"
    /\ screen' = "reading"
    /\ UNCHANGED <<Account, setup, told>>

YouFinishSettingUp ==
    /\ screen = "accountSetup"
    /\ screen' = "app"
    /\ accountGarden' = TRUE
    /\ phoneGarden' = TRUE
    /\ setup' = IF setup = "held" THEN "saved" ELSE "none"
    /\ UNCHANGED <<signedIn, signedOutHere, told>>

SignedOut ==
    /\ screen' = "signIn"
    /\ signedIn' = FALSE
    /\ signedOutHere' = TRUE
    /\ phoneGarden' = FALSE
    /\ setup' = IF setup = "held" THEN "answered" ELSE "none"
    /\ told' = FALSE
    /\ UNCHANGED accountGarden

YouSignOut == screen \in {"outOfReach", "app"} /\ SignedOut

YouUseAnotherAccount == screen = "accountSetup" /\ SignedOut

YouRemoveYourLastSpace ==
    /\ screen = "app"
    /\ screen' = "accountSetup"
    /\ phoneGarden' = FALSE
    /\ accountGarden' = FALSE
    /\ setup' = "none"
    /\ told' = FALSE
    /\ UNCHANGED <<signedIn, signedOutHere>>

YouDeleteYourAccount ==
    /\ screen = "app"
    /\ screen' = "questions"
    /\ signedIn' = FALSE
    /\ signedOutHere' = FALSE
    /\ phoneGarden' = FALSE
    /\ accountGarden' = FALSE
    /\ setup' = "none"
    /\ told' = FALSE

Next ==
    \/ TheAppOpens
    \/ YouAnswerEveryQuestion
    \/ YouTapBack
    \/ YouAskToSignIn
    \/ YouStartANewGarden
    \/ YouSignInWithEmail
    \/ YouSignInWithGoogle
    \/ YouMustConfirmYourEmail
    \/ YouOpenTheConfirmationLink
    \/ YouForgetYourPassword
    \/ YouOpenTheResetLink
    \/ YouSaveANewPassword
    \/ YouGoBackToSignIn
    \/ YourGardenComesBack
    \/ YourAccountHasNoGarden
    \/ TheReadFails
    \/ YouTryAgain
    \/ YouFinishSettingUp
    \/ YouSignOut
    \/ YouUseAnotherAccount
    \/ YouRemoveYourLastSpace
    \/ YouDeleteYourAccount

Spec == Init /\ [][Next]_vars

NeverAskedToSetUpAgain == screen = "accountSetup" => ~accountGarden

ASetUpIsNeverDroppedQuietly == setup = "setAside" => told

OnlyASignedInGardenerSeesAGarden == screen = "app" => signedIn /\ phoneGarden

====
