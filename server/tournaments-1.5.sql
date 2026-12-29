-- Ouphe Tournaments 1.5 of the server: who sees what in a league. Run after tournaments-1.4.sql.
-- Older versions of the app keep working.

-- What everybody gets. The names of the decks stay out of an event when the rules of its league say so.
create or replace function tour.shown(t public.tournaments) returns jsonb
language sql stable set search_path = '' as $$
  select (t.state - 'agreed' - 'hidden' - 'inner') || tour.extras(t.id) || jsonb_build_object(
    'players', coalesce((select jsonb_agg(case when t.state->>'status' = 'done' and (t.state->'league'->>'hide') is distinct from 'true' then p - 'paid' else p - 'paid' - 'deck' end order by n)
                         from jsonb_array_elements(t.state->'players') with ordinality as x(p, n)), '[]'::jsonb))
$$;

-- Whether this secret belongs to somebody who plays in an event of the league. Only its organizer writes the list of events.
create or replace function tour.plays_in(t public.tournaments, p_secret text) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from jsonb_array_elements(case when jsonb_typeof(t.state->'events') = 'array' then t.state->'events' else '[]'::jsonb end) e
    join public.tournaments x on x.code = e->>'code' where tour.player_of(x.id, p_secret) is not null)
$$;

create or replace function public.tour_get(p_code text, p_version bigint default 0, p_mark bigint default 0, p_key text default null, p_mine text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare t public.tournaments; v_match jsonb; v_state jsonb;
begin
  t := (select x from public.tournaments x where x.code = upper(p_code));
  if t.id is null then return jsonb_build_object('gone', true, 'now', tour.ms()); end if;
  if t.version = p_version then return jsonb_build_object('now', tour.ms()); end if;
  if p_mine is not null and t.mark = p_mark then
    v_match := (select m from jsonb_array_elements(t.state->'played'->-1->'matches') m where m->'p' ? p_mine limit 1);
    return jsonb_build_object('now', tour.ms(), 'match', v_match);
  end if;
  if p_key is not null and tour.owns(t, p_key) then v_state := tour.owned(t);
  else
    v_state := tour.shown(t);
    -- The part of a league that is only for the people who play in it.
    if p_key is not null and t.state->>'type' = 'league' and t.state->'hidden' ? 'inner' then
      if tour.plays_in(t, p_key) then v_state := v_state || jsonb_build_object('inner', t.state->'hidden'->'inner'); end if;
    end if;
  end if;
  return jsonb_build_object('now', tour.ms(), 'version', t.version, 'mark', t.mark, 'state', v_state);
end $$;

revoke all on all functions in schema tour from public, anon, authenticated;
