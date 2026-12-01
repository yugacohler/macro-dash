export const PROTOTYPE_IDS = ["landscape", "ribbon"] as const;

export type PrototypeId = (typeof PROTOTYPE_IDS)[number];

export const PROTOTYPES: readonly { id: PrototypeId; label: string; href: string }[] = [
  { id: "landscape", label: "Yield Landscape", href: "?prototype=landscape" },
  { id: "ribbon", label: "Temporal Current", href: "?prototype=ribbon" },
];

/**
 * `?prototype=landscape` and `?prototype=ribbon` select a view.
 * Anything else, including an absent parameter, stays on the landscape so
 * existing links keep their picture.
 */
export function parsePrototype(search: string): PrototypeId {
  const value = new URLSearchParams(search).get("prototype");
  if (value === "ribbon" || value === "landscape") return value;
  return "landscape";
}
