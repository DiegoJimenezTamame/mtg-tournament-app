-- Ouphe Tournaments. Lives beside Ouphe Collector's tables and touches none of them.
-- Nobody reads or writes the tables directly: everything goes through the functions
-- below. The organizer proves who he is with a long random key kept on his phone,
-- a player with one kept in his browser. Only their fingerprints are stored here.
create table public.tournaments (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique,
  owner      bytea not null,
  state      jsonb not null,
  version    bigint not null default 1,   -- goes up with every change
  mark       bigint not null default 1,   -- goes up only when everybody has to know: a round, a player, the clock
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tournaments_updated on public.tournaments (updated_at);
create table public.tournament_players (
  tournament uuid not null references public.tournaments (id) on delete cascade,
  player     text not null,
  token      bytea not null,
  primary key (tournament, player)
);
alter table public.tournaments enable row level security;
alter table public.tournaments force row level security;
alter table public.tournament_players enable row level security;
alter table public.tournament_players force row level security;
revoke all on public.tournaments, public.tournament_players from public, anon, authenticated;

-- Helpers in a schema the outside can't reach.
create schema if not exists tour;
revoke all on schema tour from public, anon, authenticated;

create function tour.mark_of(p_secret text) returns bytea
language sql immutable set search_path = '' as $$ select sha256(convert_to(p_secret, 'UTF8')) $$;

create function tour.ms() returns bigint
language sql volatile set search_path = '' as $$ select (extract(epoch from clock_timestamp()) * 1000)::bigint $$;

-- What the players may see: no deck names before the end, and never who has paid.
create function tour.shown(t public.tournaments) returns jsonb
language sql stable set search_path = '' as $$
  select t.state || jsonb_build_object(
    'players', coalesce((select jsonb_agg(case when t.state->>'status' = 'done' then p - 'paid' else p - 'paid' - 'deck' end order by n)
                         from jsonb_array_elements(t.state->'players') with ordinality as x(p, n)), '[]'::jsonb),
    'phones', coalesce((select jsonb_agg(q.player) from public.tournament_players q where q.tournament = t.id), '[]'::jsonb))
$$;
create function tour.owned(t public.tournaments) returns jsonb
language sql stable set search_path = '' as $$
  select t.state || jsonb_build_object('phones', coalesce((select jsonb_agg(q.player) from public.tournament_players q where q.tournament = t.id), '[]'::jsonb))
$$;

create function tour.check_state(p_state jsonb) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p_state is null or jsonb_typeof(p_state) <> 'object' or jsonb_typeof(p_state->'players') is distinct from 'array'
     or jsonb_typeof(p_state->'played') is distinct from 'array' or jsonb_array_length(p_state->'players') > 600
     or jsonb_array_length(p_state->'played') > 40 or octet_length(p_state::text) > 600000 then
    raise exception 'bad_state';
  end if;
end $$;

-- Tournaments may never crowd out the rest of the free database.
create function tour.check_room() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if pg_total_relation_size('public.tournaments') > 150 * 1024 * 1024 then raise exception 'full'; end if;
end $$;

create function public.tour_create(p_key text, p_state jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_code text; v_bytes bytea; v_letters constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  if length(p_key) not between 32 and 100 then raise exception 'bad_key'; end if;
  perform tour.check_state(p_state);
  -- The same request again, after a lost answer: the same tournament.
  select code into v_code from public.tournaments where owner = tour.mark_of(p_key);
  if found then return jsonb_build_object('code', v_code, 'now', tour.ms()); end if;
  delete from public.tournaments where updated_at < now() - interval '120 days';
  perform tour.check_room();
  if (select count(*) from public.tournaments where created_at > now() - interval '1 day') >= 1000 then raise exception 'full'; end if;
  loop
    v_bytes := extensions.gen_random_bytes(6);
    select string_agg(substr(v_letters, get_byte(v_bytes, i) % 31 + 1, 1), '') into v_code from generate_series(0, 5) i;
    begin
      insert into public.tournaments (code, owner, state) values (v_code, tour.mark_of(p_key), p_state - 'phones');
      return jsonb_build_object('code', v_code, 'version', 1, 'now', tour.ms());
    exception when unique_violation then null;
    end;
  end loop;
end $$;

-- News since the last look. With p_mine only the player's own match, unless everybody has to know.
create function public.tour_get(p_code text, p_version bigint default 0, p_mark bigint default 0, p_key text default null, p_mine text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare t public.tournaments; v_owner boolean; v_match jsonb;
begin
  select * into t from public.tournaments where code = upper(p_code);
  if not found then return jsonb_build_object('gone', true, 'now', tour.ms()); end if;
  if t.version = p_version then return jsonb_build_object('now', tour.ms()); end if;
  if p_mine is not null and t.mark = p_mark then
    select m into v_match from jsonb_array_elements(t.state->'played'->-1->'matches') m where m->'p' ? p_mine;
    return jsonb_build_object('now', tour.ms(), 'match', v_match);
  end if;
  v_owner := p_key is not null and t.owner = tour.mark_of(p_key);
  return jsonb_build_object('now', tour.ms(), 'version', t.version, 'mark', t.mark, 'state', case when v_owner then tour.owned(t) else tour.shown(t) end);
end $$;

-- The organizer's changes. If somebody was faster, he gets their version back to join both.
create function public.tour_save(p_code text, p_key text, p_version bigint, p_state jsonb, p_big boolean default true) returns jsonb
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
  update public.tournaments set state = p_state - 'phones', version = version + 1, mark = mark + (case when p_big then 1 else 0 end), updated_at = now()
    where id = t.id returning * into t;
  delete from public.tournament_players q where q.tournament = t.id and not exists (select 1 from jsonb_array_elements(t.state->'players') p where p->>'id' = q.player);
  return jsonb_build_object('now', tour.ms(), 'version', t.version, 'mark', t.mark);
end $$;

-- A player signs up, or takes the name that the organizer already wrote down for him.
create function public.tour_join(p_code text, p_token text, p_name text default null, p_deck text default '', p_player text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t public.tournaments; v_id text; v_name text; v_in int; v_letters constant text := 'abcdefghjkmnpqrstuvwxyz23456789'; v_bytes bytea;
begin
  if length(p_token) not between 32 and 100 then raise exception 'bad_key'; end if;
  select * into t from public.tournaments where code = upper(p_code) for update;
  if not found then return jsonb_build_object('problem', 'gone'); end if;
  select player into v_id from public.tournament_players where tournament = t.id and token = tour.mark_of(p_token);
  if found then return jsonb_build_object('player', v_id); end if;
  if p_player is not null then
    if not exists (select 1 from jsonb_array_elements(t.state->'players') p where p->>'id' = p_player) then return jsonb_build_object('problem', 'gone'); end if;
    begin
      insert into public.tournament_players values (t.id, p_player, tour.mark_of(p_token));
    exception when unique_violation then return jsonb_build_object('problem', 'taken');
    end;
    update public.tournaments set version = version + 1, mark = mark + 1, updated_at = now() where id = t.id;
    return jsonb_build_object('player', p_player);
  end if;
  v_name := left(btrim(regexp_replace(p_name, '[[:space:][:cntrl:]]+', ' ', 'g')), 40);
  if coalesce(v_name, '') = '' then return jsonb_build_object('problem', 'name'); end if;
  if t.state->>'status' = 'done' or coalesce((t.state->>'closed')::boolean, false)
     or t.state->'played'->-1->>'kind' = 'cut' or jsonb_array_length(t.state->'players') >= 500 then
    return jsonb_build_object('problem', 'closed');
  end if;
  if exists (select 1 from jsonb_array_elements(t.state->'players') p where lower(p->>'name') = lower(v_name)) then return jsonb_build_object('problem', 'taken'); end if;
  select count(*) into v_in from jsonb_array_elements(t.state->'played') r where r->>'kind' <> 'cut';
  v_bytes := extensions.gen_random_bytes(8);
  select string_agg(substr(v_letters, get_byte(v_bytes, i) % 31 + 1, 1), '') into v_id from generate_series(0, 7) i;
  insert into public.tournament_players values (t.id, v_id, tour.mark_of(p_token));
  update public.tournaments set version = version + 1, mark = mark + 1, updated_at = now(),
    state = jsonb_set(state, '{players}', (state->'players') || jsonb_build_object('id', v_id, 'name', v_name, 'deck', left(btrim(coalesce(p_deck, '')), 60), 'paid', false, 'in', v_in, 'out', null, 'at', tour.ms()))
    where id = t.id;
  return jsonb_build_object('player', v_id);
end $$;

-- What a player can do: result, ok, no, call, quiet, drop.
create function public.tour_act(p_code text, p_token text, p_do text, p_match text default null, p_data jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t public.tournaments; v_me text; v_seat int; v_round int; v_i int; v_m jsonb; v_res jsonb; v_path text[]; v_rows int; v_a int; v_b int; v_d int; v_w int; v_cut boolean;
begin
  select * into t from public.tournaments where code = upper(p_code) for update;
  if not found then return jsonb_build_object('problem', 'gone'); end if;
  select player into v_me from public.tournament_players where tournament = t.id and token = tour.mark_of(p_token);
  if not found then return jsonb_build_object('problem', 'unknown'); end if;
  if t.state->>'status' = 'done' then return jsonb_build_object('problem', 'late'); end if;
  v_round := jsonb_array_length(t.state->'played') - 1;

  if p_do = 'drop' then
    if t.state->>'status' = 'signup' then
      delete from public.tournament_players where tournament = t.id and player = v_me;
      update public.tournaments set version = version + 1, mark = mark + 1, updated_at = now(),
        state = state || jsonb_build_object('gone', coalesce(state->'gone', '[]'::jsonb) || to_jsonb(v_me), 'draft', null,
          'players', coalesce((select jsonb_agg(p order by n) from jsonb_array_elements(state->'players') with ordinality x(p, n) where p->>'id' <> v_me), '[]'::jsonb))
        where id = t.id;
    else
      update public.tournaments set version = version + 1, mark = mark + 1, updated_at = now(),
        state = jsonb_set(state, '{players}', (select jsonb_agg(case when p->>'id' = v_me and p->>'out' is null then p || jsonb_build_object('out', v_round + 1, 'at', tour.ms()) else p end order by n)
          from jsonb_array_elements(state->'players') with ordinality x(p, n)))
        where id = t.id;
    end if;
    return jsonb_build_object('ok', true);
  end if;

  if v_round < 0 then return jsonb_build_object('problem', 'late'); end if;
  select n - 1, m into v_i, v_m from jsonb_array_elements(t.state->'played'->v_round->'matches') with ordinality x(m, n) where m->>'id' = p_match and m->'p' ? v_me;
  if not found then return jsonb_build_object('problem', 'late'); end if;
  select n - 1 into v_seat from jsonb_array_elements_text(v_m->'p') with ordinality x(id, n) where id = v_me;
  v_rows := jsonb_array_length(v_m->'p');
  v_cut := t.state->'played'->v_round->>'kind' = 'cut';
  v_path := array['played', v_round::text, 'matches', v_i::text];
  v_res := v_m->'res';
  if jsonb_typeof(v_res) is distinct from 'object' then v_res := null; end if;
  if v_rows < 2 then return jsonb_build_object('problem', 'late'); end if;

  if p_do in ('call', 'quiet') then
    v_m := v_m || jsonb_build_object('call', case when p_do = 'call' then jsonb_build_object('by', v_me, 'at', tour.ms()) end);
  elsif p_do in ('result', 'ok', 'no') and v_res->>'by' = 'org' then
    return jsonb_build_object('problem', 'fixed', 'match', v_m);
  elsif p_do = 'result' then
    if v_rows > 2 then
      v_w := (p_data->>'w')::int;
      if v_w is null or v_w not between -1 and v_rows - 1 or (v_cut and v_w = -1) then raise exception 'bad_result'; end if;
      v_res := jsonb_build_object('w', v_w);
    else
      v_a := (p_data->'g'->>0)::int; v_b := (p_data->'g'->>1)::int; v_d := coalesce((p_data->>'d')::int, 0);
      if v_a is null or v_b is null or v_a not between 0 and 3 or v_b not between 0 and 3 or v_d not between 0 and 3 or v_a + v_b + v_d = 0 or (v_cut and v_a = v_b) then raise exception 'bad_result'; end if;
      v_res := jsonb_build_object('g', jsonb_build_array(v_a, v_b), 'd', v_d);
    end if;
    -- Two people reporting the same is as good as a confirmation; something else is a disagreement.
    if v_m->'res'->>'by' is not null and v_m->'res'->>'by' <> v_me then
      if v_m->'res'->'g' is not distinct from v_res->'g' and v_m->'res'->'d' is not distinct from v_res->'d' and v_m->'res'->'w' is not distinct from v_res->'w' then v_res := (v_m->'res') || jsonb_build_object('ok', coalesce((select jsonb_agg(distinct x) from jsonb_array_elements(coalesce(v_m->'res'->'ok', '[]'::jsonb) || to_jsonb(v_me)) x), '[]'::jsonb), 'at', tour.ms());
      else v_res := (v_m->'res') || jsonb_build_object('no', jsonb_build_array(v_me), 'at', tour.ms()); end if;
    else
      v_res := v_res || jsonb_build_object('by', v_me, 'at', tour.ms());
    end if;
    v_m := v_m || jsonb_build_object('res', v_res);
  elsif p_do in ('ok', 'no') then
    if v_res is null or v_res->>'by' = v_me then return jsonb_build_object('problem', 'late', 'match', v_m); end if;
    v_res := (v_res || jsonb_build_object('at', tour.ms(),
      'ok', (select coalesce(jsonb_agg(x), '[]'::jsonb) from jsonb_array_elements(coalesce(v_res->'ok', '[]'::jsonb)) x where x <> to_jsonb(v_me)) || (case when p_do = 'ok' then jsonb_build_array(v_me) else '[]'::jsonb end),
      'no', (select coalesce(jsonb_agg(x), '[]'::jsonb) from jsonb_array_elements(coalesce(v_res->'no', '[]'::jsonb)) x where x <> to_jsonb(v_me)) || (case when p_do = 'no' then jsonb_build_array(v_me) else '[]'::jsonb end)));
    v_m := v_m || jsonb_build_object('res', v_res);
  else
    raise exception 'bad_action';
  end if;
  update public.tournaments set state = jsonb_set(state, v_path, v_m), version = version + 1, updated_at = now() where id = t.id;
  return jsonb_build_object('ok', true, 'match', v_m);
end $$;

-- The organizer frees a name (a new phone, or somebody took the wrong one), or ends it all.
create function public.tour_release(p_code text, p_key text, p_player text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  select id into v_id from public.tournaments where code = upper(p_code) and owner = tour.mark_of(p_key);
  if not found then raise exception 'not_yours'; end if;
  delete from public.tournament_players where tournament = v_id and player = p_player;
  update public.tournaments set version = version + 1, mark = mark + 1 where id = v_id;
end $$;
create function public.tour_delete(p_code text, p_key text) returns void
language sql security definer set search_path = '' as $$
  delete from public.tournaments where code = upper(p_code) and owner = tour.mark_of(p_key)
$$;

revoke all on all functions in schema tour from public, anon, authenticated;
revoke all on function public.tour_create(text, jsonb), public.tour_get(text, bigint, bigint, text, text), public.tour_save(text, text, bigint, jsonb, boolean),
  public.tour_join(text, text, text, text, text), public.tour_act(text, text, text, text, jsonb), public.tour_release(text, text, text), public.tour_delete(text, text) from public;
grant execute on function public.tour_create(text, jsonb), public.tour_get(text, bigint, bigint, text, text), public.tour_save(text, text, bigint, jsonb, boolean),
  public.tour_join(text, text, text, text, text), public.tour_act(text, text, text, text, jsonb), public.tour_release(text, text, text), public.tour_delete(text, text) to anon, authenticated;
