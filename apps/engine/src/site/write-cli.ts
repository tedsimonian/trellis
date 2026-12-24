import { writeSite } from './write-site.js';

console.log(`Wrote the public pages: ${(await writeSite()).join(', ')}.`);
