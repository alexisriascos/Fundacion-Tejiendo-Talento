// =========================================================================
// CONFIGURACIÓN DE LA TIENDA - FUNDACIÓN TEJIENDO TALENTO
// =========================================================================
const CONFIG_TIENDA = {
  whatsappPedidos: "573207071397", // Número de WhatsApp sin signo + ni espacios

  // --- BASE DE DATOS EN LA NUBE (Supabase) ---
  // Pega aquí los dos datos de tu proyecto (Project Settings > API).
  // Mientras estén vacíos, la tienda funciona igual que antes con el catálogo local.
  supabaseUrl: "https://rlovkornsapgjxaaqtir.supabase.co",      // Ej. "https://abcdefgh.supabase.co"
  supabaseAnonKey: "sb_publishable_j7iOEuJmGtiKVugWtMTAIw_mMrhjzrf" // Clave pública "anon" (es segura para el navegador)
};

// =========================================================================
// CONEXIÓN A LA BASE DE DATOS (REST de Supabase, sin librerías externas)
// =========================================================================
const dbEnabled = Boolean(CONFIG_TIENDA.supabaseUrl && CONFIG_TIENDA.supabaseAnonKey);

function dbFetch(path, options = {}) {
  const key = CONFIG_TIENDA.supabaseAnonKey;
  // Las claves nuevas (sb_publishable_...) solo van en "apikey"; las antiguas (JWT "eyJ...") también en Authorization.
  const auth = key.startsWith("sb_") ? {} : { Authorization: `Bearer ${key}` };
  return fetch(`${CONFIG_TIENDA.supabaseUrl.replace(/\/$/, "")}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: key,
      ...auth,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
}

// Lee el catálogo desde la nube. Devuelve null si falla (se usa el catálogo local).
async function loadProductsFromDB() {
  if (!dbEnabled) return null;
  try {
    const res = await dbFetch("products?select=*&active=eq.true&order=id.asc");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = await res.json();
    if (!Array.isArray(rows) || rows.length === 0) return null;
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      packagePrice: r.package_price,
      line: r.line,
      category: r.category,
      unitLabel: r.unit_label,
      isLarge: r.is_large,
      description: r.description,
      image: r.image
    }));
  } catch (err) {
    console.warn("No se pudo leer el catálogo de la nube, se usa el local:", err);
    return null;
  }
}

// Guarda el pedido en la nube. Devuelve true/false (nunca bloquea la factura).
async function saveOrderToDB(order) {
  if (!dbEnabled) return false;
  try {
    const res = await dbFetch("orders", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        invoice_number: order.invoiceNumber,
        customer_name: order.name,
        customer_doc: order.doc || null,
        phone: order.phone,
        neighborhood: order.neighborhood,
        address: order.address,
        notes: order.notes || null,
        items: order.items.map((i) => ({ id: i.id, name: i.name, price: i.price, quantity: i.quantity })),
        total: order.total,
        payment_method: "contra_entrega",
        status: "pendiente"
      })
    });
    if (!res.ok) {
      const detail = await res.text();
      console.error("No se pudo guardar el pedido en la nube:", res.status, detail);
      if (res.status === 404) return "la tabla 'orders' no existe: ejecuta supabase/schema.sql en Supabase";
      if (res.status === 401) return "la clave de Supabase no es válida (revisa supabaseAnonKey)";
      if (res.status === 403 || /row-level security/i.test(detail)) return "permiso denegado: vuelve a ejecutar supabase/schema.sql";
      return `error ${res.status} de Supabase (abre F12 > Console para ver el detalle)`;
    }
    return true;
  } catch (err) {
    console.error("No se pudo guardar el pedido en la nube:", err);
    return "no hay conexión con Supabase (revisa supabaseUrl y tu internet)";
  }
}

// =========================================================================
// CATÁLOGO DE PRODUCTOS (17 CARNES/EMBUTIDOS + BEBIDAS ANCESTRALES)
// =========================================================================
// Este listado es el RESPALDO local: si la base de datos no responde, se usa este.
// Con la base de datos activa, el catálogo real se lee de la tabla "products".
let products = [
  // --- LÍNEA: CARNES Y EMBUTIDOS ---
  { id: 1, name: "Costilla ahumada", packagePrice: 14000, line: "carnes", category: "cortes", unitLabel: "Paquete", isLarge: false, description: "Costilla seleccionada con proceso tradicional de ahumado.", image: "img/costilla-ahumada.jpg" },
  { id: 2, name: "Cábano", packagePrice: 7500, line: "carnes", category: "chorizos", unitLabel: "Paquete", isLarge: false, description: "Cábanos curados ideales para pasabocas o acompañar.", image: "img/cabano.jpg" },
  { id: 3, name: "Chorizo santarrosano", packagePrice: 14500, line: "carnes", category: "chorizos", unitLabel: "Paquete", isLarge: false, description: "Receta clásica santarrosana con especias tradicionales.", image: "img/chorizo-santarrosano-ahumado.jpg" },
  { id: 4, name: "Picada", packagePrice: 12000, line: "carnes", category: "cortes", unitLabel: "Paquete", isLarge: false, description: "Surtido listo para compartir en reuniones y asados.", image: "img/picada.jpg" },
  { id: 5, name: "Carne para hamburguesa", packagePrice: 9000, line: "carnes", category: "cortes", unitLabel: "Paquete", isLarge: false, description: "Porciones jugosas listas para plancha o parrilla.", image: "img/carne-hamburguesa.jpg" },
  { id: 6, name: "Chorizo de cerdo", packagePrice: 14000, line: "carnes", category: "chorizos", unitLabel: "Paquete", isLarge: false, description: "Elaborado con carne seleccionada de cerdo y condimentos suaves.", image: "img/chorizo-de-cerdo.jpg" },
  { id: 7, name: "Santarrosano rojo", packagePrice: 14000, line: "carnes", category: "chorizos", unitLabel: "Paquete", isLarge: false, description: "Variedad santarrosana con adobo tradicional intenso.", image: "img/chorizo-santarrosano-ahumado.jpg" },
  { id: 8, name: "Chorizo de pollo", packagePrice: 14000, line: "carnes", category: "chorizos", unitLabel: "Paquete", isLarge: false, description: "Alternativa ligera preparada con pechuga y carne de pollo.", image: "img/chorizo-de-pollo.jpg" },
  { id: 9, name: "Chorizo de pollo especial", packagePrice: 25000, line: "carnes", category: "chorizos", unitLabel: "Paquete", isLarge: false, description: "Presentación especial de pollo sazonado de mayor rendimiento.", image: "img/chorizo-de-pollo-especial.jpg" },
  { id: 10, name: "Chorizo especial (grande)", packagePrice: 25000, line: "carnes", category: "chorizos", unitLabel: "Paquete", isLarge: true, description: "Chorizo de mayor calibre y peso para parrilla.", image: "img/chorizo-trifasico-pequeno.jpg" },
  { id: 11, name: "Tocineta por libra (pequeña)", packagePrice: 10000, line: "carnes", category: "cortes", unitLabel: "Libra", isLarge: false, description: "Tocineta ahumada tajada en presentación de una libra.", image: "img/tocineta-ahumada.jpg" },
  { id: 12, name: "Tocineta por kilo (grande)", packagePrice: 19000, line: "carnes", category: "cortes", unitLabel: "Kilo", isLarge: true, description: "Presentación familiar de un kilogramo de tocineta ahumada.", image: "img/tocineta-ahumada.jpg" },
  { id: 13, name: "Chorizo trifásico de cerdo (grande)", packagePrice: 26000, line: "carnes", category: "chorizos", unitLabel: "Paquete", isLarge: true, description: "Mezcla especial trifásica en presentación grande.", image: "img/chorizo-trifasico-grande.jpg" },
  { id: 14, name: "Chorizo ahumado (grande)", packagePrice: 22000, line: "carnes", category: "chorizos", unitLabel: "Paquete", isLarge: true, description: "Sabor ahumado intenso en formato grande.", image: "img/chorizo-santarrosano-ahumado.jpg" },
  { id: 15, name: "Chorizo de cerdo ahumado (grande)", packagePrice: 22000, line: "carnes", category: "chorizos", unitLabel: "Paquete", isLarge: true, description: "Carne seleccionada de cerdo con toque ahumado en tamaño grande.", image: "img/chorizo-de-cerdo.jpg" },
  { id: 16, name: "Chorizo santarrosano (grande)", packagePrice: 22000, line: "carnes", category: "chorizos", unitLabel: "Paquete", isLarge: true, description: "Nuestro clásico chorizo santarrosano en versión grande.", image: "img/chorizo-santarrosano-ahumado.jpg" },
  { id: 17, name: "Chorizo de res ahumado", packagePrice: 14000, line: "carnes", category: "chorizos", unitLabel: "Paquete", isLarge: false, description: "Elaborado con carne seleccionada de res, condimentos tradicionales y un toque ahumado ideal para parrilla o sartén.", image: "img/chorizo-de-res.jpg" },

  // --- LÍNEA: BEBIDAS ANCESTRALES DEL PACÍFICO ---
  { id: 18, name: "Viche (750 ml)", packagePrice: 25000, line: "bebidas", category: "bebidas", unitLabel: "Botella 750 ml", isLarge: false, description: "Destilado artesanal de caña de azúcar elaborado por sabedoras tradicionales del Pacífico colombiano.", image: "img/viche-legendario.jpg" },
  { id: 19, name: "Arrechón (750 ml)", packagePrice: 30000, line: "bebidas", category: "bebidas", unitLabel: "Botella 750 ml", isLarge: false, description: "Bebida cremosa ancestral preparada con viche, especias dulces, canela, clavo y receta tradicional.", image: "img/arrechon.jpg" },
  { id: 20, name: "Tomaseca (750 ml)", packagePrice: 28000, line: "bebidas", category: "bebidas", unitLabel: "Botella 750 ml", isLarge: false, description: "Viche macerado con hierbas medicinales, raíces y cortezas aromáticas del litoral Pacífico.", image: "img/tomaseca-tradicional.jpg" },
  { id: 21, name: "Curao (750 ml)", packagePrice: 30000, line: "bebidas", category: "bebidas", unitLabel: "Botella 750 ml", isLarge: false, description: "Maceración reposada de viche puro con botánicos, raíces y plantas tradicionales.", image: "img/curao-artesanal.jpg" },
  { id: 22, name: "Crema de Viche (750 ml)", packagePrice: 32000, line: "bebidas", category: "bebidas", unitLabel: "Botella 750 ml", isLarge: false, description: "Suave crema artesanal a base de viche del Pacífico y coco natural con toque de canela.", image: "img/crema-viche.jpg" },
  { id: 23, name: "Arranca Gallo (750 ml)", packagePrice: 25000, line: "bebidas", category: "bebidas", unitLabel: "Botella 750 ml", isLarge: false, description: "Bebida ancestral artesanal del Pacífico elaborada con borojó, ortiga, canela, clavos y especias naturales.", image: "img/arranca-gallo.jpg" },
  { id: 24, name: "Pipilongo (750 ml)", packagePrice: 30000, line: "bebidas", category: "bebidas", unitLabel: "Botella 750 ml", isLarge: false, description: "Preparación tradicional del Pacífico con raíz de pipilongo y receta artesanal.", image: "img/pipilongo.jpg" },
  { id: 25, name: "Caigamos Juntos (750 ml)", packagePrice: 28000, line: "bebidas", category: "bebidas", unitLabel: "Botella 750 ml", isLarge: false, description: "Bebida ancestral artesanal del Pacífico elaborada con frutos nativos, cacao y receta tradicional.", image: "img/caigamos-juntos.jpg" },
  { id: 26, name: "Siete Polvo (750 ml)", packagePrice: 30000, line: "bebidas", category: "bebidas", unitLabel: "Botella 750 ml", isLarge: false, description: "Bebida ancestral artesanal del Pacífico elaborada con ingredientes naturales tradicionales y receta típica.", image: "img/siete-polvo.jpg" },
  { id: 27, name: "Paracaido (750 ml)", packagePrice: 32000, line: "bebidas", category: "bebidas", unitLabel: "Botella 750 ml", isLarge: false, description: "Bebida ancestral artesanal del Pacífico preparada con frutos nativos, especias dulces y miel.", image: "img/paracaido.jpg" },
  { id: 28, name: "Tumbacatre (750 ml)", packagePrice: 25000, line: "bebidas", category: "bebidas", unitLabel: "Botella 750 ml", isLarge: false, description: "Bebida tradicional artesanal del Pacífico colombiano preparada con frutos naturales y especias ancestrales.", image: "img/tumbacatre.jpg" },
  { id: 29, name: "Crema de Café (750 ml)", packagePrice: 30000, line: "bebidas", category: "bebidas", unitLabel: "Botella 750 ml", isLarge: false, description: "Crema artesanal elaborada con café seleccionado y viche del Pacífico colombiano.", image: "img/crema-de-cafe.jpg" },
  { id: 30, name: "Fuerzas del Pacífico (750 ml)", packagePrice: 28000, line: "bebidas", category: "bebidas", unitLabel: "Botella 750 ml", isLarge: false, description: "Bebida ancestral cremosa del Pacífico preparada con ingredientes naturales y especias tradicionales.", image: "img/fuerzas-del-pacifico.jpg" },
  { id: 31, name: "Rompe Con Todo (750 ml)", packagePrice: 30000, line: "bebidas", category: "bebidas", unitLabel: "Botella 750 ml", isLarge: false, description: "Bebida ancestral artesanal del Pacífico elaborada con raíces, especias y frutos tradicionales.", image: "img/rompe-con-todo.jpg" },
  { id: 32, name: "Crema de maní (750 ml)", packagePrice: 30000, line: "bebidas", category: "bebidas", unitLabel: "Botella 750 ml", isLarge: false, description: "Crema artesanal suave elaborada con maní tostado y receta tradicional del Pacífico.", image: "img/crema-de-mani.jpg" },
  { id: 33, name: "Saca Frío (750 ml)", packagePrice: 30000, line: "bebidas", category: "bebidas", unitLabel: "Botella 750 ml", isLarge: false, description: "Bebida ancestral macerada con hierbas medicinales aromáticas del Pacífico colombiano.", image: "img/saca-frio.jpg" }
];

// =========================================================================
// ESTADO DE LA APLICACIÓN
// =========================================================================
let currentLine = "all";
let currentFilter = "all";
let currentSearch = "";
let currentSort = "default";
let cart = JSON.parse(localStorage.getItem("ftt_cart")) || [];
let lastWhatsappUrl = "";

const gridView = document.getElementById("gridView");
const tableView = document.getElementById("tableView");
const tableBody = document.getElementById("tableBody");
const emptyState = document.getElementById("emptyState");
const searchInput = document.getElementById("searchInput");
const sortSelect = document.getElementById("sortSelect");
const btnGridView = document.getElementById("btnGridView");
const btnTableView = document.getElementById("btnTableView");

// Elementos del Carrito
const cartDrawer = document.getElementById("cartDrawer");
const cartOverlay = document.getElementById("cartOverlay");
const openCartBtn = document.getElementById("openCartBtn");
const closeCartBtn = document.getElementById("closeCartBtn");
const cartItemsContainer = document.getElementById("cartItemsContainer");
const cartCount = document.getElementById("cartCount");
const drawerCount = document.getElementById("drawerCount");
const cartTotal = document.getElementById("cartTotal");
const checkoutForm = document.getElementById("checkoutForm");
const cartFooter = document.getElementById("cartFooter");
const toastNotification = document.getElementById("toastNotification");

// Elementos del Modal de Factura
const invoiceModal = document.getElementById("invoiceModal");
const closeInvoiceBtn = document.getElementById("closeInvoiceBtn");
const printInvoiceBtn = document.getElementById("printInvoiceBtn");
const sendWhatsappInvoiceBtn = document.getElementById("sendWhatsappInvoiceBtn");

function formatCOP(value) {
  if (value === null || value === undefined) return "—";
  return "$" + value.toLocaleString("es-CO");
}

function getFallbackSVG(name) {
  const encoded = encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="600" height="450" viewBox="0 0 600 450">
      <rect width="600" height="450" fill="#e2e8f0"/>
      <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#004a99" font-family="sans-serif" font-size="22" font-weight="bold">
        ${name}
      </text>
    </svg>
  `);
  return `data:image/svg+xml;charset=UTF-8,${encoded}`;
}

