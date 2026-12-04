// =========================================================================
// PANEL DE ADMINISTRADOR - FUNDACIÓN TEJIENDO TALENTO
// Usa los mismos datos de Supabase que la tienda (deben coincidir con js/app.js)
// =========================================================================
const ADMIN_CONFIG = {
  supabaseUrl: "https://rlovkornsapgjxaaqtir.supabase.co",
  supabaseKey: "sb_publishable_j7iOEuJmGtiKVugWtMTAIw_mMrhjzrf"
};

const SESSION_KEY = "ftt_admin_session";
const STATUSES = {
  pendiente:  { label: "Pendiente",  badge: "bg-amber-100 text-amber-800 border-amber-200" },
  confirmado: { label: "Confirmado", badge: "bg-blue-100 text-blue-800 border-blue-200" },
  entregado:  { label: "Entregado",  badge: "bg-emerald-100 text-emerald-800 border-emerald-200" },
  cancelado:  { label: "Cancelado",  badge: "bg-slate-200 text-slate-600 border-slate-300" }
};

let session = null;
let orders = [];
let statusFilter = "todos";
let searchText = "";
let refreshTimer = null;
let knownIds = null;      // pedidos ya vistos (para detectar los nuevos)
const newIds = new Set(); // pedidos nuevos que llegaron mientras el panel estaba abierto
const BASE_TITLE = "Administrador | Fundación Tejiendo Talento";

const $ = (id) => document.getElementById(id);

// ---------- Utilidades ----------
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function formatCOP(v) { return "$" + Number(v || 0).toLocaleString("es-CO"); }
function formatDate(iso) {
  return new Date(iso).toLocaleString("es-CO", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
}
function showToast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.remove("translate-y-20", "opacity-0");
  setTimeout(() => t.classList.add("translate-y-20", "opacity-0"), 2600);
}
function whatsappLink(phone) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 10) digits = "57" + digits; // celular colombiano sin indicativo
  return digits ? `https://wa.me/${digits}` : "";
}

// ---------- Autenticación (Supabase Auth) ----------
async function authRequest(path, body) {
  const res = await fetch(`${ADMIN_CONFIG.supabaseUrl}/auth/v1/${path}`, {
    method: "POST",
    headers: { apikey: ADMIN_CONFIG.supabaseKey, "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error_description || data.msg || data.message || "No se pudo iniciar sesión");
  return data;
}

function storeSession(data, email) {
  session = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + (data.expires_in || 3600) * 1000,
    email: email || (data.user && data.user.email) || (session && session.email) || ""
  };
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (e) {}
}

function clearSession() {
  session = null;
  try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
}

async function refreshSession() {
  if (!session || !session.refresh_token) throw new Error("Sesión vencida");
  const data = await authRequest("token?grant_type=refresh_token", { refresh_token: session.refresh_token });
  storeSession(data);
}

// ---------- API de datos ----------
async function api(path, options = {}, retry = true) {
  if (!session) throw new Error("Sin sesión");
  if (Date.now() > session.expires_at - 30000) {
    try { await refreshSession(); } catch (e) { logout("Tu sesión venció. Entra de nuevo."); throw e; }
  }
  const res = await fetch(`${ADMIN_CONFIG.supabaseUrl}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: ADMIN_CONFIG.supabaseKey,
      Authorization: `Bearer ${session.access_token}`,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
  if (res.status === 401 && retry) {
    try { await refreshSession(); } catch (e) { logout("Tu sesión venció. Entra de nuevo."); throw e; }
    return api(path, options, false);
  }
  if (!res.ok) throw new Error(`Error ${res.status}: ${await res.text()}`);
  return res.json();
}

// ---------- Pedidos ----------
async function loadOrders(silent = false) {
  try {
    const fresh = await api("orders?select=*&order=created_at.desc&limit=1000");
    if (knownIds) {
      const added = fresh.filter((o) => !knownIds.has(o.id));
      if (added.length) {
        added.forEach((o) => newIds.add(o.id));
        showToast(`🔔 Nuevo pedido de ${added[0].customer_name}${added.length > 1 ? ` (+${added.length - 1} más)` : ""}`);
        if (document.hidden) document.title = `🔔 (${newIds.size}) Nuevo pedido | Administrador`;
      }
    }
    knownIds = new Set(fresh.map((o) => o.id));
    orders = fresh;
    $("loadInfo").textContent = `Última actualización: ${new Date().toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })}`;
    render();
  } catch (err) {
    if (!silent) showToast("No se pudieron cargar los pedidos");
    $("loadInfo").textContent = "Error al cargar pedidos: " + err.message;
  }
}

async function changeStatus(id, status) {
  try {
    const rows = await api(`orders?id=eq.${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ status })
    });
    if (!Array.isArray(rows) || rows.length === 0) throw new Error("Sin permiso para cambiar el pedido");
    const order = orders.find((o) => String(o.id) === String(id));
    if (order) order.status = status;
    showToast(`Pedido marcado como ${STATUSES[status].label.toLowerCase()}`);
  } catch (err) {
    showToast("No se pudo cambiar el estado");
    console.error(err);
  }
  render();
}

