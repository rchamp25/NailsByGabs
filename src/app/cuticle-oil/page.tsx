import Image from "next/image";

import { CuticleOilEditor } from "@/components/cuticle-oil/cuticle-oil-editor";
import {
  CuticleOilOrderButton,
  CuticleOilPrice,
  CuticleOilScents,
} from "@/components/cuticle-oil/cuticle-oil-menu";
import { Band } from "@/components/site/band";
import { SiteHeader } from "@/components/site-header";
import { getSessionProfile } from "@/lib/auth";
import { getCuticleOilPage } from "@/lib/cuticle-oil";
import { CUTICLE_OIL_SIZE } from "@/lib/cuticle-oil-limits";
import { getActiveThemeId } from "@/lib/theme";
import "@/styles/cuticle-oil.css";

export default async function CuticleOilPage() {
  const [{ profile }, oil, themeId] = await Promise.all([
    getSessionProfile(),
    getCuticleOilPage(),
    getActiveThemeId(),
  ]);

  const isOwner = profile?.role === "owner";

  return (
    <>
      <SiteHeader title="Cuticle Oil" />
      <Band tone="light" className="oil-hero" innerClassName="oil-hero-grid">
        <div className="oil-heading">
          <h2 className="display">Cuticle <em>oil</em>.</h2>
          <span className="lead">Keep your cuticles soft between appointments.</span>
        </div>

        <div className="oil-image">
          <Image
            src="/cuticle-oil/cuticle-oil-banana.webp"
            alt="Cuticle Oil by Gabs: a glass dropper bottle with a gold cap and a banana label"
            fill
            priority
            sizes="(min-width: 1320px) 700px, (min-width: 768px) 55vw, 100vw"
            className="object-cover"
            style={{ objectPosition: "50% 30%" }}
          />
        </div>

        <div className="oil-details">
          <span className="oil-size">{CUTICLE_OIL_SIZE}</span>
          <CuticleOilPrice price={oil.price} sale={oil.sale} />
          {!isOwner && oil.ready && <CuticleOilOrderButton orderUrl={oil.orderUrl} />}
        </div>
      </Band>

      <Band
        tone={themeId === "christmas" ? "blush" : "tint"}
        className="oil-menu" aria-label={isOwner ? "Edit cuticle oil" : "Cuticle oil scents"}>
        {isOwner ? <CuticleOilEditor {...oil} /> : <CuticleOilScents scents={oil.scents} />}
      </Band>
    </>
  );
}
