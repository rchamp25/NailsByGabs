-- Cuticle oil sale: an owner on/off switch and a percent off, stored in
-- app_config and publicly readable. While it is on, the site shows a
-- dismissible sale popup and the cuticle oil page shows the sale price.
-- Production: run in the Supabase SQL Editor after 017. Safe to re-run. The
-- site keeps working before this is applied (no sale is shown, and the owner
-- editor asks for this migration).

insert into public.app_config (key, value)
values ('cuticle_oil_sale_active', 'false'), ('cuticle_oil_sale_percent', '25')
on conflict (key) do nothing;

-- Same keys as 017, plus the two sale keys.
drop policy if exists "Anyone can read active theme" on public.app_config;
create policy "Anyone can read active theme"
  on public.app_config for select
  to anon, authenticated
  using (key in (
    'active_theme', 'theme_revert_at', 'theme_revert_to',
    'cuticle_oil_order_url', 'cuticle_oil_price',
    'cuticle_oil_sale_active', 'cuticle_oil_sale_percent'
  ));

-- Same checks as 017, plus the two sale keys: the switch is 'true' or
-- 'false', and the percent is a whole number from 1 to 90.
drop policy if exists "Owner can update cuticle oil settings" on public.app_config;
create policy "Owner can update cuticle oil settings"
  on public.app_config for update
  to authenticated
  using (
    key in (
      'cuticle_oil_order_url', 'cuticle_oil_price',
      'cuticle_oil_sale_active', 'cuticle_oil_sale_percent'
    )
    and public.is_owner()
  )
  with check (
    (key = 'cuticle_oil_order_url'
      and (value = '' or (value ~ '^https://' and char_length(value) <= 500)))
    or (key = 'cuticle_oil_price'
      and char_length(btrim(value)) between 1 and 20)
    or (key = 'cuticle_oil_sale_active'
      and value in ('true', 'false'))
    or (key = 'cuticle_oil_sale_percent'
      and value ~ '^([1-9]|[1-8][0-9]|90)$')
  );
