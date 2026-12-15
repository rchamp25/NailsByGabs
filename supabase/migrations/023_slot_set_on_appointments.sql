-- Nail slot machine: the set a client lands on (src/lib/slot-sets.ts) is saved
-- on the appointment they book, so Gabs sees it and it appears in the emails.
-- Production: run in the Supabase SQL Editor after 022. Safe to re-run.
--
-- Clients still can't write the column directly: appointment_slots has no
-- client UPDATE policy (only "Owner can update any slot"), so the booking RPC
-- below is the only way a client sets it, and only on the slot they book.

alter table public.appointment_slots
  add column if not exists slot_set_id text;

alter table public.appointment_slots
  drop constraint if exists appointment_slots_slot_set_id_format;
alter table public.appointment_slots
  add constraint appointment_slots_slot_set_id_format
  check (slot_set_id is null or slot_set_id ~ '^[a-z0-9-]{1,48}$');

-- ---------------------------------------------------------------------------
-- Booking: 019's version plus the optional set. The old 2-argument signature
-- is dropped so the API never has two overloads to choose between.
-- ---------------------------------------------------------------------------

drop function if exists public.book_appointment_slot(uuid, text);

create or replace function public.book_appointment_slot(
  p_slot_id uuid,
  p_notes text default null,
  p_slot_set_id text default null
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
  v_slot_set_id text := nullif(btrim(p_slot_set_id), '');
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

  if v_slot_set_id is not null and v_slot_set_id !~ '^[a-z0-9-]{1,48}$' then
    raise exception 'Invalid nail set.';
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
    slot_set_id = v_slot_set_id,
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

-- Same grants the 2-argument version had. The function rejects callers
-- without a session.
grant execute on function public.book_appointment_slot(uuid, text, text)
  to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Cancel and release: 012's versions, now also clearing the set.
-- ---------------------------------------------------------------------------

create or replace function public.cancel_my_booking(p_slot_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_booked_by uuid;
  v_location text;
  v_end_at timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  select booked_by, location, end_at
  into v_booked_by, v_location, v_end_at
  from public.appointment_slots
  where id = p_slot_id
    and booked_by = auth.uid()
    and status = 'booked';

  if not found then
    raise exception 'Booking not found';
  end if;

  perform public.log_booking_event(
    p_slot_id,
    v_booked_by,
    'cancelled',
    'platform',
    v_location,
    v_end_at
  );

  update public.appointment_slots
  set
    status = 'open',
    booked_by = null,
    booked_name = null,
    notes = null,
    slot_set_id = null,
    booking_updated_at = null,
    completed_at = null,
    reminder_48h_sent_at = null
  where id = p_slot_id
    and booked_by = auth.uid();
end;
$$;

create or replace function public.release_appointment_slot(p_slot_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_booked_by uuid;
  v_location text;
  v_end_at timestamptz;
  v_source text;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'owner'
  ) then
    raise exception 'Only the owner can release bookings';
  end if;

  select booked_by, location, end_at
  into v_booked_by, v_location, v_end_at
  from public.appointment_slots
  where id = p_slot_id
    and status = 'booked';

  if not found then
    raise exception 'Booking not found';
  end if;

  v_source := case
    when v_booked_by is not null then 'platform'
    else 'manual'
  end;

  perform public.log_booking_event(
    p_slot_id,
    v_booked_by,
    'released',
    v_source,
    v_location,
    v_end_at
  );

  update public.appointment_slots
  set
    status = 'open',
    booked_by = null,
    booked_name = null,
    notes = null,
    slot_set_id = null,
    booking_updated_at = null,
    completed_at = null,
    reminder_48h_sent_at = null
  where id = p_slot_id
    and status = 'booked';
end;
$$;

-- Let the API see the new booking signature right away.
notify pgrst, 'reload schema';
