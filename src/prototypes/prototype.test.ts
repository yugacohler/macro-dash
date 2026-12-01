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

  it("preserves unrelated parameters when switching", () => {
    const next = searchForPrototype("?atlas=1", "heatmap");
    const params = new URLSearchParams(next.slice(1));
    expect(params.get("prototype")).toBe("heatmap");
    expect(params.get("atlas")).toBe("1");

    const back = searchForPrototype(next, "landscape");
    const restored = new URLSearchParams(back.slice(1));
    expect(restored.get("prototype")).toBe("landscape");
    expect(restored.get("atlas")).toBe("1");
  });
});
