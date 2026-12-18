# Base de datos en la nube (Supabase)

La tienda se ve y funciona igual. Lo nuevo: el catálogo y los pedidos viven en una base de datos en internet, no en el computador ni en el navegador.

## Configuración (10 minutos, una sola vez)

1. Crea una cuenta gratis en https://supabase.com y pulsa **New project** (elige una contraseña y la región más cercana, por ejemplo São Paulo).
2. Cuando el proyecto esté listo, abre **SQL Editor > New query**, pega todo el contenido de `supabase/schema.sql` y pulsa **Run**.
   Esto crea las tablas `products` y `orders`, la seguridad y carga los 31 productos actuales.
3. Ve a **Project Settings > API** y copia:
   - **Project URL**
   - **anon public key**
4. Abre `js/app.js` y pégalos arriba, en `CONFIG_TIENDA`:
   ```js
   supabaseUrl: "https://xxxx.supabase.co",
   supabaseAnonKey: "eyJhbGciOi..."
   ```
5. Sube la tienda a tu hosting como siempre. Listo.

## Panel de administrador (admin.html)

Es una página dentro de la tienda donde ves los pedidos de cada cliente y cambias su estado. Se abre en `tu-sitio.com/admin.html`.

Activación, una sola vez:

1. En Supabase: **Authentication > Users > Add user > Create new user**. Pon tu correo y una contraseña segura, y deja marcada la casilla **Auto Confirm User**.
2. En Supabase: **Authentication > Sign In / Providers > Email**, y apaga **Allow new users to sign up** (así nadie más puede crear cuentas). Pulsa Save.
3. En Supabase: **SQL Editor > New query**, pega todo `supabase/admin.sql` y pulsa **Run**. Esto da permiso de ver pedidos solo al correo que creaste en el paso 1.
4. Sube `admin.html` y la carpeta `js` a tu hosting junto con el resto de la tienda.
5. Abre `/admin.html`, entra con ese correo y contraseña.

Desde ahí puedes buscar clientes, filtrar por estado, escribirles por WhatsApp con un clic, cambiar el estado (pendiente, confirmado, entregado, cancelado) y descargar todo a Excel (CSV).

## Cómo se usa

- **Ver pedidos:** Supabase > **Table Editor > orders**. Cada reserva confirmada aparece ahí con cliente, dirección, productos (en `items`) y total. Puedes cambiar la columna `status` (`pendiente`, `confirmado`, `entregado`, `cancelado`).
- **Cambiar precios, agregar o quitar productos:** Table Editor > **products**. Edita el precio o desmarca `active` para ocultar un producto. Se refleja en la tienda sin tocar el código. Si agregas uno nuevo, usa un `id` que no exista y pon su foto en la carpeta `img/` (columna `image`, ej. `img/mi-foto.jpg`).
- **Descargar pedidos a Excel:** en la tabla `orders`, botón **Export > CSV**.

## Seguridad

- La clave `anon` es pública por diseño: puede estar en el código. Las reglas (RLS) del `schema.sql` hacen que el público solo pueda **leer productos activos** y **crear pedidos**. Nadie desde la web puede leer, editar ni borrar pedidos ni cambiar precios.
- **Nunca** pegues en la web la clave `service_role`.

## Si algo falla

- Si `supabaseUrl` / `supabaseAnonKey` están vacíos o la base no responde, la tienda usa el catálogo que está dentro de `app.js` y sigue generando la factura y el mensaje de WhatsApp. Si el pedido no se pudo guardar en línea, se avisa en pantalla.
- El pedido siempre se envía además por WhatsApp, como antes.

## Nota

El carrito (lo que el cliente va agregando antes de confirmar) sigue guardándose en su propio navegador. Es lo normal: es temporal y solo del cliente.
