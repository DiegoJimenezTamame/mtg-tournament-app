-- Ouphe Tournaments 1.4 of the server: pictures of players and organizers. Run after tournaments-1.3.sql.
-- Older versions of the app keep working.

-- One picture for each account. Only somebody who is logged in can upload one; it goes with the account.
create table public.profile_pictures (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  id         text not null unique,
  data       text not null check (length(data) <= 60000 and data ~ '^data:image/(webp|jpeg|png);base64,[A-Za-z0-9+/]+=*$'),
  updated_at timestamptz not null default now()
);
-- What a player shows in a tournament: the artwork of a card at Scryfall, or 'pic:' and the id of his picture.
create table public.tournament_faces (
  tournament uuid not null references public.tournaments (id) on delete cascade,
  player     text not null,
  face       text,
  hidden     boolean not null default false,
  primary key (tournament, player)
);
alter table public.profile_pictures enable row level security;
alter table public.profile_pictures force row level security;
alter table public.tournament_faces enable row level security;
alter table public.tournament_faces force row level security;
revoke all on public.profile_pictures, public.tournament_faces from public, anon, authenticated;

create or replace function tour.check_room() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if pg_total_relation_size('public.tournaments') + pg_total_relation_size('public.tournament_lists') + pg_total_relation_size('public.tournament_history')
     + pg_total_relation_size('public.profile_pictures') > 150 * 1024 * 1024 then raise exception 'full'; end if;
end $$;

create or replace function tour.extras(p_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'phones', coalesce((select jsonb_agg(q.player) from public.tournament_players q where q.tournament = p_id), '[]'::jsonb),
    'lists', coalesce((select jsonb_agg(l.player) from public.tournament_lists l where l.tournament = p_id), '[]'::jsonb),
    'faces', coalesce((select jsonb_object_agg(f.player, f.face) from public.tournament_faces f where f.tournament = p_id and not f.hidden and f.face is not null), '{}'::jsonb))
$$;
create or replace function tour.owned(t public.tournaments) returns jsonb
language sql stable set search_path = '' as $$
  select t.state || tour.extras(t.id) || jsonb_build_object('agreed', tour.answers(t.id),
    'hiddenFaces', coalesce((select jsonb_agg(f.player) from public.tournament_faces f where f.tournament = t.id and f.hidden), '[]'::jsonb))
$$;

-- Keeps my picture and answers with its id, which stays the same when the picture changes. null takes it away.
create function public.tour_picture_save(p_data text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_id text;
begin
  if v_user is null then raise exception 'no_account'; end if;
  if p_data is null then
    delete from public.profile_pictures x where x.user_id = v_user;
    return jsonb_build_object('id', null);
  end if;
  perform tour.check_room();
  insert into public.profile_pictures as x (user_id, id, data) values (v_user, encode(extensions.gen_random_bytes(9), 'hex'), p_data)
    on conflict (user_id) do update set data = excluded.data, updated_at = now();
  v_id := (select x.id from public.profile_pictures x where x.user_id = v_user);
  return jsonb_build_object('id', v_id);
end $$;
-- Pictures by their ids, forty at a time.
create function public.tour_pictures(p_ids text[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(x.id, x.data), '{}'::jsonb) from public.profile_pictures x where x.id = any (p_ids[1:40])
$$;

-- What a player shows. The organizer can only hide it ('hide') and bring it back ('show').
create function public.tour_face(p_code text, p_secret text, p_player text, p_face text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t public.tournaments; v_role text;
begin
  t := (select x from public.tournaments x where x.code = upper(p_code) for update);
  if t.id is null then return jsonb_build_object('problem', 'gone'); end if;
  v_role := tour.role_of(t.id, t.owner, p_secret, p_player);
  if v_role is null then return jsonb_build_object('problem', 'unknown'); end if;
  if v_role = 'org' then
    if p_face is null or p_face not in ('hide', 'show') then return jsonb_build_object('problem', 'unknown'); end if;
    update public.tournament_faces f set hidden = (p_face = 'hide') where f.tournament = t.id and f.player = p_player;
  else
    if p_face is not null and not (p_face ~ '^https://cards\.scryfall\.io/art_crop/[A-Za-z0-9/._-]{5,150}([?][0-9]{1,15})?$'
       or exists (select 1 from public.profile_pictures x where x.user_id = auth.uid() and p_face = 'pic:' || x.id)) then
      return jsonb_build_object('problem', 'face');
    end if;
    insert into public.tournament_faces as f (tournament, player, face) values (t.id, p_player, p_face)
      on conflict (tournament, player) do update set face = excluded.face;
  end if;
  update public.tournaments x set version = version + 1, mark = mark + 1, updated_at = now() where x.id = t.id;
  return jsonb_build_object('ok', true);
end $$;

-- A name that goes to another phone takes neither an answer nor a picture with it.
create or replace function tour.name_freed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.tournament_members m where m.tournament = old.tournament and m.player = old.player;
  delete from public.tournament_consents c where c.tournament = old.tournament and c.player = old.player;
  delete from public.tournament_faces f where f.tournament = old.tournament and f.player = old.player;
  return null;
end $$;

revoke all on all functions in schema tour from public, anon, authenticated;
revoke all on function public.tour_picture_save(text), public.tour_pictures(text[]), public.tour_face(text, text, text, text) from public, anon;
grant execute on function public.tour_picture_save(text) to authenticated;
grant execute on function public.tour_pictures(text[]), public.tour_face(text, text, text, text) to anon, authenticated;
