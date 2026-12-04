import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Creepster, DM_Sans } from "next/font/google";

import { CuticleOilSalePopup } from "@/components/cuticle-oil/cuticle-oil-sale-popup";
import { DesktopNav } from "@/components/desktop-nav";
import { ChristmasScene, ChristmasSnow } from "@/components/effects/christmas";
import { HalloweenFog, HalloweenPumpkins } from "@/components/effects/halloween";
import { ThanksgivingScene } from "@/components/effects/thanksgiving";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { PageMotion } from "@/components/page-motion";
import { canSeeLoyalty, getSessionProfile } from "@/lib/auth";
import { getCuticleOilSale } from "@/lib/cuticle-oil";
import { getActiveThemeId } from "@/lib/theme";
import {
  defaultOpenGraph,
  defaultTwitter,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TAGLINE,
} from "@/lib/site-metadata";
import { CANONICAL_SITE_URL } from "@/lib/site-url";

import "./globals.css";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
});

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

// Halloween titles only (.seasonal-title). Not preloaded: browsers download it
// only when an element actually uses it, i.e. while the halloween theme is on.
const creepster = Creepster({
  variable: "--font-creepster",
  subsets: ["latin"],
  weight: "400",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(CANONICAL_SITE_URL),
  title: `${SITE_NAME} | ${SITE_TAGLINE}`,
  description: SITE_DESCRIPTION,
  openGraph: defaultOpenGraph,
  twitter: defaultTwitter,
  // "Logo G" mark. favicon.ico carries 16/32/48px versions for browser tabs;
  // the 512px PNG is the sharp copy for high-DPI screens; the 180px one is the
  // iPhone home-screen icon. Master art: image-originals/branding/.
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/branding/NailsByGabsIcon.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: { url: "/branding/NailsByGabsAppleIcon.png", sizes: "180x180", type: "image/png" },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [{ user, profile }, activeThemeId, oilSale] = await Promise.all([
    getSessionProfile(),
    getActiveThemeId(),
    getCuticleOilSale(),
  ]);
  const isHalloween = activeThemeId === "halloween";
  const isThanksgiving = activeThemeId === "thanksgiving";
  const isChristmas = activeThemeId === "christmas";
  const isOwner = profile?.role === "owner";
  const showLoyalty = canSeeLoyalty(profile);

  return (
    <html lang="en" data-theme={activeThemeId}>
      <body
        className={`${dmSans.variable} ${cormorant.variable} ${creepster.variable} app-body antialiased`}
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[100] focus:rounded-lg focus:bg-background focus:px-4 focus:py-2 focus:text-foreground focus:ring-2 focus:ring-primary"
        >
          Skip to main content
        </a>
        {/* Mobile: a fixed-height column where only .app-scroll-region
            scrolls, so the bottom nav stays pinned (incl. Instagram's
            in-app browser). Desktop: normal window scrolling. */}
        <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden md:h-auto md:min-h-svh md:overflow-visible">
          <div className="mobile-ambient-bg bg-background relative flex min-h-0 w-full flex-1 flex-col overflow-hidden md:overflow-visible">
            <DesktopNav isOwner={isOwner} isSignedIn={!!user} showLoyalty={showLoyalty} />
            {isHalloween && <HalloweenPumpkins />}
            {isThanksgiving && <ThanksgivingScene />}
            {/* Snow after the scene, so flakes fall in front of the trees. */}
            {isChristmas && <ChristmasScene />}
            {isChristmas && <ChristmasSnow />}
            <main
              id="main-content"
              tabIndex={-1}
              className="app-scroll-region flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-y-contain outline-none md:overflow-visible"
            >
              <PageMotion>{children}</PageMotion>
            </main>
            {isHalloween && <HalloweenFog />}
            <MobileBottomNav isOwner={isOwner} showLoyalty={showLoyalty} />
          </div>
        </div>
        {/* Not for the owner, who switches the sale on and off in the Cuticle Oil editor. */}
        {oilSale.active && !isOwner && <CuticleOilSalePopup percent={oilSale.percent} />}
        {/* Visitor stats (Vercel dashboard). Not for the owner, so Gabs's own
            visits don't inflate the counts. */}
        {!isOwner && <Analytics />}
      </body>
    </html>
  );
}
