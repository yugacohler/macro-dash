import { useEffect, useState } from "react";
import { prototypeFromSearch, searchForPrototype, type PrototypeId } from "./prototype";

export function usePrototype(): [PrototypeId, (id: PrototypeId) => void] {
  const [current, setCurrent] = useState<PrototypeId>(() =>
    prototypeFromSearch(window.location.search),
  );

  useEffect(() => {
    const onPop = () => setCurrent(prototypeFromSearch(window.location.search));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const select = (id: PrototypeId) => {
    const next = searchForPrototype(window.location.search, id);
    const url = `${window.location.pathname}${next}${window.location.hash}`;
    window.history.pushState({}, "", url);
    setCurrent(id);
  };

  return [current, select];
}

const OPTIONS: readonly { id: PrototypeId; label: string; full: string }[] = [
  { id: "landscape", label: "Landscape", full: "Yield Landscape" },
  { id: "ribbon", label: "Current", full: "Temporal Current" },
  { id: "heatmap", label: "Hypsometric", full: "Hypsometric Plan" },
];

/**
 * Archive chrome for Temporal Current and Hypsometric Plan.
 * The flagship Yield Landscape does not render this bar. `?prototype=` and
 * `?theme=` still select those views.
 */
export function PrototypeSwitcher({
  current,
  onSelect,
}: {
  current: PrototypeId;
  onSelect: (id: PrototypeId) => void;
}) {
  return (
    <header className="z-20 flex h-11 shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#07080d] px-3 md:px-5">
      <p className="font-mono text-[10px] tracking-[0.28em] text-[#a39e93]">MACRO DASH</p>
      <nav className="flex items-center gap-1" aria-label="Prototype">
        {OPTIONS.map((option) => {
          const selected = current === option.id;
          return (
            <button
              key={option.id}
              type="button"
              aria-current={selected ? "page" : undefined}
              aria-label={option.full}
              data-testid={`prototype-${option.id}`}
              onClick={() => onSelect(option.id)}
              className={`border-b px-2 py-1 font-mono text-[10px] tracking-[0.14em] uppercase ${
                selected
                  ? "border-[#f4f0e6] text-[#f4f0e6]"
                  : "border-transparent text-[#8f8a80] hover:text-[#d9d3c8]"
              }`}
            >
              <span className="md:hidden">{option.label}</span>
              <span className="hidden md:inline">{option.full}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
