-- =========================================================================
-- BASE DE DATOS EN LA NUBE (Supabase / Postgres) - FUNDACIÓN TEJIENDO TALENTO
-- Pégalo completo en: Supabase > SQL Editor > New query > Run
-- Es seguro ejecutarlo más de una vez.
-- =========================================================================

-- ---------- TABLA: productos (catálogo) ----------
create table if not exists public.products (
  id            integer primary key,
  name          text    not null,
  package_price integer not null check (package_price >= 0),
  line          text    not null check (line in ('carnes','bebidas')),
  category      text    not null check (category in ('chorizos','cortes','bebidas')),
  unit_label    text    not null default 'Paquete',
  is_large      boolean not null default false,
  description   text    not null default '',
  image         text    not null default '',
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);

-- ---------- TABLA: pedidos (reservas contra entrega) ----------
create table if not exists public.orders (
  id             bigint generated always as identity primary key,
  invoice_number text    not null,
  customer_name  text    not null check (char_length(customer_name) between 1 and 200),
  customer_doc   text,
  phone          text    not null check (char_length(phone) between 5 and 40),
  neighborhood   text    not null,
  address        text    not null,
  notes          text,
  items          jsonb   not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) > 0),
  total          integer not null check (total >= 0),
  payment_method text    not null default 'contra_entrega',
  status         text    not null default 'pendiente'
                 check (status in ('pendiente','confirmado','entregado','cancelado')),
  created_at     timestamptz not null default now()
);
create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_invoice_idx    on public.orders (invoice_number);

-- ---------- SEGURIDAD (Row Level Security) ----------
-- El público (clave "anon" de la web) solo puede:
--   * LEER productos activos
--   * CREAR pedidos (no puede leerlos, editarlos ni borrarlos)
-- Tú ves y administras todo desde el panel de Supabase (Table Editor).
alter table public.products enable row level security;
alter table public.orders   enable row level security;

drop policy if exists "Publico lee productos activos" on public.products;
create policy "Publico lee productos activos"
  on public.products for select to anon, authenticated
  using (active = true);

drop policy if exists "Publico crea pedidos" on public.orders;
create policy "Publico crea pedidos"
  on public.orders for insert to anon, authenticated
  with check (status = 'pendiente' and payment_method = 'contra_entrega');

-- ---------- DATOS INICIALES: catálogo actual (31 productos) ----------
insert into public.products
  (id, name, package_price, line, category, unit_label, is_large, description, image)
