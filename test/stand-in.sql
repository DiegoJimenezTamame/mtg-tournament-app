-- What Supabase has and a plain PostgreSQL doesn't: accounts, and the Collector's table of cards and decks.
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, password text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated;
create table public.records (user_id uuid not null default auth.uid() references auth.users (id) on delete cascade, kind text not null, id uuid not null, data jsonb not null default '{}', deleted boolean not null default false, primary key (user_id, kind, id));
alter table public.records enable row level security;
grant select, insert, update on public.records to authenticated;
create policy "read own records" on public.records for select to authenticated using ((select auth.uid()) = user_id);
