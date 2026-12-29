/**
 * Asks the product API to delete the signed-in person's account.
 *
 * @returns true only when the server confirms the deletion. A lost or refused request is false, and
 * asking again is safe.
 */
export async function requestDeletion(apiUrl: string, accessToken: string): Promise<boolean> {
  try {
    const response = await fetch(`${apiUrl}/account`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${accessToken}` },
    });
    const answer = (await response.json()) as { readonly deleted?: unknown };
    return response.ok && answer.deleted === true;
  } catch {
    return false;
  }
}
