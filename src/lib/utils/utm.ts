/**
 * Filters a UTM record, keeping only entries with non-empty trimmed values.
 */
export function buildUtmQuery(
  utm: Record<string, string>,
): Record<string, string> {
  const output: Record<string, string> = {};
  Object.entries(utm || {}).forEach(([key, value]) => {
    if (value != null && String(value).trim() !== "") output[key] = String(value);
  });
  return output;
}
