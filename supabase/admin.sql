-- =========================================================================
-- PERMISOS DEL ADMINISTRADOR - FUNDACIÓN TEJIENDO TALENTO
-- Ejecutar DESPUÉS de schema.sql y DESPUÉS de crear tu usuario administrador
-- (Supabase > Authentication > Users > Add user).
-- Pégalo en: SQL Editor > New query > Run. Es seguro ejecutarlo varias veces.
-- =========================================================================

-- Lista de correos que son administradores
create table if not exists public.admins (
  email text primary key
);
alter table public.admins enable row level security;
-- (sin políticas: nadie desde la web puede leer ni modificar esta lista)

-- Convierte en administradores a los usuarios que hayas creado en Authentication > Users
insert into public.admins (email)
select lower(email) from auth.users where email is not null
on conflict do nothing;

-- Función: ¿el usuario que inició sesión es administrador?
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins
    where email = lower(auth.jwt() ->> 'email')
  );
$$;

-- El administrador puede LEER y CAMBIAR el estado de los pedidos
drop policy if exists "Admin lee pedidos" on public.orders;
create policy "Admin lee pedidos"
  on public.orders for select to authenticated
  using (public.is_admin());

drop policy if exists "Admin actualiza pedidos" on public.orders;
create policy "Admin actualiza pedidos"
  on public.orders for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- El administrador también puede ver los productos inactivos
drop policy if exists "Admin lee todos los productos" on public.products;
create policy "Admin lee todos los productos"
  on public.products for select to authenticated
  using (public.is_admin());