function showToast(message, duration = 2200) {
  toastNotification.textContent = message;
  toastNotification.classList.remove("translate-y-20", "opacity-0");
  setTimeout(() => {
    toastNotification.classList.add("translate-y-20", "opacity-0");
  }, duration);
}

// =========================================================================
// FUNCIONES DEL CARRITO DE COMPRAS
// =========================================================================
function saveCart() {
  localStorage.setItem("ftt_cart", JSON.stringify(cart));
  renderCart();
}

function addToCart(productId) {
  const product = products.find((p) => p.id === productId);
  if (!product) return;

  const existingItem = cart.find((item) => item.id === productId);
  if (existingItem) {
    existingItem.quantity += 1;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      price: product.packagePrice,
      image: product.image,
      quantity: 1
    });
  }

  saveCart();
  showToast(`✓ "${product.name}" agregado al carrito`);
}

function updateQuantity(productId, delta) {
  const itemIndex = cart.findIndex((item) => item.id === productId);
  if (itemIndex === -1) return;

  cart[itemIndex].quantity += delta;
  if (cart[itemIndex].quantity <= 0) {
    cart.splice(itemIndex, 1);
  }
  saveCart();
}

function removeFromCart(productId) {
  cart = cart.filter((item) => item.id !== productId);
  saveCart();
}

