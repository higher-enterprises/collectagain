begin;
alter table public.ca_shipping_rate_drafts add column if not exists mercur_shipping_option_id text unique;
alter table public.ca_shipping_rate_drafts add column if not exists activation_started_at timestamptz;
commit;
