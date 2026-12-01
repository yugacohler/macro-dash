export type PrototypeId = "landscape" | "heatmap" | "ribbon";

const PROTOTYPES: readonly PrototypeId[] = ["landscape", "heatmap", "ribbon"];

function isPrototypeId(value: string | null): value is PrototypeId {
  return value === "landscape" || value === "heatmap" || value === "ribbon";
}

/**
 * Missing or unknown values stay on Yield Landscape so existing links keep working.
 * `heatmap` is Hypsometric Plan. `ribbon` is Temporal Current.
 */
export function prototypeFromSearch(search: string): PrototypeId {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const value = params.get("prototype");
  return isPrototypeId(value) ? value : "landscape";
}

/** Writes `prototype` and preserves every other query parameter. */
export function searchForPrototype(search: string, id: PrototypeId): string {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  if (!PROTOTYPES.includes(id)) {
    params.delete("prototype");
  } else {
    params.set("prototype", id);
  }
  const query = params.toString();
  return query.length > 0 ? `?${query}` : "";
}
