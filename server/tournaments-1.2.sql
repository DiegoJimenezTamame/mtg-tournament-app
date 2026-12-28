-- Ouphe Tournaments 1.2: the Ouphe account, which is optional. Run after tournaments-1.1.sql.
-- Some texts below are split in two: Supabase's SQL editor would take a variable for a new table and add a line that fails.
-- Versions 1.0 and 1.1 of the app keep working, and so does everybody without an account.

-- Which tournaments belong to an account. player is '' for the organizer.
create table public.tournament_members (
  user_id    uuid not null references auth.users (id) on delete cascade,
  tournament uuid not null references public.tournaments (id) on delete cascade,
  player     text not null default '',
  created_at timestamptz not null default now(),
  primary key (user_id, tournament, player)
);
create index tournament_members_tournament on public.tournament_members (tournament);
-- The other phones of that account: each gets a secret of its own, and only its fingerprint is kept.
create table public.tournament_keys (
  tournament uuid not null,
  mark       bytea not null,
  user_id    uuid not null,
  player     text not null default '',
  created_at timestamptz not null default now(),
  primary key (tournament, mark),
  foreign key (user_id, tournament, player) references public.tournament_members (user_id, tournament, player) on delete cascade
);
create index tournament_keys_member on public.tournament_keys (user_id, tournament, player);
alter table public.tournament_members enable row level security;
alter table public.tournament_members force row level security;
alter table public.tournament_keys enable row level security;
alter table public.tournament_keys force row level security;
revoke all on public.tournament_members, public.tournament_keys from public, anon, authenticated;

-- What somebody played: written by his own phone, read only by himself, and without the names of the others.
create table public.tournament_history (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id         text not null check (length(id) between 6 and 60),
  played_at  timestamptz not null,
  data       jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 24000),
  primary key (user_id, id)
);
alter table public.tournament_history enable row level security;
alter table public.tournament_history force row level security;
revoke all on public.tournament_history from public, anon, authenticated;
grant select, insert, update, delete on public.tournament_history to authenticated;
create policy "read own history" on public.tournament_history for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own history" on public.tournament_history for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "change own history" on public.tournament_history for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own history" on public.tournament_history for delete to authenticated using ((select auth.uid()) = user_id);
create function tour.limit_history() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.tournament_history h where h.user_id = new.user_id) >= 1000 and not exists (select 1 from public.tournament_history h where h.user_id = new.user_id and h.id = new.id) then raise exception 'full'; end if;
  perform tour.check_room();
  return new;
end $$;
create trigger limit_history before insert on public.tournament_history for each row execute function tour.limit_history();

create or replace function tour.check_room() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if pg_total_relation_size('public.tournaments') + pg_total_relation_size('public.tournament_lists') + pg_total_relation_size('public.tournament_history') > 150 * 1024 * 1024 then raise exception 'full'; end if;
end $$;

-- Who a secret belongs to: the phone it was made on, or another phone of the same account.
create function tour.owns(t public.tournaments, p_key text) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(t.owner = tour.mark_of(p_key), false) or exists (select 1 from public.tournament_keys k where k.tournament = t.id and k.player = '' and k.mark = tour.mark_of(p_key))
$$;
create function tour.player_of(p_id uuid, p_token text) returns text
language sql stable set search_path = '' as $$
  select coalesce((select q.player from public.tournament_players q where q.tournament = p_id and q.token = tour.mark_of(p_token) limit 1),
                  (select k.player from public.tournament_keys k where k.tournament = p_id and k.player <> '' and k.mark = tour.mark_of(p_token)))
$$;
create or replace function tour.role_of(p_id uuid, p_owner bytea, p_secret text, p_player text) returns text
language sql stable set search_path = '' as $$
  select case when (select tour.owns(t, p_secret) from public.tournaments t where t.id = p_id) then 'org'
              when tour.player_of(p_id, p_secret) = p_player then 'player' end
$$;

-- The functions from before ask these two now. One line changes in each, and nothing else.
create function tour.patch(p_function regprocedure, p_old text, p_new text) returns void
language plpgsql set search_path = '' as $$
declare v_def text := pg_get_functiondef(p_function);
begin
  if (length(v_def) - length(replace(v_def, p_old, ''))) / length(p_old) <> 1 then raise exception 'patch does not fit %', p_function; end if;
  execute replace(v_def, p_old, p_new);
