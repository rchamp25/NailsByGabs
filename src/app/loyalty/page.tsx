import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Cake, CalendarHeart, Crown, Ticket, type LucideIcon } from "lucide-react";

import { ScrollReveal } from "@/components/effects/scroll-reveal";
import { Band, SectionIntro } from "@/components/site/band";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { canSeeLoyalty, getSessionProfile } from "@/lib/auth";

import "@/styles/owner.css";

function formatMemberSince(value: string | null | undefined): string | null {
  if (!value) return null;
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "America/New_York",
  }).format(new Date(value));
}

/** The program as Gabs described it (2026-10-27). Fixed text; edit here to change it. */
const PERKS: { icon: LucideIcon; title: string; body: string[] }[] = [
  {
    icon: Ticket,
    title: "Punch card",
    body: [
      "Gabs gives you a physical punch card. You earn a punch at each appointment.",
      "Every 9th punch gets you 15% off that set.",
    ],
  },
  {
    icon: Cake,
    title: "Birthday discount",
    body: [
      "Turning 20? Get 20% off a set.",
      "Gabs sends your birthday coupon by Instagram DM. It expires 6 months after your birthday.",
    ],
  },
  {
    icon: CalendarHeart,
    title: "Booking priority",
    body: [
      "Some open times on the booking calendar are marked Members only. They're reserved for loyalty members.",
      "They open to everyone 24 hours before the appointment, so book early.",
    ],
  },
];

/** Lets the perk cards in a row match heights (ScrollReveal wraps each in an inner div). */
const revealFill = "h-full [&>.scroll-reveal-inner]:h-full";

/** Members-only page (the owner can always see it). Everyone else goes home. */
export default async function LoyaltyPage() {
  const { profile } = await getSessionProfile();
  if (!profile || !canSeeLoyalty(profile)) {
    redirect("/");
  }

  const isOwner = profile.role === "owner";
  const firstName = profile.full_name.trim().split(/\s+/)[0] || "there";
  const memberSince = formatMemberSince(profile.loyalty_member_since);

  return (
    <>
      <SiteHeader title="Loyalty" />

      {/* Members see a white title band; the owner's view keeps the dark one. */}
      <Band tone={isOwner ? "dark" : "light"} className="own-head-band">
        <SectionIntro
          as="h1"
          size="md"
          kicker="Members only"
          title={
            isOwner ? (
              <>
                Loyalty <em>program.</em>
              </>
            ) : (
              <>
                Welcome, <em>{firstName}.</em>
              </>
            )
          }
          lead={
            isOwner
              ? "Only clients you mark as loyalty members on the Clients page can see this page."
              : "Thank you for being a NailsByGabs regular. Here's what you get as a loyalty member."
          }
          action={
            memberSince && !isOwner ? (
              <p className="own-head-badge">
                <Crown className="size-4 shrink-0" aria-hidden />
                <span>Member since {memberSince}</span>
              </p>
            ) : undefined
          }
        />
      </Band>

      <Band tone="light" className="own-body-band">
        <div className="own-loyalty-layout">
          <ScrollReveal>
            {/* Gabs's design of the physical punch card. Mostly text, so it is
                shown near its native 600px width at high quality. */}
            <Image
              src="/loyalty/LoyaltyPunchCard.webp"
              alt="NailsByGabs loyalty punch card: You're so loyal! Get 15% off on your 9th appointment. Eight numbered punch spots, then a ninth spot marked 15% off."
              width={600}
              height={1050}
              sizes="(min-width: 960px) 320px, 80vw"
              quality={90}
              className="mx-auto h-auto w-full max-w-[80vw] rounded-2xl border border-border shadow-sm sm:max-w-xs"
            />
          </ScrollReveal>

          <div className="flex flex-col gap-6">
            <ul className="own-loyalty-perks">
              {PERKS.map((perk) => (
                <li key={perk.title}>
                  <ScrollReveal className={revealFill}>
                    <section className="h-full rounded-2xl border border-border bg-card p-5 shadow-xs md:p-6">
                      <div className="flex items-center gap-3 border-b border-border pb-3">
                        <perk.icon className="size-6 shrink-0 text-primary" aria-hidden />
                        <h2 className="font-serif text-2xl text-foreground">{perk.title}</h2>
                      </div>
                      <div className="mt-4 space-y-2 text-sm leading-relaxed">
                        {perk.body.map((line, index) => (
                          <p
                            key={line}
                            className={index === 0 ? "text-foreground" : "text-muted-foreground"}
                          >
                            {line}
                          </p>
                        ))}
                      </div>
                    </section>
                  </ScrollReveal>
                </li>
              ))}
            </ul>

            {!isOwner && (
              <div>
                <Button asChild size="lg" className="min-h-11 rounded-full">
                  <Link href="/book">See open times</Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      </Band>
    </>
  );
}
