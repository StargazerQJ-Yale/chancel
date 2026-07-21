-- Run this once in the Supabase dashboard: Project -> SQL Editor -> New query -> paste -> Run.
-- It creates the two tables the app needs and seeds them with your existing local data
-- (your 2 donations, your club settings, and your current admin password) so nothing is lost.

create table if not exists entries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  amount numeric(10, 2) not null check (amount > 0),
  description text not null default '',
  status text not null default 'Received' check (status in ('Received', 'In Progress')),
  notes text not null default '',
  points integer not null default 0
);

create table if not exists config (
  key text primary key,
  value text not null default ''
);

-- Only the secret (service_role) key can read/write these tables, and only our
-- own server ever uses that key. Browsers never talk to Supabase directly.
alter table entries enable row level security;
alter table config enable row level security;

insert into config (key, value) values
  ('ClubName', 'Chancellery'),
  ('Venmo', '@your-venmo'),
  ('Zelle', 'treasurer@example.com'),
  ('PayPal', '@jakevincentmaranghi'),
  ('Message', 'Thank you for supporting Chancellery! Every donation earns you Chancellery points, redeemable for perks down the line.'),
  ('ShowTotal', 'true'),
  ('AdminPasswordHash', 'ce66e44d720f000c762a29713ddec4e4ba98566dd6b18cb7b90c4970e13d93c6')
on conflict (key) do nothing;

insert into entries (id, created_at, name, amount, description, status, notes, points) values
  ('1a0d83c8-d572-4b6b-9ef8-a7e1bbe085c3', '2026-07-18T19:25:52.426Z', 'jane doe', 111, '', 'Received', '', 111),
  ('60d44a11-559b-4da3-a02e-21fe6aa15f4f', '2026-07-19T00:27:28.211Z', 'Sterling Jin', 100, '', 'Received', '', 100)
on conflict (id) do nothing;
