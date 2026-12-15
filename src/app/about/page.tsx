import { ArrowUpRight, Instagram, MapPin, Phone } from "lucide-react";

import { ProfileCard } from "@/components/effects/profile-card";
import { ScrollReveal } from "@/components/effects/scroll-reveal";
import { Band, SectionIntro } from "@/components/site/band";
import { SiteHeader } from "@/components/site-header";
import { aboutContent } from "@/lib/data";
import { getActiveThemeId } from "@/lib/theme";

import "@/styles/about.css";

function TikTokIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-4 shrink-0"
      aria-hidden
    >
      <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
    </svg>
  );
}

export default async function AboutPage() {
  const themeId = await getActiveThemeId();
  const { bio, location, social } = aboutContent;
  const paragraphs = bio
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  return (
    <>
      <SiteHeader title="About Gabs" />

      <Band tone="light" className="abt-hero-band">
        <div className="abt-split">
          <ScrollReveal>
            <ProfileCard
              name="Gabrielle"
              subtitle="GelX nails · Rochester & Binghamton"
              imageSrc="/about/NailsByGabsAbout.webp"
              imageAlt="Gabs smiling, holding a nail polish brush and bottle"
              imagePosition="52% 50%"
              // 4:3 card on a 3:2 photo: the image must be ~1.125x the card width
              // to cover its height (card is ~full width on mobile, ~half on lg+).
              sizes="(min-width: 1024px) 55vw, 105vw"
              quality={90}
              className="abt-portrait"
            />
          </ScrollReveal>

          <ScrollReveal>
            <div className="abt-copy">
              <div>
                <p className="kicker">Meet your artist</p>
                <h1 className="display">
                  Hi, I&rsquo;m <em>Gabs.</em>
                </h1>
              </div>

              <div className="abt-bio">
                {paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </div>
          </ScrollReveal>
        </div>
      </Band>

      <Band tone={themeId === "christmas" ? "blush" : "tint"} className="abt-connect-band">
        <ScrollReveal>
          <SectionIntro
            as="h2"
            size="md"
            kicker="Studios & social"
            title={
              <>
                Two <em>studios.</em>
              </>
            }
            lead="Webster, NY year-round and SUNY Binghamton during the school year."
          />
        </ScrollReveal>

        <div className="abt-cards">
          <ScrollReveal className="h-full [&>.scroll-reveal-inner]:h-full">
            <article className="abt-card">
              <div>
                <div className="abt-card-head">
                  <h3 className="abt-card-title">Webster, NY</h3>
                  <span className="abt-pill">Year-round</span>
                </div>
                <p className="abt-card-detail mt-4 flex items-start gap-2.5">
                  <MapPin className="mt-1 size-4 shrink-0 text-primary" aria-hidden />
                  <span>{location.address}</span>
                </p>
              </div>
              {location.phone && (
                <a
                  href={`tel:${location.phone.replace(/\D/g, "")}`}
                  className="abt-social-link"
                >
                  <span className="flex items-center gap-2">
                    <Phone className="size-4 shrink-0 text-primary" aria-hidden />
                    <span>{location.phone}</span>
                  </span>
                  <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </a>
              )}
            </article>
          </ScrollReveal>

          <ScrollReveal className="h-full [&>.scroll-reveal-inner]:h-full">
            <article className="abt-card">
              <div>
                <div className="abt-card-head">
                  <h3 className="abt-card-title">SUNY Binghamton</h3>
                  <span className="abt-pill">School year</span>
                </div>
                <p className="abt-card-detail mt-4 flex items-start gap-2.5">
                  <MapPin className="mt-1 size-4 shrink-0 text-primary" aria-hidden />
                  <span>During the school year</span>
                </p>
              </div>
            </article>
          </ScrollReveal>

          <ScrollReveal className="h-full [&>.scroll-reveal-inner]:h-full md:col-span-2 lg:col-span-1">
            <article className="abt-card">
              <div>
                <div className="abt-card-head">
                  <h3 className="abt-card-title">Follow Gabs</h3>
                  <span className="abt-pill">@_nails.bygabs</span>
                </div>
              </div>
              <div className="abt-social-list">
                <a
                  href={social.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="abt-social-link"
                >
                  <span className="flex items-center gap-2.5">
                    <Instagram className="size-4 shrink-0 text-primary" aria-hidden />
                    <span>Instagram</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="abt-social-handle">@_nails.bygabs</span>
                    <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </span>
                </a>
                <a
                  href={social.tiktok}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="abt-social-link"
                >
                  <span className="flex items-center gap-2.5">
                    <span className="text-primary">
                      <TikTokIcon />
                    </span>
                    <span>TikTok</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="abt-social-handle">@_nails.bygabs</span>
                    <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </span>
                </a>
              </div>
            </article>
          </ScrollReveal>
        </div>
      </Band>
    </>
  );
}
