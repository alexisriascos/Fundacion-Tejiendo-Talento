
// =========================================================================
// CONFIGURACIÓN DE LA TIENDA - FUNDACIÓN TEJIENDO TALENTO
// =========================================================================
const CONFIG_TIENDA = {
  whatsappPedidos: "573207071397",
  supabaseUrl: "https://rlovkornsapgjxaaqtir.supabase.co",
  supabaseAnonKey: "sb_publishable_j7iOEuJmGtiKVugWtMTAIw_mMrhjzrf"
};

// =========================================================================
// TAMAÑOS Y PRECIOS DE BEBIDAS
// =========================================================================
const BEVERAGE_SIZES = [
  { key: "pequena", label: "Pequeña" },
  { key: "mediana", label: "Mediana" },
  { key: "grande", label: "Grande" }
];

function getBeverageSizeOptions(product) {
  if (!product || !product.prices) return [];

  return BEVERAGE_SIZES
    .filter((size) => product.prices[size.key] !== undefined)
    .map((size) => ({
      key: size.key,
      label: size.label,
      price: Number(product.prices[size.key])
    }));
}

// =========================================================================
// CONEXIÓN A SUPABASE
// =========================================================================
const dbEnabled = Boolean(
  CONFIG_TIENDA.supabaseUrl && CONFIG_TIENDA.supabaseAnonKey
);

function dbFetch(path, options = {}) {
  const key = CONFIG_TIENDA.supabaseAnonKey;
  const auth = key.startsWith("sb_")
    ? {}
    : { Authorization: `Bearer ${key}` };

  return fetch(
    `${CONFIG_TIENDA.supabaseUrl.replace(/\/$/, "")}/rest/v1/${path}`,
    {
      ...options,
      headers: {
        apikey: key,
        ...auth,
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    }
  );
}

async function loadProductsFromDB() {
  if (!dbEnabled) return null;

  try {
    const res = await dbFetch(
      "products?select=*&active=eq.true&order=id.asc"
    );

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const rows = await res.json();

    if (!Array.isArray(rows) || rows.length === 0) return null;

    return rows.map((r) => {
      // Busca el producto local para conservar sus precios por tamaño.
      const localProduct = products.find(
        (p) => Number(p.id) === Number(r.id)
      );

      return {
        id: r.id,
        name: r.name,
        packagePrice: r.package_price,
        prices: localProduct?.prices || r.prices || null,
        line: r.line,
        category: r.category,
        unitLabel: r.unit_label || localProduct?.unitLabel || "",
        isLarge: r.is_large,
        description: r.description || localProduct?.description || "",
        image: r.image || localProduct?.image || ""
      };
    });
  } catch (err) {
    console.warn(
      "No se pudo leer el catálogo de la nube, se usa el catálogo local:",
      err
    );
    return null;
  }
}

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

      console.error(
        "No se pudo guardar el pedido en la nube:",
        res.status,
        detail
      );

      if (res.status === 404) {
        return "la tabla 'orders' no existe: ejecuta supabase/schema.sql";
      }

      if (res.status === 401) {
        return "la clave de Supabase no es válida";
      }

      if (res.status === 403 || /row-level security/i.test(detail)) {
        return "permiso denegado: revisa las políticas de Supabase";
      }

      return `error ${res.status} de Supabase`;
    }

    return true;
  } catch (err) {
    console.error("No se pudo guardar el pedido en la nube:", err);
    return "no hay conexión con Supabase";
  }
}

