-- Reisen (vormals Kanada 2027) · Datenbank für Supabase, Version 2 (ohne Inhalte)
-- Legt Tabellen, Zugriffsregeln, Funktionen, Dateispeicher und Live-Abgleich an.
-- Neu in Version 2: mehrere Reisen, Mitreisende mit eigenem Login, Rollen (Verwalter, Mitreisende), Profil.
-- Das Skript kann gefahrlos mehrmals laufen. Eine Datenbank von Version 1 wird dabei angehoben:
-- Alle Einträge werden zur ersten Reise „kanada27“, alle bisherigen Konten werden Verwalter.
-- Die alte App (bis 1.0.5) funktioniert danach weiter, bis die neue Version geladen ist.
-- Private Inhalte stehen nie in dieser Datei.

-- ---------- Tabellen ----------
create table if not exists public.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  person text,
  created_at timestamptz not null default now()
);
alter table public.members add column if not exists role text not null default 'guest';
alter table public.members add column if not exists name text;
alter table public.members drop constraint if exists members_person_check;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'members_role_check') then
    alter table public.members add constraint members_role_check check (role in ('admin', 'guest'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'members_person_fmt') then
    alter table public.members add constraint members_person_fmt check (person ~ '^[A-Za-z][A-Za-z0-9]{0,7}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'members_name_len') then
    alter table public.members add constraint members_name_len check (length(name) <= 60);
  end if;
end $$;

create table if not exists public.trips (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  deleted boolean not null default false
);

create table if not exists public.trip_members (
  trip_id text not null references public.trips (id) on delete cascade,
  user_id uuid not null references public.members (user_id) on delete cascade,
  person text check (person ~ '^[A-Za-z][A-Za-z0-9]{0,7}$'),
  added_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);
create unique index if not exists trip_members_person_idx on public.trip_members (trip_id, person) where person is not null;
create index if not exists trip_members_user_idx on public.trip_members (user_id);

-- scope: 't:<Reise>' für Einträge einer Reise, 'u:<Konto>' für persönliche Einträge (Profil)
create table if not exists public.items (
  scope text not null,
  id text not null check (length(id) between 1 and 120),
  kind text not null check (length(kind) between 1 and 20),
  data jsonb not null default '{}'::jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default clock_timestamp(),
  updated_by uuid,
  primary key (scope, id)
);
-- Version 1 → 2: Bereich ergänzen (alle bisherigen Einträge gehören zur Kanada-Reise), Schlüssel erweitern
alter table public.items add column if not exists scope text not null default 't:kanada27';
alter table public.items alter column scope drop default;
do $$ begin
  if exists (select 1 from pg_constraint where conrelid = 'public.items'::regclass and contype = 'p' and array_length(conkey, 1) = 1) then
    alter table public.items drop constraint items_pkey;
    alter table public.items add constraint items_pkey primary key (scope, id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'items_scope_fmt') then
    alter table public.items add constraint items_scope_fmt check (scope ~ '^(t:[a-z0-9][a-z0-9-]{1,39}|u:[0-9a-f-]{36})$');
  end if;
end $$;
create index if not exists items_updated_idx on public.items (updated_at, id);
create index if not exists items_scope_idx on public.items (scope, updated_at);

create table if not exists public.push_subs (
  endpoint text primary key,
  p256dh text not null,
  auth text not null,
  person text,
  user_id uuid,
  ua text,
  created_at timestamptz not null default now()
);

-- person: '*' = alter Job (Version 1), 't:<Reise>' = Erinnerung dieser Reise, 'w:<Reise>' Wochenüberblick, 'c:<Reise>' Kommentar-Merker (sent_at = letzter gemeldeter Kommentar)
create table if not exists public.push_log (
  day date not null,
  person text not null default '*',
  sent_at timestamptz not null default now(),
  primary key (day, person)
);

create table if not exists public.k27_private (
  k text primary key,
  v text not null
);

alter table public.members enable row level security;
alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.items enable row level security;
alter table public.push_subs enable row level security;
alter table public.push_log enable row level security;
alter table public.k27_private enable row level security;

-- ---------- Wer darf was ----------
create or replace function public.k27_is_member()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.user_id = auth.uid());
$$;

create or replace function public.k27_is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.user_id = auth.uid() and m.role = 'admin');
$$;

