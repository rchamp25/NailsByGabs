import { Suspense } from "react";

import { AnalyticsDashboard } from "@/components/analytics/analytics-dashboard";
import { AnalyticsTimeframeBar } from "@/components/analytics/analytics-timeframe-bar";
import { Band, SectionIntro } from "@/components/site/band";
import { SiteHeader } from "@/components/site-header";
import { requireOwner } from "@/lib/auth";
import { getAnalyticsSnapshot, parseAnalyticsTimeframe } from "@/lib/analytics";

import "@/styles/owner.css";

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  await requireOwner();

  const { range } = await searchParams;
  const timeframe = parseAnalyticsTimeframe(range);
  const { snapshot, error } = await getAnalyticsSnapshot(timeframe);

  return (
    <>
      <SiteHeader title="Analytics" />

      <Band tone="dark" className="own-head-band own-head-title">
        <SectionIntro
          as="h1"
          size="md"
          kicker="Business insights"
          title={
            <>
              Studio <em>analytics.</em>
            </>
          }
          lead="Track bookings, completions, location mix, and estimated revenue."
        />
      </Band>

      <Band tone="light" className="own-body-band">
        <div className="flex flex-col gap-8">
          <Suspense
            fallback={
              <div className="h-12 rounded-xl border border-border bg-card" />
            }
          >
            <AnalyticsTimeframeBar active={timeframe} />
          </Suspense>

          {error ? (
            <p className="text-destructive rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
              {error}
            </p>
          ) : snapshot ? (
            <AnalyticsDashboard snapshot={snapshot} />
          ) : null}
        </div>
      </Band>
    </>
  );
}
