/**
 * Booking side of the nail slot machine: carrying the chosen set into /book,
 * remembering it across the sign-in redirect, and showing a saved set.
 * Client-safe (no server-only imports).
 */
import {
  FINGERS,
  SLOT_SET_STORAGE_KEY,
  getSlotSet,
  type Finger,
  type SlotSet,
} from "@/lib/slot-sets";

/** Known set id from untrusted input (a search param, storage, a form), or null. */
export function resolveSlotSetId(raw: unknown): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === "string" ? getSlotSet(value)?.id ?? null : null;
}

/** The five cut-outs in reel order (thumb to pinky). */
export function slotSetNails(set: SlotSet): { finger: Finger; src: string }[] {
  return FINGERS.map((finger) => ({ finger, src: set.nails[finger] }));
}

/** Absolute URL of the set's email preview strip. */
export function slotSetPreviewUrl(set: SlotSet, siteUrl: string): string {
  return `${siteUrl.replace(/\/+$/, "")}/${set.preview.replace(/^\/+/, "")}`;
}

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** sessionStorage, or null where it's missing or blocked (some in-app browsers, privacy modes). */
function sessionStore(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function readStoredSlotSetId(storage: StorageLike | null = sessionStore()): string | null {
  try {
    const id = resolveSlotSetId(storage?.getItem(SLOT_SET_STORAGE_KEY));
    if (!id) storage?.removeItem(SLOT_SET_STORAGE_KEY);
    return id;
  } catch {
    return null;
  }
}

export function storeSlotSetId(id: string, storage: StorageLike | null = sessionStore()): void {
  try {
    storage?.setItem(SLOT_SET_STORAGE_KEY, id);
  } catch {
    // Storage full or blocked: the set still works for this page view.
  }
}

export function clearStoredSlotSetId(storage: StorageLike | null = sessionStore()): void {
  try {
    storage?.removeItem(SLOT_SET_STORAGE_KEY);
  } catch {
    // Nothing to clear.
  }
}