create or replace function public.k27_in_trip(p_trip text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.trip_members tm where tm.trip_id = p_trip and tm.user_id = auth.uid());
$$;

-- Alle Bereiche, die das angemeldete Konto lesen darf: eigene Reisen, eigenes Profil,
-- und unter Verwaltern gegenseitig das Profil (persönliche Dokumente, Antwort 14 B)
create or replace function public.k27_scopes()
returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(s), '{}') from (
    select 't:' || tm.trip_id as s from public.trip_members tm where tm.user_id = auth.uid()
    union all
    select 'u:' || m.user_id::text from public.members m
    where m.user_id = auth.uid()
       or (m.role = 'admin' and exists (select 1 from public.members me where me.user_id = auth.uid() and me.role = 'admin'))
  ) x;
$$;

create or replace function public.k27_can_write(p_scope text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case
    when p_scope like 't:%' then exists (
      select 1 from public.trip_members tm join public.trips t on t.id = tm.trip_id
      where tm.trip_id = substr(p_scope, 3) and tm.user_id = auth.uid() and not t.deleted)
    when p_scope like 'u:%' then p_scope = any (public.k27_scopes())
    else false end;
$$;

drop policy if exists items_read on public.items;
create policy items_read on public.items for select to authenticated using (scope = any ((select public.k27_scopes())::text[]));

drop policy if exists members_read_self on public.members;
create policy members_read_self on public.members for select to authenticated using (user_id = auth.uid());

-- Nur Lesen direkt, Schreiben ausschließlich über die Funktionen unten
revoke all on table public.items, public.members, public.trips, public.trip_members, public.push_subs, public.push_log, public.k27_private from anon, authenticated;
grant select on table public.items to authenticated;
grant select on table public.members to authenticated;

-- ---------- Version 1 → 2: erste Reise anlegen ----------
do $$
declare v_persons jsonb;
begin
  if exists (select 1 from public.items where scope = 't:kanada27')
     and not exists (select 1 from public.trips where id = 'kanada27') then
    insert into public.trips (id, created_by, created_at) values ('kanada27', null, now());
    -- Alle bisherigen Konten freischalten und zu Verwaltern machen (Antwort 13 A)
    insert into public.members (user_id) select id from auth.users on conflict (user_id) do nothing;
    update public.members set role = 'admin';
    select i.data -> 'persons' into v_persons from public.items i where i.scope = 't:kanada27' and i.id = 'cfg_trip';
    update public.members m set name = v_persons ->> m.person
      where m.name is null and m.person is not null and v_persons is not null and v_persons ? m.person;
    -- Mitreisende der Kanada-Reise: alle Konten, jede Person (N, A) höchstens einmal
    insert into public.trip_members (trip_id, user_id, person)
      select 'kanada27', m.user_id,
        case when m.person is not null and row_number() over (partition by m.person order by m.created_at desc) = 1 then m.person end
      from public.members m
    on conflict do nothing;
  end if;
end $$;

-- ---------- Hilfen ----------
-- Freies Kürzel für eine Person in einer Reise (aus dem Wunsch oder dem Anfangsbuchstaben des Namens)
create or replace function public.k27_free_code(p_trip text, p_want text, p_name text)
returns text language plpgsql stable security definer set search_path = '' as $$
declare v_base text; v_code text; i int := 1;
begin
  if p_want ~ '^[A-Za-z][A-Za-z0-9]{0,7}$'
     and not exists (select 1 from public.trip_members where trip_id = p_trip and person = p_want) then
    return p_want;
  end if;
  v_base := upper(left(regexp_replace(coalesce(p_name, ''), '[^A-Za-z]', '', 'g'), 1));
  if v_base = '' then v_base := 'P'; end if;
  v_code := v_base;
  while exists (select 1 from public.trip_members where trip_id = p_trip and person = v_code) loop
    i := i + 1; v_code := v_base || i;
  end loop;
  return v_code;
end $$;

-- Mitreisende einer Reise mit Namen
create or replace function public.k27_trip_people(p_trip text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('uid', tm.user_id, 'person', tm.person, 'name', m.name, 'role', m.role) order by tm.added_at, m.created_at), '[]'::jsonb)
  from public.trip_members tm join public.members m on m.user_id = tm.user_id where tm.trip_id = p_trip;
