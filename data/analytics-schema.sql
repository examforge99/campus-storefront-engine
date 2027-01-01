-- Campus Storefront privacy-first marketing analytics
-- Run this once in the Supabase SQL Editor for the project used by the marketing site.

create table if not exists public.cs_analytics_events (
  id bigint generated always as identity primary key,
  session_id text not null check (session_id ~ '^[a-f0-9]{32}$'),
  event_name text not null check (event_name in (
    'page_view', 'click', 'plan_select', 'package_select', 'terms_accept',
    'agreement_continue', 'agreement_recorded', 'whatsapp_click', 'faq_toggle',
    'gallery_action', 'menu_toggle'
  )),
  page_path text not null check (page_path in ('/', '/terms/', '/privacy/', '/basic/', '/premium/')),
  element_key text,
  destination text,
  referrer_host text,
  device_class text not null default 'unknown' check (device_class in ('mobile', 'tablet', 'desktop', 'unknown')),
  occurred_at timestamptz not null default now()
);

create index if not exists cs_analytics_events_occurred_at_idx
  on public.cs_analytics_events (occurred_at desc);
create index if not exists cs_analytics_events_session_idx
  on public.cs_analytics_events (session_id, occurred_at);

alter table public.cs_analytics_events enable row level security;
revoke all on public.cs_analytics_events from anon, authenticated;
grant all on public.cs_analytics_events to service_role;

-- Automatic deletion after 90 days. Supabase Cron must be enabled for this scheduled job.
-- If pg_cron is available, uncomment and run the following:
-- select cron.schedule(
--   'delete-old-campus-storefront-analytics',
--   '15 2 * * *',
--   $$delete from public.cs_analytics_events where occurred_at < now() - interval '90 days'$$
-- );
