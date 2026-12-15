import { describe, expect, it } from "vitest";

import {
  FINGERS,
  MIN_SEASONAL_SETS,
  SLOT_SET_ID_PATTERN,
  bookingHrefForSet,
  getAllSlotSets,
  getSlotPool,
  getSlotSet,
  type SlotSet,
} from "@/lib/slot-sets";

function fakeSet(id: string, season: SlotSet["season"]): SlotSet {
  const nails = Object.fromEntries(FINGERS.map((f) => [f, `/x/${id}/${f}.webp`])) as SlotSet["nails"];
  return { id, name: id, season, source: "inspo", nails, preview: `/x/${id}/preview.png` };
}

describe("slot set data", () => {
  it("has unique, valid ids and all five nails", () => {
    const sets = getAllSlotSets();
    expect(sets.length).toBeGreaterThan(0);
    expect(new Set(sets.map((s) => s.id)).size).toBe(sets.length);
    for (const set of sets) {
      expect(set.id).toMatch(SLOT_SET_ID_PATTERN);
      for (const finger of FINGERS) expect(set.nails[finger]).toMatch(/^\/slot-nails\//);
      expect(set.preview).toMatch(/^\/slot-nails\//);
    }
  });
});

describe("getSlotSet", () => {
  it("rejects malformed and unknown ids", () => {
    expect(getSlotSet(null)).toBeNull();
    expect(getSlotSet("")).toBeNull();
    expect(getSlotSet("../etc")).toBeNull();
    expect(getSlotSet("<script>")).toBeNull();
    expect(getSlotSet("no-such-set")).toBeNull();
  });

  it("finds a real set", () => {
    const first = getAllSlotSets()[0];
    expect(getSlotSet(first.id)).toBe(first);
  });
});

describe("getSlotPool", () => {
  const sets = [
    fakeSet("a", null),
    fakeSet("b", "christmas"),
    fakeSet("c", "christmas"),
    fakeSet("d", "halloween"),
  ];

  it("uses only year-round sets for non-seasonal themes", () => {
    expect(getSlotPool("cherry-studio", sets).map((s) => s.id)).toEqual(["a"]);
  });

  it("narrows to the season when it has enough sets", () => {
    expect(MIN_SEASONAL_SETS).toBeLessThanOrEqual(2);
    expect(getSlotPool("christmas", sets).map((s) => s.id)).toEqual(["b", "c"]);
  });

  it("falls back to year-round sets when the season is too thin", () => {
    expect(getSlotPool("halloween", sets).map((s) => s.id)).toEqual(["a"]);
    expect(getSlotPool("thanksgiving", sets).map((s) => s.id)).toEqual(["a"]);
  });

  it("never returns an empty pool", () => {
    const allSeasonal = [fakeSet("b", "christmas"), fakeSet("d", "halloween")];
    expect(getSlotPool("cherry-studio", allSeasonal)).toHaveLength(2);
  });
});

describe("bookingHrefForSet", () => {
  it("builds the booking link", () => {
    expect(bookingHrefForSet("candy-cane")).toBe("/book?set=candy-cane");
  });
});
