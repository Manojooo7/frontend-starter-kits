/** Converts a URL filter such as `1,2,5` into unique selected IDs. */
export function splitMultiValue(value: unknown): string[] {
  return [
    ...new Set(
      String(value ?? '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}

/** Converts selected option objects into the comma-separated API filter format. */
export function joinMultiValue(options: { value: unknown }[]): string {
  return [...new Set(options.map((option) => String(option.value).trim()).filter(Boolean))].join(
    ',',
  );
}
