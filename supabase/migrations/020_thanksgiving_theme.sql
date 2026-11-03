-- Thanksgiving seasonal theme.
-- Production: run this in the Supabase SQL Editor BEFORE selecting Thanksgiving
-- on /settings, or the switch fails with a message naming this migration.
-- Safe to re-run. It only widens the list of allowed theme ids.

-- Allowed theme ids (keep in sync with THEME_IDS in src/lib/themes.ts).
create or replace function public.is_site_theme(p_theme text)
returns boolean
language sql
immutable
as $$
  select p_theme = any (array['cherry-studio', 'pearl', 'flower', 'halloween', 'thanksgiving']);
$$;

-- The app writes through set_site_theme(). This direct-update policy from
-- migration 014 keeps its list in step with is_site_theme().
drop policy if exists "Owner can update active theme" on public.app_config;

create policy "Owner can update active theme"
  on public.app_config for update
  to authenticated
  using (key = 'active_theme' and public.is_owner())
  with check (
    key = 'active_theme'
    and public.is_site_theme(value)
  );
