create extension if not exists pgcrypto;

create table if not exists public.subscribers (
  id bigint generated always as identity primary key,
  public_id uuid not null default gen_random_uuid() unique,
  first_name text not null,
  last_name text not null,
  email text not null unique,
  birth_date date not null,
  timezone text not null,
  marketing_consent boolean not null default true,
  is_unsubscribed boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  last_email_sent timestamptz,
  confirmation_token uuid not null default gen_random_uuid(),
  confirmed_at timestamptz,
  constraint subscribers_email_format check (position('@' in email) > 1),
  constraint subscribers_timezone_not_blank check (char_length(trim(timezone)) > 0)
);

-- Safe to re-run: add confirmation columns to existing installs
alter table public.subscribers
  add column if not exists confirmation_token uuid not null default gen_random_uuid();
alter table public.subscribers
  add column if not exists confirmed_at timestamptz;

create index if not exists subscribers_confirmation_token_idx
  on public.subscribers (confirmation_token);

drop index if exists subscribers_active_idx;
create index if not exists subscribers_active_idx
  on public.subscribers (is_unsubscribed, confirmed_at, created_at)
  where is_unsubscribed = false and confirmed_at is not null;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists subscribers_set_updated_at on public.subscribers;

create trigger subscribers_set_updated_at
before update on public.subscribers
for each row
execute procedure public.set_updated_at();

alter table public.subscribers enable row level security;

-- Anon inserts are DISABLED. All signups must go through the signup Edge
-- Function, which validates a Cloudflare Turnstile token and inserts via
-- the service_role (bypassing RLS).
drop policy if exists "Public can insert subscribers" on public.subscribers;

drop policy if exists "Authenticated users can read subscribers" on public.subscribers;
create policy "Authenticated users can read subscribers"
on public.subscribers
for select
to authenticated
using (true);

drop policy if exists "Authenticated users can update subscribers" on public.subscribers;
create policy "Authenticated users can update subscribers"
on public.subscribers
for update
to authenticated
using (true)
with check (true);

drop policy if exists "Authenticated users can delete subscribers" on public.subscribers;
create policy "Authenticated users can delete subscribers"
on public.subscribers
for delete
to authenticated
using (true);
