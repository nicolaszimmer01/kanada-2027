-- Kanada 2027 · Datenbank für Supabase (ohne Inhalte)
-- Legt Tabellen, Zugriffsregeln, Funktionen, Dateispeicher und Live-Abgleich an.
-- Das Skript kann gefahrlos mehrmals laufen. Die privaten Startinhalte liegen nicht hier,
-- sondern nur in der Datei kanada-2027-setup.sql im Projektordner.

-- ---------- Tabellen ----------
create table if not exists public.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  person text check (person in ('N', 'A')),
  created_at timestamptz not null default now()
);

create table if not exists public.items (
  id text primary key check (length(id) between 1 and 120),
  kind text not null check (length(kind) between 1 and 20),
  data jsonb not null default '{}'::jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default clock_timestamp(),
  updated_by uuid
);
create index if not exists items_updated_idx on public.items (updated_at, id);

create table if not exists public.push_subs (
  endpoint text primary key,
  p256dh text not null,
  auth text not null,
  person text,
  user_id uuid,
  ua text,
  created_at timestamptz not null default now()
);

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
alter table public.items enable row level security;
alter table public.push_subs enable row level security;
alter table public.push_log enable row level security;
alter table public.k27_private enable row level security;

-- ---------- Wer darf rein ----------
create or replace function public.k27_is_member()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.user_id = auth.uid());
$$;

drop policy if exists items_read on public.items;
create policy items_read on public.items for select to authenticated using (public.k27_is_member());

drop policy if exists members_read_self on public.members;
create policy members_read_self on public.members for select to authenticated using (user_id = auth.uid());

-- Nur Lesen direkt, Schreiben ausschließlich über die Funktionen unten
revoke all on table public.items, public.members, public.push_subs, public.push_log, public.k27_private from anon, authenticated;
grant select on table public.items to authenticated;
grant select on table public.members to authenticated;

-- ---------- Funktionen für die App ----------
create or replace function public.k27_status()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'member', exists (select 1 from public.members m where m.user_id = auth.uid()),
    'person', (select m.person from public.members m where m.user_id = auth.uid()),
    'version', 1
  );
$$;

create or replace function public.k27_set_person(p_person text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_person is null or p_person not in ('N', 'A') then raise exception 'Unbekannte Person'; end if;
  update public.members set person = p_person where user_id = auth.uid();
  if not found then raise exception 'Kein Mitglied' using errcode = '42501'; end if;
end $$;

-- Änderung als flacher Patch: vorhandene Felder bleiben, nur die geschickten werden ersetzt
create or replace function public.k27_patch(p_id text, p_kind text, p_patch jsonb, p_deleted boolean default null)
returns setof public.items language plpgsql security definer set search_path = '' as $$
begin
  if not public.k27_is_member() then raise exception 'Kein Mitglied' using errcode = '42501'; end if;
  return query
    insert into public.items as t (id, kind, data, deleted, updated_at, updated_by)
    values (p_id, p_kind, coalesce(p_patch, '{}'::jsonb), coalesce(p_deleted, false), clock_timestamp(), auth.uid())
    on conflict (id) do update set
      kind = excluded.kind,
      data = t.data || coalesce(p_patch, '{}'::jsonb),
      deleted = coalesce(p_deleted, t.deleted),
      updated_at = clock_timestamp(),
      updated_by = auth.uid()
    returning t.*;
end $$;

-- Hält das kostenlose Projekt wach (täglicher Aufruf von GitHub)
create or replace function public.k27_ping()
returns timestamptz language sql stable as $$ select now(); $$;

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
  delete from public.push_subs where endpoint = p_endpoint;
end $$;

-- Für den täglichen Job: nur mit dem geheimen Push-Schlüssel (GitHub-Secret K27_PUSH_TOKEN)
create or replace function public.k27_push_job(p_token text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if p_token is null or length(p_token) < 24
     or not exists (select 1 from public.k27_private where k = 'push_token' and v = p_token) then
    raise exception 'Kein Zugriff' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'vapid', (select jsonb_object_agg(k, v) from public.k27_private where k like 'vapid%'),
    'subs', coalesce((select jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth, 'person', person)) from public.push_subs), '[]'::jsonb),
    'tasks', coalesce((select jsonb_agg(jsonb_build_object('id', id) || data) from public.items where kind = 'task' and not deleted), '[]'::jsonb),
    'trip', coalesce((select data from public.items where id = 'cfg_trip' and not deleted), '{}'::jsonb),
    'sent', coalesce((select jsonb_agg(to_char(day, 'YYYY-MM-DD')) from public.push_log where day >= current_date - 5), '[]'::jsonb)
  );
end $$;

create or replace function public.k27_push_done(p_token text, p_day date, p_gone text[] default '{}')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_token is null or not exists (select 1 from public.k27_private where k = 'push_token' and v = p_token) then
    raise exception 'Kein Zugriff' using errcode = '42501';
  end if;
  insert into public.push_log (day) values (p_day) on conflict do nothing;
  delete from public.push_subs where endpoint = any (coalesce(p_gone, '{}'));
  delete from public.push_log where day < current_date - 60;
end $$;

-- Ausführen nur für die passenden Rollen
revoke execute on function public.k27_is_member(), public.k27_status(), public.k27_set_person(text),
  public.k27_patch(text, text, jsonb, boolean), public.k27_ping(),
  public.k27_push_sub(text, text, text, text, text), public.k27_push_unsub(text),
  public.k27_push_job(text), public.k27_push_done(text, date, text[]) from public, anon, authenticated;
grant execute on function public.k27_is_member(), public.k27_status(), public.k27_set_person(text),
  public.k27_patch(text, text, jsonb, boolean),
  public.k27_push_sub(text, text, text, text, text), public.k27_push_unsub(text) to authenticated;
grant execute on function public.k27_ping(), public.k27_push_job(text), public.k27_push_done(text, date, text[]) to anon, authenticated;

-- ---------- Dateien (privat, nur für Mitglieder) ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('k27', 'k27', false, 52428800)
on conflict (id) do update set public = false;

drop policy if exists k27_files_read on storage.objects;
create policy k27_files_read on storage.objects for select to authenticated
  using (bucket_id = 'k27' and public.k27_is_member());
drop policy if exists k27_files_insert on storage.objects;
create policy k27_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'k27' and public.k27_is_member());
drop policy if exists k27_files_update on storage.objects;
create policy k27_files_update on storage.objects for update to authenticated
  using (bucket_id = 'k27' and public.k27_is_member()) with check (bucket_id = 'k27' and public.k27_is_member());
drop policy if exists k27_files_delete on storage.objects;
create policy k27_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'k27' and public.k27_is_member());

-- ---------- Live-Abgleich zwischen den iPhones ----------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'items') then
    alter publication supabase_realtime add table public.items;
  end if;
end $$;

-- ---------- Bestehende Logins freischalten ----------
insert into public.members (user_id) select id from auth.users on conflict (user_id) do nothing;
