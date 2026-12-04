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

// Factores de precio para bebidas ancestrales según presentación (redondeados a miles de COP)
const BEVERAGE_SIZES = [
  { key: "pequena", label: "Pequeña", multiplier: 0.7 },
  { key: "mediana", label: "Mediana", multiplier: 1.0 },
  { key: "grande", label: "Grande", multiplier: 1.3 }
];

function roundToThousand(amount) {
  return Math.round(amount / 1000) * 1000;
}

function getBeverageSizeOptions(basePrice) {
  const safeBase = Number(basePrice) || 0;
  return BEVERAGE_SIZES.map((sz) => ({
    key: sz.key,
    label: sz.label,
    price: sz.multiplier === 1.0 ? safeBase : roundToThousand(safeBase * sz.multiplier)
  }));
}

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
        items: order.items.map((i) => ({
          id: i.id,
          productId: i.productId || i.id,
          size: i.size || null,
          name: i.name,
          price: i.price,
          quantity: i.quantity
        })),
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
  { id: 18, name: "Viche", packagePrice: 25000, line: "bebidas", category: "bebidas", unitLabel: "Presentaciones", isLarge: false, description: "Destilado artesanal de caña de azúcar elaborado por sabedoras tradicionales del Pacífico colombiano.", image: "img/viche-legendario.jpg" },
  { id: 19, name: "Arrechón", packagePrice: 30000, line: "bebidas", category: "bebidas", unitLabel: "Presentaciones", isLarge: false, description: "Bebida cremosa ancestral preparada con viche, especias dulces, canela, clavo y receta tradicional.", image: "img/arrechon.jpg" },
  { id: 20, name: "Tomaseca", packagePrice: 28000, line: "bebidas", category: "bebidas", unitLabel: "Presentaciones", isLarge: false, description: "Viche macerado con hierbas medicinales, raíces y cortezas aromáticas del litoral Pacífico.", image: "img/tomaseca-tradicional.jpg" },
  { id: 21, name: "Curao", packagePrice: 30000, line: "bebidas", category: "bebidas", unitLabel: "Presentaciones", isLarge: false, description: "Maceración reposada de viche puro con botánicos, raíces y plantas tradicionales.", image: "img/curao-artesanal.jpg" },
  { id: 22, name: "Crema de Viche", packagePrice: 32000, line: "bebidas", category: "bebidas", unitLabel: "Presentaciones", isLarge: false, description: "Suave crema artesanal a base de viche del Pacífico y coco natural con toque de canela.", image: "img/crema-viche.jpg" },
  { id: 23, name: "Arranca Gallo", packagePrice: 25000, line: "bebidas", category: "bebidas", unitLabel: "Presentaciones", isLarge: false, description: "Bebida ancestral artesanal del Pacífico elaborada con borojó, ortiga, canela, clavos y especias naturales.", image: "img/arranca-gallo.jpg" },
  { id: 24, name: "Pipilongo", packagePrice: 30000, line: "bebidas", category: "bebidas", unitLabel: "Presentaciones", isLarge: false, description: "Preparación tradicional del Pacífico con raíz de pipilongo y receta artesanal.", image: "img/pipilongo.jpg" },
  { id: 25, name: "Caigamos Juntos", packagePrice: 28000, line: "bebidas", category: "bebidas", unitLabel: "Presentaciones", isLarge: false, description: "Bebida ancestral artesanal del Pacífico elaborada con frutos nativos, cacao y receta tradicional.", image: "img/caigamos-juntos.jpg" },
  { id: 26, name: "Siete Polvo", packagePrice: 30000, line: "bebidas", category: "bebidas", unitLabel: "Presentaciones", isLarge: false, description: "Bebida ancestral artesanal del Pacífico elaborada con ingredientes naturales tradicionales y receta típica.", image: "img/siete-polvo.jpg" },
  { id: 27, name: "Paracaido", packagePrice: 32000, line: "bebidas", category: "bebidas", unitLabel: "Presentaciones", isLarge: false, description: "Bebida ancestral artesanal del Pacífico preparada con frutos nativos, especias dulces y miel.", image: "img/paracaido.jpg" },
  { id: 28, name: "Tumbacatre", packagePrice: 25000, line: "bebidas", category: "bebidas", unitLabel: "Presentaciones", isLarge: false, description: "Bebida tradicional artesanal del Pacífico colombiano preparada con frutos naturales y especias ancestrales.", image: "img/tumbacatre.jpg" },
  { id: 29, name: "Crema de Café", packagePrice: 30000, line: "bebidas", category: "bebidas", unitLabel: "Presentaciones", isLarge: false, description: "Crema artesanal elaborada con café seleccionado y viche del Pacífico colombiano.", image: "img/crema-de-cafe.jpg" },
  { id: 30, name: "Fuerzas del Pacífico", packagePrice: 28000, line: "bebidas", category: "bebidas", unitLabel: "Presentaciones", isLarge: false, description: "Bebida ancestral cremosa del Pacífico preparada con ingredientes naturales y especias tradicionales.", image: "img/fuerzas-del-pacifico.jpg" },
  { id: 31, name: "Rompe Con Todo", packagePrice: 30000, line: "bebidas", category: "bebidas", unitLabel: "Presentaciones", isLarge: false, description: "Bebida ancestral artesanal del Pacífico elaborada con raíces, especias y frutos tradicionales.", image: "img/rompe-con-todo.jpg" },
  { id: 32, name: "Crema de maní", packagePrice: 30000, line: "bebidas", category: "bebidas", unitLabel: "Presentaciones", isLarge: false, description: "Crema artesanal suave elaborada con maní tostado y receta tradicional del Pacífico.", image: "img/crema-de-mani.jpg" },
  { id: 33, name: "Saca Frío", packagePrice: 30000, line: "bebidas", category: "bebidas", unitLabel: "Presentaciones", isLarge: false, description: "Bebida ancestral macerada con hierbas medicinales aromáticas del Pacífico colombiano.", image: "img/saca-frio.jpg" }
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
let pendingBeverageProduct = null;
let selectedBeverageOption = null;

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
  return "\$" + value.toLocaleString("es-CO");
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
// SELECTOR DE TAMAÑO PARA BEBIDAS ANCESTRALES (PEQUEÑA, MEDIANA, GRANDE)
// =========================================================================
function ensureSizeModal() {
  let modal = document.getElementById("beverageSizeModal");
  if (modal) return modal;

  modal = document.createElement("div");
  modal.id = "beverageSizeModal";
  modal.className = "fixed inset-0 z-50 hidden flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4";
  modal.innerHTML = `
    <div class="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden">
      <div class="px-5 py-4 bg-amber-800 text-white flex items-center justify-between">
        <div>
          <p class="text-[11px] uppercase tracking-wider font-bold text-amber-200">Bebida Ancestral</p>
          <h3 id="sizeModalTitle" class="text-base font-extrabold">Elige el tamaño</h3>
        </div>
        <button id="closeSizeModalBtn" type="button" class="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 font-bold flex items-center justify-center">✕</button>
      </div>

      <div class="p-5 space-y-4">
        <div class="flex items-center gap-3.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
          <img id="sizeModalImg" src="" alt="" class="w-16 h-14 rounded-lg object-contain bg-white border border-slate-100 shrink-0" />
          <div class="min-w-0">
            <p id="sizeModalDesc" class="text-xs text-slate-600 line-clamp-2"></p>
            <p id="sizeModalSelectedPrice" class="text-sm font-extrabold text-[#004a99] mt-1"></p>
          </div>
        </div>

        <div id="sizeOptionsContainer" class="grid grid-cols-3 gap-2.5"></div>

        <div class="pt-2 flex items-center justify-between gap-3 border-t border-slate-100">
          <div>
            <span class="block text-[11px] text-slate-500">Precio seleccionado</span>
            <span id="sizeModalConfirmPrice" class="text-xl font-extrabold text-[#004a99]"></span>
          </div>
          <button id="confirmBeverageSizeBtn" type="button" class="px-5 py-2.5 rounded-xl bg-[#004a99] hover:bg-[#003875] text-white font-bold text-sm transition shadow-xs">
            Agregar al carrito
          </button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  document.getElementById("closeSizeModalBtn").addEventListener("click", closeBeverageSizeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeBeverageSizeModal();
  });
  document.getElementById("confirmBeverageSizeBtn").addEventListener("click", () => {
    if (!pendingBeverageProduct || !selectedBeverageOption) return;
    addItemToCart({
      cartKey: `${pendingBeverageProduct.id}-${selectedBeverageOption.key}`,
      productId: pendingBeverageProduct.id,
      size: selectedBeverageOption.label,
      name: `${pendingBeverageProduct.name} (${selectedBeverageOption.label})`,
      price: selectedBeverageOption.price,
      image: pendingBeverageProduct.image
    });
    closeBeverageSizeModal();
  });

  return modal;
}

function selectBeverageOption(optionKey) {
  if (!pendingBeverageProduct) return;
  const options = getBeverageSizeOptions(pendingBeverageProduct.packagePrice);
  const chosen = options.find((o) => o.key === optionKey);
  if (!chosen) return;

  selectedBeverageOption = chosen;
  document.getElementById("sizeModalSelectedPrice").textContent = `Tamaño ${chosen.label}: ${formatCOP(chosen.price)}`;
  document.getElementById("sizeModalConfirmPrice").textContent = formatCOP(chosen.price);

  document.querySelectorAll(".beverage-size-btn").forEach((btn) => {
    const isSelected = btn.dataset.sizeKey === optionKey;
    btn.className = isSelected
      ? "beverage-size-btn p-3 rounded-xl border-2 border-[#004a99] bg-blue-50 text-center transition cursor-pointer"
      : "beverage-size-btn p-3 rounded-xl border border-slate-200 bg-white hover:border-amber-600 text-center transition cursor-pointer";
  });
}

function openBeverageSizeModal(product) {
  const modal = ensureSizeModal();
  pendingBeverageProduct = product;

  const options = getBeverageSizeOptions(product.packagePrice);
  const defaultOption = options.find((o) => o.key === "mediana") || options[0];
  selectedBeverageOption = defaultOption;

  document.getElementById("sizeModalTitle").textContent = product.name;
  document.getElementById("sizeModalDesc").textContent = product.description;

  const imgEl = document.getElementById("sizeModalImg");
  imgEl.src = product.image;
  imgEl.alt = product.name;
  imgEl.onerror = () => {
    imgEl.onerror = null;
    imgEl.src = getFallbackSVG(product.name);
  };

  document.getElementById("sizeOptionsContainer").innerHTML = options
    .map(
      (opt) => `
      <button type="button" data-size-key="${opt.key}" onclick="selectBeverageOption('${opt.key}')" class="beverage-size-btn p-3 rounded-xl border border-slate-200 bg-white text-center transition cursor-pointer">
        <span class="block text-xs font-extrabold text-slate-800">${opt.label}</span>
        <span class="block text-sm font-extrabold text-[#004a99] mt-1">${formatCOP(opt.price)}</span>
      </button>
    `
    )
    .join("");

  selectBeverageOption(defaultOption.key);
  modal.classList.remove("hidden");
}

function closeBeverageSizeModal() {
  const modal = document.getElementById("beverageSizeModal");
  if (modal) modal.classList.add("hidden");
  pendingBeverageProduct = null;
  selectedBeverageOption = null;
}

// =========================================================================
// FUNCIONES DEL CARRITO DE COMPRAS
// =========================================================================
function saveCart() {
  localStorage.setItem("ftt_cart", JSON.stringify(cart));
  renderCart();
}

function addItemToCart({ cartKey, productId, size = null, name, price, image }) {
  const key
