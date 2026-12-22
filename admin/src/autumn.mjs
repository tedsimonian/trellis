const AUTUMN_APP = 'https://app.useautumn.com/customers';
const AUTUMN_GET = 'https://api.useautumn.com/v1/customers.get';
const AUTUMN_API_VERSION = '2.8.0';

/**
 * Reports whether Autumn billing can be read on this server. No secret is returned.
 *
 * @returns Connection facts for the staff dashboard
 */
export function autumnConnection() {
  const secret = readEnv('AUTUMN_SECRET_KEY');
  return {
    connected: Boolean(secret),
    credential: 'AUTUMN_SECRET_KEY',
    missing: secret === '' ? ['AUTUMN_SECRET_KEY'] : [],
    dashboardUrl: AUTUMN_APP,
  };
}

function readEnv(name) {
  const value = process.env[name];
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : '';
}

/**
 * Builds the Autumn dashboard URL a staff member opens for one gardener.
 *
 * @param customerId - Autumn customer id, usually the gardener account id
 * @returns Autumn customer page URL
 */
export function autumnCustomerUrl(customerId) {
  return `${AUTUMN_APP}/${encodeURIComponent(customerId)}`;
}

/**
 * Reads one Autumn customer on the server, or reports that Autumn is not connected.
 *
 * @param customerId - Autumn customer id
 * @returns Customer billing facts, or a disconnected notice
 */
export async function autumnCustomer(customerId) {
  const connection = autumnConnection();
  const dashboardUrl = autumnCustomerUrl(customerId);
  if (!connection.connected) {
    return disconnectedCustomer(connection, dashboardUrl);
  }
  try {
    const payload = await fetchAutumnCustomer(customerId);
    return liveCustomer(connection, dashboardUrl, payload);
  } catch (error) {
    return {
      ...connection,
      connected: false,
      sample: false,
      dashboardUrl,
      notice: error instanceof Error ? error.message : 'Autumn customer read failed.',
    };
  }
}

function disconnectedCustomer(connection, dashboardUrl) {
  return {
    ...connection,
    sample: true,
    dashboardUrl,
    notice:
      'Autumn is not connected. The staff server needs AUTUMN_SECRET_KEY. Open Autumn for billing. This dashboard does not retry charges, restore credits, or fix payments.',
  };
}

async function fetchAutumnCustomer(customerId) {
  const response = await fetch(AUTUMN_GET, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${readEnv('AUTUMN_SECRET_KEY')}`,
      'content-type': 'application/json',
      'x-api-version': AUTUMN_API_VERSION,
    },
    body: JSON.stringify({
      customer_id: customerId,
      expand: ['invoices', 'subscriptions.plan', 'balances.feature'],
    }),
  });
  if (!response.ok) {
    throw new Error(`Autumn customer read failed with status ${response.status}.`);
  }
  return response.json();
}

function liveCustomer(connection, dashboardUrl, payload) {
  const credits = payload.balances?.credits;
  return {
    ...connection,
    sample: false,
    dashboardUrl,
    notice: 'Live Autumn billing. Open Autumn to change a payment, plan, or credit balance.',
    customerId: payload.id ?? '',
    email: payload.email ?? '',
    plans: (payload.subscriptions ?? []).map((row) => ({
      planId: row.planId,
      status: row.status,
    })),
    creditsRemaining: credits?.remaining ?? null,
    invoices: (payload.invoices ?? []).map((row) => ({
      status: row.status ?? '',
      total: row.total ?? row.amount ?? null,
    })),
  };
}
