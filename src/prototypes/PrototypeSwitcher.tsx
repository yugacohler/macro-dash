import { useEffect, useState } from "react";
import {
  LANDSCAPE_THEME_IDS,
  landscapeTheme,
  type LandscapeThemeId,
} from "../scene/landscapeTheme";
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

function ThemePills({
  current,
  onSelect,
}: {
  current: LandscapeThemeId;
  onSelect: (id: LandscapeThemeId) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Yield Landscape study"
      data-testid="theme-switcher"
      className="inline-flex items-center gap-0.5 rounded-[var(--land-pill-radius)] border border-[var(--land-line)] bg-[var(--land-card)] p-0.5 shadow-[var(--land-card-shadow)]"
    >
      {LANDSCAPE_THEME_IDS.map((id) => {
        const selected = current === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={landscapeTheme(id).label}
            data-testid={`theme-${id}`}
            onClick={() => onSelect(id)}
            className={`rounded-[var(--land-pill-radius)] px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] uppercase ${
              selected
                ? "bg-[var(--land-emerald)] text-[var(--land-on-emerald)]"
                : "text-[var(--land-ink-soft)] hover:text-[var(--land-ink)]"
            }`}
          >
            {id === "intaglio" ? "Intaglio" : id === "alabaster" ? "Alabaster" : "Editorial"}
          </button>
        );
      })}
    </div>
  );
}

export function PrototypeSwitcher({
  current,
  onSelect,
  theme = null,
  onSelectTheme,
}: {
  current: PrototypeId;
  onSelect: (id: PrototypeId) => void;
  theme?: LandscapeThemeId | null;
  onSelectTheme?: (id: LandscapeThemeId) => void;
}) {
  const themed = theme !== null && onSelectTheme !== undefined;
  return (
    <header
      className={
        themed
          ? "z-20 shrink-0 border-b border-[var(--land-line)] bg-[var(--land-ground)] px-3 text-[var(--land-ink)] md:px-5"
          : "z-20 shrink-0 border-b border-white/10 bg-[#07080d] px-3 md:px-5"
      }
    >
      <div className="grid h-11 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
        <p
          className={
            themed
              ? "font-mono text-[10px] tracking-[0.28em] text-[var(--land-muted)]"
              : "font-mono text-[10px] tracking-[0.28em] text-[#a39e93]"
          }
        >
          MACRO DASH
        </p>
        <div className="hidden justify-center md:flex">
          {themed ? <ThemePills current={theme} onSelect={onSelectTheme} /> : null}
        </div>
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
                  themed
                    ? selected
                      ? "border-[var(--land-ink)] text-[var(--land-ink)]"
                      : "border-transparent text-[var(--land-muted)] hover:text-[var(--land-ink)]"
                    : selected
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
      </div>
      {themed ? (
        <div className="flex justify-center pb-2 md:hidden">
          <ThemePills current={theme} onSelect={onSelectTheme} />
        </div>
      ) : null}
    </header>
  );
}
