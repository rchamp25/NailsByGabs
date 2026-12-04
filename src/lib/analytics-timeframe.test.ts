import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getTimeframeLabel,
  getTimeframeStart,
  isWithinTimeframe,
  parseAnalyticsTimeframe,
} from "./analytics-timeframe";

describe("parseAnalyticsTimeframe", () => {
  it("passes valid values through", () => {
    for (const value of ["1m", "6m", "1y", "all"] as const) {
      expect(parseAnalyticsTimeframe(value)).toBe(value);
    }
  });

  it("falls back to all for missing or invalid values", () => {
    expect(parseAnalyticsTimeframe(undefined)).toBe("all");
    expect(parseAnalyticsTimeframe("")).toBe("all");
    expect(parseAnalyticsTimeframe("2y")).toBe("all");
  });
});

describe("getTimeframeLabel", () => {
  it("labels each timeframe", () => {
    expect(getTimeframeLabel("1m")).toBe("Last month");
    expect(getTimeframeLabel("6m")).toBe("Last 6 months");
    expect(getTimeframeLabel("1y")).toBe("Last year");
    expect(getTimeframeLabel("all")).toBe("All time");
  });
});

describe("timeframe start and membership", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-04T15:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns null for all", () => {
    expect(getTimeframeStart("all")).toBeNull();
  });

  it("computes the UTC start date for each window", () => {
    expect(getTimeframeStart("1m")?.toISOString()).toBe("2026-11-04T00:00:00.000Z");
    expect(getTimeframeStart("6m")?.toISOString()).toBe("2026-06-04T00:00:00.000Z");
    expect(getTimeframeStart("1y")?.toISOString()).toBe("2025-12-04T00:00:00.000Z");
  });

  it("checks whether a timestamp falls inside the window", () => {
    expect(isWithinTimeframe("2026-11-10T00:00:00Z", "1m")).toBe(true);
    expect(isWithinTimeframe("2026-10-01T00:00:00Z", "1m")).toBe(false);
    expect(isWithinTimeframe("2000-01-01T00:00:00Z", "all")).toBe(true);
  });
});
