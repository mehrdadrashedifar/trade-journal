import { describe, expect, it } from "vitest";

import { NAV_GROUPS, SETTINGS_ITEM } from "@/lib/nav";

describe("navigation config", () => {
  const allItems = NAV_GROUPS.flatMap((group) => group.items);

  it("has no duplicate routes", () => {
    const hrefs = [...allItems.map((item) => item.href), SETTINGS_ITEM.href];
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("marks the dashboard as an exact match", () => {
    const dashboard = allItems.find((item) => item.href === "/");
    expect(dashboard?.exact).toBe(true);
  });

  it("gives every entry a title, href and icon", () => {
    for (const item of [...allItems, SETTINGS_ITEM]) {
      expect(item.title.length).toBeGreaterThan(0);
      expect(item.href.startsWith("/")).toBe(true);
      expect(item.icon).toBeDefined();
    }
  });
});
