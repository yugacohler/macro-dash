import { useEffect, useMemo, useState } from "react";
import { datasetModeFromSearch, searchForDatasetMode, type DatasetMode } from "./datasetMode.ts";
import { loadOfficialYieldCurve } from "./officialCurve.ts";
import { buildSyntheticYieldCurve } from "./syntheticYieldCurve.ts";
import type { YieldCurveDataset } from "./types.ts";

export interface YieldDatasetState {
  mode: DatasetMode;
  dataset: YieldCurveDataset | null;
  error: string | null;
  selectMode: (mode: DatasetMode) => void;
}

export function useYieldDataset(): YieldDatasetState {
  const [mode, setMode] = useState<DatasetMode>(() =>
    datasetModeFromSearch(window.location.search),
  );
  const [official, setOfficial] = useState<YieldCurveDataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const synthetic = useMemo(() => buildSyntheticYieldCurve(), []);

  useEffect(() => {
    const sync = () => {
      setError(null);
      setMode(datasetModeFromSearch(window.location.search));
    };
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  useEffect(() => {
    if (mode !== "treasury") return undefined;
    let cancelled = false;
    loadOfficialYieldCurve().then(
      (next) => {
        if (!cancelled) setOfficial(next);
      },
      (reason: unknown) => {
        if (cancelled) return;
        setError(reason instanceof Error ? reason.message : "Could not load Treasury yields");
      },
    );
    return () => {
      cancelled = true;
    };
  }, [mode]);

  const selectMode = (next: DatasetMode) => {
    const query = searchForDatasetMode(window.location.search, next);
    const url = `${window.location.pathname}${query}${window.location.hash}`;
    window.history.pushState({}, "", url);
    setError(null);
    setMode(next);
  };

  return {
    mode,
    dataset: mode === "synthetic" ? synthetic : official,
    error,
    selectMode,
  };
}