function getVisibleOrders() {
  const q = searchText.trim().toLowerCase();
  return orders.filter((o) => {
    if (statusFilter !== "todos" && o.status !== statusFilter) return false;
    if (!q) return true;
    return [o.customer_name, o.phone, o.neighborhood, o.address, o.invoice_number, o.customer_doc]
      .some((f) => String(f || "").toLowerCase().includes(q));
  });
}

function renderSummary() {
  const pending = orders.filter((o) => o.status === "pendiente");
  $("sumPending").textContent = pending.length;
  $("sumPendingAmount").textContent = formatCOP(pending.reduce((s, o) => s + Number(o.total || 0), 0));
  $("sumDelivered").textContent = orders.filter((o) => o.status === "entregado").length;
  $("sumTotal").textContent = orders.length;
}

function renderFilters() {
  const options = [["todos", "Todos"], ...Object.entries(STATUSES).map(([k, v]) => [k, v.label])];
  $("statusFilters").innerHTML = options
    .map(([key, label]) => {
      const count = key === "todos" ? orders.length : orders.filter((o) => o.status === key).length;
      const active = statusFilter === key;
      return `<button type="button" data-status="${key}" class="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${active ? "bg-[#004a99] text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}">${label} (${count})</button>`;
    })
    .join("");
}

function renderOrders() {
  const visible = getVisibleOrders();
  $("emptyOrders").classList.toggle("hidden", visible.length > 0);

  $("ordersList").innerHTML = visible
    .map((o) => {
      const st = STATUSES[o.status] || STATUSES.pendiente;
      const items = Array.isArray(o.items) ? o.items : [];
      const wa = whatsappLink(o.phone);
      const isNew = newIds.has(o.id);
      return `
      <article class="bg-white rounded-2xl border ${isNew ? "border-[#00a651] ring-2 ring-[#00a651]/40" : "border-slate-200"} shadow-sm overflow-hidden">
        <div class="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-3">
            ${isNew ? `<span class="px-2 py-0.5 rounded-full bg-[#00a651] text-white text-[11px] font-extrabold">NUEVO</span>` : ""}
            <span class="font-extrabold text-[#004a99]">${esc(o.invoice_number)}</span>
            <span class="text-xs text-slate-500">${esc(formatDate(o.created_at))}</span>
          </div>
          <span class="px-2.5 py-1 rounded-full text-xs font-bold border ${st.badge}">${st.label}</span>
        </div>

        <div class="p-5 grid grid-cols-1 md:grid-cols-3 gap-5 text-sm">
          <div>
            <p class="text-[11px] font-bold text-slate-500 uppercase mb-1">Cliente</p>
            <p class="font-extrabold text-slate-900">${esc(o.customer_name)}</p>
            <p class="text-slate-600">${o.customer_doc ? "C.C. / NIT: " + esc(o.customer_doc) : "Documento: no registrado"}</p>
            <p class="text-slate-600">Tel: ${esc(o.phone)}</p>
            ${wa ? `<a href="${esc(wa)}" target="_blank" rel="noopener" class="inline-block mt-2 px-3 py-1.5 rounded-lg bg-[#00a651] hover:bg-[#008c44] text-white text-xs font-bold transition">Escribir por WhatsApp</a>` : ""}
          </div>
          <div>
            <p class="text-[11px] font-bold text-slate-500 uppercase mb-1">Entrega</p>
            <p class="font-semibold text-slate-800">${esc(o.address)}</p>
            <p class="text-slate-600">${esc(o.neighborhood)}</p>
            <p class="text-slate-500 text-xs mt-1">${o.notes ? "Nota: " + esc(o.notes) : "Sin observaciones"}</p>
          </div>
          <div>
            <p class="text-[11px] font-bold text-slate-500 uppercase mb-1">Productos</p>
            <ul class="space-y-0.5 text-slate-700">
              ${items.map((i) => `<li>${esc(i.quantity)}× ${esc(i.name)} <span class="text-slate-400">— ${formatCOP(Number(i.price) * Number(i.quantity))}</span></li>`).join("")}
            </ul>
          </div>
        </div>

        <div class="px-5 py-3 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <p class="text-sm text-slate-600">Total a cobrar contra entrega: <span class="text-lg font-extrabold text-[#004a99]">${formatCOP(o.total)}</span></p>
          <label class="flex items-center gap-2 text-xs font-semibold text-slate-600">
            Estado:
            <select data-order-id="${esc(o.id)}" class="status-select px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#009ca6]">
              ${Object.entries(STATUSES).map(([k, v]) => `<option value="${k}" ${o.status === k ? "selected" : ""}>${v.label}</option>`).join("")}
            </select>
          </label>
        </div>
      </article>`;
    })
    .join("");
}

