-- Ouphe Tournaments 1.3: who agrees to the statistics of a league. Run after tournaments-1.2.sql.
-- Older versions of the app keep working. No answer counts as no.
create table public.tournament_consents (
  tournament uuid not null references public.tournaments (id) on delete cascade,
  player     text not null,
  agreed     boolean not null,
  told_by    text not null check (told_by in ('player', 'org')),
  updated_at timestamptz not null default now(),
  primary key (tournament, player)
);
alter table public.tournament_consents enable row level security;
alter table public.tournament_consents force row level security;
revoke all on public.tournament_consents from public, anon, authenticated;

-- Only the organizer gets the answers, and the statistics of a league when he keeps them private (hidden); his phone puts nothing of the others into the statistics.
create function tour.answers(p_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce((select jsonb_object_agg(c.player, jsonb_build_object('yes', c.agreed, 'by', c.told_by, 'at', (extract(epoch from c.updated_at) * 1000)::bigint))
                   from public.tournament_consents c where c.tournament = p_id), '{}'::jsonb)
$$;
create or replace function tour.owned(t public.tournaments) returns jsonb
language sql stable set search_path = '' as $$ select t.state || tour.extras(t.id) || jsonb_build_object('agreed', tour.answers(t.id)) $$;
create or replace function tour.shown(t public.tournaments) returns jsonb
language sql stable set search_path = '' as $$
  select (t.state - 'agreed' - 'hidden') || tour.extras(t.id) || jsonb_build_object(
    'players', coalesce((select jsonb_agg(case when t.state->>'status' = 'done' then p - 'paid' else p - 'paid' - 'deck' end order by n)
                         from jsonb_array_elements(t.state->'players') with ordinality as x(p, n)), '[]'::jsonb))
$$;

-- A player answers for himself, at any time, also after the tournament. The organizer can write down
-- what somebody without a phone says, but never change what a player has answered. null only asks.
create function public.tour_consent(p_code text, p_secret text, p_player text, p_agreed boolean default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t public.tournaments; v_role text; c public.tournament_consents;
begin
  t := (select x from public.tournaments x where x.code = upper(p_code) for update);
  if t.id is null then return jsonb_build_object('problem', 'gone'); end if;
  v_role := tour.role_of(t.id, t.owner, p_secret, p_player);
  if v_role is null or not exists (select 1 from jsonb_array_elements(t.state->'players') p where p->>'id' = p_player) then return jsonb_build_object('problem', 'unknown'); end if;
  c := (select x from public.tournament_consents x where x.tournament = t.id and x.player = p_player);
  if p_agreed is null then return jsonb_build_object('agreed', c.agreed, 'by', c.told_by); end if;
  if v_role = 'org' and c.told_by = 'player' then return jsonb_build_object('problem', 'theirs', 'agreed', c.agreed); end if;
  if c.told_by is null then
    insert into public.tournament_consents (tournament, player, agreed, told_by) values (t.id, p_player, p_agreed, case when v_role = 'org' then 'org' else 'player' end);
  else
    update public.tournament_consents x set agreed = p_agreed, told_by = case when v_role = 'org' then 'org' else 'player' end, updated_at = now() where x.tournament = t.id and x.player = p_player;
  end if;
  update public.tournaments x set version = version + 1, updated_at = now() where x.id = t.id;
  return jsonb_build_object('agreed', p_agreed);
end $$;

-- A league holds the results of many tournaments, so it may be larger.
create or replace function tour.check_state(p_state jsonb) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p_state is null or jsonb_typeof(p_state) <> 'object' or jsonb_typeof(p_state->'players') is distinct from 'array'
     or jsonb_typeof(p_state->'played') is distinct from 'array' or jsonb_array_length(p_state->'players') > 600
     or jsonb_array_length(p_state->'played') > 40 or octet_length(p_state::text) > (case when p_state->>'type' = 'league' then 1500000 else 600000 end) then
    raise exception 'bad_state';
  end if;
end $$;

-- A name that goes to another phone takes no answer with it.
create or replace function tour.name_freed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.tournament_members m where m.tournament = old.tournament and m.player = old.player;
  delete from public.tournament_consents c where c.tournament = old.tournament and c.player = old.player;
  return null;
end $$;

revoke all on all functions in schema tour from public, anon, authenticated;
revoke all on function public.tour_consent(text, text, text, boolean) from public;
grant execute on function public.tour_consent(text, text, text, boolean) to anon, authenticated;
