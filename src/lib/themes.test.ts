import { describe, expect, it } from "vitest";
import {
  DEFAULT_THEME_ID,
  THEME_CATALOG,
  THEME_IDS,
  getThemeMeta,
  isSeasonalTheme,
  isThemeId,
  type ThemeId,
} from "./themes";

const HEX = /^#[0-9a-fA-F]{6}$/;

describe("theme ids and catalog", () => {
  it("has unique theme ids", () => {
    expect(new Set(THEME_IDS).size).toBe(THEME_IDS.length);
  });

  it("has exactly one catalog entry per id and no extras", () => {
    const catalogIds = THEME_CATALOG.map((theme) => theme.id);
    expect(new Set(catalogIds).size).toBe(catalogIds.length);
    expect([...catalogIds].sort()).toEqual([...THEME_IDS].sort());
  });

  it("uses a valid theme as the default", () => {
    expect(isThemeId(DEFAULT_THEME_ID)).toBe(true);
  });
});

describe("isThemeId", () => {
  it("accepts every known id", () => {
    for (const id of THEME_IDS) expect(isThemeId(id)).toBe(true);
  });

  it("rejects unknown values", () => {
    expect(isThemeId("")).toBe(false);
    expect(isThemeId("nope")).toBe(false);
    expect(isThemeId("Pearl")).toBe(false);
    expect(isThemeId("toString")).toBe(false);
  });
});

describe.each(THEME_CATALOG.map((theme) => [theme.id, theme] as const))("%s theme", (_id, theme) => {
  it("has valid hex swatches", () => {
    expect(theme.swatches.length).toBeGreaterThan(0);
    for (const swatch of theme.swatches) expect(swatch).toMatch(HEX);
  });

  it("has a valid hex email palette", () => {
    for (const value of Object.values(theme.email)) expect(value).toMatch(HEX);
  });

  it("has a real calendar date for its default revert day, if seasonal", () => {
    if (!theme.seasonal) return;
    const { defaultRevertMonth: month, defaultRevertDay: day } = theme.seasonal;
    expect(Number.isInteger(month)).toBe(true);
    expect(Number.isInteger(day)).toBe(true);
    // 2024 is a leap year, so Feb 29 would count as valid.
    const date = new Date(Date.UTC(2024, month - 1, day));
    expect(date.getUTCMonth()).toBe(month - 1);
    expect(date.getUTCDate()).toBe(day);
  });
});

describe("getThemeMeta", () => {
  it("returns the matching theme", () => {
    for (const id of THEME_IDS) expect(getThemeMeta(id).id).toBe(id);
  });

  it("falls back to the first theme for an unknown id", () => {
    expect(getThemeMeta("nope" as ThemeId)).toBe(THEME_CATALOG[0]);
  });
});

describe("isSeasonalTheme", () => {
  it("is true for holiday themes and false for the default", () => {
    expect(isSeasonalTheme("halloween")).toBe(true);
    expect(isSeasonalTheme(DEFAULT_THEME_ID)).toBe(false);
  });
});
