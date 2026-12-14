import { describe, expect, it } from "vitest";

import {
  formatDate,
  formatDateTime,
  formatDuration,
  formatMoney,
  formatPct,
  formatPrice,
  formatQuantity,
  formatR,
  formatSignedMoney,
  formatSignedPct,
  pnlTone,
  PNL_TONE_CLASS,
} from "@/lib/format";

describe("formatMoney", () => {
  it("formats with thousands separators and the currency suffix", () => {
    expect(formatMoney(1234.5)).toBe("1,234.50 USDT");
    expect(formatMoney(1234.5, "EUR")).toBe("1,234.50 EUR");
  });

  it("supports a bare number and custom decimals", () => {
    expect(formatMoney(1234.5, "USDT", { bare: true })).toBe("1,234.50");
    expect(formatMoney(1234.5678, "USDT", { decimals: 4 })).toBe("1,234.5678 USDT");
  });

  it("renders a dash for missing values", () => {
    expect(formatMoney(null)).toBe("—");
    expect(formatMoney(undefined)).toBe("—");
    expect(formatMoney(Number.NaN)).toBe("—");
  });
});

describe("formatSignedMoney", () => {
  it("adds an explicit sign", () => {
    expect(formatSignedMoney(50)).toBe("+50.00 USDT");
    expect(formatSignedMoney(-50)).toBe("−50.00 USDT");
    expect(formatSignedMoney(0)).toBe("0.00 USDT");
  });
});

describe("formatR", () => {
  it("formats R multiples with a sign", () => {
    expect(formatR(1.425)).toBe("+1.43R");
    expect(formatR(-0.8)).toBe("−0.80R");
    expect(formatR(0)).toBe("0.00R");
    expect(formatR(null)).toBe("—");
  });
});

describe("formatPct", () => {
  it("formats percentages", () => {
    expect(formatPct(1.5)).toBe("1.50%");
    expect(formatPct(1.5, 0)).toBe("2%");
    expect(formatPct(null)).toBe("—");
  });
});

describe("formatSignedPct", () => {
  it("adds an explicit sign", () => {
    expect(formatSignedPct(1.5)).toBe("+1.50%");
    expect(formatSignedPct(-1.5)).toBe("−1.50%");
  });
});

describe("formatPrice", () => {
  it("scales the precision to the magnitude of the price", () => {
    expect(formatPrice(65000)).toBe("65,000.00");
    expect(formatPrice(123.4567)).toBe("123.4567");
    expect(formatPrice(0.00012345)).toBe("0.00012345");
  });
});

describe("formatQuantity", () => {
  it("trims trailing zeros", () => {
    expect(formatQuantity(0.046687)).toBe("0.046687");
    expect(formatQuantity(1.5)).toBe("1.5");
  });
});

describe("formatDateTime", () => {
  it("formats in the given timezone", () => {
    const date = new Date("2026-03-12T22:00:00Z");

    expect(formatDateTime(date, "UTC")).toBe("2026-03-12 22:00");
    expect(formatDateTime(date, "Asia/Tehran")).toBe("2026-03-13 01:30");
  });

  it("accepts an ISO string", () => {
    expect(formatDate("2026-03-12T22:00:00Z", "UTC")).toBe("2026-03-12");
  });

  it("renders a dash for missing or invalid values", () => {
    expect(formatDateTime(null)).toBe("—");
    expect(formatDateTime("not a date")).toBe("—");
  });
});

describe("formatDuration", () => {
  it("formats hours, minutes and seconds", () => {
    expect(formatDuration(2 * 60 * 60 * 1000 + 15 * 60 * 1000)).toBe("2h 15m");
    expect(formatDuration(45 * 60 * 1000)).toBe("45m");
    expect(formatDuration(30 * 1000)).toBe("30s");
  });

  it("clamps negative durations to zero", () => {
    expect(formatDuration(-1000)).toBe("0s");
  });
});

describe("missing values", () => {
  it("renders a dash for undefined, null and non-finite values", () => {
    const invalid = [undefined, null, Number.NaN, Number.POSITIVE_INFINITY];

    for (const value of invalid) {
      expect(formatMoney(value)).toBe("—");
      expect(formatSignedMoney(value)).toBe("—");
      expect(formatR(value)).toBe("—");
      expect(formatPct(value)).toBe("—");
      expect(formatSignedPct(value)).toBe("—");
      expect(formatPrice(value)).toBe("—");
      expect(formatQuantity(value)).toBe("—");
      expect(formatDuration(value)).toBe("—");
    }
  });
});

describe("pnlTone", () => {
  it("classifies positive, negative and flat values", () => {
    expect(pnlTone(10)).toBe("profit");
    expect(pnlTone(-10)).toBe("loss");
    expect(pnlTone(0)).toBe("flat");
    expect(pnlTone(0.001)).toBe("flat");
    expect(pnlTone(null)).toBe("flat");
  });

  it("maps every tone to a class name", () => {
    expect(PNL_TONE_CLASS.profit).toContain("profit");
    expect(PNL_TONE_CLASS.loss).toContain("loss");
    expect(PNL_TONE_CLASS.flat).toBeTruthy();
  });
});