end $$;
select tour.patch('public.tour_get(text, bigint, bigint, text, text)', 't.owner = tour.mark_of(p_key)', 'tour.owns(t, p_key)');
select tour.patch('public.tour_save(text, text, bigint, jsonb, boolean)', 'if t.owner <> tour.mark_of(p_key) then', 'if not tour.owns(t, p_key) then');
select tour.patch('public.tour_join(text, text, text, text, text)', 'select player in' || 'to v_id from public.tournament_players where tournament = t.id and token = tour.mark_of(p_token);', 'select x in' || 'to v_id from tour.player_of(t.id, p_token) x where x is not null;');
select tour.patch('public.tour_act(text, text, text, text, jsonb)', 'select player in' || 'to v_me from public.tournament_players where tournament = t.id and token = tour.mark_of(p_token);', 'select x in' || 'to v_me from tour.player_of(t.id, p_token) x where x is not null;');
select tour.patch('public.tour_release(text, text, text)', 'select id in' || 'to v_id from public.tournaments where code = upper(p_code) and owner = tour.mark_of(p_key);', 'select t.id in' || 'to v_id from public.tournaments t where t.code = upper(p_code) and tour.owns(t, p_key);');
select tour.patch('public.tour_delete(text, text)', 'delete from public.tournaments where code = upper(p_code) and owner = tour.mark_of(p_key)', 'delete from public.tournaments t where t.code = upper(p_code) and tour.owns(t, p_key)');
drop function tour.patch(regprocedure, text, text);

-- A name that is free again (dropped out, removed, given to another phone) leaves the account too.
create function tour.name_freed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.tournament_members m where m.tournament = old.tournament and m.player = old.player;
  return null;
end $$;
create trigger name_freed after delete on public.tournament_players for each row execute function tour.name_freed();

-- Adds a tournament to the account of whoever is logged in. The secret proves that it is his.
create function public.tour_link(p_code text, p_secret text, p_player text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t public.tournaments; v_user uuid := auth.uid(); v_role text;
begin
  if v_user is null then raise exception 'no_account'; end if;
  t := (select x from public.tournaments x where x.code = upper(p_code) for share);
  if t.id is null then return jsonb_build_object('problem', 'gone'); end if;
  v_role := case when tour.owns(t, p_secret) then '' else tour.player_of(t.id, p_secret) end;
  if v_role is null or v_role <> coalesce(p_player, '') then return jsonb_build_object('problem', 'unknown'); end if;
  if (select count(*) from public.tournament_members m where m.user_id = v_user) >= 2000 then raise exception 'full'; end if;
  insert into public.tournament_members (user_id, tournament, player) values (v_user, t.id, v_role) on conflict do nothing;
  return jsonb_build_object('ok', true);
end $$;

-- Another phone of the same account asks for access with a new secret.
create function public.tour_open(p_code text, p_secret text, p_player text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); m public.tournament_members;
begin
  if v_user is null then raise exception 'no_account'; end if;
  if length(p_secret) not between 32 and 100 then raise exception 'bad_key'; end if;
  m := (select x from public.tournament_members x join public.tournaments t on t.id = x.tournament
    where x.user_id = v_user and t.code = upper(p_code) and x.player = coalesce(p_player, ''));
  if m.user_id is null then return jsonb_build_object('problem', 'gone'); end if;
  insert into public.tournament_keys (tournament, mark, user_id, player) values (m.tournament, tour.mark_of(p_secret), v_user, m.player) on conflict do nothing;
  delete from public.tournament_keys k where k.user_id = v_user and k.tournament = m.tournament and k.player = m.player
    and k.mark not in (select n.mark from public.tournament_keys n where n.user_id = v_user and n.tournament = m.tournament and n.player = m.player order by n.created_at desc limit 20);
  return jsonb_build_object('ok', true);
end $$;

-- Everything in my account, the latest first.
create function public.tour_mine() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'no_account'; end if;
  return coalesce((select jsonb_agg(x.o order by x.at desc) from (
    select t.updated_at as at, jsonb_build_object('code', t.code, 'player', m.player, 'title', t.state->>'name', 'status', t.state->>'status', 'made', t.state->'made',
      'at', (extract(epoch from t.updated_at) * 1000)::bigint,
      'name', (select p->>'name' from jsonb_array_elements(t.state->'players') p where p->>'id' = m.player)) as o
    from public.tournament_members m join public.tournaments t on t.id = m.tournament where m.user_id = v_user order by t.updated_at desc limit 200) x), '[]'::jsonb);
end $$;

revoke all on all functions in schema tour from public, anon, authenticated;
revoke all on function public.tour_link(text, text, text), public.tour_open(text, text, text), public.tour_mine() from public, anon;
grant execute on function public.tour_link(text, text, text), public.tour_open(text, text, text), public.tour_mine() to authenticated;
