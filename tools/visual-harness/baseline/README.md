# The frozen pictures

The other side of `pnpm shots compare`, checked in.

One picture per app surface per palette, taken with `pnpm shots baseline`, which is `pnpm shots app` writing into this directory instead of the output one.
The file names are the same on both sides, so a pair is one name read out of two directories.

Beside each picture is a `.txt` of the same name holding the words that screen was drawing when the shutter went.
It is the half of the comparison that can see a sentence swapped for another sentence, which no measure over pixels can; `../README.md` holds the three merged copy changes that measured why.
A copy change therefore arrives in a pull request as a text diff a person can read, and a reading is checked before it is blessed for the same reason a picture is.

**A reading opens by naming the picture it was read off, and the two are one freeze.**
The head is `picture sha256:<digest>` and a blank line, so a picture refrozen without its reading, a reading refrozen without its picture and a refresh committed half at a time are all one fault.
`pnpm shots compare` refuses such a pair rather than judging it, and `../src/frozen-together.test.ts` walks this directory in `pnpm test`, so a half-freeze fails the branch that carries it.
On 24 August 2026 every reading here was committed sixteen commits after the picture beside it, five surfaces were stale that way, and the comparison reported all 134 pairs as matching; `../README.md` holds that in full.

**A green comparison against these means the app has not changed since they were taken.**
**It does not mean the app matches the design.**
`../README.md` says that in full, and carries the register of what was already wrong on the day they were frozen.

They are committed because a comparison with nothing to compare against has nothing to say, and because a workflow has to be able to judge a pull request without taking a reference of its own.

Refresh them with `pnpm shots baseline`, and think first: it makes every current rendering correct by definition.
Refresh one surface with `pnpm shots baseline --surface <name>`, which is what a deliberate correction wants.
Do not edit a picture or a reading here by hand, and do not add one that did not come out of that command.
Commit every file a refresh wrote and never a subset of them, because a reading and the picture it names are one act.