function openCart() {
  cartOverlay.classList.remove("hidden");
  cartDrawer.classList.remove("translate-x-full");
}

function closeCart() {
  cartOverlay.classList.add("hidden");
  cartDrawer.classList.add("translate-x-full");
}

function renderCart() {
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  cartCount.textContent = totalItems;
  drawerCount.textContent = `${totalItems} ${totalItems === 1 ? "producto" : "productos"}`;
  cartTotal.textContent = formatCOP(totalAmount);

  if (cart.length === 0) {
    cartItemsContainer.innerHTML = `
      <div class="text-center py-12 px-4 bg-slate-50 rounded-2xl border border-dashed border-slate-300">
        <p class="font-bold text-slate-700 mb-1">Tu carrito está vacío</p>
        <p class="text-xs text-slate-500">Explora el catálogo y haz clic en "Agregar al carrito" en los productos que desees.</p>
      </div>
    `;
    checkoutForm.classList.add("hidden");
    cartFooter.classList.add("hidden");
    return;
  }

  checkoutForm.classList.remove("hidden");
  cartFooter.classList.remove("hidden");

  cartItemsContainer.innerHTML = cart
    .map(
      (item) => `
      <div class="flex items-center gap-3 p-3 bg-white rounded-xl border border-slate-200 shadow-2xs">
        <img
          src="${item.image}"
          alt="${item.name}"
          onerror="this.onerror=null;this.src='${getFallbackSVG(item.name)}';"
          class="w-16 h-14 rounded-lg object-contain bg-slate-50 border border-slate-100 shrink-0"
        />
        <div class="flex-1 min-w-0">
          <p class="text-sm font-bold text-slate-900 truncate">${item.name}</p>
          <p class="text-xs font-semibold text-[#004a99]">${formatCOP(item.price)} c/u</p>
          <div class="flex items-center gap-2 mt-1.5">
            <button type="button" onclick="updateQuantity(${item.id}, -1)" class="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 flex items-center justify-center">−</button>
            <span class="text-xs font-extrabold px-1">${item.quantity}</span>
            <button type="button" onclick="updateQuantity(${item.id}, 1)" class="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 flex items-center justify-center">+</button>
          </div>
        </div>
        <div class="text-right">
          <p class="text-sm font-extrabold text-slate-900">${formatCOP(item.price * item.quantity)}</p>
          <button type="button" onclick="removeFromCart(${item.id})" class="text-[11px] text-red-500 hover:underline mt-1">Eliminar</button>
        </div>
      </div>
    `
    )
    .join("");
}

