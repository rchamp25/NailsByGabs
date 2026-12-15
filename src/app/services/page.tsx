import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { ServicesFeaturedSets, type ServicesFeaturedSet } from "@/components/services/services-featured-sets";
import { ServicesMenu } from "@/components/services/services-menu";
import { Band } from "@/components/site/band";
import { SiteHeader } from "@/components/site-header";
import { getSessionProfile } from "@/lib/auth";
import { getServiceMenu } from "@/lib/services";
import { getActiveThemeId } from "@/lib/theme";
import "@/styles/services.css";

const featuredSets: ServicesFeaturedSet[] = [
  {
    src: "/portfolio/IMG_7796.webp",
    fileName: "IMG_7796.webp",
    title: "Cat eye",
    alt: "Glossy brown almond nails with a cat-eye shimmer",
    focal: "50% 58%",
    tags: [],
  },
  {
    src: "/portfolio/IMG_6074.webp",
    fileName: "IMG_6074.webp",
    title: "Aura",
    alt: "Blue and rose almond nails with a soft aura finish",
    focal: "50% 65%",
    tags: [],
  },
];

export default async function ServicesPage() {
  const [{ profile }, categories, themeId] = await Promise.all([
    getSessionProfile(),
    getServiceMenu(),
    getActiveThemeId(),
  ]);

  return (
    <>
      <SiteHeader title="Services & Pricing" />
      <Band tone="light" className="svc-hero" innerClassName="svc-hero-inner">
        <h2 className="display">
          Services &amp; <em>pricing</em>.
        </h2>
        <p className="lead">Custom art is priced by design.</p>
      </Band>

      <Band className="svc-menu" aria-label="Service menu">
        <ServicesMenu categories={categories} isOwner={profile?.role === "owner"} />
      </Band>

      <Band
        tone={themeId === "christmas" ? "blush" : "dark"}
        className="svc-featured" innerClassName="svc-featured-grid" aria-label="Featured sets">
        <ServicesFeaturedSets sets={featuredSets} />
      </Band>

      <Band tone="tint" className="svc-aftercare" innerClassName="svc-aftercare-inner">
        <h2 className="display">
          Keep them <em>glossy</em>.
        </h2>
        <Link className="svc-aftercare-link" href="/cuticle-oil">
          Shop cuticle oil <ArrowRight size={16} aria-hidden />
        </Link>
      </Band>
    </>
  );
}
