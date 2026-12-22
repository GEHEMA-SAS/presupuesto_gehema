-- ═══════════════════════════════════════════════════════════════
--  GEHEMA — Migración: rol intermedio "pagos" (Operador de pagos)
--  Ejecutar UNA vez en Supabase → SQL Editor. No borra datos.
--  El operador de pagos puede editar SOLO los cuadros de pagos que están
--  ABIERTOS. No puede abrir/cerrar/reabrir cuadros ni crear cuadros, ni
--  tocar presupuesto, ingresos de otros módulos, obligaciones, etc.
--  Todo se valida en el SERVIDOR (no depende de la interfaz).
-- ═══════════════════════════════════════════════════════════════

-- 1) Nuevo rol permitido
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('editor','viewer','pagos'));

-- 2) El trigger de protección deja pasar solo cambios hechos por set_user_role()
create or replace function public.guard_profile_update()
returns trigger language plpgsql as $$
begin
  if auth.uid() is not null
     and coalesce(current_setting('gehema.rpc', true), '') <> '1'
     and (new.role is distinct from old.role
          or new.email is distinct from old.email or new.id is distinct from old.id) then
    raise exception 'No permitido cambiar rol o correo';
  end if;
  return new;
end $$;

-- 3) El editor asigna el rol viewer/pagos (nunca crea otro editor)
create or replace function public.set_user_role(p_id uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_editor() then
    raise exception 'Solo el editor puede asignar roles' using errcode = '42501';
  end if;
  if p_role not in ('viewer','pagos') then
    raise exception 'Rol no permitido';
  end if;
  if exists (select 1 from public.profiles where id = p_id and role = 'editor') then
    raise exception 'No se puede cambiar el rol del editor';
  end if;
  perform set_config('gehema.rpc', '1', true);
  update public.profiles set role = p_role where id = p_id;
end $$;
revoke all on function public.set_user_role(uuid, text) from public, anon;
grant execute on function public.set_user_role(uuid, text) to authenticated;

-- 4) LEER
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

  -- Operador de pagos: ve todas las áreas, sin deuda financiera ni flujo semanal
  if p.role = 'pagos' then
    return head || jsonb_build_object('data',
      (d - 'obligaciones' - 'flujoSemanal')
        || jsonb_build_object('obligaciones', '[]'::jsonb, 'flujoSemanal', '[]'::jsonb));
  end if;

  if cardinality(p.areas) = 0 then
    return head || jsonb_build_object('data', jsonb_build_object('config', d->'config'));
  end if;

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
    'obligaciones',  '[]'::jsonb,
    'flujoSemanal',  '[]'::jsonb,
    'currentCuadro', d->'currentCuadro',
    'currentMod',    'presupuesto'));
end $$;

-- 5) ESCRIBIR
create or replace function public.save_state(p_data jsonb, p_expected int)
returns int language plpgsql security definer set search_path = public as $$
declare
  cur int; r text; s public.app_state%rowtype;
  oldcu jsonb; newcu jsonb; merged jsonb; k text;
  newpres jsonb; pres jsonb; resultado jsonb;
begin
  select role into r from public.profiles where id = auth.uid();
  if r is null or r not in ('editor','pagos') then
    raise exception 'No tienes permiso para guardar' using errcode = '42501';
  end if;
  select * into s from public.app_state where id = 1 for update;
  cur := s.version;
  if cur <> p_expected then
    raise exception 'CONFLICT: la nube tiene la versión %, tú tenías la %', cur, p_expected using errcode = '40001';
  end if;

  if r = 'editor' then
    resultado := p_data;
  else
    -- Operador de pagos: el servidor parte de los datos guardados y solo acepta
    --  (a) cambios en cuadros que estén ABIERTOS (su estado abierto/cerrado no cambia),
    --  (b) el estado/ejecutado derivado de los ítems del presupuesto.
    oldcu  := coalesce(s.data->'cuadros', '{}'::jsonb);
    newcu  := coalesce(p_data->'cuadros', '{}'::jsonb);
    merged := oldcu;
    for k in select jsonb_object_keys(oldcu) loop
      if not coalesce((oldcu->k->>'cerrado')::boolean, false)
         and newcu ? k and jsonb_typeof(newcu->k) = 'object' then
        merged := jsonb_set(merged, array[k], jsonb_set(newcu->k, '{cerrado}', 'false'::jsonb));
      end if;
    end loop;

    newpres := coalesce((select jsonb_object_agg(x->>'id', x)
                           from jsonb_array_elements(coalesce(p_data->'presupuesto','[]'::jsonb)) x
                          where x ? 'id'), '{}'::jsonb);
    pres := (select jsonb_agg(
               case when newpres ? (o->>'id') then
                 o || jsonb_strip_nulls(jsonb_build_object(
                        'estado',
                          case when newpres->(o->>'id')->>'estado' in
                            ('Programado','Aprobado Gerencia','Pago Parcial','Pendiente','Solicitado a Gerencia')
                          then newpres->(o->>'id')->'estado' end,
                        'ejecutado',
                          case when jsonb_typeof(newpres->(o->>'id')->'ejecutado') = 'number'
                                and (newpres->(o->>'id')->>'ejecutado')::numeric >= 0
                          then newpres->(o->>'id')->'ejecutado' end))
               else o end
               order by ord)
             from jsonb_array_elements(coalesce(s.data->'presupuesto','[]'::jsonb)) with ordinality t(o, ord));

    resultado := s.data || jsonb_build_object('cuadros', merged);
    if pres is not null then resultado := resultado || jsonb_build_object('presupuesto', pres); end if;
  end if;

  insert into public.app_state_history (version, data, saved_by)
    select version, data, updated_by from public.app_state where id = 1 and version > 0;
  update public.app_state
     set data = resultado, version = cur + 1, updated_at = now(), updated_by = auth.uid()
   where id = 1;
  delete from public.app_state_history where version < cur + 1 - 40;
  return cur + 1;
end $$;
