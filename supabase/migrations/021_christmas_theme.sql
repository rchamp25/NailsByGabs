-- Christmas seasonal theme.
-- Production: run this in the Supabase SQL Editor BEFORE selecting Christmas
-- on /settings, or the switch fails with a message naming this migration.
-- Safe to re-run. It only widens the list of allowed theme ids.

-- Allowed theme ids (keep in sync with THEME_IDS in src/lib/themes.ts).
-- set_site_theme() and the direct-update policy below both call this.
create or replace function public.is_site_theme(p_theme text)
returns boolean
language sql
immutable
as $$
  select p_theme = any (array['cherry-studio', 'pearl', 'flower', 'halloween', 'thanksgiving', 'christmas']);
$$;

-- Same policy as migration 020, recreated so this file alone is enough even
-- where 020 was never run.
drop policy if exists "Owner can update active theme" on public.app_config;

create policy "Owner can update active theme"
  on public.app_config for update
  to authenticated
  using (key = 'active_theme' and public.is_owner())
  with check (
    key = 'active_theme'
    and public.is_site_theme(value)
  );