values
  (1, 'Costilla ahumada', 14000, 'carnes', 'cortes', 'Paquete', false, 'Costilla seleccionada con proceso tradicional de ahumado.', 'img/costilla-ahumada.jpg'),
  (2, 'Cábano', 7500, 'carnes', 'chorizos', 'Paquete', false, 'Cábanos curados ideales para pasabocas o acompañar.', 'img/cabano.jpg'),
  (3, 'Chorizo santarrosano', 14500, 'carnes', 'chorizos', 'Paquete', false, 'Receta clásica santarrosana con especias tradicionales.', 'img/chorizo-santarrosano-ahumado.jpg'),
  (4, 'Picada', 12000, 'carnes', 'cortes', 'Paquete', false, 'Surtido listo para compartir en reuniones y asados.', 'img/picada.jpg'),
  (5, 'Carne para hamburguesa', 9000, 'carnes', 'cortes', 'Paquete', false, 'Porciones jugosas listas para plancha o parrilla.', 'img/carne-hamburguesa.jpg'),
  (6, 'Chorizo de cerdo', 14000, 'carnes', 'chorizos', 'Paquete', false, 'Elaborado con carne seleccionada de cerdo y condimentos suaves.', 'img/chorizo-de-cerdo.jpg'),
  (7, 'Santarrosano rojo', 14000, 'carnes', 'chorizos', 'Paquete', false, 'Variedad santarrosana con adobo tradicional intenso.', 'img/chorizo-santarrosano-ahumado.jpg'),
  (8, 'Chorizo de pollo', 14000, 'carnes', 'chorizos', 'Paquete', false, 'Alternativa ligera preparada con pechuga y carne de pollo.', 'img/chorizo-de-pollo.jpg'),
  (9, 'Chorizo de pollo especial', 25000, 'carnes', 'chorizos', 'Paquete', false, 'Presentación especial de pollo sazonado de mayor rendimiento.', 'img/chorizo-de-pollo-especial.jpg'),
  (10, 'Chorizo especial (grande)', 25000, 'carnes', 'chorizos', 'Paquete', true, 'Chorizo de mayor calibre y peso para parrilla.', 'img/chorizo-trifasico-pequeno.jpg'),
  (11, 'Tocineta por libra (pequeña)', 10000, 'carnes', 'cortes', 'Libra', false, 'Tocineta ahumada tajada en presentación de una libra.', 'img/tocineta-ahumada.jpg'),
  (12, 'Tocineta por kilo (grande)', 19000, 'carnes', 'cortes', 'Kilo', true, 'Presentación familiar de un kilogramo de tocineta ahumada.', 'img/tocineta-ahumada.jpg'),
  (13, 'Chorizo trifásico de cerdo (grande)', 26000, 'carnes', 'chorizos', 'Paquete', true, 'Mezcla especial trifásica en presentación grande.', 'img/chorizo-trifasico-grande.jpg'),
  (14, 'Chorizo ahumado (grande)', 22000, 'carnes', 'chorizos', 'Paquete', true, 'Sabor ahumado intenso en formato grande.', 'img/chorizo-santarrosano-ahumado.jpg'),
  (15, 'Chorizo de cerdo ahumado (grande)', 22000, 'carnes', 'chorizos', 'Paquete', true, 'Carne seleccionada de cerdo con toque ahumado en tamaño grande.', 'img/chorizo-de-cerdo.jpg'),
  (16, 'Chorizo santarrosano (grande)', 22000, 'carnes', 'chorizos', 'Paquete', true, 'Nuestro clásico chorizo santarrosano en versión grande.', 'img/chorizo-santarrosano-ahumado.jpg'),
  (17, 'Chorizo de res ahumado', 14000, 'carnes', 'chorizos', 'Paquete', false, 'Elaborado con carne seleccionada de res, condimentos tradicionales y un toque ahumado ideal para parrilla o sartén.', 'img/chorizo-de-res.jpg'),
  (18, 'Viche (750 ml)', 25000, 'bebidas', 'bebidas', 'Botella 750 ml', false, 'Destilado artesanal de caña de azúcar elaborado por sabedoras tradicionales del Pacífico colombiano.', 'img/viche-pacifico.jpg'),
  (19, 'Arrechón (750 ml)', 30000, 'bebidas', 'bebidas', 'Botella 750 ml', false, 'Bebida cremosa ancestral preparada con viche, especias dulces, canela, clavo y receta tradicional.', 'img/arrechon.jpg'),
  (20, 'Tomaseca (750 ml)', 28000, 'bebidas', 'bebidas', 'Botella 750 ml', false, 'Viche macerado con hierbas medicinales, raíces y cortezas aromáticas del litoral Pacífico.', 'img/tomaseca.jpg'),
  (21, 'Curao (750 ml)', 30000, 'bebidas', 'bebidas', 'Botella 750 ml', false, 'Maceración reposada de viche puro con botánicos, raíces y plantas tradicionales.', 'img/curado-viche.jpg'),
  (22, 'Crema de Viche (750 ml)', 32000, 'bebidas', 'bebidas', 'Botella 750 ml', false, 'Suave crema artesanal a base de viche del Pacífico y coco natural con toque de canela.', 'img/crema-viche.jpg'),
  (23, 'Arranca Gallo (750 ml)', 25000, 'bebidas', 'bebidas', 'Botella 750 ml', false, 'Destilado artesanal de caña de azúcar elaborado por sabedoras tradicionales del Pacífico colombiano.', 'img/.jpg'),
  (24, 'Pipilongo (750 ml)', 30000, 'bebidas', 'bebidas', 'Botella 750 ml', false, 'Bebida cremosa ancestral preparada con viche, especias dulces, canela, clavo y receta tradicional.', 'img/arrechon.jpg'),
  (25, 'Caigamos Juntos (750 ml)', 28000, 'bebidas', 'bebidas', 'Botella 750 ml', false, 'Viche macerado con hierbas medicinales, raíces y cortezas aromáticas del litoral Pacífico.', 'img/tomaseca.jpg'),
  (26, 'Siete Polvo (750 ml)', 30000, 'bebidas', 'bebidas', 'Botella 750 ml', false, 'Maceración reposada de viche puro con botánicos, raíces y plantas tradicionales.', 'img/curado-viche.jpg'),
  (27, 'Paracaido (750 ml)', 32000, 'bebidas', 'bebidas', 'Botella 750 ml', false, 'Suave crema artesanal a base de viche del Pacífico y coco natural con toque de canela.', 'img/crema-viche.jpg'),
  (28, 'Tumbacatre (750 ml)', 25000, 'bebidas', 'bebidas', 'Botella 750 ml', false, 'Destilado artesanal de caña de azúcar elaborado por sabedoras tradicionales del Pacífico colombiano.', 'img/viche-pacifico.jpg'),
  (29, 'Crema de Café (750 ml)', 30000, 'bebidas', 'bebidas', 'Botella 750 ml', false, 'Bebida cremosa ancestral preparada con viche, especias dulces, canela, clavo y receta tradicional.', 'img/arrechon.jpg'),
  (30, 'Fuerzas del Pacífico (750 ml)', 28000, 'bebidas', 'bebidas', 'Botella 750 ml', false, 'Viche macerado con hierbas medicinales, raíces y cortezas aromáticas del litoral Pacífico.', 'img/tomaseca.jpg'),
  (31, 'Rompe Con Todo (750 ml)', 30000, 'bebidas', 'bebidas', 'Botella 750 ml', false, 'Maceración reposada de viche puro con botánicos, raíces y plantas tradicionales.', 'img/curado-viche.jpg')
on conflict (id) do update set
  name = excluded.name,
  package_price = excluded.package_price,
  line = excluded.line,
  category = excluded.category,
  unit_label = excluded.unit_label,
  is_large = excluded.is_large,
  description = excluded.description,
  image = excluded.image;
