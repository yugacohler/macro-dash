import { useEffect } from "react";
import { LandscapeView } from "./LandscapeView";
import { PrototypeSwitcher, usePrototype } from "./prototypes/PrototypeSwitcher";
import { TemporalRibbon } from "./prototypes/temporal-ribbon/TemporalRibbon";
import { HypsometricPlan } from "./prototypes/topographic-heatmap/HypsometricPlan";

const TITLES = {
  landscape: "Macro Dash — Yield Landscape",
  heatmap: "Macro Dash — Hypsometric Plan",
  ribbon: "Macro Dash — Temporal Current",
} as const;

export function App() {
  const [prototype, selectPrototype] = usePrototype();

  useEffect(() => {
    document.title = TITLES[prototype];
  }, [prototype]);

  return (
    <div className="flex h-dvh flex-col bg-[#07080d] text-[#e7e2d8]" data-prototype={prototype}>
      <PrototypeSwitcher current={prototype} onSelect={selectPrototype} />
      <div className="relative min-h-0 flex-1">
        {prototype === "heatmap" ? (
          <HypsometricPlan />
        ) : prototype === "ribbon" ? (
          <TemporalRibbon />
        ) : (
          <LandscapeView />
        )}
      </div>
    </div>
  );
}
