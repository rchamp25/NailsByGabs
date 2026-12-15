import type { Metadata } from "next";
import Link from "next/link";

import "@/styles/gallery.css";

import { PortfolioShowcase } from "@/components/portfolio/portfolio-showcase";
import { SiteHeader } from "@/components/site-header";
import { Band, SectionIntro } from "@/components/site/band";
import { getPortfolioView } from "@/lib/portfolio-photos";
import { SITE_NAME } from "@/lib/site-metadata";

export const metadata: Metadata = {
  title: `Gallery | ${SITE_NAME}`,
  description: "Every GelX set by Gabs, filtered by style.",
  alternates: { canonical: "/gallery" },
};

export default async function GalleryPage() {
  const { gallery } = await getPortfolioView();

  return (
    <>
      <SiteHeader title="Gallery" />

      <Band tone="light" className="gal-band" innerClassName="gal-wide">
        <SectionIntro
          as="h1"
          kicker="Gallery"
          title={
            <>
              Every <em>set</em>.
            </>
          }
          lead="Tap any photo to see it full size."
        />
        <PortfolioShowcase images={gallery} />
      </Band>

      <Band tone="tint" className="gal-band">
        <SectionIntro
          size="md"
          title={
            <>
              Found your <em>set</em>?
            </>
          }
          action={
            <div className="gal-links">
              <Link href="/book" className="gal-link">
                Book a time <span aria-hidden="true">&rarr;</span>
              </Link>
              <Link href="/services" className="gal-link">
                See prices <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>
          }
        />
      </Band>
    </>
  );
}
