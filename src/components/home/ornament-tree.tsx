import Link from "next/link";

import "@/styles/ornament-tree.css";

import { OrnamentTreeArt } from "@/components/home/ornament-tree-art";
import { Band } from "@/components/site/band";
import { holidayTreeSets, treeOrnaments } from "@/lib/holiday-sets";

/**
 * Christmas-only Home band: a fine gold line-art tree hung with single nails
 * from Gabs's holiday sets (src/lib/holiday-sets.ts). Tapping one opens its
 * whole five-nail set with a link to book that set. Rendered by src/app/page.tsx only
 * while the active theme is "christmas".
 */
export function OrnamentTreeBand() {
  return (
    <Band tone="dark" className="ot-band" innerClassName="ot-layout" aria-labelledby="ot-title">
      <div className="ot-intro">
        <p className="kicker">The holiday tree</p>
        <h2 id="ot-title" className="display">
          Holiday <em>sets</em>.
        </h2>
      </div>
      <OrnamentTreeArt ornaments={treeOrnaments(holidayTreeSets())} />
      <div className="ot-aside" data-reveal="up">
        <p className="lead">Tap a nail to see its full set.</p>
        <Link href="/book" className="ot-link">
          Book a holiday set <span aria-hidden="true">&rarr;</span>
        </Link>
      </div>
    </Band>
  );
}
