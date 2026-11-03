-- Security limits (owner decisions 2026-10-28, AGENTS.md §2.8):
--   * A client can hold at most 3 upcoming appointments booked through the site.
--     Manual bookings Gabs enters (booked_name, no booked_by) don't count.
--   * Booking notes are at most 500 characters; profile names at most 60.
-- Production: run in the Supabase SQL Editor after 018. Safe to re-run.
-- The constraints are NOT VALID: they apply to new writes without failing on
-- any existing longer values.

-- ---------------------------------------------------------------------------
-- Length limits enforced by the database (the API can bypass the forms)
-- ---------------------------------------------------------------------------

alter table public.appointment_slots
  drop constraint if exists appointment_slots_notes_length;
alter table public.appointment_slots
  add constraint appointment_slots_notes_length
  check (notes is null or char_length(notes) <= 500) not valid;

alter table public.profiles
  drop constraint if exists profiles_full_name_length;
alter table public.profiles
  add constraint profiles_full_name_length
  check (char_length(full_name) <= 60) not valid;

-- Sign-up trigger: same as 001 except the name is trimmed and cut to 60
-- characters, so an oversized name in sign-up metadata can't block sign-up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  owner_email text;
  assigned_role text := 'client';
begin
  select lower(value) into owner_email
  from public.app_config
  where key = 'owner_email';

  if owner_email is not null and lower(new.email) = owner_email then
    assigned_role := 'owner';
  end if;

  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    left(
      coalesce(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
      60
    ),
    assigned_role
  );

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Booking: 018's version plus the notes limit and the 3-appointment cap.
-- ---------------------------------------------------------------------------

create or replace function public.book_appointment_slot(
  p_slot_id uuid,
  p_notes text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_location text;
  v_end_at timestamptz;
  v_is_member boolean;
  v_upcoming integer;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'owner'
  ) then
    raise exception 'Owners cannot book slots as clients';
  end if;

  if char_length(coalesce(btrim(p_notes), '')) > 500 then
    raise exception 'Notes can be at most 500 characters.';
  end if;

  -- Lock the client's profile row so two bookings sent at the same moment
  -- can't both pass the cap check.
  select coalesce(loyalty_member, false) into v_is_member
  from public.profiles
  where id = auth.uid()
  for update;
  v_is_member := coalesce(v_is_member, false);

  select count(*) into v_upcoming
  from public.appointment_slots
  where booked_by = auth.uid()
    and status = 'booked'
    and end_at > now();

  if v_upcoming >= 3 then
    raise exception 'You already have 3 upcoming appointments, the most you can book at once. You can book another after one of them.';
  end if;

  if not v_is_member and exists (
    select 1 from public.appointment_slots
    where id = p_slot_id
      and status = 'open'
      and members_only
      and start_at > now() + interval '24 hours'
  ) then
    raise exception 'This time is reserved for loyalty members until 24 hours before the appointment.';
  end if;

  update public.appointment_slots
  set
    status = 'booked',
    booked_by = auth.uid(),
    booked_name = null,
    notes = nullif(trim(p_notes), ''),
    booking_updated_at = now(),
    reminder_48h_sent_at = null
  where id = p_slot_id
    and status = 'open'
    and start_at > now()
    -- Repeats the members-only check atomically, in case the flag changed meanwhile.
    and (v_is_member or not members_only or start_at <= now() + interval '24 hours')
  returning location, end_at into v_location, v_end_at;

  if not found then
    raise exception 'Slot is not available';
  end if;

  perform public.log_booking_event(
    p_slot_id,
    auth.uid(),
    'booked',
    'platform',
    v_location,
    v_end_at
  );
end;
$$;
