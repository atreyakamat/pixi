-- Pixi web "vault": optional cloud backup for people using the browser version.
--
-- Isolated inside the existing `pixi_site` schema. Deliberately does NOT use Supabase Auth: this
-- project's auth.users has a trigger (handle_new_user) that gives every new sign-up a creatorloop
-- profile, and Pixi users must never become creatorloop accounts.
--
-- Access model: the browser makes a random secret (a "vault code") and keeps it. Only its SHA-256
-- is stored. Every call passes the secret; the function hashes it and acts on that vault only.
-- Tables are not exposed; anon can only call the pixi_vault_* functions below.
-- Hard caps protect the shared database: per vault, per day, and in total.

create schema if not exists pixi_site;

create table if not exists pixi_site.vaults (
  hash    bytea primary key,
  created timestamptz not null default now()
);

create table if not exists pixi_site.vault_photos (
  vault   bytea not null references pixi_site.vaults(hash) on delete cascade,
  id      text  not null check (char_length(id) between 1 and 64),
  created timestamptz not null default now(),
  bytes   integer not null,
  meta    jsonb not null default '{}'::jsonb,
  data    bytea not null,
  primary key (vault, id)
);

alter table pixi_site.vaults enable row level security;
alter table pixi_site.vault_photos enable row level security;
revoke all on pixi_site.vaults, pixi_site.vault_photos from anon, authenticated, public;

-- Limits. Change them here and re-apply.
--   per vault: 60 photos / 40 MB      per day: 150 new vaults      in total: 150 MB of photos
create or replace function pixi_site._vault_hash(secret text) returns bytea
language sql immutable set search_path = '' as $$
  select sha256(convert_to(upper(regexp_replace(secret, '[^A-Za-z0-9]', '', 'g')), 'UTF8'));
$$;

create or replace function public.pixi_vault_put(secret text, photo_id text, data_b64 text, meta jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  h bytea; raw bytea; n int; used bigint; total bigint; made int;
begin
  if secret is null or char_length(regexp_replace(secret, '[^A-Za-z0-9]', '', 'g')) < 20 then
    return jsonb_build_object('ok', false, 'error', 'bad_code');
  end if;
  if photo_id is null or char_length(photo_id) not between 1 and 64 or data_b64 is null then
    return jsonb_build_object('ok', false, 'error', 'bad_request');
  end if;
  if char_length(data_b64) > 4200000 then
    return jsonb_build_object('ok', false, 'error', 'too_big');
  end if;
  begin
    raw := decode(data_b64, 'base64');
  exception when others then
    return jsonb_build_object('ok', false, 'error', 'bad_request');
  end;
  -- Photos only: a JPEG, PNG or WebP, by its first bytes.
  if not (substring(raw from 1 for 3) = '\xffd8ff'::bytea
       or substring(raw from 1 for 4) = '\x89504e47'::bytea
       or (substring(raw from 1 for 4) = '\x52494646'::bytea and substring(raw from 9 for 4) = '\x57454250'::bytea)) then
    return jsonb_build_object('ok', false, 'error', 'not_a_photo');
  end if;
  if octet_length(raw) > 3000000 then
    return jsonb_build_object('ok', false, 'error', 'too_big');
  end if;

  h := pixi_site._vault_hash(secret);
  if not exists (select 1 from pixi_site.vaults v where v.hash = h) then
    select count(*) into made from pixi_site.vaults v where v.created > now() - interval '1 day';
    if made >= 150 then return jsonb_build_object('ok', false, 'error', 'busy'); end if;
    insert into pixi_site.vaults(hash) values (h) on conflict do nothing;
  end if;

  select count(*), coalesce(sum(p.bytes), 0) into n, used from pixi_site.vault_photos p where p.vault = h;
  if exists (select 1 from pixi_site.vault_photos p where p.vault = h and p.id = photo_id) then
    return jsonb_build_object('ok', true, 'count', n, 'bytes', used, 'dup', true);
  end if;
  if n >= 60 or used + octet_length(raw) > 40000000 then
    return jsonb_build_object('ok', false, 'error', 'vault_full', 'count', n, 'bytes', used);
  end if;
  select coalesce(sum(p.bytes), 0) into total from pixi_site.vault_photos p;
  if total + octet_length(raw) > 150000000 then
    return jsonb_build_object('ok', false, 'error', 'busy');
  end if;

  insert into pixi_site.vault_photos(vault, id, bytes, meta, data)
  values (h, photo_id, octet_length(raw), coalesce(meta, '{}'::jsonb), raw);
  return jsonb_build_object('ok', true, 'count', n + 1, 'bytes', used + octet_length(raw));
end $$;

create or replace function public.pixi_vault_list(secret text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare h bytea;
begin
  h := pixi_site._vault_hash(secret);
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', p.id, 'created', p.created, 'bytes', p.bytes, 'meta', p.meta) order by p.created desc)
    from pixi_site.vault_photos p where p.vault = h
  ), '[]'::jsonb);
end $$;

create or replace function public.pixi_vault_get(secret text, photo_id text) returns text
language plpgsql security definer set search_path = '' as $$
declare h bytea; d bytea;
begin
  h := pixi_site._vault_hash(secret);
  select p.data into d from pixi_site.vault_photos p where p.vault = h and p.id = photo_id;
  if d is null then return null; end if;
  return replace(encode(d, 'base64'), E'\n', '');
end $$;

create or replace function public.pixi_vault_delete(secret text, photo_id text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare h bytea; n int;
begin
  h := pixi_site._vault_hash(secret);
  delete from pixi_site.vault_photos p where p.vault = h and p.id = photo_id;
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- Turn the vault off and remove everything in it.
create or replace function public.pixi_vault_destroy(secret text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare h bytea; n int;
begin
  h := pixi_site._vault_hash(secret);
  delete from pixi_site.vaults v where v.hash = h;
  get diagnostics n = row_count;
  return n > 0;
end $$;

revoke all on function pixi_site._vault_hash(text) from public, anon, authenticated;
revoke all on function public.pixi_vault_put(text, text, text, jsonb), public.pixi_vault_list(text), public.pixi_vault_get(text, text),
  public.pixi_vault_delete(text, text), public.pixi_vault_destroy(text) from public, anon, authenticated;
grant execute on function public.pixi_vault_put(text, text, text, jsonb), public.pixi_vault_list(text), public.pixi_vault_get(text, text),
  public.pixi_vault_delete(text, text), public.pixi_vault_destroy(text) to anon;