$$;

-- ---------- Funktionen für die App ----------
create or replace function public.k27_status()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'member', m.user_id is not null,
    'person', m.person,
    'role', m.role,
    'name', m.name,
    'uid', auth.uid(),
    'version', 2,
    'tripnew', 'all',
    'trips', case when m.user_id is null then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'person', tm.person, 'deleted', t.deleted, 'mine', t.created_by = auth.uid(),
        'people', public.k27_trip_people(t.id)) order by t.created_at)
      from public.trip_members tm join public.trips t on t.id = tm.trip_id where tm.user_id = auth.uid()), '[]'::jsonb) end,
    'people', case when m.role = 'admin' then coalesce((
      select jsonb_agg(jsonb_build_object('uid', p.user_id, 'name', p.name, 'person', p.person, 'role', p.role, 'email', u.email) order by p.created_at)
      from public.members p join auth.users u on u.id = p.user_id), '[]'::jsonb) else '[]'::jsonb end
  )
  from (select auth.uid() as u) x left join public.members m on m.user_id = x.u;
$$;

-- v6: Buchungsnummern werden nicht gespeichert (Nicolas, 12.12.2026). Entfernt das Feld nr einer Buchung
-- und die Einträge dazu im Änderungsverlauf _h. Flugnummern der Teilstrecken (legs) bleiben.
create or replace function public.k27_no_nr(d jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(d -> '_h') = 'array' then (d - 'nr') || jsonb_build_object('_h', coalesce((
      select jsonb_agg(case when jsonb_typeof(e -> 'c') = 'object' then jsonb_set(e, '{c}', (e -> 'c') - 'nr') else e end order by o)
      from jsonb_array_elements(d -> '_h') with ordinality a(e, o)
      where not (jsonb_typeof(e -> 'c') = 'object' and (e -> 'c') ? 'nr' and ((e -> 'c') - 'nr') = '{}'::jsonb)), '[]'::jsonb))
    else d - 'nr' end;
$$;

-- Änderung als flacher Patch: vorhandene Felder bleiben, nur die geschickten werden ersetzt
create or replace function public.k27_put(p_scope text, p_id text, p_kind text, p_patch jsonb, p_deleted boolean default null)
returns setof public.items language plpgsql security definer set search_path = '' as $$
begin
  if not public.k27_can_write(p_scope) then raise exception 'Kein Zugriff' using errcode = '42501'; end if;
  if p_kind = 'book' then p_patch := public.k27_no_nr(coalesce(p_patch, '{}'::jsonb)); end if;
  return query
    insert into public.items as t (scope, id, kind, data, deleted, updated_at, updated_by)
    values (p_scope, p_id, p_kind, coalesce(p_patch, '{}'::jsonb), coalesce(p_deleted, false), clock_timestamp(), auth.uid())
    on conflict (scope, id) do update set
      kind = excluded.kind,
      data = case when excluded.kind = 'book' then public.k27_no_nr(t.data || coalesce(p_patch, '{}'::jsonb)) else t.data || coalesce(p_patch, '{}'::jsonb) end,
      deleted = coalesce(p_deleted, t.deleted),
      updated_at = clock_timestamp(),
      updated_by = auth.uid()
    returning t.*;
end $$;

-- Für die alte App (bis 1.0.4): schreibt in die Kanada-Reise
create or replace function public.k27_patch(p_id text, p_kind text, p_patch jsonb, p_deleted boolean default null)
returns setof public.items language plpgsql security definer set search_path = '' as $$
begin
  if not public.k27_is_member() then raise exception 'Kein Mitglied' using errcode = '42501'; end if;
  return query select * from public.k27_put('t:kanada27', p_id, p_kind, p_patch, p_deleted);
end $$;

-- Person in einer Reise festlegen („Wer bist du?“). Nur ein freies Kürzel der Reise.
-- Wechseln dürfen nur Verwalter, Mitreisende legen es einmal fest.
create or replace function public.k27_claim(p_trip text, p_person text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_cur text;
begin
  if not public.k27_in_trip(p_trip) then raise exception 'Kein Zugriff' using errcode = '42501'; end if;
  select person into v_cur from public.trip_members where trip_id = p_trip and user_id = auth.uid();
  if v_cur = p_person then return; end if;
  if v_cur is not null and not public.k27_is_admin() then raise exception 'Die Person ist schon festgelegt'; end if;
  if not exists (select 1 from public.items where scope = 't:' || p_trip and id = 'cfg_trip' and data -> 'persons' ? p_person) then
    raise exception 'Diese Person gibt es in der Reise nicht';
  end if;
  if exists (select 1 from public.trip_members where trip_id = p_trip and person = p_person and user_id <> auth.uid()) then
    raise exception 'Diese Person gehört schon zu einem anderen Konto';
  end if;
  update public.trip_members set person = p_person where trip_id = p_trip and user_id = auth.uid();
  update public.members set person = coalesce(person, p_person) where user_id = auth.uid();
end $$;

-- Für die alte App: legt die Person nur fest, solange noch keine festgelegt ist
create or replace function public.k27_set_person(p_person text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.k27_is_member() then raise exception 'Kein Mitglied' using errcode = '42501'; end if;
  if p_person is null or p_person not in ('N', 'A') then raise exception 'Unbekannte Person'; end if;
  if exists (select 1 from public.trip_members where trip_id = 'kanada27' and user_id = auth.uid() and person is null) then
    perform public.k27_claim('kanada27', p_person);
  else
    update public.members set person = coalesce(person, p_person) where user_id = auth.uid();
  end if;
end $$;

-- Eigener Name im Profil (Verwalter dürfen auch andere Namen setzen)
create or replace function public.k27_profile(p_name text, p_user uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.k27_is_member() then raise exception 'Kein Mitglied' using errcode = '42501'; end if;
  if p_user is not null and p_user <> auth.uid() and not public.k27_is_admin() then raise exception 'Nur für Verwalter' using errcode = '42501'; end if;
  update public.members set name = nullif(left(trim(p_name), 60), '') where user_id = coalesce(p_user, auth.uid());
end $$;

-- Neue Reise (nur Verwalter): legt die Reise an, mit dir und den gewählten Konten als Mitreisende
create or replace function public.k27_trip_new(p_trip text, p_with uuid[] default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r record; v_admin boolean := public.k27_is_admin();
begin
  -- v4 (B6): alle freigeschalteten Konten dürfen Reisen anlegen. Mitreisende können nur Verwalter frei wählen;
  -- alle anderen nur Konten, mit denen sie schon eine Reise teilen. Höchstens 20 selbst angelegte Reisen je Konto ohne Verwaltung.
  if not public.k27_is_member() then raise exception 'Kein Mitglied' using errcode = '42501'; end if;
  if not v_admin and (select count(*) from public.trips t where t.created_by = auth.uid()) >= 20 then
    raise exception 'Zu viele Reisen angelegt' using errcode = '42501';
  end if;
  insert into public.trips (id, created_by) values (p_trip, auth.uid());
  for r in select m.user_id, m.person, m.name from public.members m
           where m.user_id = auth.uid() or (m.user_id = any (coalesce(p_with, '{}')) and (v_admin or exists (
             select 1 from public.trip_members a join public.trip_members b on b.trip_id = a.trip_id
             where a.user_id = auth.uid() and b.user_id = m.user_id)))
           order by (m.user_id = auth.uid()) desc, m.created_at loop
    insert into public.trip_members (trip_id, user_id, person) values (p_trip, r.user_id, public.k27_free_code(p_trip, r.person, r.name));
  end loop;
  return public.k27_trip_people(p_trip);
end $$;

-- Mitreisende hinzufügen, ändern oder entfernen (nur Verwalter, die selbst mitreisen)
create or replace function public.k27_trip_member(p_trip text, p_user uuid, p_person text default null, p_remove boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_name text; v_home text;
begin
  if not (public.k27_is_admin() and public.k27_in_trip(p_trip)) then raise exception 'Nur für Verwalter dieser Reise' using errcode = '42501'; end if;
  if p_remove then
    if p_user = auth.uid() then raise exception 'Du kannst dich nicht selbst entfernen'; end if;
    delete from public.trip_members where trip_id = p_trip and user_id = p_user;
  else
    select name, person into v_name, v_home from public.members where user_id = p_user;
    if not found then raise exception 'Unbekanntes Konto'; end if;
    if exists (select 1 from public.trip_members where trip_id = p_trip and person = p_person and user_id <> p_user) then
      raise exception 'Dieses Kürzel ist in der Reise schon vergeben';
    end if;
    insert into public.trip_members as tm (trip_id, user_id, person)
      values (p_trip, p_user, coalesce(p_person, public.k27_free_code(p_trip, v_home, v_name)))
    on conflict (trip_id, user_id) do update set person = coalesce(p_person, tm.person);
  end if;
  return public.k27_trip_people(p_trip);
end $$;

-- Reise löschen oder wiederherstellen (nur Verwalter, die mitreisen). Die Einträge bleiben erhalten.
create or replace function public.k27_trip_set(p_trip text, p_deleted boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (public.k27_is_admin() and public.k27_in_trip(p_trip)) then raise exception 'Nur für Verwalter dieser Reise' using errcode = '42501'; end if;
  update public.trips set deleted = coalesce(p_deleted, deleted) where id = p_trip;
end $$;

-- Hält das kostenlose Projekt wach (täglicher Aufruf von GitHub)
create or replace function public.k27_ping()
returns timestamptz language sql stable set search_path = '' as $$ select now(); $$;

-- ---------- Push-Mitteilungen ----------
create or replace function public.k27_push_sub(p_endpoint text, p_p256dh text, p_auth text, p_person text default null, p_ua text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.k27_is_member() then raise exception 'Kein Mitglied' using errcode = '42501'; end if;
  insert into public.push_subs (endpoint, p256dh, auth, person, user_id, ua)
  values (p_endpoint, p_p256dh, p_auth, p_person, auth.uid(), left(p_ua, 200))
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, person = excluded.person,
    user_id = excluded.user_id, ua = excluded.ua, created_at = now();
end $$;

create or replace function public.k27_push_unsub(p_endpoint text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.k27_is_member() then raise exception 'Kein Mitglied' using errcode = '42501'; end if;
  -- Nur das eigene Gerät abmelden (oder alte Anmeldungen ohne Konto)
  delete from public.push_subs where endpoint = p_endpoint and (user_id = auth.uid() or user_id is null);
end $$;

-- Für den täglichen Job: nur mit dem geheimen Push-Schlüssel (GitHub-Secret K27_PUSH_TOKEN).
-- tasks, trip und sent gelten für den alten Job (nur Kanada), trips für den neuen (jede Reise einzeln).
create or replace function public.k27_push_job(p_token text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if p_token is null or length(p_token) < 24
     or not exists (select 1 from public.k27_private where k = 'push_token' and v = p_token) then
    raise exception 'Kein Zugriff' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'vapid', (select jsonb_object_agg(k, v) from public.k27_private where k like 'vapid%'),
    'subs', coalesce((select jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth, 'person', person, 'user_id', user_id)) from public.push_subs), '[]'::jsonb),
    'tasks', coalesce((select jsonb_agg(jsonb_build_object('id', id) || data) from public.items where scope = 't:kanada27' and kind = 'task' and not deleted), '[]'::jsonb),
    'trip', coalesce((select data from public.items where scope = 't:kanada27' and id = 'cfg_trip' and not deleted), '{}'::jsonb),
    'sent', coalesce((select jsonb_agg(to_char(day, 'YYYY-MM-DD')) from public.push_log where day >= current_date - 5 and person = '*'), '[]'::jsonb),
    'trips', coalesce((select jsonb_agg(jsonb_build_object(
        'id', t.id,
        'trip', coalesce((select i.data from public.items i where i.scope = 't:' || t.id and i.id = 'cfg_trip' and not i.deleted), '{}'::jsonb),
        'tasks', coalesce((select jsonb_agg(jsonb_build_object('id', i.id) || i.data) from public.items i where i.scope = 't:' || t.id and i.kind = 'task' and not i.deleted), '[]'::jsonb),
        'members', coalesce((select jsonb_agg(jsonb_build_object('user_id', tm.user_id, 'person', tm.person)) from public.trip_members tm where tm.trip_id = t.id), '[]'::jsonb),
        'sent', coalesce((select jsonb_agg(to_char(l.day, 'YYYY-MM-DD')) from public.push_log l where l.day >= current_date - 5 and l.person = 't:' || t.id), '[]'::jsonb),
        'wsent', coalesce((select jsonb_agg(to_char(l.day, 'YYYY-MM-DD')) from public.push_log l where l.day >= current_date - 5 and l.person = 'w:' || t.id), '[]'::jsonb),
        -- Kommentare seit dem letzten gemeldeten (Merker 'c:<Reise>'), ohne Merker die letzten 26 Stunden, höchstens 7 Tage alt
        'cmts', coalesce((select jsonb_agg(i.data || jsonb_build_object(
              'id', i.id,
              'ts', to_char(i.updated_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
              'author', i.updated_by,
              'rt', (select r.data->>'t' from public.items r where r.scope = i.scope and r.id = i.data->>'ref' and not r.deleted))
            order by i.updated_at)
          from public.items i
          where i.scope = 't:' || t.id and i.kind = 'cmt' and not i.deleted
            and i.updated_at > greatest(now() - interval '7 days',
              coalesce((select max(l.sent_at) from public.push_log l where l.person = 'c:' || t.id), now() - interval '26 hours'))), '[]'::jsonb)))
      from public.trips t where not t.deleted), '[]'::jsonb)
  );
end $$;

drop function if exists public.k27_push_done(text, date, text[]);
create or replace function public.k27_push_done(p_token text, p_day date, p_gone text[] default '{}', p_key text default '*')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_token is null or not exists (select 1 from public.k27_private where k = 'push_token' and v = p_token) then
    raise exception 'Kein Zugriff' using errcode = '42501';
  end if;
  insert into public.push_log (day, person) values (p_day, coalesce(p_key, '*')) on conflict do nothing;
  delete from public.push_subs where endpoint = any (coalesce(p_gone, '{}'));
  delete from public.push_log where day < current_date - 60;
end $$;

-- Kommentar-Push: Merker 'c:<Reise>' = Zeit des letzten gemeldeten Kommentars (Serverzeit), eine Zeile je Tag
create or replace function public.k27_push_mark(p_token text, p_key text, p_at timestamptz, p_gone text[] default '{}')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_token is null or not exists (select 1 from public.k27_private where k = 'push_token' and v = p_token) then
    raise exception 'Kein Zugriff' using errcode = '42501';
  end if;
  if p_key is null or p_key !~ '^c:[A-Za-z0-9_-]{1,40}$' or p_at is null then
    raise exception 'Ungültiger Merker' using errcode = '22023';
  end if;
  insert into public.push_log (day, person, sent_at) values (current_date, p_key, least(p_at, now()))
    on conflict (day, person) do update set sent_at = greatest(public.push_log.sent_at, excluded.sent_at);
  delete from public.push_subs where endpoint = any (coalesce(p_gone, '{}'));
end $$;

-- Ausführen nur für die passenden Rollen
revoke execute on function public.k27_is_member(), public.k27_is_admin(), public.k27_in_trip(text), public.k27_scopes(),
  public.k27_can_write(text), public.k27_free_code(text, text, text), public.k27_trip_people(text),
  public.k27_status(), public.k27_put(text, text, text, jsonb, boolean), public.k27_patch(text, text, jsonb, boolean),
  public.k27_claim(text, text), public.k27_set_person(text), public.k27_profile(text, uuid),
  public.k27_trip_new(text, uuid[]), public.k27_trip_member(text, uuid, text, boolean), public.k27_trip_set(text, boolean),
  public.k27_ping(), public.k27_push_sub(text, text, text, text, text), public.k27_push_unsub(text),
  public.k27_push_job(text), public.k27_push_done(text, date, text[], text), public.k27_push_mark(text, text, timestamptz, text[]) from public, anon, authenticated;
grant execute on function public.k27_is_member(), public.k27_is_admin(), public.k27_in_trip(text), public.k27_scopes(),
  public.k27_can_write(text),
  public.k27_status(), public.k27_put(text, text, text, jsonb, boolean), public.k27_patch(text, text, jsonb, boolean),
  public.k27_claim(text, text), public.k27_set_person(text), public.k27_profile(text, uuid),
  public.k27_trip_new(text, uuid[]), public.k27_trip_member(text, uuid, text, boolean), public.k27_trip_set(text, boolean),
  public.k27_push_sub(text, text, text, text, text), public.k27_push_unsub(text) to authenticated;
-- Der Push-Job ruft mit dem öffentlichen Schlüssel (Rolle anon) auf; angemeldete Konten brauchen diese Funktionen nicht.
grant execute on function public.k27_ping() to anon, authenticated;
grant execute on function public.k27_push_job(text), public.k27_push_done(text, date, text[], text), public.k27_push_mark(text, text, timestamptz, text[]) to anon;

revoke execute on function public.k27_no_nr(jsonb) from public, anon, authenticated;
-- v6: vorhandene Buchungsnummern löschen (auch im Verlauf). Neuer Zeitstempel, damit alle Geräte die bereinigte Fassung abholen.
update public.items set data = public.k27_no_nr(data), updated_at = clock_timestamp()
where kind = 'book' and (data ? 'nr' or (jsonb_typeof(data -> '_h') = 'array' and exists (
  select 1 from jsonb_array_elements(data -> '_h') e where jsonb_typeof(e -> 'c') = 'object' and (e -> 'c') ? 'nr')));

-- ---------- Dateien (privat, nur für Berechtigte) ----------
-- f/…            Dateien der Kanada-Reise aus Version 1
-- t/<Reise>/…    Dateien einer Reise
-- u/<Konto>/…    persönliche Dateien (Profil)
-- tmp/<Konto>/…  kurzlebige Links zum Öffnen in Safari
create or replace function public.k27_file_ok(p_name text, p_write boolean)
returns boolean language sql stable security definer set search_path = '' as $$
  select case split_part(p_name, '/', 1)
    when 'f' then case when p_write then public.k27_can_write('t:kanada27') else public.k27_in_trip('kanada27') end
    when 't' then case when p_write then public.k27_can_write('t:' || split_part(p_name, '/', 2))
                       else ('t:' || split_part(p_name, '/', 2)) = any (public.k27_scopes()) end
    when 'u' then ('u:' || split_part(p_name, '/', 2)) = any (public.k27_scopes())
    when 'tmp' then split_part(p_name, '/', 2) = auth.uid()::text
                 or (p_name !~ '^tmp/[^/]+/' and public.k27_in_trip('kanada27'))
    else false end;
$$;
revoke execute on function public.k27_file_ok(text, boolean) from public, anon;
grant execute on function public.k27_file_ok(text, boolean) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit)
values ('k27', 'k27', false, 52428800)
on conflict (id) do update set public = false;

drop policy if exists k27_files_read on storage.objects;
create policy k27_files_read on storage.objects for select to authenticated
  using (bucket_id = 'k27' and public.k27_file_ok(name, false));
drop policy if exists k27_files_insert on storage.objects;
create policy k27_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'k27' and public.k27_file_ok(name, true));
drop policy if exists k27_files_update on storage.objects;
create policy k27_files_update on storage.objects for update to authenticated
  using (bucket_id = 'k27' and public.k27_file_ok(name, true)) with check (bucket_id = 'k27' and public.k27_file_ok(name, true));
drop policy if exists k27_files_delete on storage.objects;
create policy k27_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'k27' and public.k27_file_ok(name, true));

-- ---------- Live-Abgleich zwischen den iPhones ----------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'items') then
    alter publication supabase_realtime add table public.items;
  end if;
end $$;

-- ---------- Kontrolle: Konten, Rollen und Personen ----------
-- Neue Konten (z. B. von Freunden) schaltet ihr frei mit (Vorname und E-Mail anpassen):
--   insert into public.members (user_id, name) select id, 'Vorname' from auth.users where email = 'name@beispiel.at' on conflict (user_id) do nothing;
-- Sie sind dann Gäste und sehen nur Reisen, zu denen ihr sie in der App hinzufügt (Reise-Einstellungen, Mitreisende).
select u.email as konto, m.name, m.person, m.role as rolle,
  (select string_agg(tm.trip_id || ' = ' || coalesce(tm.person, 'noch offen'), ', ') from public.trip_members tm where tm.user_id = m.user_id) as reisen
from public.members m join auth.users u on u.id = m.user_id order by m.created_at;
