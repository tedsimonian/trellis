// Vercel matches `api/` against the cloned tree before any build command runs, so this entry is
// committed and the bundle it re-exports is not. https://vercel.com/docs/functions
export { default } from '../../dist/sensors-connect.js';
