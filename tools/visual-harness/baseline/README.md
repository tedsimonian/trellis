# The prototype baseline

The prototype side of `pnpm shots compare`, checked in.

These are the pictures `pnpm shots:proto` writes, for the surfaces that have a counterpart in the app and no others.
`compare` reads a prototype picture from the output directory first and falls back to here, so a fresh checkout needs only the app side captured.

They are committed because they cannot be captured anywhere else.
The prototype is four files in a Claude Design project, it is not in this repository, and only the firstmate can pull it.
A workflow therefore cannot take this side with or without network access, and a comparison with no prototype picture has nothing to say.

Refresh them with `pnpm shots baseline`, from a machine that holds a fresh prototype pull.
Do not edit a picture here by hand, and do not add one that did not come out of that command.

`../README.md` says what the comparison does with them.
