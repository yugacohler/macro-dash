import { useEffect } from "react";
import { LandscapeView } from "./LandscapeView";
import { PrototypeSwitcher, usePrototype } from "./prototypes/PrototypeSwitcher";
import { HypsometricPlan } from "./prototypes/topographic-heatmap/HypsometricPlan";

export function App() {
  const [prototype, selectPrototype] = usePrototype();

  useEffect(() => {
    document.title =
      prototype === "heatmap" ? "Macro Dash — Hypsometric Plan" : "Macro Dash — Yield Landscape";
  }, [prototype]);

  return (
    <div className="flex h-dvh flex-col bg-[#07080d] text-[#e7e2d8]">
      <PrototypeSwitcher current={prototype} onSelect={selectPrototype} />
      <div className="relative min-h-0 flex-1">
        {prototype === "heatmap" ? <HypsometricPlan /> : <LandscapeView />}
      </div>
    </div>
  );
}
