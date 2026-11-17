import { serve } from 'inngest/node';

import { engineFunctions, inngest } from './index.js';
import { refuseUnrunnableSchedules } from './schedules.js';

refuseUnrunnableSchedules();

const handler = serve({ client: inngest, functions: engineFunctions });

export default handler;
