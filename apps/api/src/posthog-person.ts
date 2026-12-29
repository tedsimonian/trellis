import type { PostHogEnv } from './env.js';

/**
 * Asks PostHog to delete one person with their events and recordings. PostHog removes them in the
 * background after it accepts the request, and accepts one for a person it does not hold. An API
 * with no PostHog key records nothing, so there is nothing to delete.
 */
export async function deletePostHogPerson(
  posthog: PostHogEnv | null,
  distinctId: string,
): Promise<void> {
  if (posthog === null) return;
  const response = await fetch(`${projectAddress(posthog)}/persons/bulk_delete/`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${posthog.personalKey ?? ''}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      distinct_ids: [distinctId],
      delete_events: true,
      delete_recordings: true,
    }),
  });
  if (!response.ok) {
    throw new Error(`The usage records could not be deleted: status ${String(response.status)}.`);
  }
}

function projectAddress({ personalKey, projectId, appHost }: PostHogEnv): string {
  if (personalKey === null || projectId === null || appHost === null) {
    throw new Error(
      'Deleting usage records needs POSTHOG_PERSONAL_API_KEY and POSTHOG_PROJECT_ID.',
    );
  }
  return `${appHost}/api/projects/${projectId}`;
}
