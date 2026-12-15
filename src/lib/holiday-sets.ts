/**
 * What hangs on the Christmas-only tree on Home
 * (src/components/home/ornament-tree.tsx). Each ornament is one nail cut-out
 * from a slot-machine set (src/lib/slot-sets-data.ts); tapping it opens the
 * whole five-nail set with a link to book that set.
 *
 * The tree uses every set whose season is "christmas" or "winter". To add
 * Gabs's holiday sets, cut them like any slot set (scripts/slot-cutouts) and
 * give them one of those seasons; the tree picks them up on its own.
 *
 * PLACEHOLDERS: until a holiday set exists, the tree hangs nails from the
 * year-round sets listed in PLACEHOLDER_SET_IDS.
 */
import { FINGERS, getAllSlotSets, type Finger, type SlotSet, type SlotSeason } from "@/lib/slot-sets";

const HOLIDAY_SEASONS: readonly SlotSeason[] = ["christmas", "winter"];

const PLACEHOLDER_SET_IDS = ["tutti-frutti", "summer-pop-3d", "mermaid-pearl-shells"];

/** Spots on the tree (1, 2, 3 and 2 across, top first). */
export const TREE_SPOTS = 8;

/**
 * Finger order for picking nails: the broad nails read best as ornaments, so
 * they come first; the thumb comes last.
 */
const FINGER_PICK: readonly Finger[] = ["middle", "ring", "index", "pinky", "thumb"];

export type TreeOrnament = {
  /** Stable React key, e.g. "tutti-frutti/middle". */
  key: string;
  set: SlotSet;
  finger: Finger;
  src: string;
};

/** The sets the tree draws from: holiday sets, or the placeholders until there are some. */
export function holidayTreeSets(sets: readonly SlotSet[] = getAllSlotSets()): SlotSet[] {
  const seasonal = sets.filter((set) => set.season !== null && HOLIDAY_SEASONS.includes(set.season));
  if (seasonal.length > 0) return seasonal;
  return PLACEHOLDER_SET_IDS.map((id) => sets.find((set) => set.id === id)).filter(
    (set): set is SlotSet => set !== undefined
  );
}

/**
 * One nail per spot, taking the sets in turn so neighbouring ornaments come
 * from different sets, and a different finger each time a set comes round
 * again. A nail only repeats when the sets have fewer nails than the tree
 * has spots.
 */
export function treeOrnaments(sets: readonly SlotSet[], spots = TREE_SPOTS): TreeOrnament[] {
  if (sets.length === 0) return [];
  return Array.from({ length: spots }, (_, i) => {
    const setIndex = i % sets.length;
    const round = Math.floor(i / sets.length);
    const set = sets[setIndex];
    const finger = FINGER_PICK[(round * 2 + setIndex) % FINGERS.length];
    return { key: `${set.id}/${finger}/${i}`, set, finger, src: set.nails[finger] };
  });
}
