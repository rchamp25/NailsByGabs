import { describe, expect, it } from "vitest";

import { TREE_SPOTS, holidayTreeSets, treeOrnaments } from "@/lib/holiday-sets";
import { getAllSlotSets, type SlotSet } from "@/lib/slot-sets";

/** Only the year-round sets, so these tests don't change as holiday sets are added. */
const yearRound = getAllSlotSets().filter((set) => set.season === null);

function fakeSet(id: string, season: SlotSet["season"]): SlotSet {
  return { ...yearRound[0], id, name: id, season };
}

describe("holidayTreeSets", () => {
  it("uses the placeholder sets while there is no holiday set", () => {
    expect(holidayTreeSets(yearRound).map((set) => set.id)).toEqual([
      "tutti-frutti",
      "summer-pop-3d",
      "mermaid-pearl-shells",
    ]);
  });

  it("uses only Christmas and winter sets once one exists", () => {
    const sets = [
      ...yearRound,
      fakeSet("candy-cane", "christmas"),
      fakeSet("snowfall", "winter"),
      fakeSet("spooky", "halloween"),
    ];
    expect(holidayTreeSets(sets).map((set) => set.id)).toEqual(["candy-cane", "snowfall"]);
  });
});

describe("treeOrnaments", () => {
  it("fills every spot, alternating sets, without repeating a nail", () => {
    const ornaments = treeOrnaments(holidayTreeSets(yearRound));
    expect(ornaments).toHaveLength(TREE_SPOTS);
    expect(ornaments[0].set.id).not.toBe(ornaments[1].set.id);
    const nails = ornaments.map((o) => o.src);
    expect(new Set(nails).size).toBe(nails.length);
    for (const o of ornaments) expect(o.src).toBe(o.set.nails[o.finger]);
  });

  it("gives unique keys even when a single set has to repeat nails", () => {
    const ornaments = treeOrnaments([yearRound[0]]);
    expect(new Set(ornaments.map((o) => o.key)).size).toBe(TREE_SPOTS);
  });

  it("hangs nothing when there are no sets", () => {
    expect(treeOrnaments([])).toEqual([]);
  });
});
