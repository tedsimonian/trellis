const ROUTE_FILE = 'native/shared/src/commonMain/kotlin/app/trellis/Route.kt';

const API_HANDLER = 'apps/api/src/handler.ts';

const API_SIGNED = 'apps/api/src/signed-routes.ts';

const ADMIN_NAV = 'admin/public/app.js';

const ROUTE_CONST = /const val ROUTE_\w+ = "([^"]+)"/g;

const SIGNED_ROUTE = /routeKey\('([A-Z]+)', '([^']+)'\)/g;

const ADMIN_VIEW = /\['([a-z]+)', '[^']+', '[^']+'\]/g;

export interface NamedRoute {
  readonly id: string;
  readonly box: string;
}

/** Turns a journal route id into the Mermaid box id that stands for it. */
function journalBoxId(routeId: string): string {
  return routeId.replaceAll('.', '_');
}

/** Turns an HTTP method and path into the Mermaid box id that stands for that API route. */
function apiBoxId(method: string, path: string): string {
  const slug = path.replaceAll('/', '_').replaceAll(':', '').replace(/^_/, '');
  return `api_${method.toLowerCase()}_${slug}`;
}

/** Turns an admin dashboard view name into the Mermaid box id that stands for it. */
function adminBoxId(view: string): string {
  return `admin_${view}`;
}

function unique(routes: readonly NamedRoute[]): readonly NamedRoute[] {
  const seen = new Set<string>();
  return routes.filter((route) => {
    if (seen.has(route.box)) return false;
    seen.add(route.box);
    return true;
  });
}

/** Lists the journal route ids declared in Route.kt, each with the box id the feature map must hold. */
export function journalRoutesIn(source: string): readonly NamedRoute[] {
  const ids = [...source.matchAll(ROUTE_CONST)].map((match) => match[1] ?? '');
  return unique(
    ids
      .filter((id) => id !== '')
      .map((id) => ({
        id,
        box: journalBoxId(id),
      })),
  );
}

function publicApiRoutes(handler: string): readonly NamedRoute[] {
  const routes: NamedRoute[] = [];
  if (handler.includes("url.pathname === '/health'")) {
    routes.push({ id: 'GET /health', box: apiBoxId('GET', '/health') });
  }
  if (handler.includes("matchesPrefix(url.pathname, '/catalogue')")) {
    routes.push({ id: 'GET /catalogue', box: apiBoxId('GET', '/catalogue') });
    routes.push({ id: 'GET /catalogue/:id', box: apiBoxId('GET', '/catalogue/id') });
  }
  if (handler.includes("call.url.pathname !== '/climate'")) {
    routes.push({ id: 'GET /climate', box: apiBoxId('GET', '/climate') });
  }
  if (handler.includes("call.url.pathname !== '/places'")) {
    routes.push({ id: 'GET /places', box: apiBoxId('GET', '/places') });
  }
  return routes;
}

function signedApiRoutes(signed: string): readonly NamedRoute[] {
  const routes = [...signed.matchAll(SIGNED_ROUTE)].map((match) => {
    const method = match[1] ?? '';
    const path = match[2] ?? '';
    return { id: `${method} ${path}`, box: apiBoxId(method, path) };
  });
  if (signed.includes("pathname.startsWith('/flags/')")) {
    routes.push({ id: 'GET /flags/:key', box: apiBoxId('GET', '/flags/key') });
  }
  return routes;
}

/** Lists the product API routes the handler and signed-route table declare. */
export function apiRoutesIn(handler: string, signed: string): readonly NamedRoute[] {
  return unique([...publicApiRoutes(handler), ...signedApiRoutes(signed)]);
}

/** Lists the admin dashboard views named in the public navigation table. */
export function adminViewsIn(source: string): readonly NamedRoute[] {
  const views = [...source.matchAll(ADMIN_VIEW)].map((match) => match[1] ?? '');
  const named = views
    .filter((view) => view !== '')
    .map((view) => ({
      id: view,
      box: adminBoxId(view),
    }));
  if (source.includes("state.view === 'user'")) {
    named.push({ id: 'user', box: adminBoxId('user') });
  }
  return unique(named);
}

export const ROUTE_SOURCES = {
  journal: ROUTE_FILE,
  apiHandler: API_HANDLER,
  apiSigned: API_SIGNED,
  adminNav: ADMIN_NAV,
} as const;
