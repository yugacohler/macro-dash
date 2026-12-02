import { useEffect, useLayoutEffect, type CSSProperties } from "react";
import { LandscapeView } from "./LandscapeView";
import { PrototypeSwitcher, usePrototype } from "./prototypes/PrototypeSwitcher";
import { TemporalRibbon } from "./prototypes/temporal-ribbon/TemporalRibbon";
import { HypsometricPlan } from "./prototypes/topographic-heatmap/HypsometricPlan";
import { landscapeCssVars, landscapeTheme } from "./scene/landscapeTheme";
import { useLandscapeTheme } from "./scene/useLandscapeTheme";

const TITLES = {
  landscape: "Macro Dash — Yield Landscape",
  heatmap: "Macro Dash — Hypsometric Plan",
  ribbon: "Macro Dash — Temporal Current",
} as const;

const OBSERVATORY = "#07080d";

export function App() {
  const [prototype, selectPrototype] = usePrototype();
  const [theme, selectTheme] = useLandscapeTheme();
  const landscape = prototype === "landscape";

  useLayoutEffect(() => {
    const root = document.documentElement;
    const spec = landscapeTheme(theme);
    const background = landscape ? spec.ground : OBSERVATORY;
    const color = landscape ? spec.ink : "#e7e2d8";
    if (landscape) root.dataset.landscapeTheme = theme;
    else delete root.dataset.landscapeTheme;
    root.style.background = background;
    root.style.color = color;
    document.body.style.background = background;
    document.body.style.color = color;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", background);
  }, [landscape, theme]);

  useEffect(() => {
    document.title = TITLES[prototype];
  }, [prototype]);

  return (
    <div
      className={
        landscape
          ? "flex h-dvh flex-col bg-[var(--land-ground)] text-[var(--land-ink)]"
          : "flex h-dvh flex-col bg-[#07080d] text-[#e7e2d8]"
      }
      data-prototype={prototype}
      data-landscape-theme={landscape ? theme : undefined}
      style={landscape ? (landscapeCssVars(theme) as CSSProperties) : undefined}
    >
      <PrototypeSwitcher
        current={prototype}
        onSelect={selectPrototype}
        theme={landscape ? theme : null}
        onSelectTheme={selectTheme}
      />
      <div className="relative min-h-0 flex-1">
        {prototype === "heatmap" ? (
          <HypsometricPlan />
        ) : prototype === "ribbon" ? (
          <TemporalRibbon />
        ) : (
          <LandscapeView theme={theme} />
        )}
      </div>
    </div>
  );
}
