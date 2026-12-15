import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { SiteHeader } from "@/components/site-header";
import { Band } from "@/components/site/band";

import "@/styles/not-found.css";

/** Any unknown URL: a branded page with a way back, instead of Next's bare 404. */
export default function NotFound() {
  return (
    <>
      <SiteHeader title="Page not found" />
      <Band tone="light" className="nf-band" innerClassName="nf-inner">
        <p className="kicker">Page not found</p>
        <h2 className="display">
          This page <em>wandered off</em>.
        </h2>
        <p className="lead">The link may be old or mistyped. Try one of these instead.</p>
        <nav className="nf-links" aria-label="Popular pages">
          <Link href="/book" className="nf-link nf-link-primary">
            Book an appointment <ArrowRight size={16} aria-hidden />
          </Link>
          <Link href="/gallery" className="nf-link">
            See the gallery
          </Link>
          <Link href="/" className="nf-link">
            Home
          </Link>
        </nav>
      </Band>
    </>
  );
}