// =========================================================================
// CATÁLOGO DE PRODUCTOS
// =========================================================================
let products = [
  // CARNES Y EMBUTIDOS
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

  // BEBIDAS ANCESTRALES DEL PACÍFICO
  { id: 18, name: "Viche", prices: { pequena: 15000, mediana: 25000, grande: 40000 }, line: "bebidas", category: "bebidas", unitLabel: "Pequeña · Mediana · Grande", isLarge: false, description: "Destilado artesanal de caña de azúcar elaborado por sabedoras tradicionales del Pacífico colombiano.", image: "img/viche-legendario.jpg" },
  { id: 19, name: "Arrechón", prices: { pequena: 20000, mediana: 35000, grande: 70000 }, line: "bebidas", category: "bebidas", unitLabel: "Pequeña · Mediana · Grande", isLarge: false, description: "Bebida cremosa ancestral preparada con viche, especias dulces, canela, clavo y receta tradicional.", image: "img/arrechon.jpg" },
  { id: 20, name: "Tomaseca", prices: { pequena: 20000, mediana: 35000, grande: 70000 }, line: "bebidas", category: "bebidas", unitLabel: "Pequeña · Mediana · Grande", isLarge: false, description: "Viche macerado con hierbas medicinales, raíces y cortezas aromáticas del litoral Pacífico.", image: "img/tomaseca-tradicional.jpg" },
  { id: 21, name: "Curao", prices: { pequena: 20000, mediana: 35000, grande: 70000 }, line: "bebidas", category: "bebidas", unitLabel: "Pequeña · Mediana · Grande", isLarge: false, description: "Maceración reposada de viche puro con botánicos, raíces y plantas tradicionales.", image: "img/curao-artesanal.jpg" },
  { id: 22, name: "Crema de Viche", prices: { pequena: 20000, mediana: 35000, grande: 70000 }, line: "bebidas", category: "bebidas", unitLabel: "Pequeña · Mediana · Grande", isLarge: false, description: "Suave crema artesanal a base de viche del Pacífico y coco natural con toque de canela.", image: "img/crema-de-viche.jpeg" },
  { id: 23, name: "Arranca Gallo", prices: { pequena: 20000, mediana: 35000, grande: 70000 }, line: "bebidas", category: "bebidas", unitLabel: "Pequeña · Mediana · Grande", isLarge: false, description: "Bebida ancestral artesanal del Pacífico elaborada con borojó, ortiga, canela, clavos y especias naturales.", image: "img/arranca-gallo.jpg" },
  { id: 24, name: "Pipilongo", prices: { mediana: 40000, grande: 80000 }, line: "bebidas", category: "bebidas", unitLabel: "Mediana · Grande", isLarge: false, description: "Preparación tradicional del Pacífico con raíz de pipilongo y receta artesanal.", image: "img/pipilongo.jpg" },
  { id: 25, name: "Caigamos Juntos", prices: { pequena: 20000, mediana: 35000, grande: 70000 }, line: "bebidas", category: "bebidas", unitLabel: "Pequeña · Mediana · Grande", isLarge: false, description: "Bebida ancestral artesanal del Pacífico elaborada con frutos nativos, cacao y receta tradicional.", image: "img/caigamos-juntos.jpg" },
  { id: 26, name: "Siete Polvo", prices: { pequena: 20000, mediana: 35000, grande: 70000 }, line: "bebidas", category: "bebidas", unitLabel: "Pequeña · Mediana · Grande", isLarge: false, description: "Bebida ancestral artesanal del Pacífico elaborada con ingredientes naturales tradicionales y receta típica.", image: "img/siete-polvo.jpg" },
  { id: 27, name: "Paracaido", prices: { pequena: 20000, mediana: 35000, grande: 70000 }, line: "bebidas", category: "bebidas", unitLabel: "Pequeña · Mediana · Grande", isLarge: false, description: "Bebida ancestral artesanal del Pacífico preparada con frutos nativos, especias dulces y miel.", image: "img/paracaido.jpg" },
  { id: 28, name: "Tumbacatre", prices: { pequena: 20000, mediana: 35000, grande: 70000 }, line: "bebidas", category: "bebidas", unitLabel: "Pequeña · Mediana · Grande", isLarge: false, description: "Bebida tradicional artesanal del Pacífico colombiano preparada con frutos naturales y especias ancestrales.", image: "img/tumbacatre.jpg" },
  { id: 29, name: "Crema de Café", prices: { pequena: 20000, mediana: 35000, grande: 70000 }, line: "bebidas", category: "bebidas", unitLabel: "Pequeña · Mediana · Grande", isLarge: false, description: "Crema artesanal elaborada con café seleccionado y viche del Pacífico colombiano.", image: "img/crema-de-cafe.jpg" },
  { id: 30, name: "Fuerzas del Pacífico", prices: { pequena: 20000, mediana: 35000, grande: 70000 }, line: "bebidas", category: "bebidas", unitLabel: "Pequeña · Mediana · Grande", isLarge: false, description: "Bebida ancestral cremosa del Pacífico preparada con ingredientes naturales y especias tradicionales.", image: "img/fuerzas-del-pacifico.jpg" },
  { id: 31, name: "Rompe Con Todo", prices: { pequena: 20000, mediana: 35000, grande: 70000 }, line: "bebidas", category: "bebidas", unitLabel: "Pequeña · Mediana · Grande", isLarge: false, description: "Bebida ancestral artesanal del Pacífico elaborada con raíces, especias y frutos tradicionales.", image: "img/rompe-con-todo.jpg" },
  { id: 32, name: "Crema de maní", prices: { pequena: 20000, mediana: 35000, grande: 70000 }, line: "bebidas", category: "bebidas", unitLabel: "Pequeña · Mediana · Grande", isLarge: false, description: "Crema artesanal suave elaborada con maní tostado y receta tradicional del Pacífico.", image: "img/crema-de-mani.jpg" },
  { id: 33, name: "Saca Frío", prices: { mediana: 40000, grande: 80000 }, line: "bebidas", category: "bebidas", unitLabel: "Mediana · Grande", isLarge: false, description: "Bebida ancestral macerada con hierbas medicinales aromáticas del Pacífico colombiano.", image: "img/saca-frio.jpg" }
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
let activeBeverageModal = null;
let selectedSizeByProduct = {};

const gridView = document.getElementById("gridView");
const tableView = document.getElementById("tableView");
const tableBody = document.getElementById("tableBody");
const emptyState = document.getElementById("emptyState");
const searchInput = document.getElementById("searchInput");
const sortSelect = document.getElementById("sortSelect");
const btnGridView = document.getElementById("btnGridView");
const btnTableView = document.getElementById("btnTableView");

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

const invoiceModal = document.getElementById("invoiceModal");
const closeInvoiceBtn = document.getElementById("closeInvoiceBtn");
const printInvoiceBtn = document.getElementById("printInvoiceBtn");
const sendWhatsappInvoiceBtn = document.getElementById("sendWhatsappInvoiceBtn");

// =========================================================================
// FUNCIONES GENERALES
// =========================================================================
function isBeverageItem(item) {
  return (
    String(item.line || "").toLowerCase() === "bebidas" ||
    String(item.category || "").toLowerCase() === "bebidas"
  );
}

function formatCOP(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "—";
  }

  return "$" + Number(value).toLocaleString("es-CO");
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
  if (!toastNotification) return;

  toastNotification.textContent = message;
  toastNotification.classList.remove("translate-y-20", "opacity-0");

  setTimeout(() => {
    toastNotification.classList.add("translate-y-20", "opacity-0");
  }, duration);
}

