import { useEffect, useState } from "react";
import { searchForTheme, themeFromSearch, type LandscapeThemeId } from "./landscapeTheme";

export function useLandscapeTheme(): [LandscapeThemeId, (id: LandscapeThemeId) => void] {
  const [current, setCurrent] = useState<LandscapeThemeId>(() =>
    themeFromSearch(window.location.search),
  );

  useEffect(() => {
    const onPop = () => setCurrent(themeFromSearch(window.location.search));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const select = (id: LandscapeThemeId) => {
    const next = searchForTheme(window.location.search, id);
    const url = `${window.location.pathname}${next}${window.location.hash}`;
    window.history.pushState({}, "", url);
    setCurrent(id);
  };

  return [current, select];
}
