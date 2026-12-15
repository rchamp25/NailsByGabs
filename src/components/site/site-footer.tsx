import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { aboutContent } from "@/lib/data";

const EXPLORE = [
  { href: "/gallery", label: "Gallery" },
  { href: "/services", label: "Services & Pricing" },
  { href: "/cuticle-oil", label: "Cuticle Oil" },
  { href: "/about", label: "About Gabs" },
  { href: "/book", label: "Book" },
] as const;

const linkClass =
  "inline-flex min-h-11 items-center text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * Site-wide footer, a dark band. Rendered once in the root layout inside the
 * scroll region, after the page. About lives here on phones (the bottom bar
 * has Home, Gallery, Book, Prices, Oil).
 */
export function SiteFooter() {
  return (
    <footer className="band band-dark site-footer mt-auto">
      <div className="band-inner">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]" data-reveal-children>
          <div>
            <Link href="/" className="site-footer-wordmark">
              Nails<em>By</em>Gabs
            </Link>
            <p className="text-muted-foreground mt-3 text-sm">GelX nails by Gabrielle.</p>
          </div>

          <nav aria-label="Footer">
            <p className="kicker">Explore</p>
            <ul className="mt-2">
              {EXPLORE.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={linkClass}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <p className="kicker">Find Gabs</p>
            <ul className="mt-3 space-y-3 text-sm">
              <li>
                Webster, NY
                <span className="text-muted-foreground block">Year-round</span>
              </li>
              <li>
                SUNY Binghamton
                <span className="text-muted-foreground block">During the school year</span>
              </li>
            </ul>
          </div>

          <div>
            <p className="kicker">Follow</p>
            <ul className="mt-2">
              <li>
                <a href={aboutContent.social.instagram} target="_blank" rel="noopener noreferrer" className={linkClass}>
                  Instagram
                </a>
              </li>
              <li>
                <a href={aboutContent.social.tiktok} target="_blank" rel="noopener noreferrer" className={linkClass}>
                  TikTok
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="site-footer-legal">
          <p>© {new Date().getFullYear()} NailsByGabs</p>
          <a className="site-footer-credit" href="https://rosschamplin.com" target="_blank" rel="noopener">
            Site by Ross Champlin
            <ArrowUpRight aria-hidden className="size-3" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
