import { BookHeroPhotos } from "@/components/booking/book-hero-photos";

import { BookingCalendar } from "@/components/booking/booking-calendar";
import { BookingGate } from "@/components/booking/booking-gate";
import { SignedOutSlotSet } from "@/components/booking/slot-set-card";
import { WelcomeBanner } from "@/components/auth/welcome-banner";
import { Band, SectionIntro } from "@/components/site/band";
import { SiteHeader } from "@/components/site-header";
import { getSessionProfile } from "@/lib/auth";
import { getPortfolioView } from "@/lib/portfolio-photos";
import { pickInSeason } from "@/lib/seasonal-photos";
import { getActiveThemeId } from "@/lib/theme";
import {
  isGoogleCalendarConnected,
  isGoogleOAuthConfigured,
} from "@/lib/services";
import { resolveSlotSetId } from "@/lib/slot-set-booking";
import { SLOT_SET_QUERY_PARAM } from "@/lib/slot-sets";
import { createClient } from "@/lib/supabase/server";
import {
  normalizeAppointmentLocation,
} from "@/lib/appointment-locations";
import type { SlotWithBooker } from "@/types/database";

import "@/styles/book.css";

async function getUpcomingSlots(
  userId: string,
  isOwner: boolean
): Promise<SlotWithBooker[]> {
  const supabase = await createClient();
  const now = new Date().toISOString();

  const { data, error } = await supabase
    .from("appointment_slots")
    // "*" so members_only (migration 018) is included once it exists without
    // breaking the page before then.
    .select(
      `
      *,
      booker:profiles!booked_by (
        full_name
      )
    `
    )
    .gte("end_at", now)
    .order("start_at", { ascending: true });

  if (error || !data) {
    return [];
  }

  const slots = data.map((row) => {
    const bookerRaw = row.booker as
      | { full_name: string }
      | { full_name: string }[]
      | null;
    const booker = Array.isArray(bookerRaw) ? bookerRaw[0] : bookerRaw;

    // Never send another client's name or notes to a client's browser.
    if (!isOwner && row.status === "booked" && row.booked_by !== userId) {
      return takenSlot(row);
    }

    return {
      id: row.id,
      start_at: row.start_at,
      end_at: row.end_at,
      status: row.status as SlotWithBooker["status"],
      location: normalizeAppointmentLocation(row.location as string | null),
      booked_by: row.booked_by,
      booked_name: row.booked_name,
      notes: row.notes,
      created_at: row.created_at,
      booking_updated_at: row.booking_updated_at,
      completed_at: row.completed_at,
      members_only: row.members_only === true,
      slot_set_id: row.slot_set_id ?? null,
      booker: booker ?? null,
    } satisfies SlotWithBooker;
  });

  if (isOwner) {
    return slots;
  }

  // RLS hides other clients' bookings; fetch them as times only.
  const { data: taken, error: takenError } = await supabase.rpc(
    "get_taken_slots"
  );

  if (takenError || !taken) {
    if (takenError) {
      console.error("[book] get_taken_slots failed:", takenError.message);
    }
    return slots;
  }

  const seen = new Set(slots.map((slot) => slot.id));
  const merged = [
    ...slots,
    ...(taken as TakenSlotRow[])
      .filter((row) => !seen.has(row.id))
      .map(takenSlot),
  ];

  return merged.sort((a, b) => a.start_at.localeCompare(b.start_at));
}

type TakenSlotRow = {
  id: string;
  start_at: string;
  end_at: string;
  location: string | null;
};

function takenSlot(row: TakenSlotRow): SlotWithBooker {
  return {
    id: row.id,
    start_at: row.start_at,
    end_at: row.end_at,
    status: "booked",
    location: normalizeAppointmentLocation(row.location),
    booked_by: null,
    booked_name: null,
    notes: null,
    created_at: row.start_at,
    booking_updated_at: null,
    completed_at: null,
    booker: null,
  };
}

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string; google?: string; [SLOT_SET_QUERY_PARAM]?: string | string[] }>;
}) {
  const { user, profile } = await getSessionProfile();
  const params = await searchParams;
  const { welcome, google } = params;
  const slotSetId = resolveSlotSetId(params[SLOT_SET_QUERY_PARAM]);
  const slots =
    user && profile
      ? await getUpcomingSlots(user.id, profile.role === "owner")
      : [];

  const googleConnected =
    profile?.role === "owner" && user
      ? await isGoogleCalendarConnected(user.id)
      : false;
  const googleConfigured = isGoogleOAuthConfigured();

  if (!user || !profile) {
    const [{ featured, gallery }, themeId] = await Promise.all([getPortfolioView(), getActiveThemeId()]);
    const photos = pickInSeason(featured, gallery, themeId, 2);

    return (
      <>
        <SiteHeader title="Book Appointment" />
        <div className="page-gradient flex flex-1 flex-col">
          <Band tone="light" className="book-hero" innerClassName="book-hero-inner">
            <div className="book-hero-copy">
              <p className="kicker">Webster · Binghamton</p>
              <h2 className="display">
                Book your next <em>set</em>.
              </h2>
              <p className="lead">Sign in to see Gabs&apos;s open times.</p>
              <BookingGate />
              <SignedOutSlotSet initialId={slotSetId} />
            </div>
            <BookHeroPhotos photos={photos} />
          </Band>
        </div>
      </>
    );
  }

  const isOwner = profile.role === "owner";

  return (
    <>
      <SiteHeader title="Book Appointment" />
      {/* On phones BookingCalendar portals its "Book next" bar into #mobile-float-slot (layout). */}
      <div className="page-gradient flex flex-1 flex-col">
        {/* Clients get a white title band (no green under the green header);
            the owner's calendar keeps its dark one for now. */}
        <Band tone={isOwner ? "dark" : "light"} className="book-head">
          <SectionIntro
            kicker={isOwner ? "Appointments" : "Webster · Binghamton"}
            title={
              isOwner ? (
                <>
                  Your <em>calendar</em>.
                </>
              ) : (
                <>
                  Reserve your <em>spot</em>.
                </>
              )
            }
            lead={
              isOwner
                ? "Add open times and manage bookings."
                : "Tap an open time to book it."
            }
            action={<div id="book-set-slot" className="book-set-slot" />}
          />
        </Band>

        <Band tone="light" className="book-cal-band" innerClassName="flex flex-col gap-6">
          <WelcomeBanner show={welcome === "1"} />

          {google === "connected" && isOwner && (
            <p className="book-note" role="status">
              Google Calendar connected — appointments will sync automatically.
            </p>
          )}

          {google === "disconnected" && isOwner && (
            <p className="book-note" role="status">
              Google Calendar disconnected. Use Connect to link again.
            </p>
          )}

          {google === "error" && isOwner && (
            <p className="book-note" role="alert">
              Could not connect Google Calendar. Confirm{" "}
              <code className="text-xs">https://nailsbygabs.org/api/google/callback</code>{" "}
              is in Google Cloud Console, then try Reconnect.
            </p>
          )}

          {google === "disconnect_error" && isOwner && (
            <p className="book-note" role="alert">
              Could not disconnect. Please try again or contact support.
            </p>
          )}

          <BookingCalendar
            slots={slots}
            profile={profile}
            userId={user.id}
            initialSlotSetId={slotSetId}
            googleConnected={googleConnected}
            googleConfigured={googleConfigured}
          />
        </Band>
      </div>
    </>
  );
}