function render() {
  renderSummary();
  renderFilters();
  renderOrders();
}

// ---------- Exportar a Excel (CSV) ----------
function csvCell(v) {
  let s = String(v ?? "");
  if (/^[=+\-@]/.test(s) && isNaN(Number(s))) s = "'" + s; // evita que Excel ejecute fórmulas escritas por clientes
  return `"${s.replace(/"/g, '""')}"`;
}

function exportCSV() {
  const rows = getVisibleOrders();
  if (rows.length === 0) return showToast("No hay pedidos para exportar");
  const header = ["Factura", "Fecha", "Estado", "Cliente", "Documento", "Teléfono", "Barrio/Ciudad", "Dirección", "Observaciones", "Productos", "Total"];
  const lines = rows.map((o) => [
    o.invoice_number, formatDate(o.created_at), (STATUSES[o.status] || {}).label || o.status,
    o.customer_name, o.customer_doc, o.phone, o.neighborhood, o.address, o.notes,
    (Array.isArray(o.items) ? o.items : []).map((i) => `${i.quantity}x ${i.name}`).join("; "),
    o.total
  ].map(csvCell).join(";"));
  const csv = "﻿" + [header.map(csvCell).join(";"), ...lines].join("\r\n"); // BOM + ";" para que Excel en español lo abra bien
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `pedidos-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------- Vistas ----------
function showDashboard() {
  $("loginView").classList.add("hidden");
  $("dashView").classList.remove("hidden");
  $("sessionBox").classList.remove("hidden");
  $("adminEmail").textContent = session.email || "";
  loadOrders();
  clearInterval(refreshTimer);
  refreshTimer = setInterval(() => loadOrders(true), 15000);
}

function logout(message) {
  clearInterval(refreshTimer);
  clearSession();
  orders = [];
  knownIds = null;
  newIds.clear();
  document.title = BASE_TITLE;
  $("dashView").classList.add("hidden");
  $("sessionBox").classList.add("hidden");
  $("loginView").classList.remove("hidden");
  $("loginPassword").value = "";
  if (message) { $("loginError").textContent = message; $("loginError").classList.remove("hidden"); }
}

// ---------- Eventos ----------
document.addEventListener("DOMContentLoaded", () => {
  $("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("loginBtn");
    const email = $("loginEmail").value.trim();
    $("loginError").classList.add("hidden");
    btn.disabled = true;
    btn.textContent = "Entrando...";
    try {
      const data = await authRequest("token?grant_type=password", { email, password: $("loginPassword").value });
      storeSession(data, email);
      showDashboard();
    } catch (err) {
      const msg = /invalid login/i.test(err.message) ? "Correo o contraseña incorrectos." : err.message;
      $("loginError").textContent = msg;
      $("loginError").classList.remove("hidden");
    } finally {
      btn.disabled = false;
      btn.textContent = "Entrar";
    }
  });

  $("logoutBtn").addEventListener("click", () => logout());
  $("refreshBtn").addEventListener("click", () => { newIds.clear(); loadOrders(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) document.title = BASE_TITLE; });
  $("csvBtn").addEventListener("click", exportCSV);
  $("searchBox").addEventListener("input", (e) => { searchText = e.target.value; renderOrders(); });

  $("statusFilters").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-status]");
    if (!btn) return;
    statusFilter = btn.dataset.status;
    render();
  });

  $("ordersList").addEventListener("change", (e) => {
    const sel = e.target.closest(".status-select");
    if (sel) changeStatus(sel.dataset.orderId, sel.value);
  });

  // Recuperar la sesión si la pestaña ya estaba abierta
  try {
    const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY));
    if (saved && saved.refresh_token) { session = saved; showDashboard(); }
  } catch (e) {}
});
