# The frozen pictures

The other side of `pnpm shots compare`, checked in.

One picture per app surface per palette, taken with `pnpm shots baseline`, which is `pnpm shots app` writing into this directory instead of the output one.
The file names are the same on both sides, so a pair is one name read out of two directories.

**A green comparison against these means the app has not changed since they were taken.**
**It does not mean the app matches the design.**
`../README.md` says that in full, and carries the register of what was already wrong on the day they were frozen.

They are committed because a comparison with nothing to compare against has nothing to say, and because a workflow has to be able to judge a pull request without taking a reference of its own.

Refresh them with `pnpm shots baseline`, and think first: it makes every current rendering correct by definition.
Refresh one surface with `pnpm shots baseline --surface <name>`, which is what a deliberate correction wants.
Do not edit a picture here by hand, and do not add one that did not come out of that command.
