/**
 * Nail slot machine: shared contract between the homepage slot machine,
 * booking (the chosen set is saved to the appointment), and emails.
 *
 * Every spin lands on one predetermined set of five nails, one per finger.
 * The set list itself lives in ./slot-sets-data.ts. Images live in
 * public/slot-nails/<set id>/ as transparent cut-outs, tip pointing up.
 */
import { SLOT_SETS } from "@/lib/slot-sets-data";
import { isSeasonalTheme, type ThemeId } from "@/lib/themes";

/** Reel order, left to right. */
export const FINGERS = ["thumb", "index", "middle", "ring", "pinky"] as const;
export type Finger = (typeof FINGERS)[number];

/** Seasons a set can belong to. Seasonal theme ids, plus future seasons. */
export const SLOT_SEASONS = [
  "halloween",
  "thanksgiving",
  "christmas",
  "winter",
  "valentines",
  "fourth-of-july",
] as const;
export type SlotSeason = (typeof SLOT_SEASONS)[number];

export type SlotSet = {
  /** Stable id, lowercase letters, digits and dashes. Saved on appointments; never rename a shipped id. */
  id: string;
  /** Shown under the machine and in emails, e.g. "Candy Cane French". */
  name: string;
  /** Null means year-round. */
  season: SlotSeason | null;
  /** "portfolio": cut from one of Gabs's own photos. "inspo": from an owner-supplied reference photo. */
  source: "portfolio" | "inspo";
  /** For "portfolio" sets, the file in public/portfolio/ it was cut from. */
  portfolioFile?: string;
  /** Public paths of the five cut-outs (transparent WebP, tip up). */
  nails: Record<Finger, string>;
  /** Public path of a PNG strip of all five nails, for emails (many email apps can't show WebP). */
  preview: string;
};

export const SLOT_SET_ID_PATTERN = /^[a-z0-9-]{1,48}$/;

/** `/book?set=<id>` carries the chosen set into booking. */
export const SLOT_SET_QUERY_PARAM = "set";

/** sessionStorage key that keeps the chosen set across the sign-in redirect. */
export const SLOT_SET_STORAGE_KEY = "nbg-slot-set";

/**
 * A seasonal theme only narrows the pool when it has at least this many sets,
 * so spins still feel random. Otherwise it uses the year-round sets.
 */
export const MIN_SEASONAL_SETS = 2;

export function getAllSlotSets(): readonly SlotSet[] {
  return SLOT_SETS;
}

/** Returns the set for a trusted or untrusted id, or null. Use this to validate input. */
export function getSlotSet(id: string | null | undefined): SlotSet | null {
  if (!id || !SLOT_SET_ID_PATTERN.test(id)) return null;
  return SLOT_SETS.find((set) => set.id === id) ?? null;
}

/**
 * Sets the machine can land on for a theme. A seasonal theme uses its own
 * season's sets (when there are enough). Every other theme, and a seasonal
 * theme without enough sets, uses only the year-round sets, so holiday nails
 * stay in their own season.
 */
export function getSlotPool(themeId: ThemeId, sets: readonly SlotSet[] = SLOT_SETS): SlotSet[] {
  if (isSeasonalTheme(themeId)) {
    const seasonal = sets.filter((set) => set.season === themeId);
    if (seasonal.length >= MIN_SEASONAL_SETS) return seasonal;
  }
  const yearRound = sets.filter((set) => set.season === null);
  // Never leave the machine empty, even if every set were seasonal.
  return yearRound.length > 0 ? yearRound : [...sets];
}

export function bookingHrefForSet(id: string): string {
  return `/book?${SLOT_SET_QUERY_PARAM}=${encodeURIComponent(id)}`;
}
