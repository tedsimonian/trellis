/**
 * Sends one garden-object write a single time. A retried timeout gives the gardener two beds.
 */
export async function writeGardenObjectOnce<T>(write: () => Promise<T>): Promise<T> {
  return write();
}
