-- Ouphe Tournaments 1.1: decklists. Run after tournaments.sql; version 1.0 of the app keeps working.
-- A list is only ever given to the organizer and to the player it belongs to.
create table public.tournament_lists (
  tournament uuid not null references public.tournaments (id) on delete cascade,
  player     text not null,
  list       jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (tournament, player)
);
alter table public.tournament_lists enable row level security;
alter table public.tournament_lists force row level security;
revoke all on public.tournament_lists from public, anon, authenticated;

-- Who has handed in a list is no secret; what is in it is.
create function tour.extras(p_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'phones', coalesce((select jsonb_agg(q.player) from public.tournament_players q where q.tournament = p_id), '[]'::jsonb),
    'lists', coalesce((select jsonb_agg(l.player) from public.tournament_lists l where l.tournament = p_id), '[]'::jsonb))
$$;
create or replace function tour.shown(t public.tournaments) returns jsonb
language sql stable set search_path = '' as $$
  select t.state || tour.extras(t.id) || jsonb_build_object(
    'players', coalesce((select jsonb_agg(case when t.state->>'status' = 'done' then p - 'paid' else p - 'paid' - 'deck' end order by n)
                         from jsonb_array_elements(t.state->'players') with ordinality as x(p, n)), '[]'::jsonb))
$$;
create or replace function tour.owned(t public.tournaments) returns jsonb
language sql stable set search_path = '' as $$ select t.state || tour.extras(t.id) $$;

create or replace function tour.check_room() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if pg_total_relation_size('public.tournaments') + pg_total_relation_size('public.tournament_lists') > 150 * 1024 * 1024 then raise exception 'full'; end if;
end $$;

create or replace function public.tour_save(p_code text, p_key text, p_version bigint, p_state jsonb, p_big boolean default true) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t public.tournaments;
begin
  select * into t from public.tournaments where code = upper(p_code) for update;
  if not found then return jsonb_build_object('gone', true, 'now', tour.ms()); end if;
  if t.owner <> tour.mark_of(p_key) then raise exception 'not_yours'; end if;
  if t.version <> p_version then
    return jsonb_build_object('conflict', true, 'now', tour.ms(), 'version', t.version, 'mark', t.mark, 'state', tour.owned(t));
  end if;
  perform tour.check_state(p_state);
  if octet_length(p_state::text) > octet_length(t.state::text) then perform tour.check_room(); end if;
  update public.tournaments set state = p_state - 'phones' - 'lists', version = version + 1, mark = mark + (case when p_big then 1 else 0 end), updated_at = now()
    where id = t.id returning * into t;
  delete from public.tournament_players q where q.tournament = t.id and not exists (select 1 from jsonb_array_elements(t.state->'players') p where p->>'id' = q.player);
  delete from public.tournament_lists q where q.tournament = t.id and not exists (select 1 from jsonb_array_elements(t.state->'players') p where p->>'id' = q.player);
  return jsonb_build_object('now', tour.ms(), 'version', t.version, 'mark', t.mark);
end $$;

-- Whose secret is this? 'org', 'player' (exactly this one) or null.
create function tour.role_of(p_id uuid, p_owner bytea, p_secret text, p_player text) returns text
language sql stable set search_path = '' as $$
  select case when p_owner = tour.mark_of(p_secret) then 'org'
              when exists (select 1 from public.tournament_players q where q.tournament = p_id and q.player = p_player and q.token = tour.mark_of(p_secret)) then 'player' end
$$;

-- Hands in a list, changes it, or takes it back with null. A player can do so until the first
-- round is paired; later only if there is none yet. The organizer always can.
create function public.tour_list_save(p_code text, p_secret text, p_player text, p_list jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t public.tournaments; v_role text;
begin
  select * into t from public.tournaments where code = upper(p_code) for update;
  if not found then return jsonb_build_object('problem', 'gone'); end if;
  v_role := tour.role_of(t.id, t.owner, p_secret, p_player);
  if v_role is null then return jsonb_build_object('problem', 'unknown'); end if;
  if not exists (select 1 from jsonb_array_elements(t.state->'players') p where p->>'id' = p_player) then return jsonb_build_object('problem', 'unknown'); end if;
  if v_role = 'player' and t.state->>'status' <> 'signup' and (p_list is null or t.state->>'status' = 'done'
     or exists (select 1 from public.tournament_lists l where l.tournament = t.id and l.player = p_player)) then
    return jsonb_build_object('problem', 'locked');
  end if;
  if p_list is null or jsonb_typeof(p_list) = 'null' then
    delete from public.tournament_lists l where l.tournament = t.id and l.player = p_player;
  else
    if jsonb_typeof(p_list) <> 'object' or jsonb_typeof(p_list->'cards') is distinct from 'array' or jsonb_array_length(p_list->'cards') not between 1 and 400
       or octet_length(p_list::text) > 40000 then raise exception 'bad_list'; end if;
    perform tour.check_room();
    insert into public.tournament_lists as l (tournament, player, list) values (t.id, p_player, p_list)
      on conflict (tournament, player) do update set list = excluded.list, updated_at = now();
  end if;
  update public.tournaments set version = version + 1, updated_at = now() where id = t.id;
  return jsonb_build_object('ok', true);
end $$;

create function public.tour_list_get(p_code text, p_secret text, p_player text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare t public.tournaments; v_list jsonb;
begin
  select * into t from public.tournaments where code = upper(p_code);
  if not found then return jsonb_build_object('problem', 'gone'); end if;
  if tour.role_of(t.id, t.owner, p_secret, p_player) is null then return jsonb_build_object('problem', 'unknown'); end if;
  select l.list into v_list from public.tournament_lists l where l.tournament = t.id and l.player = p_player;
  return jsonb_build_object('list', v_list);
end $$;

revoke all on all functions in schema tour from public, anon, authenticated;
revoke all on function public.tour_list_save(text, text, text, jsonb), public.tour_list_get(text, text, text) from public;
grant execute on function public.tour_list_save(text, text, text, jsonb), public.tour_list_get(text, text, text) to anon, authenticated;
