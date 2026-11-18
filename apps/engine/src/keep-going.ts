export interface KeptGoing<Done> {
  readonly done: readonly Done[];
  readonly failed: readonly string[];
}

/**
 * Works through the items in order and carries on past one that throws, so one failing garden or
 * sensor never strands the rest.
 *
 * @returns what each finished item gave back, and an `id: message` line for each item that threw
 */
export async function keepGoingThrough<Item, Done>(
  items: readonly Item[],
  idOf: (item: Item) => string,
  work: (item: Item) => Promise<Done>,
): Promise<KeptGoing<Done>> {
  const done: Done[] = [];
  const failed: string[] = [];
  for (const item of items) {
    try {
      done.push(await work(item));
    } catch (error) {
      failed.push(`${idOf(item)}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return { done, failed };
}
