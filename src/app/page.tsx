import Image from "next/image";
import Link from "next/link";

import "@/styles/home.css";

import { ClientReviews, HAS_REAL_REVIEWS } from "@/components/home/client-reviews";
import { FeaturedWork } from "@/components/home/featured-work";
import { OrnamentTreeBand } from "@/components/home/ornament-tree";
import { PricesPreview } from "@/components/home/prices-preview";
import { SiteHeader } from "@/components/site-header";
import { Band, SectionIntro } from "@/components/site/band";
import { Ticker } from "@/components/site/ticker";
import { NailSlotMachine } from "@/components/slot-machine/nail-slot-machine";
import { getPortfolioView } from "@/lib/portfolio-photos";
import { pickInSeason } from "@/lib/seasonal-photos";
import { getServiceMenu } from "@/lib/services";
import { getSlotPool } from "@/lib/slot-sets";
import { getActiveThemeId } from "@/lib/theme";
import type { ServiceCategory } from "@/types/services";

const FEATURED_COUNT = 5;
const FALLBACK_TICKER = ["GelX", "French", "Chrome", "Cat Eye", "Aura", "Blooming Gel"];

/** Service names for the ticker: menu order, parentheticals dropped, no repeats. */
function tickerItems(menu: ServiceCategory[]): string[] {
  const names = menu.flatMap((category) =>
    category.items.map((item) => item.name.replace(/\s*\(.*?\)\s*/g, " ").trim())
  );
  const unique = [...new Set(names.filter(Boolean))].slice(0, 12);
  return unique.length >= 3 ? unique : FALLBACK_TICKER;
}

export default async function HomePage() {
  const [{ featured, gallery }, menu, themeId] = await Promise.all([
    getPortfolioView(),
    getServiceMenu(),
    getActiveThemeId(),
  ]);
  const slotPool = getSlotPool(themeId);

  return (
    <>
      <SiteHeader title="NailsByGabs" />

      <div className="page-gradient p-4 md:p-8">
        <NailSlotMachine pool={slotPool} />
      </div>

      {/* Bands alternate light and dark down the page (the footer is dark):
          slot machine, [holiday tree], ticker, prices, featured work, [reviews],
          about. */}
      {themeId === "christmas" && <OrnamentTreeBand />}

      <div className="band-dark home-ticker-strip">
        <Ticker items={tickerItems(menu)} label="Services" className="ticker-dark" />
      </div>

      <Band tone="light" className="home-band" aria-labelledby="home-prices-title">
        <SectionIntro
          kicker="Prices"
          title={
            <span id="home-prices-title">
              The <em>menu</em>.
            </span>
          }
          action={
            <Link href="/services" className="home-link">
              All services &amp; prices <span aria-hidden="true">&rarr;</span>
            </Link>
          }
        />
        <PricesPreview menu={menu} />
      </Band>

      {/* Christmas rotates the colour bands: tree pine, this one blush pink,
          footer pine, with white between (owner request). */}
      <Band
        tone={themeId === "christmas" ? "blush" : "dark"}
        className="home-band"
        innerClassName="home-wide"
        aria-labelledby="home-featured-title"
      >
        <SectionIntro
          kicker="Featured work"
          title={
            <span id="home-featured-title">
              Every set, done by <em>hand</em>.
            </span>
          }
          lead="GelX sets by Gabs in Webster, NY and at SUNY Binghamton."
          action={
            <Link href="/gallery" className="home-link">
              See the gallery <span aria-hidden="true">&rarr;</span>
            </Link>
          }
        />
        <FeaturedWork images={pickInSeason(featured, gallery, themeId, FEATURED_COUNT)} />
      </Band>

      {HAS_REAL_REVIEWS && (
        <Band tone={themeId === "christmas" ? "blush" : "dark"} className="home-band" aria-labelledby="home-reviews-title">
          <SectionIntro
            kicker="Reviews"
            title={
              <span id="home-reviews-title">
                Loved by <em>clients</em>.
              </span>
            }
          />
          <ClientReviews />
        </Band>
      )}

      <Band tone="tint" className="home-band" aria-labelledby="home-about-title">
        <div className="home-about">
          <div className="home-about-photo" data-reveal="up">
            <Image
              src="/about/NailsByGabsAbout.webp"
              alt="Gabs smiling, holding a nail polish brush and bottle"
              fill
              sizes="(min-width: 1320px) 700px, (min-width: 768px) 52vw, 100vw"
              className="object-cover"
              style={{ objectPosition: "52% 50%" }}
            />
          </div>
          <div className="home-about-copy">
            <p className="kicker">About</p>
            <h2 id="home-about-title" className="display display-md">
              Hi, I&rsquo;m <em>Gabs</em>.
            </h2>
            <p className="lead">I love colorful sets that let me get creative.</p>
            <Link href="/about" className="home-link">
              More about Gabs <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>
        </div>
      </Band>
    </>
  );
}