// =========================================================================
// MODAL PARA SELECCIONAR TAMAÑO DE BEBIDAS
// =========================================================================
function ensureBeverageModal() {
  let modal = document.getElementById("beverageSizeModal");
  if (modal) return modal;

  modal = document.createElement("div");
  modal.id = "beverageSizeModal";
  modal.style.cssText =
    "position:fixed;inset:0;z-index:9999;display:none;align-items:center;justify-content:center;background:rgba(15,23,42,0.65);padding:16px;";

  modal.innerHTML = `
    <div style="background:#fff;border-radius:18px;max-width:440px;width:100%;overflow:hidden;box-shadow:0 20px 40px rgba(0,0,0,0.25);border:1px solid #e2e8f0;">
      <div style="background:#92400e;color:#fff;padding:14px 18px;display:flex;align-items:center;justify-content:space-between;">
        <div>
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#fde68a;">Bebida Ancestral</div>
          <div id="bevModalName" style="font-size:16px;font-weight:800;">Producto</div>
        </div>
        <button id="bevModalClose" type="button" style="background:rgba(255,255,255,0.2);color:#fff;border:none;border-radius:8px;width:30px;height:30px;font-weight:700;cursor:pointer;">✕</button>
      </div>

      <div style="padding:18px;">
        <p style="font-size:13px;color:#475569;margin:0 0 12px;">Elige el tamaño que prefieres para ver su precio:</p>

        <div id="bevSizeChoices" style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:16px;"></div>

        <div style="display:flex;align-items:center;justify-content:space-between;padding-top:12px;border-top:1px solid #f1f5f9;">
          <div>
            <div style="font-size:11px;color:#64748b;">Precio de la opción elegida</div>
            <div id="bevSelectedPrice" style="font-size:20px;font-weight:800;color:#004a99;">$0</div>
          </div>

          <button id="bevConfirmAdd" type="button" style="background:#004a99;color:#fff;border:none;border-radius:12px;padding:10px 16px;font-size:13px;font-weight:700;cursor:pointer;">
            Agregar al carrito
          </button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  document.getElementById("bevModalClose").addEventListener(
    "click",
    closeBeverageModal
  );

  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeBeverageModal();
  });

  document.getElementById("bevConfirmAdd").addEventListener("click", () => {
    if (!activeBeverageModal) return;

    const product = activeBeverageModal.product;
    const option = activeBeverageModal.selectedOption;

    if (!product || !option) return;

    addItemToCart({
      cartKey: `${product.id}-${option.key}`,
      productId: product.id,
      size: option.label,
      name: `${product.name} (${option.label})`,
      price: option.price,
      image: product.image
    });

    closeBeverageModal();
  });

  return modal;
}

function chooseBeverageSize(sizeKey) {
  if (!activeBeverageModal) return;

  const options = getBeverageSizeOptions(activeBeverageModal.product);
  const chosen = options.find((o) => o.key === sizeKey);

  if (!chosen) return;

  activeBeverageModal.selectedOption = chosen;

  document.getElementById("bevSelectedPrice").textContent =
    formatCOP(chosen.price);

  options.forEach((opt) => {
    const btn = document.getElementById(`bevOptBtn_${opt.key}`);
    if (!btn) return;

    const active = opt.key === sizeKey;

    btn.style.border = active
      ? "2px solid #004a99"
      : "1px solid #cbd5e1";

    btn.style.background = active
      ? "#eff6ff"
      : "#ffffff";
  });
}

function openBeverageModal(product) {
  const modal = ensureBeverageModal();
  const options = getBeverageSizeOptions(product);

  if (options.length === 0) {
    showToast("Este producto no tiene precios configurados.");
    return;
  }

  const initialOption =
    options.find((o) => o.key === "mediana") || options[0];

  activeBeverageModal = {
    product,
    selectedOption: initialOption
  };

  document.getElementById("bevModalName").textContent = product.name;

  const choices = document.getElementById("bevSizeChoices");

  choices.style.gridTemplateColumns =
    `repeat(${options.length}, minmax(0, 1fr))`;

  choices.innerHTML = options
    .map(
      (opt) => `
      <button
        id="bevOptBtn_${opt.key}"
        type="button"
        onclick="chooseBeverageSize('${opt.key}')"
        style="padding:10px 8px;border-radius:12px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;text-align:center;"
      >
        <div style="font-size:12px;font-weight:800;color:#0f172a;">
          ${opt.label}
        </div>
        <div style="font-size:14px;font-weight:800;color:#004a99;margin-top:4px;">
          ${formatCOP(opt.price)}
        </div>
      </button>
    `
    )
    .join("");

  chooseBeverageSize(initialOption.key);
  modal.style.display = "flex";
}

function closeBeverageModal() {
  const modal = document.getElementById("beverageSizeModal");

  if (modal) modal.style.display = "none";

  activeBeverageModal = null;
}

// =========================================================================
// FUNCIONES DEL CARRITO
// =========================================================================
function saveCart() {
  localStorage.setItem("ftt_cart", JSON.stringify(cart));
  renderCart();
}

function addItemToCart({
  cartKey,
  productId,
  size = null,
  name,
  price,
  image
}) {
  const key = cartKey || String(productId);

  const existingItem = cart.find(
    (item) => (item.cartKey || String(item.id)) === key
  );

  if (existingItem) {
    existingItem.quantity += 1;
  } else {
    cart.push({
      id: key,
      cartKey: key,
      productId,
      size,
      name,
      price,
      image,
      quantity: 1
    });
  }

  saveCart();
  showToast(`✓ "${name}" agregado al carrito`);
}

function addToCart(productId) {
  const product = products.find(
    (p) => Number(p.id) === Number(productId)
  );

  if (!product) return;

  if (isBeverageItem(product)) {
    openBeverageModal(product);
    return;
  }

  addItemToCart({
    cartKey: String(product.id),
    productId: product.id,
    size: null,
    name: product.name,
    price: product.packagePrice,
    image: product.image
  });
}

function updateQuantity(cartKey, delta) {
  const key = String(cartKey);

  const itemIndex = cart.findIndex(
    (item) => (item.cartKey || String(item.id)) === key
  );

  if (itemIndex === -1) return;

  cart[itemIndex].quantity += delta;

  if (cart[itemIndex].quantity <= 0) {
    cart.splice(itemIndex, 1);
  }

  saveCart();
}

function removeFromCart(cartKey) {
  const key = String(cartKey);

  cart = cart.filter(
    (item) => (item.cartKey || String(item.id)) !== key
  );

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
  const totalItems = cart.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  const totalAmount = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  cartCount.textContent = totalItems;
  drawerCount.textContent =
    `${totalItems} ${totalItems === 1 ? "producto" : "productos"}`;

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
    .map((item) => {
      const safeKey = String(item.cartKey || item.id).replace(/'/g, "\\'");

      return `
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
              <button type="button" onclick="updateQuantity('${safeKey}', -1)" class="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 flex items-center justify-center">−</button>
              <span class="text-xs font-extrabold px-1">${item.quantity}</span>
              <button type="button" onclick="updateQuantity('${safeKey}', 1)" class="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 flex items-center justify-center">+</button>
            </div>
          </div>

          <div class="text-right">
            <p class="text-sm font-extrabold text-slate-900">${formatCOP(item.price * item.quantity)}</p>
            <button type="button" onclick="removeFromCart('${safeKey}')" class="text-[11px] text-red-500 hover:underline mt-1">Eliminar</button>
          </div>
        </div>
      `;
    })
    .join("");
}

// =========================================================================
// GENERACIÓN DE FACTURA
// =========================================================================
function generateInvoice(orderData) {
  const now = new Date();

  const invoiceNumber =
    "FTT-" + String(now.getTime()).slice(-6);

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

  document.getElementById("invClientDoc").textContent =
    orderData.doc
      ? `C.C. / NIT: ${orderData.doc}`
      : "Documento: No registrado";

  document.getElementById("invClientPhone").textContent =
    `Tel: ${orderData.phone}`;

  document.getElementById("invClientAddress").textContent =
    `${orderData.address} (${orderData.neighborhood})`;

  document.getElementById("invClientNotes").textContent =
    orderData.notes
      ? `Nota: ${orderData.notes}`
      : "Sin observaciones adicionales";

  document.getElementById("invTotal").textContent =
    formatCOP(orderData.total);

  document.getElementById("invItemsBody").innerHTML =
    orderData.items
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
    .map(
      (item) =>
        `• ${item.quantity}x ${item.name} — ${formatCOP(item.price * item.quantity)}`
    )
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

  lastWhatsappUrl =
    `https://wa.me/${CONFIG_TIENDA.whatsappPedidos}?text=${encodeURIComponent(whatsappText)}`;

  invoiceModal.classList.remove("hidden");

  return invoiceNumber;
}

