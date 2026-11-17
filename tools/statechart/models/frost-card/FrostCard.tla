---- MODULE FrostCard ----
EXTENDS Naturals

CONSTANTS FirstDay, LastNight, LastDay

VARIABLES today, night, life, said, leftOn, answered

vars == <<today, night, life, said, leftOn, answered>>

Init ==
    /\ today = FirstDay
    /\ night \in FirstDay..LastNight
    /\ life = "listed"
    /\ said = "frost"
    /\ leftOn = 0
    /\ answered = FALSE

Open == life \in {"listed", "putOff"}

CameToday == today = FirstDay

MadeAgainFromTheForecast == CameToday /\ life \in {"listed", "putOff", "done"}

TheForecastReaches == Open \/ MadeAgainFromTheForecast

Leaves(to) ==
    /\ life' = IF life = "done" THEN "answerGone" ELSE to
    /\ leftOn' = today

Stays == UNCHANGED <<life, leftOn>>

YouTapDone ==
    /\ life = "listed"
    /\ life' = "done"
    /\ answered' = TRUE
    /\ UNCHANGED <<today, night, said, leftOn>>

YouTapNotToday ==
    /\ life = "listed"
    /\ life' = "putOff"
    /\ UNCHANGED <<today, night, said, leftOn, answered>>

AForecastSaysFrost ==
    /\ TheForecastReaches
    /\ said' = "frost"
    /\ UNCHANGED <<today, night, life, leftOn, answered>>

AForecastSaysClear ==
    /\ TheForecastReaches
    /\ said' = "clear"
    /\ IF CameToday \/ night > today THEN Leaves("cleared") ELSE Stays
    /\ UNCHANGED <<today, night, answered>>

AForecastGoesQuiet ==
    /\ TheForecastReaches
    /\ IF CameToday THEN Leaves("dropped") ELSE Stays
    /\ UNCHANGED <<today, night, said, answered>>

AForecastMovesTheFrost ==
    /\ TheForecastReaches
    /\ said' = "moved"
    /\ Leaves("swapped")
    /\ UNCHANGED <<today, night, answered>>

TheNightPasses == Open /\ night = today

ANewDayComes ==
    /\ today < LastDay
    /\ today' = today + 1
    /\ life' = IF TheNightPasses THEN "missed" ELSE IF life = "putOff" THEN "listed" ELSE life
    /\ leftOn' = IF TheNightPasses THEN today ELSE leftOn
    /\ UNCHANGED <<night, said, answered>>

TheSeasonEnds == today = LastDay /\ UNCHANGED vars

Next ==
    \/ YouTapDone
    \/ YouTapNotToday
    \/ AForecastSaysFrost
    \/ AForecastSaysClear
    \/ AForecastGoesQuiet
    \/ AForecastMovesTheFrost
    \/ ANewDayComes
    \/ TheSeasonEnds

Spec == Init /\ [][Next]_vars

AnAnsweredCardStays == answered => life = "done"

NeverTakenOffOnItsLastDay == life = "cleared" => leftOn < night

SilenceIsNotAThaw == life \in {"cleared", "swapped", "dropped", "answerGone"} => said \in {"clear", "moved"}

====
