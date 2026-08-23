# The pair that measured the blind spot

Two real captures of `task-detail-expanded` in the light palette, one commit apart, with nothing between them but a sentence.

`before` is the frozen picture as it stood at 7a6c81a. It reads:

> The ground is warm enough now, at 55°F against the 40°F this crop needs.

`after` is the frozen picture as ce6d1bc left it, from the same command on the same machine. It reads:

> This is the stretch of the year this crop goes in outdoors, and it wants the ground at 40°F.

The two score shape 0.975 and colour 1.000, which clears both floors, so the comparison reported the pair as matching and the run printed "Nothing drifted".
That is the whole reason `src/words.ts` exists, and `src/words.test.ts` holds the number so that nobody tries to catch this class of change by moving the structural floor.

They are here rather than in `baseline/`, which holds only what a fresh capture is laid over.
Nothing captures or refreshes them: they are a measurement, and a measurement is not re-taken.