// =========================================================================
// FILTRADO Y ORDENAMIENTO DEL CATÁLOGO
// =========================================================================
function getFilteredProducts() {
  return products
    .filter((item) => {
      if (
        currentLine !== "all" &&
        String(item.line || "").toLowerCase() !== currentLine
      ) {
        return false;
      }

      const matchesSearch =
        item.name.toLowerCase().includes(currentSearch.toLowerCase()) ||
        (item.description || "")
          .toLowerCase()
          .includes(currentSearch.toLowerCase());

      if (!matchesSearch) return false;

      if (currentFilter === "chorizos") {
        return item.category === "chorizos";
      }

      if (currentFilter === "cortes") {
        return item.category === "cortes";
      }

      if (currentFilter === "grande") {
        return item.isLarge === true;
      }

      if (currentFilter === "bebidas") {
        return isBeverageItem(item);
      }

      return true;
    })
    .sort((a, b) => {
      const getComparablePrice = (item) => {
        if (isBeverageItem(item)) {
          const options = getBeverageSizeOptions(item);

          if (options.length === 0) return 0;

          return Math.min(...options.map((o) => o.price));
        }

        return Number(item.packagePrice) || 0;
      };

      if (currentSort === "price-asc") {
        return getComparablePrice(a) - getComparablePrice(b);
      }

      if (currentSort === "price-desc") {
        return getComparablePrice(b) - getComparablePrice(a);
      }

      if (currentSort === "name-asc") {
        return a.name.localeCompare(b.name, "es");
      }

      return Number(a.id) - Number(b.id);
    });
}