// =========================================================================
// GENERACIÓN DE FACTURA DE RESERVA CONTRA ENTREGA
// =========================================================================
function generateInvoice(orderData) {
  const now = new Date();
  const invoiceNumber = "FTT-" + String(now.getTime()).slice(-6);
  const formattedDate = now.toLocaleString("es-CO", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });

  document.getElementById("invNumber").textContent = invoiceNumber;
  document.getElementById("invDate").textContent = `Fecha: ${formattedDate}`;
  document.getElementById("invClientName").textContent = orderData.name;
  document.getElementById("invClientDoc").textContent = orderData.doc ? `C.C. / NIT: ${orderData.doc}` : "Documento: No registrado";
  document.getElementById("invClientPhone").textContent = `Tel: ${orderData.phone}`;
  document.getElementById("invClientAddress").textContent = `${orderData.address} (${orderData.neighborhood})`;
  document.getElementById("invClientNotes").textContent = orderData.notes ? `Nota: ${orderData.notes}` : "Sin observaciones adicionales";
  document.getElementById("invTotal").textContent = formatCOP(orderData.total);

  document.getElementById("invItemsBody").innerHTML = orderData.items
    .map(
      (item) => `
      <tr>
        <td class="py-3 px-4 font-bold text-slate-800">${item.quantity}</td>
        <td class="py-3 px-4 font-semibold text-slate-900">${item.name}</td>
        <td class="py-3 px-4 text-right text-slate-600">${formatCOP(item.price)}</td>
        <td class="py-3 px-4 text-right font-extrabold text-slate-900">${formatCOP(item.price * item.quantity)}</td>
      </tr>
    `
    )
    .join("");

  const itemsLines = orderData.items
    .map((item) => `• ${item.quantity}x ${item.name} — ${formatCOP(item.price * item.quantity)}`)
    .join("\n");

  const whatsappText =
    `*FACTURA DE RESERVA - FUNDACIÓN TEJIENDO TALENTO*\n` +
    `*Orden N.º:* ${invoiceNumber}\n` +
    `*Fecha:* ${formattedDate}\n\n` +
    `*Cliente:* ${orderData.name}\n` +
    `*Teléfono:* ${orderData.phone}\n` +
    `*Dirección:* ${orderData.address} (${orderData.neighborhood})\n` +
    `*Modalidad:* Pago en Efectivo Contra Entrega\n\n` +
    `*Productos Reservados:*\n${itemsLines}\n\n` +
    `*TOTAL A PAGAR CONTRA ENTREGA:* ${formatCOP(orderData.total)}`;

  lastWhatsappUrl = `https://wa.me/${CONFIG_TIENDA.whatsappPedidos}?text=${encodeURIComponent(whatsappText)}`;

  invoiceModal.classList.remove("hidden");
  return invoiceNumber;
}

