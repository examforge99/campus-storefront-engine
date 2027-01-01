-- Campus Storefront privacy-first marketing analytics
-- Isolated from ExamLogic's public and jamb_engine schemas.

create schema if not exists campus_storefront;

create table if not exists campus_storefront.cs_analytics_events (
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
  on campus_storefront.cs_analytics_events (occurred_at desc);
create index if not exists cs_analytics_events_session_idx
  on campus_storefront.cs_analytics_events (session_id, occurred_at);

alter table campus_storefront.cs_analytics_events enable row level security;
revoke all on schema campus_storefront from public, anon, authenticated;
grant usage on schema campus_storefront to service_role;
revoke all on campus_storefront.cs_analytics_events from public, anon, authenticated;
grant all on campus_storefront.cs_analytics_events to service_role;
grant usage, select on sequence campus_storefront.cs_analytics_events_id_seq to service_role;
