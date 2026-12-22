-- ═══════════════════════════════════════════════════════════════
--  GEHEMA — Esquema de base de datos (Supabase / PostgreSQL)
--  Ejecutar UNA vez en: Supabase → SQL Editor → New query → Run
--
--  ANTES DE EJECUTAR: cambia el correo del dueño (línea 'owner_email').
--  Esa cuenta será la ÚNICA con rol de editor.
-- ═══════════════════════════════════════════════════════════════

-- 1) Tablas ------------------------------------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text not null,
  nombre     text,
  role       text not null default 'viewer' check (role in ('editor','viewer')),
  areas      text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.app_state (
  id         int primary key default 1 check (id = 1),   -- una sola fila
  data       jsonb not null default '{}'::jsonb,
  version    int not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
insert into public.app_state (id) values (1) on conflict do nothing;

create table if not exists public.app_state_history (
  version  int primary key,
  data     jsonb not null,
  saved_at timestamptz not null default now(),
  saved_by uuid
);

create table if not exists public.app_settings (key text primary key, value text not null);
insert into public.app_settings (key, value)
values ('owner_email', 'TU_CORREO@dominio.com')            -- ← CAMBIAR
on conflict (key) do update set value = excluded.value;

-- 2) Seguridad (RLS) ---------------------------------------------
alter table public.profiles           enable row level security;
alter table public.app_state          enable row level security;
alter table public.app_state_history  enable row level security;
alter table public.app_settings       enable row level security;
-- app_state, history y settings: SIN políticas = nadie accede directo; solo por las funciones de abajo.

create or replace function public.is_editor()
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'editor');
$$;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_editor());

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (public.is_editor()) with check (public.is_editor());

-- El rol/correo de un perfil jamás se puede cambiar desde la app (solo desde el SQL Editor)
create or replace function public.guard_profile_update()
returns trigger language plpgsql as $$
begin
  if auth.uid() is not null and (new.role is distinct from old.role
      or new.email is distinct from old.email or new.id is distinct from old.id) then
    raise exception 'No permitido cambiar rol o correo';
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_profile on public.profiles;
create trigger trg_guard_profile before update on public.profiles
  for each row execute function public.guard_profile_update();

-- 3) Perfil automático al registrarse ---------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare owner text;
begin
  select value into owner from public.app_settings where key = 'owner_email';
  insert into public.profiles (id, email, nombre, role)
  values (new.id, new.email,
          coalesce(nullif(new.raw_user_meta_data->>'nombre',''), split_part(new.email,'@',1)),
          case when lower(new.email) = lower(owner) then 'editor' else 'viewer' end);
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4) LEER: get_state() — el servidor filtra por área ------------
create or replace function public.get_state()
returns jsonb language plpgsql security definer stable set search_path = public as $$
declare
  p public.profiles%rowtype;
  s public.app_state%rowtype;
  d jsonb; cu jsonb; head jsonb;
begin
  select * into p from public.profiles where id = auth.uid();
  if not found then raise exception 'Sin perfil de usuario'; end if;
  select * into s from public.app_state where id = 1;
  head := jsonb_build_object('role', p.role, 'areas', to_jsonb(p.areas),
                             'nombre', p.nombre, 'version', s.version);

  if p.role = 'editor' then
    return head || jsonb_build_object('data', s.data);
  end if;

  d := s.data;
  if cardinality(p.areas) = 0 then
    return head || jsonb_build_object('data', jsonb_build_object('config', d->'config'));
  end if;

  -- Cuadros: solo los pagos de sus áreas; sin ingresos ni saldos de caja
  select coalesce(jsonb_object_agg(e.key,
           jsonb_set(jsonb_set(jsonb_set(e.value, '{pagos}',
             coalesce((select jsonb_agg(x) from jsonb_array_elements(coalesce(e.value->'pagos','[]'::jsonb)) x
                       where x->>'area' = any (p.areas)), '[]'::jsonb)),
             '{ingresos}', '[]'::jsonb), '{saldoInicial}', '0'::jsonb)), '{}'::jsonb)
    into cu
    from jsonb_each(coalesce(d->'cuadros','{}'::jsonb)) e;

  return head || jsonb_build_object('data', jsonb_build_object(
    'config',        d->'config',
    'presupuesto',   coalesce((select jsonb_agg(x) from jsonb_array_elements(coalesce(d->'presupuesto','[]'::jsonb)) x
                               where x->>'area' = any (p.areas)), '[]'::jsonb),
    'credprov',      coalesce((select jsonb_agg(x) from jsonb_array_elements(coalesce(d->'credprov','[]'::jsonb)) x
                               where x->>'area' = any (p.areas)), '[]'::jsonb),
    'cuadros',       cu,
    'obligaciones',  '[]'::jsonb,       -- deuda financiera: solo editor
    'flujoSemanal',  '[]'::jsonb,
    'currentCuadro', d->'currentCuadro',
    'currentMod',    'presupuesto'));
end $$;

-- 5) ESCRIBIR: save_state() — solo editor, con control de versión
create or replace function public.save_state(p_data jsonb, p_expected int)
returns int language plpgsql security definer set search_path = public as $$
declare cur int;
begin
  if not public.is_editor() then
    raise exception 'Solo el editor puede guardar' using errcode = '42501';
  end if;
  select version into cur from public.app_state where id = 1 for update;
  if cur <> p_expected then
    raise exception 'CONFLICT: la nube tiene la versión %, tú tenías la %', cur, p_expected using errcode = '40001';
  end if;
  insert into public.app_state_history (version, data, saved_by)
    select version, data, updated_by from public.app_state where id = 1 and version > 0;
  update public.app_state
     set data = p_data, version = cur + 1, updated_at = now(), updated_by = auth.uid()
   where id = 1;
  delete from public.app_state_history where version < cur + 1 - 40;   -- conserva las últimas 40
  return cur + 1;
end $$;

-- 6) Permisos de ejecución --------------------------------------
revoke all on function public.get_state()            from public, anon;
revoke all on function public.save_state(jsonb, int) from public, anon;
revoke all on function public.is_editor()            from public, anon;
grant execute on function public.get_state()            to authenticated;
grant execute on function public.save_state(jsonb, int) to authenticated;
grant execute on function public.is_editor()            to authenticated;

revoke all on public.app_state, public.app_state_history, public.app_settings from anon, authenticated;
revoke all on public.profiles from anon;
grant select, update (areas, nombre) on public.profiles to authenticated;

-- ═══ Restaurar una versión anterior (solo desde el SQL Editor) ═══
--   select version, saved_at from public.app_state_history order by version desc;
--   update public.app_state set data = (select data from public.app_state_history where version = N),
--          version = version + 1 where id = 1;
