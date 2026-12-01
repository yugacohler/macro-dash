import { describe, expect, it } from "vitest";
import { parsePrototype } from "./selectPrototype";

describe("prototype selection", () => {
  it("keeps the landscape as the default", () => {
    expect(parsePrototype("")).toBe("landscape");
    expect(parsePrototype("?prototype=landscape")).toBe("landscape");
    expect(parsePrototype("?foo=1")).toBe("landscape");
    expect(parsePrototype("?prototype=nope")).toBe("landscape");
    expect(parsePrototype("?prototype=RIBBON")).toBe("landscape");
    expect(parsePrototype("?prototype=Ribbon")).toBe("landscape");
  });

  it("selects the ribbon only from an exact parameter", () => {
    expect(parsePrototype("?prototype=ribbon")).toBe("ribbon");
    expect(parsePrototype("?prototype=ribbon&date=2023-07-01")).toBe("ribbon");
    expect(parsePrototype("?date=1981-06-01&prototype=ribbon")).toBe("ribbon");
  });
});
