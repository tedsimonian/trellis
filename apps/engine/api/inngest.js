// The route Vercel serves, which is a re-export and nothing else.
//
// This file is committed and the bundle beside it is not: Vercel matches `api/`
// against the tree it cloned, before any build command runs, so a generated
// entry here is a function the deployment never finds. `build.ts` writes
// `dist/inngest.js` and this points at it. The source of both is
// `src/handler.ts`.
export { default } from '../dist/inngest.js';
