export function mergeHomepageContent(fallback, incoming) {
  if (incoming === null || incoming === undefined) return fallback;
  if (Array.isArray(fallback)) {
    return Array.isArray(incoming) ? incoming : fallback;
  }
  if (fallback && typeof fallback === "object" && !Array.isArray(fallback)) {
    if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) return fallback;
    return Object.fromEntries(
      Object.entries(fallback).map(([key, value]) => [
        key,
        mergeHomepageContent(value, incoming[key]),
      ]),
    );
  }
  return incoming;
}
