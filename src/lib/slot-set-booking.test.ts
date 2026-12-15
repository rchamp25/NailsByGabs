import { describe, expect, it } from "vitest";

import {
  clearStoredSlotSetId,
  readStoredSlotSetId,
  resolveSlotSetId,
  slotSetNails,
  slotSetPreviewUrl,
  storeSlotSetId,
} from "@/lib/slot-set-booking";
import { FINGERS, SLOT_SET_STORAGE_KEY, getAllSlotSets } from "@/lib/slot-sets";

const known = getAllSlotSets()[0];

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

describe("resolveSlotSetId", () => {
  it("accepts a known id", () => {
    expect(resolveSlotSetId(known.id)).toBe(known.id);
  });

  it("uses the first value of a repeated search param", () => {
    expect(resolveSlotSetId([known.id, "other"])).toBe(known.id);
  });

  it("drops unknown, malformed and non-string input", () => {
    for (const raw of ["not-a-real-set", "Bad Id", "../x", "", null, undefined, 42, {}, []]) {
      expect(resolveSlotSetId(raw)).toBeNull();
    }
  });
});

describe("slotSetNails", () => {
  it("returns the five nails in finger order", () => {
    const nails = slotSetNails(known);
    expect(nails.map((nail) => nail.finger)).toEqual([...FINGERS]);
    expect(nails.map((nail) => nail.src)).toEqual(FINGERS.map((finger) => known.nails[finger]));
  });
});

describe("slotSetPreviewUrl", () => {
  it("joins the site URL and preview path with one slash", () => {
    const expected = `https://nailsbygabs.org/${known.preview.replace(/^\//, "")}`;
    expect(slotSetPreviewUrl(known, "https://nailsbygabs.org")).toBe(expected);
    expect(slotSetPreviewUrl(known, "https://nailsbygabs.org/")).toBe(expected);
  });
});

describe("stored slot set", () => {
  it("round-trips a known id", () => {
    const storage = memoryStorage();
    storeSlotSetId(known.id, storage);
    expect(storage.data.get(SLOT_SET_STORAGE_KEY)).toBe(known.id);
    expect(readStoredSlotSetId(storage)).toBe(known.id);
    clearStoredSlotSetId(storage);
    expect(readStoredSlotSetId(storage)).toBeNull();
  });

  it("clears a stored id that is no longer a set", () => {
    const storage = memoryStorage({ [SLOT_SET_STORAGE_KEY]: "retired-set" });
    expect(readStoredSlotSetId(storage)).toBeNull();
    expect(storage.data.has(SLOT_SET_STORAGE_KEY)).toBe(false);
  });

  it("never throws when storage is blocked", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readStoredSlotSetId(blocked)).toBeNull();
    expect(() => storeSlotSetId(known.id, blocked)).not.toThrow();
    expect(() => clearStoredSlotSetId(blocked)).not.toThrow();
    expect(readStoredSlotSetId(null)).toBeNull();
  });
});