// =========================================================================
// RENDERIZADO DEL CATÁLOGO DE PRODUCTOS
// =========================================================================
function getFilteredProducts() {
  return products
    .filter((item) => {
      if (currentLine !== "all" && item.line !== currentLine) return false;

      const matchesSearch =
        item.name.toLowerCase().includes(currentSearch.toLowerCase()) ||
        item.description.toLowerCase().includes(currentSearch.toLowerCase());
      if (!matchesSearch) return false;

      if (currentFilter === "chorizos") return item.category === "chorizos";
      if (currentFilter === "cortes") return item.category === "cortes";
      if (currentFilter === "grande") return item.isLarge === true;
      if (currentFilter === "bebidas") return item.category === "bebidas";
      return true;
    })
    .sort((a, b) => {
      if (currentSort === "price-asc") return a.packagePrice - b.packagePrice;
      if (currentSort === "price-desc") return b.packagePrice - a.packagePrice;
      if (currentSort === "name-asc") return a.name.localeCompare(b.name, "es");
      return a.id - b.id;
    });
}

function getCategoryBadge(item) {
  if (item.category === "bebidas") {
    return `<span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">Bebida Ancestral</span>`;
  }
  if (item.category === "chorizos") {
    return `<span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-teal-50 text-[#009ca6]">Chorizos</span>`;
  }
  return `<span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-[#004a99]">Cortes y Especiales</span>`;
}

