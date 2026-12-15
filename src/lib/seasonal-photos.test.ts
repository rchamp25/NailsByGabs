import { describe, expect, it } from "vitest";

import type { PortfolioImage } from "@/lib/portfolio";
import { isInSeason, pickInSeason } from "@/lib/seasonal-photos";

const photo = (src: string, title: string, seasonal = false): PortfolioImage =>
  ({ src, title, fileName: src, focal: "50% 50%", tags: seasonal ? ["Seasonal"] : ["Design"] }) as PortfolioImage;

const pumpkin = photo("a", "Halloween", true);
const tree = photo("b", "Holiday", true);
const plain = photo("c", "French");

describe("isInSeason", () => {
  it("keeps everyday photos for every theme", () => {
    expect(isInSeason(plain, "cherry-studio")).toBe(true);
    expect(isInSeason(plain, "christmas")).toBe(true);
  });

  it("keeps a seasonal photo only while its theme is on", () => {
    expect(isInSeason(pumpkin, "halloween")).toBe(true);
    expect(isInSeason(pumpkin, "christmas")).toBe(false);
    expect(isInSeason(pumpkin, "cherry-studio")).toBe(false);
    expect(isInSeason(tree, "christmas")).toBe(true);
  });
});

describe("pickInSeason", () => {
  it("skips off-season featured photos and tops up from the gallery", () => {
    const extra = photo("d", "Cat Eye");
    const picked = pickInSeason([pumpkin, plain], [pumpkin, plain, extra], "christmas", 2);
    expect(picked.map((p) => p.src)).toEqual(["c", "d"]);
  });

  it("never repeats a photo or goes over the count", () => {
    const picked = pickInSeason([plain, tree], [plain, tree, pumpkin], "christmas", 5);
    expect(picked.map((p) => p.src)).toEqual(["c", "b"]);
  });
});
