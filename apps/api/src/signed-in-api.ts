import type { ApiDependencies } from './dependencies.js';
import { handleApi } from './handler.js';
import { withLocalServer } from './local-server.js';

export const SIGNED_IN_USER = '77777777-7777-4777-8777-777777777777';

/**
 * Runs the API beside a sign-in service that accepts any token as {@link SIGNED_IN_USER}.
 */
export function withSignedInApi<T>(
  deps: ApiDependencies,
  use: (address: string) => Promise<T>,
): Promise<T> {
  return withLocalServer(
    (_request, response) => response.end(JSON.stringify({ id: SIGNED_IN_USER })),
    (auth) =>
      withLocalServer(
        (request, response) =>
          void handleApi({ ...deps, env: { ...deps.env, SUPABASE_URL: auth } }, request, response),
        use,
      ),
  );
}
