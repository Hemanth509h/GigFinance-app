/** Copy only the listed fields, so a client cannot overwrite userId or _id. */
export function pick(
  source: Record<string, unknown> | undefined,
  fields: string[],
): Record<string, any> {
  return Object.fromEntries(
    fields
      .filter((field) => source?.[field] !== undefined)
      .map((field) => [field, source![field]]),
  );
}
