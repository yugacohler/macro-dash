export type DatasetMode = "treasury" | "synthetic";

function paramsFrom(search: string): URLSearchParams {
  return new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
}

/**
 * Official Treasury par yields are the default.
 * `?data=synthetic` keeps the authored scenario for regression checks.
 */
export function datasetModeFromSearch(search: string): DatasetMode {
  return paramsFrom(search).get("data") === "synthetic" ? "synthetic" : "treasury";
}

/** Writes `data` and preserves every other query parameter. */
export function searchForDatasetMode(search: string, mode: DatasetMode): string {
  const params = paramsFrom(search);
  if (mode === "synthetic") params.set("data", "synthetic");
  else params.delete("data");
  const query = params.toString();
  return query.length > 0 ? `?${query}` : "";
}