function getCategoryBadge(item) {
  if (isBeverageItem(item)) {
    return `<span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">Bebida Ancestral</span>`;
  }

  if (item.category === "chorizos") {
    return `<span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-teal-50 text-[#009ca6]">Chorizos</span>`;
  }

  return `<span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-[#004a99]">Cortes y Especiales</span>`;
}

// =========================================================================
// MOSTRAR CATÁLOGO
// =========================================================================
function renderCatalog() {
  const filtered = getFilteredProducts();

  if (filtered.length === 0) {
    gridView.innerHTML = "";
    tableBody.innerHTML = "";
    emptyState.classList.remove("hidden");
    return;
  }

  emptyState.classList.add("hidden");

  // VISTA DE TARJETAS
  gridView.innerHTML = filtered
    .map((item) => {
      const beverage = isBeverageItem(item);

      const sizeOptions = beverage
        ? getBeverageSizeOptions(item)
        : [];

      const currentSizeKey =
        selectedSizeByProduct[item.id] || "mediana";

      const currentSizeOpt =
        sizeOptions.find((o) => o.key === currentSizeKey) ||
        sizeOptions.find((o) => o.key === "mediana") ||
        sizeOptions[0];

      const shownPrice =
        beverage && currentSizeOpt
          ? currentSizeOpt.price
          : item.packagePrice;

      return `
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
                ${beverage ? `<span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-700 text-white shadow">Ancestral</span>` : ""}
              </div>
            </div>

            <div class="p-4">
              <h3 class="text-base font-bold text-slate-900 mb-1">${item.name}</h3>
              <p class="text-xs text-slate-500 leading-relaxed line-clamp-2">${item.description || ""}</p>
            </div>
          </div>

          <div class="px-4 pb-4 pt-3 border-t border-slate-100 bg-slate-50/70 space-y-2.5">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-semibold text-slate-500 uppercase">
                ${beverage && currentSizeOpt ? currentSizeOpt.label : item.unitLabel}
              </span>

              <span class="text-lg font-extrabold text-[#004a99]">
                ${formatCOP(shownPrice)}
              </span>
            </div>

            <button
              type="button"
              onclick="addToCart(${item.id})"
              class="w-full py-2.5 px-3 rounded-xl bg-[#004a99] hover:bg-[#003875] active:scale-[0.99] text-white font-bold text-xs sm:text-sm transition flex items-center justify-center gap-2 shadow-2xs"
            >
              <span>${beverage ? "+ Elegir tamaño" : "+ Agregar al carrito"}</span>
            </button>
          </div>
        </article>
      `;
    })
    .join("");

  // VISTA DE TABLA
  tableBody.innerHTML = filtered
    .map((item) => {
      const beverage = isBeverageItem(item);

      const sizeOptions = beverage
        ? getBeverageSizeOptions(item)
        : [];

      const availableSizes = sizeOptions
        .map((o) => o.label)
        .join(" / ");

      const displayedPrice = beverage
        ? sizeOptions
            .map((o) => `${o.label}: ${formatCOP(o.price)}`)
            .join(" | ")
        : formatCOP(item.packagePrice);

      return `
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
              <p class="text-[11px] text-slate-400 font-normal">
                ${beverage ? availableSizes : item.unitLabel}
              </p>
            </div>
          </td>

          <td class="py-3.5 px-6 text-center">
            ${getCategoryBadge(item)}
          </td>

          <td class="py-3.5 px-6 text-right font-extrabold text-[#004a99]">
            ${displayedPrice}
          </td>

          <td class="py-3.5 px-6 text-center">
            <button
              type="button"
              onclick="addToCart(${item.id})"
              class="px-3 py-1.5 rounded-lg bg-[#004a99] hover:bg-[#003875] text-white font-bold text-xs transition"
            >
              ${beverage ? "Elegir tamaño" : "+ Agregar"}
            </button>
          </td>
        </tr>
      `;
    })
    .join("");
}

// =========================================================================
// EVENTOS E INICIALIZACIÓN
// =========================================================================
document.addEventListener("DOMContentLoaded", () => {
  // PESTAÑAS PRINCIPALES
  document.querySelectorAll(".line-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".line-tab").forEach((t) => {
        t.classList.remove(
          "bg-white",
          "text-[#004a99]",
          "shadow-sm",
          "active",
          "font-extrabold"
        );

        t.classList.add(
          "bg-white/15",
          "text-white",
          "font-bold"
        );
      });

      tab.classList.remove(
        "bg-white/15",
        "text-white",
        "font-bold"
      );

      tab.classList.add(
        "bg-white",
        "text-[#004a99]",
        "shadow-sm",
        "active",
        "font-extrabold"
      );

      currentLine = tab.dataset.line;
      currentFilter = "all";

      document.querySelectorAll(".filter-btn").forEach((b) => {
        if (b.dataset.filter === "bebidas") {
          b.classList.remove(
            "bg-amber-700",
            "text-white",
            "active"
          );

          b.classList.add(
            "bg-amber-50",
            "text-amber-900"
          );
        } else {
          b.classList.remove(
            "bg-[#004a99]",
            "text-white",
            "active"
          );

          b.classList.add(
            "bg-slate-100",
            "text-slate-700"
          );
        }
      });

      const allBtn = document.querySelector(
        '.filter-btn[data-filter="all"]'
      );

      if (allBtn) {
        allBtn.classList.remove(
          "bg-slate-100",
          "text-slate-700"
        );

        allBtn.classList.add(
          "bg-[#004a99]",
          "text-white",
          "active"
        );
      }

      renderCatalog();
    });
  });

  // SUBFILTROS
  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".filter-btn").forEach((b) => {
        if (b.dataset.filter === "bebidas") {
          b.classList.remove(
            "bg-amber-700",
            "text-white",
            "active"
          );

          b.classList.add(
            "bg-amber-50",
            "text-amber-900"
          );
        } else {
          b.classList.remove(
            "bg-[#004a99]",
            "text-white",
            "active"
          );

          b.classList.add(
            "bg-slate-100",
            "text-slate-700"
          );
        }
      });

      if (btn.dataset.filter === "bebidas") {
        btn.classList.remove(
          "bg-amber-50",
          "text-amber-900"
        );

        btn.classList.add(
          "bg-amber-700",
          "text-white",
          "active"
        );
      } else {
        btn.classList.remove(
          "bg-slate-100",
          "text-slate-700"
        );

        btn.classList.add(
          "bg-[#004a99]",
          "text-white",
          "active"
        );
      }

      currentFilter = btn.dataset.filter;
      renderCatalog();
    });
  });

  // BÚSQUEDA
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      currentSearch = e.target.value;
      renderCatalog();
    });
  }

  // ORDENAMIENTO
  if (sortSelect) {
    sortSelect.addEventListener("change", (e) => {
      currentSort = e.target.value;
      renderCatalog();
    });
  }

  // CAMBIO ENTRE VISTA DE TARJETAS Y TABLA
  if (btnGridView && btnTableView) {
    btnGridView.addEventListener("click", () => {
      gridView.classList.remove("hidden");
      tableView.classList.add("hidden");

      btnGridView.classList.add(
        "bg-white",
        "text-[#004a99]",
        "shadow-sm"
      );

      btnGridView.classList.remove("text-slate-600");

      btnTableView.classList.remove(
        "bg-white",
        "text-[#004a99]",
        "shadow-sm"
      );

      btnTableView.classList.add("text-slate-600");
    });

    btnTableView.addEventListener("click", () => {
      tableView.classList.remove("hidden");
      gridView.classList.add("hidden");

      btnTableView.classList.add(
        "bg-white",
        "text-[#004a99]",
        "shadow-sm"
      );

      btnTableView.classList.remove("text-slate-600");

      btnGridView.classList.remove(
        "bg-white",
        "text-[#004a99]",
        "shadow-sm"
      );

      btnGridView.classList.add("text-slate-600");
    });
  }

  // CARRITO
  if (openCartBtn) {
    openCartBtn.addEventListener("click", openCart);
  }

  if (closeCartBtn) {
    closeCartBtn.addEventListener("click", closeCart);
  }

  if (cartOverlay) {
    cartOverlay.addEventListener("click", closeCart);
  }

  // FINALIZAR PEDIDO
  if (checkoutForm) {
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
        total: cart.reduce(
          (sum, item) => sum + item.price * item.quantity,
          0
        )
      };

      const invoiceNumber = generateInvoice(orderData);

      if (dbEnabled) {
        saveOrderToDB({
          ...orderData,
          invoiceNumber
        }).then((result) => {
          if (result !== true) {
            showToast(
              `⚠ Pedido no guardado en línea: ${result}. Envíalo por WhatsApp para confirmarlo.`,
              9000
            );
          }
        });
      }

      cart = [];
      saveCart();
      checkoutForm.reset();
      closeCart();
    });
  }

  // FACTURA
  if (closeInvoiceBtn && invoiceModal) {
    closeInvoiceBtn.addEventListener("click", () => {
      invoiceModal.classList.add("hidden");
    });
  }

  if (printInvoiceBtn) {
    printInvoiceBtn.addEventListener("click", () => {
      window.print();
    });
  }

  if (sendWhatsappInvoiceBtn) {
    sendWhatsappInvoiceBtn.addEventListener("click", () => {
      if (lastWhatsappUrl) {
        window.open(lastWhatsappUrl, "_blank");
      }
    });
  }

  // CARGA INICIAL
  renderCatalog();
  renderCart();
  updateLineCounts();

  // ACTUALIZAR CATÁLOGO DESDE SUPABASE
  loadProductsFromDB().then((dbProducts) => {
    if (!dbProducts) return;

    products = dbProducts;

    renderCatalog();
    updateLineCounts();
  });
});

// =========================================================================
// CONTADORES DE PRODUCTOS
// =========================================================================
function updateLineCounts() {
  const total = products.length;

  const carnes = products.filter(
    (p) => String(p.line || "").toLowerCase() === "carnes"
  ).length;

  const bebidas = products.filter(
    (p) => isBeverageItem(p)
  ).length;

  const labels = {
    all: `Todo el Catálogo (${total})`,
    carnes: `Carnes y Embutidos (${carnes})`,
    bebidas: `Bebidas Ancestrales (${bebidas})`
  };

  document.querySelectorAll(".line-tab").forEach((tab) => {
    if (labels[tab.dataset.line]) {
      tab.textContent = labels[tab.dataset.line];
    }
  });
}

// =========================================================================
// SEGUIMIENTO DE PEDIDOS
// =========================================================================
const TRACKING_STEPS = [
  {
    key: "pendiente",
    label: "Recibido",
    desc: "Pedido registrado y pendiente de confirmación."
  },
  {
    key: "preparando",
    label: "En preparación",
    desc: "Estamos alistando tus productos."
  },
  {
    key: "en_camino",
    label: "En camino",
    desc: "El pedido va en ruta hacia tu dirección."
  },
  {
    key: "entregado",
    label: "Entregado",
    desc: "Pedido entregado satisfactoriamente."
  }
];

function ensureTrackOrderModal() {
  let modal = document.getElementById("trackOrderModal");
  if (modal) return modal;

  modal = document.createElement("div");
  modal.id = "trackOrderModal";

  modal.style.cssText =
    "position:fixed;inset:0;z-index:9999;display:none;align-items:center;justify-content:center;background:rgba(15,23,42,0.65);padding:16px;";

  modal.innerHTML = `
    <div style="background:#fff;border-radius:18px;max-width:480px;width:100%;overflow:hidden;box-shadow:0 20px 40px rgba(0,0,0,0.25);border:1px solid #e2e8f0;">
      <div style="background:#004a99;color:#fff;padding:14px 18px;display:flex;align-items:center;justify-content:space-between;">
        <div>
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#bfdbfe;">Fundación Tejiendo Talento</div>
          <div style="font-size:16px;font-weight:800;">Seguimiento de pedido</div>
        </div>

        <button id="trackModalClose" type="button" style="background:rgba(255,255,255,0.2);color:#fff;border:none;border-radius:8px;width:30px;height:30px;font-weight:700;cursor:pointer;">✕</button>
      </div>

      <form id="trackOrderForm" style="padding:18px;display:grid;gap:10px;">
        <div style="display:grid;grid-template-columns:1.4fr 1fr;gap:10px;">
          <div>
            <label style="display:block;font-size:12px;font-weight:700;color:#334155;margin-bottom:4px;">Número de orden</label>
            <input id="trackInvoiceInput" type="text" required placeholder="Ej. FTT-123456" style="width:100%;padding:9px 11px;border:1px solid #cbd5e1;border-radius:10px;font-size:13px;text-transform:uppercase;" />
          </div>

          <div>
            <label style="display:block;font-size:12px;font-weight:700;color:#334155;margin-bottom:4px;">Últimos 4 dígitos cel.</label>
            <input id="trackPhoneInput" type="text" maxlength="4" placeholder="Ej. 1397" style="width:100%;padding:9px 11px;border:1px solid #cbd5e1;border-radius:10px;font-size:13px;" />
          </div>
        </div>

        <button id="trackSubmitBtn" type="submit" style="background:#004a99;color:#fff;border:none;border-radius:12px;padding:10px 14px;font-size:13px;font-weight:700;cursor:pointer;">
          Consultar estado
        </button>

        <div id="trackResultBox" style="margin-top:6px;"></div>
      </form>
    </div>
  `;

  document.body.appendChild(modal);

  document.getElementById("trackModalClose").addEventListener(
    "click",
    closeTrackOrderModal
  );

  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeTrackOrderModal();
  });

  document.getElementById("trackOrderForm").addEventListener(
    "submit",
    async (e) => {
      e.preventDefault();

      const invoiceVal =
        document.getElementById("trackInvoiceInput").value.trim();

      const phoneLast4Val =
        document.getElementById("trackPhoneInput").value.trim();

      if (!invoiceVal) return;

      await lookupOrderStatus(invoiceVal, phoneLast4Val);
    }
  );

  return modal;
}

function openTrackOrderModal(prefillInvoice = "") {
  const modal = ensureTrackOrderModal();

  const input = document.getElementById("trackInvoiceInput");

  if (prefillInvoice && input) {
    input.value = prefillInvoice;
  }

  modal.style.display = "flex";

  if (prefillInvoice) {
    lookupOrderStatus(prefillInvoice, "");
  }
}

function closeTrackOrderModal() {
  const modal = document.getElementById("trackOrderModal");

  if (modal) {
    modal.style.display = "none";
  }
}

function renderTrackingTimeline(orderRow) {
  const currentKey = String(
    orderRow.status || "pendiente"
  ).toLowerCase();

  const foundIndex = TRACKING_STEPS.findIndex(
    (s) => s.key === currentKey
  );

  const currentIndex = Math.max(0, foundIndex);
  const currentStep = TRACKING_STEPS[currentIndex];

  const stepsHtml = TRACKING_STEPS
    .map((step, idx) => {
      const done = idx <= currentIndex;
      const isCurrent = idx === currentIndex;

      return `
        <div style="display:flex;align-items:flex-start;gap:10px;padding:8px 10px;border-radius:10px;background:${isCurrent ? "#eff6ff" : "#f8fafc"};border:1px solid ${isCurrent ? "#93c5fd" : "#e2e8f0"};">
          <span style="width:20px;height:20px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;color:#fff;background:${done ? "#004a99" : "#cbd5e1"};flex-shrink:0;margin-top:1px;">
            ${done ? "✓" : idx + 1}
          </span>

          <div>
            <div style="font-size:12px;font-weight:800;color:#0f172a;">${step.label}</div>
            <div style="font-size:11px;color:#475569;">${step.desc}</div>
          </div>
        </div>
      `;
    })
    .join("");

  const parsedItems = Array.isArray(orderRow.items)
    ? orderRow.items
    : [];

  const itemsListHtml = parsedItems
    .map(
      (it) =>
        `<li style="font-size:12px;color:#334155;">${it.quantity || 1}x ${it.name}</li>`
    )
    .join("");

  return `
    <div style="border:1px solid #e2e8f0;border-radius:14px;padding:14px;background:#fff;display:grid;gap:10px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <div>
          <div style="font-size:12px;color:#64748b;">Orden <strong>${orderRow.invoice_number}</strong></div>
          <div style="font-size:14px;font-weight:800;color:#004a99;">Estado actual: ${currentStep.label}</div>
        </div>

        <div style="text-align:right;">
          <div style="font-size:11px;color:#64748b;">Total</div>
          <div style="font-size:14px;font-weight:800;color:#0f172a;">
            ${formatCOP(orderRow.total)}
          </div>
        </div>
      </div>

      <div style="display:grid;gap:6px;">
        ${stepsHtml}
      </div>

      ${
        itemsListHtml
          ? `
            <div style="padding-top:8px;border-top:1px solid #f1f5f9;">
              <div style="font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Productos del pedido:</div>
              <ul style="margin:0;padding-left:18px;display:grid;gap:2px;">
                ${itemsListHtml}
              </ul>
            </div>
          `
          : ""
      }
    </div>
  `;
}

async function lookupOrderStatus(invoiceNumber, phoneLast4) {
  const resultBox = document.getElementById("trackResultBox");
  const submitBtn = document.getElementById("trackSubmitBtn");

  if (!resultBox || !submitBtn) return;

  submitBtn.disabled = true;
  submitBtn.textContent = "Consultando...";

  resultBox.innerHTML = `
    <p style="font-size:12px;color:#64748b;margin:0;">
      Buscando orden en el sistema...
    </p>
  `;

  try {
    if (!dbEnabled) {
      resultBox.innerHTML = `
        <p style="font-size:12px;color:#b45309;background:#fffbeb;padding:10px;border-radius:10px;margin:0;">
          La base de datos en línea no está activa. Escríbenos por WhatsApp con tu número de orden para consultar su estado.
        </p>
      `;

      return;
    }

    const res = await dbFetch("rpc/get_order_tracking", {
      method: "POST",
      body: JSON.stringify({
        p_invoice_number: invoiceNumber,
        p_phone_last4: phoneLast4 || null
      })
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const rows = await res.json();

    if (!Array.isArray(rows) || rows.length === 0) {
      resultBox.innerHTML = `
        <p style="font-size:12px;color:#b91c1c;background:#fef2f2;padding:10px;border-radius:10px;margin:0;">
          No encontramos una orden con ese número (o los últimos 4 dígitos del teléfono no coinciden). Verifica el código o consúltalo por WhatsApp.
        </p>
      `;

      return;
    }

    resultBox.innerHTML = renderTrackingTimeline(rows[0]);
  } catch (err) {
    console.error("Error consultando seguimiento:", err);

    resultBox.innerHTML = `
      <p style="font-size:12px;color:#b91c1c;background:#fef2f2;padding:10px;border-radius:10px;margin:0;">
        No se pudo consultar el estado en este momento. Intenta de nuevo o escríbenos por WhatsApp.
      </p>
    `;
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Consultar estado";
  }
}
