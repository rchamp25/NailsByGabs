import type { PortfolioImage } from "@/lib/portfolio";
import type { ThemeId } from "@/lib/themes";

/** Title words that mark a Seasonal photo as belonging to a seasonal theme. */
const SEASON_WORDS: Partial<Record<ThemeId, string[]>> = {
  halloween: ["halloween"],
  thanksgiving: ["thanksgiving", "fall", "autumn"],
  christmas: ["christmas", "holiday", "winter"],
};

/** False for a Seasonal photo (Halloween, 4th of July, ...) whose theme is off. */
export function isInSeason(image: PortfolioImage, themeId: ThemeId): boolean {
  if (!image.tags.includes("Seasonal")) return true;
  const title = image.title.toLowerCase();
  return (SEASON_WORDS[themeId] ?? []).some((word) => title.includes(word));
}

/**
 * Up to `count` featured photos for a page that shows only a few (Home, Book),
 * skipping off-season ones so December doesn't lead with pumpkins. A short
 * list is topped up from the rest of the gallery, in gallery order.
 */
export function pickInSeason(
  featured: PortfolioImage[],
  gallery: PortfolioImage[],
  themeId: ThemeId,
  count: number
): PortfolioImage[] {
  const picked = featured.filter((image) => isInSeason(image, themeId)).slice(0, count);
  for (const image of gallery) {
    if (picked.length >= count) break;
    if (isInSeason(image, themeId) && !picked.some((p) => p.src === image.src)) picked.push(image);
  }
  return picked;
}
