export const TOO_LATE_TEMPLATE_ID = 'end_of_life.too_late';

export function plantingsToldTooLate(
  tasks: readonly { readonly template_id: string; readonly planting_id: string | null }[],
): ReadonlySet<string> {
  return new Set(
    tasks.flatMap((task) =>
      task.template_id === TOO_LATE_TEMPLATE_ID && task.planting_id !== null
        ? [task.planting_id]
        : [],
    ),
  );
}