function renderCatalog() {
  const filtered = getFilteredProducts();

  if (filtered.length === 0) {
    gridView.innerHTML = "";
    tableBody.innerHTML = "";
    emptyState.classList.remove("hidden");
    return;
  }

  emptyState.classList.add("hidden");

  gridView.innerHTML = filtered
    .map(
      (item) => `
      <article class="product-card bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col justify-between">
        <div>
          <div class="product-img-wrapper relative aspect-[4/3] bg-slate-100 overflow-hidden">
            <img
              src="${item.image}"
              alt="${item.name}"
              loading="lazy"
              onerror="this.onerror=null;this.src='${getFallbackSVG(item.name)}';"
              class="w-full h-full object-contain p-1.5"
            />
            <div class="absolute top-3 left-3 flex gap-1.5">
              ${item.isLarge ? `<span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#004a99] text-white shadow">Grande</span>` : ""}
              ${item.line === "bebidas" ? `<span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-700 text-white shadow">Ancestral</span>` : ""}
            </div>
          </div>

          <div class="p-4">
            <h3 class="text-base font-bold text-slate-900 mb-1">${item.name}</h3>
            <p class="text-xs text-slate-500 leading-relaxed line-clamp-2">${item.description}</p>
          </div>
        </div>

        <div class="px-4 pb-4 pt-3 border-t border-slate-100 bg-slate-50/70 space-y-2.5">
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-semibold text-slate-500 uppercase">${item.unitLabel}</span>
            <span class="text-lg font-extrabold text-[#004a99]">
              ${formatCOP(item.packagePrice)}
            </span>
          </div>
          <button
            type="button"
            onclick="addToCart(${item.id})"
            class="w-full py-2.5 px-3 rounded-xl bg-[#004a99] hover:bg-[#003875] active:scale-[0.99] text-white font-bold text-xs sm:text-sm transition flex items-center justify-center gap-2 shadow-2xs"
          >
            <span>+ Agregar al carrito</span>
          </button>
        </div>
      </article>
    `
    )
    .join("");

  tableBody.innerHTML = filtered
    .map(
      (item) => `
      <tr class="hover:bg-slate-50 transition">
        <td class="py-3.5 px-6 font-semibold text-slate-900 flex items-center gap-3">
          <img
            src="${item.image}"
            alt="${item.name}"
            onerror="this.onerror=null;this.src='${getFallbackSVG(item.name)}';"
            class="w-12 h-10 rounded-lg object-contain bg-slate-50 border border-slate-200 shrink-0"
          />
          <div>
            <p>${item.name}</p>
            <p class="text-[11px] text-slate-400 font-normal">${item.unitLabel}</p>
          </div>
        </td>
        <td class="py-3.5 px-6 text-center">
          ${getCategoryBadge(item)}
        </td>
        <td class="py-3.5 px-6 text-right font-extrabold text-[#004a99]">
          ${formatCOP(item.packagePrice)}
        </td>
        <td class="py-3.5 px-6 text-center">
          <button
            type="button"
            onclick="addToCart(${item.id})"
            class="px-3 py-1.5 rounded-lg bg-[#004a99] hover:bg-[#003875] text-white font-bold text-xs transition"
          >
            + Agregar
          </button>
        </td>
      </tr>
    `
    )
    .join("");
}

// =========================================================================
// EVENTOS E INICIALIZACIÓN
// =========================================================================
document.addEventListener("DOMContentLoaded", () => {
  // Pestañas superiores (Todo / Carnes y Embutidos / Bebidas Ancestrales)
  document.querySelectorAll(".line-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".line-tab").forEach((t) => {
        t.classList.remove("bg-white", "text-[#004a99]", "shadow-sm", "active", "font-extrabold");
        t.classList.add("bg-white/15", "text-white", "font-bold");
      });
      tab.classList.remove("bg-white/15", "text-white", "font-bold");
      tab.classList.add("bg-white", "text-[#004a99]", "shadow-sm", "active", "font-extrabold");
      currentLine = tab.dataset.line;

      // Reiniciar subfiltro a "all" para evitar combinaciones vacías
      currentFilter = "all";
      document.querySelectorAll(".filter-btn").forEach((b) => {
        if (b.dataset.filter === "bebidas") {
          b.classList.remove("bg-amber-700", "text-white", "active");
          b.classList.add("bg-amber-50", "text-amber-900");
        } else {
          b.classList.remove("bg-[#004a99]", "text-white", "active");
          b.classList.add("bg-slate-100", "text-slate-700");
        }
      });
      const allBtn = document.querySelector('.filter-btn[data-filter="all"]');
      allBtn.classList.remove("bg-slate-100", "text-slate-700");
      allBtn.classList.add("bg-[#004a99]", "text-white", "active");

      renderCatalog();
    });
  });

  // Botones de subfiltro
  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".filter-btn").forEach((b) => {
        if (b.dataset.filter === "bebidas") {
          b.classList.remove("bg-amber-700", "text-white", "active");
          b.classList.add("bg-amber-50", "text-amber-900");
        } else {
          b.classList.remove("bg-[#004a99]", "text-white", "active");
          b.classList.add("bg-slate-100", "text-slate-700");
        }
      });

      if (btn.dataset.filter === "bebidas") {
        btn.classList.remove("bg-amber-50", "text-amber-900");
        btn.classList.add("bg-amber-700", "text-white", "active");
      } else {
        btn.classList.remove("bg-slate-100", "text-slate-700");
        btn.classList.add("bg-[#004a99]", "text-white", "active");
      }

      currentFilter = btn.dataset.filter;
      renderCatalog();
    });
  });

  searchInput.addEventListener("input", (e) => {
    currentSearch = e.target.value;
    renderCatalog();
  });

  sortSelect.addEventListener("change", (e) => {
    currentSort = e.target.value;
    renderCatalog();
  });

  btnGridView.addEventListener("click", () => {
    gridView.classList.remove("hidden");
    tableView.classList.add("hidden");
    btnGridView.classList.add("bg-white", "text-[#004a99]", "shadow-sm");
    btnGridView.classList.remove("text-slate-600");
    btnTableView.classList.remove("bg-white", "text-[#004a99]", "shadow-sm");
    btnTableView.classList.add("text-slate-600");
  });

  btnTableView.addEventListener("click", () => {
    tableView.classList.remove("hidden");
    gridView.classList.add("hidden");
    btnTableView.classList.add("bg-white", "text-[#004a99]", "shadow-sm");
    btnTableView.classList.remove("text-slate-600");
    btnGridView.classList.remove("bg-white", "text-[#004a99]", "shadow-sm");
    btnGridView.classList.add("text-slate-600");
  });

  openCartBtn.addEventListener("click", openCart);
  closeCartBtn.addEventListener("click", closeCart);
  cartOverlay.addEventListener("click", closeCart);

  checkoutForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (cart.length === 0) return;

    const orderData = {
      name: document.getElementById("customerName").value.trim(),
      doc: document.getElementById("customerDoc").value.trim(),
      phone: document.getElementById("customerPhone").value.trim(),
      neighborhood: document.getElementById("customerNeighborhood").value.trim(),
      address: document.getElementById("customerAddress").value.trim(),
      notes: document.getElementById("customerNotes").value.trim(),
      items: [...cart],
      total: cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
    };

    const invoiceNumber = generateInvoice(orderData);

    // Guardar el pedido en la base de datos (en segundo plano; la factura ya se mostró)
    if (dbEnabled) {
      saveOrderToDB({ ...orderData, invoiceNumber }).then((result) => {
        if (result !== true) showToast(`⚠ Pedido no guardado en línea: ${result}. Envíalo por WhatsApp para confirmarlo.`, 9000);
      });
    }

    cart = [];
    saveCart();
    checkoutForm.reset();
    closeCart();
  });

  closeInvoiceBtn.addEventListener("click", () => {
    invoiceModal.classList.add("hidden");
  });

  printInvoiceBtn.addEventListener("click", () => {
    window.print();
  });

  sendWhatsappInvoiceBtn.addEventListener("click", () => {
    if (lastWhatsappUrl) {
      window.open(lastWhatsappUrl, "_blank");
    }
  });

  renderCatalog();
  renderCart();
  updateLineCounts();

  // Con la base de datos activa, reemplaza el catálogo local por el de la nube
  loadProductsFromDB().then((dbProducts) => {
    if (!dbProducts) return;
    products = dbProducts;
    renderCatalog();
    updateLineCounts();
  });
});

// Actualiza los contadores de las pestañas según el catálogo real
function updateLineCounts() {
  const total = products.length;
  const carnes = products.filter((p) => p.line === "carnes").length;
  const bebidas = products.filter((p) => p.line === "bebidas").length;
  const labels = { all: `Todo el Catálogo (${total})`, carnes: `Carnes y Embutidos (${carnes})`, bebidas: `Bebidas Ancestrales (${bebidas})` };
  document.querySelectorAll(".line-tab").forEach((tab) => {
    if (labels[tab.dataset.line]) tab.textContent = labels[tab.dataset.line];
  });
}
