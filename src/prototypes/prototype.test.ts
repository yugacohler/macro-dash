import { describe, expect, it } from "vitest";
import { prototypeFromSearch, searchForPrototype } from "./prototype";

describe("prototype query", () => {
  it("defaults to the yield landscape", () => {
    expect(prototypeFromSearch("")).toBe("landscape");
    expect(prototypeFromSearch("?")).toBe("landscape");
    expect(prototypeFromSearch("?prototype=landscape")).toBe("landscape");
    expect(prototypeFromSearch("?prototype=unknown")).toBe("landscape");
    expect(prototypeFromSearch("?other=1")).toBe("landscape");
  });

  it("selects the hypsometric plan only for the heatmap id", () => {
    expect(prototypeFromSearch("?prototype=heatmap")).toBe("heatmap");
    expect(prototypeFromSearch("prototype=heatmap")).toBe("heatmap");
  });

  it("selects the temporal current only for an exact ribbon id", () => {
    expect(prototypeFromSearch("?prototype=ribbon")).toBe("ribbon");
    expect(prototypeFromSearch("?prototype=ribbon&date=2023-07-01")).toBe("ribbon");
    expect(prototypeFromSearch("?date=1981-06-01&prototype=ribbon")).toBe("ribbon");
    expect(prototypeFromSearch("?prototype=RIBBON")).toBe("landscape");
    expect(prototypeFromSearch("?prototype=Ribbon")).toBe("landscape");
  });

  it("preserves unrelated parameters when switching", () => {
    const next = searchForPrototype("?atlas=1", "heatmap");
    const params = new URLSearchParams(next.slice(1));
    expect(params.get("prototype")).toBe("heatmap");
    expect(params.get("atlas")).toBe("1");

    const back = searchForPrototype(next, "landscape");
    const restored = new URLSearchParams(back.slice(1));
    expect(restored.get("prototype")).toBe("landscape");
    expect(restored.get("atlas")).toBe("1");

    const ribbon = searchForPrototype("?date=1981-06-01", "ribbon");
    const dated = new URLSearchParams(ribbon.slice(1));
    expect(dated.get("prototype")).toBe("ribbon");
    expect(dated.get("date")).toBe("1981-06-01");
  });
});
