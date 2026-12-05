import { describe, expect, it } from "vitest";
import { supportLabel } from "../src/lib/links.js";

describe("support link", () => {
  it("names the support link after where it goes", () => {
    expect(supportLabel("https://buymeacoffee.com/someone")).toBe("Buy me a coffee");
    expect(supportLabel("https://www.buymeacoffee.com/someone")).toBe("Buy me a coffee");
    expect(supportLabel("https://github.com/sponsors/someone")).toBe("Sponsor on GitHub");
    expect(supportLabel("https://example.org/donate")).toBe("Support this host");
    expect(supportLabel("not a url")).toBe("Support this host");
  });
});
