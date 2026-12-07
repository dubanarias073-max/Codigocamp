// Panel de administrador de CódigoCamp (solo ADMIN_EMAIL con la clave ADMIN_CLAVE).
// Navegación por #secciones: resumen, alertas, usuarios, usuario/<id>,
// tienda, disenar[/<clave>], medallas, bd.
import { api, getUser } from "./auth.js";
import { vistaPrevia, prepararVistas, probarDiseno, registrarDisenos } from "./cosmeticos.js";
import { editarImagen, elegirYEditar } from "./editor-imagen.js";
import { ANIM_MEDALLA, FORMAS_MEDALLA, METALES_MEDALLA, medallaSVG } from "./medalla-especial.js";
import { disenoMedalla, estilosMedallas, svgMedalla } from "./medallas.js";
import { ACCESORIOS_LISTA, CARAS_CODI, ESTILO_MESES } from "./insignia.js";
import { codiSVG } from "./codi.js";

const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fecha = (iso) => (iso ? new Date(iso).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" }) : "—");
const num = (n) => Number(n || 0).toLocaleString("es-CO");
const vista = $("vista");
const RAREZAS = { comun: "Común", raro: "Raro", epico: "Épico", legendario: "Legendario" };
const TIPOS_COS = { fondo: "Fondos", tema: "Temas", marco: "Marcos", cursor: "Punteros", efecto: "Efectos", dedo: "Rastros", teclado: "Teclados", codi: "Codi" };
const TIPO_UNO = { fondo: "Fondo", tema: "Tema", marco: "Marco", cursor: "Puntero", efecto: "Efecto", dedo: "Rastro", teclado: "Teclado", codi: "Accesorio de mascota", potenciador: "Potenciador", cofre: "Cofre" };

const SECCIONES = [
  { g: "General" }, { id: "resumen", t: "Resumen", i: "📊", tab: 1 }, { id: "alertas", t: "Alertas", i: "🚨", tab: 1, badge: 1 },
  { g: "Comunidad" }, { id: "usuarios", t: "Usuarios", i: "👥", tab: 1 }, { id: "reportes", t: "Personas reportadas", corto: "Reportes", i: "🚩", badgeUsr: 1 }, { id: "comunidad", t: "Proyectos publicados", i: "🌎", badgeCom: 1 },
  { g: "Ingresos" }, { id: "premium", t: "Premium y pagos", corto: "Premium", i: "👑", badgePago: 1 },
  { g: "Tienda" }, { id: "tienda", t: "Artículos de la tienda", corto: "Tienda", i: "🛒", tab: 1 }, { id: "disenar", t: "Diseñar cosmético", i: "🎨" }, { id: "medallas", t: "Medallas", i: "🏅" }, { id: "ofertas", t: "Ofertas de la tienda", corto: "Ofertas", i: "🔥" }, { id: "eventos", t: "Eventos dobles", corto: "Eventos", i: "⚡" }, { id: "album", t: "Álbum de cartas", corto: "Álbum", i: "🃏" },
  { g: "Contenido" }, { id: "retos", t: "Estadísticas de retos", corto: "Retos", i: "📈" }, { id: "entrevistas", t: "Entrevistas simuladas", corto: "Entrevistas", i: "🎤" }, { id: "minijuegos", t: "Minijuegos y mascotas", corto: "Minijuegos", i: "🎮" }, { id: "ciudad", t: "Ciudad del Código", corto: "Ciudad", i: "🏙️" },
  { g: "Sistema" }, { id: "almacen", t: "Almacén de archivos", corto: "Almacén", i: "📁" }, { id: "lenguajes", t: "Lenguajes del servidor", corto: "Lenguajes", i: "⚙️" }, { id: "antivirus", t: "Antivirus", i: "🛡️" }, { id: "papelera", t: "Papelera de virus", corto: "Papelera", i: "🗑️" }, { id: "bd", t: "Base de datos", i: "🗄️" },
];
const PADRE = { usuario: "usuarios", disenar: "tienda" };

// =============================================================================== utilidades de interfaz ====
function toast(msg, error = false) {
  const t = $("toast");
  t.textContent = msg; t.hidden = false; t.classList.toggle("err", error);
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 3400);
}
const fallo = (e) => toast(e?.message || String(e), true);
const gravedad = (g, txt) => `<span class="g g-${esc(g)}">${esc(txt || g)}</span>`;
const impacto = (n) => `<span class="a-impacto" title="Impacto de los últimos 30 días"><i style="--p:${Math.min(100, n)}%"></i>${n}</span>`;
const rareza = (r) => `<span class="a-chip r-${esc(r)}">${esc(RAREZAS[r] || r)}</span>`;
// Codi en el panel: lleva corbatín (es el jefe 😎) y acompaña la carga, los vacíos y la portada
const codiJefe = (animo = "feliz", tam = 64) => codiSVG(animo, { tam, accesorio: "codi_corbatin", titulo: "Codi, tu asistente del panel" });
const cargando = () => { vista.innerHTML = `<div class="a-codi-carga">${codiJefe("pensando", 72)}<span>Buscando la información…</span></div><div class="a-cargando"><i></i><i></i><i></i></div>`; };
const vacio = (emoji, texto) => `<div class="a-vacio"><div class="a-vacio-codi">${codiJefe("pensando", 70)}<b>${emoji}</b></div>${texto}</div>`;
const vacioCodi = (texto, animo = "feliz", boton = "＋ Crear") => `<div class="a-vacio">${codiJefe(animo, 96)}<p>${texto}</p><button class="a-btn pri" type="button" data-codi-accion>${boton}</button></div>`;
const CONSEJOS = [
  "En <b>Diseñar cosmético</b> prueba las plantillas legendarias: un clic y luego ajustas a tu gusto.",
  "Los fondos aceptan <b>GIFs animados</b> y hasta 8 stickers encima. ¡Y lluvia de emojis! 🌧️",
  "Puedo llevar accesorios que diseñes tú: sube una imagen o GIF en <b>Accesorio de mascota</b>. 🎩",
  "Cada parte del puntero se diseña aparte: el normal, el de los enlaces y el del texto. 🖱️",
  "Las medallas pueden tener forma de escudo, corona o engranaje, con cinta, letrero y brillo. 🏅",
  "En <b>Antivirus</b> puedes probar en vivo que el escudo de CódigoCamp detecta las amenazas. 🛡️",
  "Con la «vitrina» un artículo se inclina en 3D, brilla y suelta destellos en la tienda. ✨",
  "Los artículos «Con premios» pueden regalar una medalla especial al comprarlos. 🎁",
];
const interruptor = (name, texto, on = true) => `<label class="a-interruptor"><input type="checkbox" name="${name}" ${on ? "checked" : ""}> ${texto}</label>`;
const campo = (etq, control, extra = "") => `<label class="a-campo ${extra}">${etq}${control}</label>`;
const opciones = (lista, actual) => lista.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(actual ?? "") ? "selected" : ""}>${esc(t)}</option>`).join("");

function cabecera(titulo, sub = "", acciones = "", atras = null) {
  $("titulo").textContent = titulo;
  $("subtitulo").textContent = sub;
  $("acciones").innerHTML = `${acciones} <button class="a-btn sm ghost a-buscar-btn" type="button" data-buscar title="Buscar (Ctrl+K)">🔍 <span class="txt">Buscar</span> <kbd>Ctrl K</kbd></button>`;
  $("atras").hidden = !atras;
  $("atras").dataset.ir = atras || "";
  document.title = `${titulo} · Panel de CódigoCamp`;
}

/** Ventana (en el celular sube desde abajo). Devuelve el contenedor para leer el formulario y escuchar botones. */
function hoja({ titulo, cuerpo, pie = "", ancha = false }) {
  const dlg = $("hoja");
  dlg.classList.toggle("ancha", ancha);
  $("hojaCaja").innerHTML = `<div class="a-hoja-cab"><h2>${esc(titulo)}</h2><button type="button" class="a-icono" data-cerrar aria-label="Cerrar">✕</button></div>
    <div class="a-hoja-cuerpo">${cuerpo}</div>${pie ? `<div class="a-hoja-pie">${pie}</div>` : ""}`;
  if (!dlg.open) dlg.showModal();
  $("hojaCaja").querySelector("input,select,textarea")?.focus({ preventScroll: true });
  return $("hojaCaja");
}
const cerrarHoja = () => { if ($("hoja").open) $("hoja").close(); };
$("hoja").addEventListener("click", (e) => { if (e.target === $("hoja") || e.target.closest("[data-cerrar]")) cerrarHoja(); });

function confirmar(texto, { ok = "Sí, continuar", peligro = false, detalle = "" } = {}) {
  return new Promise((listo) => {
    const caja = hoja({ titulo: "¿Seguro?", cuerpo: `<p style="margin:0 0 6px;font-size:15px">${texto}</p>${detalle ? `<p class="a-sub">${detalle}</p>` : ""}`,
      pie: `<button class="a-btn ghost" data-cerrar type="button">Cancelar</button><button class="a-btn ${peligro ? "peligro" : "pri"}" id="hojaOk" type="button">${esc(ok)}</button>` });
    let resp = false;
    caja.querySelector("#hojaOk").addEventListener("click", () => { resp = true; cerrarHoja(); });
    $("hoja").addEventListener("close", () => listo(resp), { once: true });
  });
}

/** Formulario dentro de una hoja: al pulsar el botón principal llama enviar(valores) y cierra si sale bien. */
function hojaForm({ titulo, cuerpo, boton = "Guardar", ancha = false, peligro = false, enviar, alAbrir }) {
  const caja = hoja({ titulo, ancha, cuerpo: `<form id="hojaForm" class="a-form" novalidate>${cuerpo}<p class="a-err" id="hojaErr"></p></form>`,
    pie: `<button class="a-btn ghost" data-cerrar type="button">Cancelar</button><button class="a-btn ${peligro ? "peligro" : "pri"}" type="submit" form="hojaForm">${esc(boton)}</button>` });
  const form = caja.querySelector("#hojaForm");
  alAbrir?.(form);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = caja.querySelector("[type=submit]");
    btn.disabled = true;
    try { await enviar(valores(form), form); cerrarHoja(); } catch (x) { caja.querySelector("#hojaErr").textContent = x.message; } finally { btn.disabled = false; }
  });
  return form;
}
function valores(form) {
  const o = {};
  for (const el of form.querySelectorAll("[name]")) {
    if (el.type === "checkbox") o[el.name] = el.checked;
    else if (el.type === "radio") { if (el.checked) o[el.name] = el.value; }
    else o[el.name] = el.value;
  }
  return o;
}
const lineas = (t) => String(t || "").split("\n").map((x) => x.trim()).filter(Boolean);

// =============================================================================== acceso y navegación ====
let usuarioAdmin = null;
async function arrancar() {
  const u = await getUser();
  usuarioAdmin = u;
  if (!u || !u.admin) { location.replace("/pages/login.html"); return; }
  let estado;
  try { estado = await api("/api/admin/estado"); } catch { location.replace("/pages/login.html"); return; }
  if (!estado.activo) {
    $("bloqueo").hidden = false;
    if (!estado.configurado) $("errClave").textContent = "Falta poner ADMIN_CLAVE en backend/.env y reiniciar Flask.";
    // Codi se tapa los ojos mientras escribes la clave (no mira 🙈)
    const img = document.querySelector("#formClave > img");
    if (img) img.outerHTML = `<div class="a-clave-codi" id="claveCodi">${codiJefe("saludo", 110)}</div>`;
    const cara = (a) => { const c = $("claveCodi"); if (c) c.innerHTML = codiJefe(a, 110); };
    $("clave").addEventListener("focus", () => cara("tapa"));
    $("clave").addEventListener("blur", () => cara("feliz"));
    $("clave").focus();
    return;
  }
  $("bloqueo").hidden = true;
  $("app").hidden = false;
  const marca = document.querySelector(".a-marca img");
  if (marca) marca.outerHTML = `<span class="a-marca-codi">${codiJefe("feliz", 40)}</span>`;
  prepararVistas();
  pintarMenu();
  route();
  contarAlertas();
  setInterval(contarAlertas, 45000);
}
$("formClave").addEventListener("submit", async (e) => {
  e.preventDefault();
  try { await api("/api/admin/entrar", { clave: $("clave").value }); arrancar(); }
  catch (x) { $("errClave").textContent = x.message; const c = $("claveCodi"); if (c) c.innerHTML = codiJefe("triste", 110); }
});
$("salirAdmin").addEventListener("click", async () => { await api("/api/admin/salir", {}).catch(() => {}); location.href = "/pages/inicio.html"; });
$("abrirMenu").addEventListener("click", () => menu(true));
$("velo").addEventListener("click", () => menu(false));
$("atras").addEventListener("click", () => { if ($("atras").dataset.ir === "<") history.back(); else location.hash = $("atras").dataset.ir; });
function menu(abrir) { $("app").classList.toggle("menu", abrir); $("velo").hidden = !abrir; }

// 🔍 Buscador rápido (Ctrl+K): salta a cualquier sección o busca una persona por nombre, correo o alias
function buscador() {
  const caja = hoja({ titulo: "🔍 Buscar en el panel", cuerpo: `<input class="a-input" id="bqTexto" type="search" placeholder="Sección, nombre, correo o alias…" autocomplete="off">
    <div class="a-bq" id="bqLista"></div><p class="a-sub" style="font-size:12px;margin-top:8px">↑ ↓ para moverte · Enter para abrir · Esc para cerrar</p>` });
  const entrada = caja.querySelector("#bqTexto"), lista = caja.querySelector("#bqLista");
  let res = [], sel = 0, t = null;
  const norm = (x) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const pintar = () => {
    lista.innerHTML = res.map((r, i) => `<a href="#${esc(r.ir)}" class="${i === sel ? "on" : ""}" data-i="${i}"><i>${r.i}</i><span><b>${esc(r.t)}</b>${r.s ? `<small>${esc(r.s)}</small>` : ""}</span></a>`).join("")
      || '<p class="a-sub">Sin resultados.</p>';
  };
  const buscar = () => {
    const q = norm(entrada.value.trim());
    res = SECCIONES.filter((s) => s.id && (!q || norm(`${s.t} ${s.corto || ""}`).includes(q))).map((s) => ({ ir: s.id, i: s.i, t: s.t, s: "Sección" }));
    sel = 0; pintar();
    clearTimeout(t);
    if (q.length >= 2) t = setTimeout(async () => {
      try {
        const r = await api(`/api/admin/usuarios?q=${encodeURIComponent(entrada.value.trim())}&pagina=1`);
        res = [...res, ...r.usuarios.slice(0, 8).map((u) => ({ ir: `usuario/${u.id}`, i: "👤", t: u.nombre, s: `${u.email}${u.alias ? ` · @${u.alias}` : ""}` }))];
        pintar();
      } catch { /* sin resultados */ }
    }, 250);
  };
  entrada.addEventListener("input", buscar);
  entrada.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { sel = Math.min(res.length - 1, sel + 1); pintar(); e.preventDefault(); }
    if (e.key === "ArrowUp") { sel = Math.max(0, sel - 1); pintar(); e.preventDefault(); }
    if (e.key === "Enter" && res[sel]) { e.preventDefault(); cerrarHoja(); location.hash = res[sel].ir; }
  });
  lista.addEventListener("click", () => cerrarHoja());
  buscar();
}
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && !$("app").hidden) { e.preventDefault(); buscador(); }
});
document.addEventListener("click", (e) => { if (e.target.closest("[data-buscar]")) buscador(); });

function pintarMenu() {
  $("nav").innerHTML = SECCIONES.map((s) => (s.g ? `<h4>${s.g}</h4>` : `<a href="#${s.id}" data-sec="${s.id}"><i>${s.i}</i>${esc(s.t)}${s.badge ? '<span class="a-badge" data-badge hidden></span>' : ""}${s.badgePago ? '<span class="a-badge" data-badge-pago hidden></span>' : ""}${s.badgeCom ? '<span class="a-badge" data-badge-com hidden></span>' : ""}${s.badgeUsr ? '<span class="a-badge" data-badge-usr hidden></span>' : ""}</a>`)).join("");
  $("tabbar").innerHTML = SECCIONES.filter((s) => s.tab).map((s) => `<a href="#${s.id}" data-sec="${s.id}"><i>${s.i}</i>${esc(s.corto || s.t)}${s.badge ? '<span class="a-badge" data-badge hidden></span>' : ""}</a>`).join("");
}
async function contarAlertas() {
  try {
    const r = await api("/api/admin/resumen");
    document.querySelectorAll("[data-badge]").forEach((b) => { b.hidden = !r.pendientes; b.textContent = r.pendientes; });
    document.querySelectorAll("[data-badge-pago]").forEach((b) => { b.hidden = !r.pagos_por_revisar; b.textContent = r.pagos_por_revisar; });
    document.querySelectorAll("[data-badge-com]").forEach((b) => { b.hidden = !r.reportes_comunidad; b.textContent = r.reportes_comunidad; });
    document.querySelectorAll("[data-badge-usr]").forEach((b) => { b.hidden = !r.reportes_usuarios; b.textContent = r.reportes_usuarios; });
  } catch (e) { if (e?.estado === 404) location.reload(); }
}

// ============================================================================ comunidad (proyectos) ====
async function comunidad() {
  const d = await api("/api/admin/comunidad");
  cabecera("Proyectos publicados", `${d.total} en la Comunidad · ${d.por_revisar} con reportes por revisar · con 3 reportes (o 1 grave) se ocultan solos`);
  const fila = (p, reportado) => `<div class="a-tarjeta" style="display:grid;gap:6px" data-tarjeta="${p.id}">
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>${esc(p.titulo)}</b><span class="a-chip">${esc(p.lenguaje)}</span>${p.oculto ? '<span class="a-chip rojo">🙈 Oculto</span>' : ""}${p.reportes ? `<span class="a-chip nar">🚩 ${p.reportes} reporte${p.reportes === 1 ? "" : "s"}</span>` : ""}
        <span class="a-sub" style="display:inline">de <a href="#usuario/${p.autor.id}">${esc(p.autor.nombre)}</a> · ❤️ ${p.me_gusta} · 📥 ${p.copias} · 👁️ ${p.vistas}</span></div>
      ${p.descripcion ? `<p class="a-sub">${esc(p.descripcion)}</p>` : ""}
      ${reportado && p.categorias?.length ? `<div style="display:flex;gap:6px;flex-wrap:wrap">${p.categorias.map((c) => `<span class="a-chip rojo">${esc(c.texto)} × ${c.n}</span>`).join("")}</div>` : ""}
      ${reportado && p.motivos?.length ? `<p class="a-sub">Lo que escribieron: ${p.motivos.map((m) => `«${esc(m)}»`).join(" · ")}</p>` : ""}
      ${p.motivo_oculto ? `<p class="a-sub">Motivo que ve el autor: ${esc(p.motivo_oculto)}</p>` : ""}
      <pre class="a-codigo" style="max-height:160px">${esc(p.vista || "")}</pre>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${p.web ? `<a class="a-btn sm" href="/c/${p.id}/" target="_blank" rel="noopener">▶ Ver página</a>` : ""}
        ${p.oculto || p.reportes ? `<button class="a-btn sm ok" type="button" data-com="restaurar" data-id="${p.id}">✅ Está bien: mostrar</button>` : ""}
        <button class="a-btn sm" type="button" data-sancion="ocultar" data-id="${p.id}">🙈 Ocultar…</button>
        <button class="a-btn sm peligro" type="button" data-sancion="borrar" data-id="${p.id}">🗑️ Borrar…</button></div>
      <form class="a-sancion" data-form="${p.id}" hidden>
        <b data-titulo></b>
        ${campo("Motivo (lo verá el autor)", `<input name="motivo" maxlength="300" value="${esc(p.categorias?.[0] ? `${p.categorias[0].texto}.` : "")}" placeholder="Ej.: contenido ofensivo">`)}
        <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="advertir" checked> ⚠️ Mandar advertencia al autor (queda en su historial, le llega por correo y notificación)</label>
        ${campo("Mensaje de la advertencia", `<textarea name="mensaje" rows="3" maxlength="500">Tu proyecto «${esc(p.titulo)}» no cumple las normas de la Comunidad de CódigoCamp. Si vuelve a pasar, tu cuenta puede ser bloqueada.</textarea>`)}
        ${campo("Gravedad", '<select name="gravedad"><option value="baja">Baja</option><option value="media" selected>Media</option><option value="alta">Alta</option><option value="critica">Crítica</option></select>')}
        <div style="display:flex;gap:8px"><button class="a-btn sm peligro" type="submit">Aplicar</button><button class="a-btn sm ghost" type="button" data-cancelar>Cancelar</button></div></form></div>`;
  vista.innerHTML = (`<section class="a-sec"><div class="a-sec-cab"><h2>🚩 Reportados u ocultos (${d.reportados.length})</h2></div>${d.reportados.map((p) => fila(p, true)).join("") || vacio("✅", "Nada reportado.")}</section>
    <section class="a-sec"><div class="a-sec-cab"><h2>🆕 Recientes</h2></div>${d.recientes.map((p) => fila(p, false)).join("") || vacio("🌱", "Todavía nadie ha publicado.")}</section>`);
  vista.onclick = async (e) => {
    const s = e.target.closest("[data-sancion]");
    if (s) {
      const f = vista.querySelector(`[data-form="${s.dataset.id}"]`);
      f.hidden = false; f.dataset.accion = s.dataset.sancion;
      f.querySelector("[data-titulo]").textContent = s.dataset.sancion === "borrar" ? "🗑️ Borrar de la Comunidad (no se puede deshacer)" : "🙈 Ocultar de la Comunidad";
      return;
    }
    if (e.target.closest("[data-cancelar]")) { e.target.closest("form").hidden = true; return; }
    const b = e.target.closest("[data-com]");
    if (!b) return;
    try { await api(`/api/admin/comunidad/${b.dataset.id}/${b.dataset.com}`, {}); toast("Listo: se le avisó al autor."); comunidad().catch(fallo); contarAlertas(); } catch (x) { fallo(x); }
  };
  vista.onsubmit = async (e) => {
    const f = e.target.closest("[data-form]");
    if (!f) return;
    e.preventDefault();
    const v = valores(f);
    try {
      await api(`/api/admin/comunidad/${f.dataset.form}/${f.dataset.accion}`, { motivo: v.motivo, advertir: f.advertir.checked, mensaje: v.mensaje, gravedad: v.gravedad });
      toast(f.advertir.checked ? "Listo: se aplicó y el autor recibió la advertencia." : "Listo: se le avisó al autor.");
      comunidad().catch(fallo); contarAlertas();
    } catch (x) { fallo(x); }
  };
}

// ============================================================================ personas reportadas ====
async function reportes(estado = "pendiente") {
  const d = await api(`/api/admin/reportes?estado=${encodeURIComponent(estado)}`);
  cabecera("Personas reportadas", `${d.por_revisar} persona${d.por_revisar === 1 ? "" : "s"} con reportes por revisar · quien fue reportado no sabe quién lo reportó`);
  const ESTADO = { pendiente: ["nar", "⏳ Por revisar"], descartado: ["", "Descartado"], advertido: ["cian", "⚠️ Advertido"], bloqueado: ["rojo", "⛔ Bloqueado"] };
  const tarjeta = (g) => `<div class="a-tarjeta" style="display:grid;gap:8px">
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b><a href="#usuario/${g.usuario.id}">${esc(g.usuario.nombre)}</a></b>
        <span class="a-sub" style="display:inline">${g.usuario.alias ? `@${esc(g.usuario.alias)} · ` : ""}${esc(g.usuario.email)}</span>
        ${g.usuario.activo ? "" : '<span class="a-chip rojo">Cuenta bloqueada</span>'}<span class="a-chip nar">🚩 ${g.total} reporte${g.total === 1 ? "" : "s"} en total</span></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">${g.categorias.map((c) => `<span class="a-chip rojo">${esc(c.texto)} × ${c.n}</span>`).join("")}</div>
      ${g.reportes.map((r) => `<div style="padding:10px 12px;border:1px solid var(--borde);border-radius:12px;display:grid;gap:4px">
        <div class="a-sub"><b>${esc(r.categoria_texto)}</b> · en ${esc(r.donde)} · ${fecha(r.fecha)} · lo reportó <a href="#usuario/${r.reportante.id}">${esc(r.reportante.nombre)}</a>
          <span class="a-chip ${ESTADO[r.estado][0]}">${ESTADO[r.estado][1]}</span></div>
        ${r.motivo ? `<div>«${esc(r.motivo)}»</div>` : '<div class="a-sub">(No escribió detalles)</div>'}
        ${r.evidencia?.mensajes?.length ? `<details><summary class="a-sub">💬 Últimos ${r.evidencia.mensajes.length} mensajes del chat</summary><div style="display:grid;gap:3px;margin-top:6px;font-size:13px">${r.evidencia.mensajes.map((m) => `<div><b style="color:${m.de === "reportado" ? "var(--rojo)" : "var(--sub)"}">${m.de === "reportado" ? esc(g.usuario.nombre.split(" ")[0]) : esc(r.reportante.nombre.split(" ")[0])}:</b> ${esc(m.texto)}</div>`).join("")}</div></details>` : ""}
        ${r.nota ? `<div class="a-sub">Tu nota: ${esc(r.nota)}</div>` : ""}</div>`).join("")}
      ${estado === "pendiente" ? `<div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="a-btn sm" type="button" data-rep="descartar" data-id="${g.usuario.id}">✅ No pasó nada: descartar</button>
        <button class="a-btn sm" type="button" data-rep-form="advertir" data-id="${g.usuario.id}">⚠️ Advertir…</button>
        <button class="a-btn sm peligro" type="button" data-rep-form="bloquear" data-id="${g.usuario.id}">⛔ Bloquear cuenta…</button></div>
      <form class="a-sancion" data-rform="${g.usuario.id}" hidden><b data-titulo></b>
        <div data-solo="advertir">${campo("Mensaje de la advertencia (lo recibe por correo y notificación)", `<textarea name="mensaje" rows="3" maxlength="500">Varias personas reportaron tu comportamiento en CódigoCamp (${esc(g.categorias[0]?.texto || "")}). Respeta las normas: si vuelve a pasar, tu cuenta será bloqueada.</textarea>`)}
          ${campo("Gravedad", '<select name="gravedad"><option value="baja">Baja</option><option value="media" selected>Media</option><option value="alta">Alta</option><option value="critica">Crítica</option></select>')}</div>
        <div data-solo="bloquear">${campo("Motivo del bloqueo (le llega por correo)", `<input name="nota" maxlength="300" value="${esc(g.categorias[0]?.texto || "No cumplir las normas")}.">`)}</div>
        <div style="display:flex;gap:8px"><button class="a-btn sm peligro" type="submit">Aplicar</button><button class="a-btn sm ghost" type="button" data-cancelar>Cancelar</button></div></form>` : ""}</div>`;
  vista.innerHTML = `<section class="a-sec"><div class="a-sec-cab"><h2>🚩 Reportes</h2><div style="display:flex;gap:6px;flex-wrap:wrap">${[["pendiente", "Por revisar"], ["advertido", "Advertidos"], ["bloqueado", "Bloqueados"], ["descartado", "Descartados"], ["todos", "Todos"]].map(([k, t]) => `<button class="a-btn sm ${k === estado ? "pri" : "ghost"}" type="button" data-filtro="${k}">${t}</button>`).join("")}</div></div>
    ${d.grupos.map(tarjeta).join("") || vacio("✅", estado === "pendiente" ? "Nadie ha sido reportado. Cuando alguien reporte a otra persona (chat, Comunidad, equipo), aparece aquí con el porqué." : "No hay reportes aquí.")}</section>`;
  vista.onclick = async (e) => {
    const f = e.target.closest("[data-filtro]");
    if (f) return reportes(f.dataset.filtro).catch(fallo);
    const abrir = e.target.closest("[data-rep-form]");
    if (abrir) {
      const form = vista.querySelector(`[data-rform="${abrir.dataset.id}"]`);
      form.hidden = false; form.dataset.accion = abrir.dataset.repForm;
      form.querySelector("[data-titulo]").textContent = abrir.dataset.repForm === "bloquear" ? "⛔ Bloquear la cuenta (lo saca de todos sus dispositivos)" : "⚠️ Advertencia formal";
      form.querySelectorAll("[data-solo]").forEach((x) => { x.hidden = x.dataset.solo !== abrir.dataset.repForm; });
      return;
    }
    if (e.target.closest("[data-cancelar]")) { e.target.closest("form").hidden = true; return; }
    const b = e.target.closest("[data-rep]");
    if (!b) return;
    try { await api(`/api/admin/reportes/usuario/${b.dataset.id}/descartar`, {}); toast("Descartado. A quien reportó le llegó el aviso."); reportes(estado).catch(fallo); contarAlertas(); } catch (x) { fallo(x); }
  };
  vista.onsubmit = async (e) => {
    const form = e.target.closest("[data-rform]");
    if (!form) return;
    e.preventDefault();
    const acc = form.dataset.accion;
    if (acc === "bloquear" && !(await confirmar("¿Bloquear esta cuenta? No podrá entrar hasta que la desbloquees en Usuarios.", { ok: "Bloquear" }))) return;
    const v = valores(form);
    try {
      await api(`/api/admin/reportes/usuario/${form.dataset.rform}/${acc}`, acc === "advertir" ? { mensaje: v.mensaje, gravedad: v.gravedad } : { nota: v.nota });
      toast(acc === "advertir" ? "⚠️ Advertencia enviada." : "⛔ Cuenta bloqueada.");
      reportes(estado).catch(fallo); contarAlertas();
    } catch (x) { fallo(x); }
  };
}

// ============================================================================ premium (interruptor y pagos) ====
async function premium(estado = "revisar") {
  const d = await api(`/api/admin/premium?estado=${encodeURIComponent(estado)}`);
  const dinero = (n, m) => `${num(n)} ${esc(m)}`;
  cabecera("Premium y pagos", d.activo ? `Encendido · ${d.premium.length} con Premium · ${d.pendientes} pago${d.pendientes === 1 ? "" : "s"} por revisar · ${d.al_instante ? "los pagos se activan al instante" : "los pagos esperan tu aprobación"}` : "Apagado: todos tienen todo gratis");
  const ingresos = Object.entries(d.ingresos || {}).map(([m, v]) => dinero(v, m)).join(" · ") || "—";
  const pago = (p) => `<div class="a-tarjeta a-pago" style="display:grid;gap:8px">
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>${esc(p.usuario.nombre)}</b><span class="a-sub" style="display:inline">${esc(p.usuario.email)}</span>
        <span class="a-chip ${p.estado === "aprobado" ? (p.verificado ? "verde" : "cian") : p.estado === "rechazado" ? "rojo" : "nar"}">${p.estado === "aprobado" && !p.verificado ? "⚡ Activado al instante · revísalo" : { pendiente: "⏳ Pendiente", aprobado: "✅ Aprobado y revisado", rechazado: "❌ Rechazado" }[p.estado]}</span></div>
      <div class="a-sub">Plan <b>${esc(p.plan)}</b> (${p.dias} días) · <b>${dinero(p.monto, p.moneda)}</b> · ${esc(p.metodo || "—")}${p.referencia ? ` · Ref. <code>${esc(p.referencia)}</code>` : ""} · ${fecha(p.creado)}</div>
      ${p.usuario.hasta ? `<div class="a-sub">Premium actual hasta ${fecha(p.usuario.hasta)}</div>` : ""}
      ${p.comprobante ? `<a href="/api/premium/pagos/${p.id}/comprobante" target="_blank" rel="noopener" class="a-comprobante"><img src="/api/premium/pagos/${p.id}/comprobante" alt="Comprobante" loading="lazy"><span>📄 Abrir comprobante</span></a>` : '<span class="a-sub">Sin comprobante (solo referencia)</span>'}
      ${p.nota ? `<div class="a-sub">Nota: ${esc(p.nota)}</div>` : ""}
      ${p.estado === "pendiente" ? `<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="a-btn sm ok" type="button" data-pago="aprobar" data-id="${p.id}">✅ Aprobar y activar</button><button class="a-btn sm peligro" type="button" data-pago="rechazar" data-id="${p.id}">❌ Rechazar</button></div>`
        : p.estado === "aprobado" && !p.verificado ? `<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="a-btn sm ok" type="button" data-pago="confirmar" data-id="${p.id}">✅ El pago llegó: listo</button><button class="a-btn sm peligro" type="button" data-pago="revocar" data-id="${p.id}">⛔ No llegó: revocar Premium</button></div>`
        : p.estado === "aprobado" ? `<div><button class="a-btn sm ghost peligro" type="button" data-pago="revocar" data-id="${p.id}">⛔ Revocar</button></div>` : ""}</div>`;
  vista.innerHTML = (`<section class="a-sec"><div class="a-tarjeta a-premium-sw">
      <div><h2 style="margin:0 0 4px">👑 Premium ${d.activo ? "encendido" : "apagado"}</h2>
        <p class="a-sub">${d.activo ? `Las cuentas gratis tienen límites suaves (Codi 50 preguntas cada 5 h, equipos pequeños, vidas normales) y Premium no tiene ningún límite. ${d.al_instante ? "Los pagos se activan al instante y llegan aquí para que confirmes que el dinero llegó." : "Cada pago queda <b>pendiente</b> hasta que confirmes que el dinero llegó y pulses «Aprobar» (en <code>backend/.env</code>, <code>PAGO_AL_INSTANTE=1</code> los activa al instante)."}` : "Apagado, <b>todos tienen todo gratis</b> y no se muestran planes ni datos de pago. Enciéndelo cuando quieras cobrar."}</p></div>
      <label class="a-interruptor grande"><input type="checkbox" id="premiumSw" ${d.activo ? "checked" : ""}> ${d.activo ? "Encendido" : "Apagado"}</label></div>
    <div class="a-grid3" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-top:12px">
      <div class="a-tarjeta"><b>Planes</b><div class="a-sub">${d.planes.map((p) => `${esc(p.nombre)}: ${dinero(p.precio, d.moneda)} (${p.dias} d)`).join("<br>") || "—"}</div></div>
      <div class="a-tarjeta"><b>Cómo te pagan</b><div class="a-sub">${d.metodos.map((m) => `${m.icono} ${esc(m.nombre)}`).join("<br>") || "⚠️ Ninguno: agrega tus datos en <code>backend/.env</code> (PAGO_DAVIPLATA, PAGO_NEQUI…) y reinicia Flask."}</div></div>
      <div class="a-tarjeta"><b>Ingresos aprobados</b><div class="a-sub">${ingresos}</div>${d.pasarela ? `<div class="a-sub">Pasarela: ${esc(d.pasarela)}</div>` : ""}</div></div>
    <p class="a-sub" style="margin-top:8px">Los precios y los datos de pago se cambian en <code>backend/.env</code> (PREMIUM_PLANES, PREMIUM_MONEDA, PAGO_…). Nunca se guardan en el código.</p></section>
    <section class="a-sec"><div class="a-sec-cab"><h2>💳 Pagos</h2><div style="display:flex;gap:6px">${[["revisar", "Por revisar"], ["aprobado", "Aprobados"], ["rechazado", "Rechazados"], ["todos", "Todos"]].map(([k, t]) => `<button class="a-btn sm ${k === estado ? "pri" : "ghost"}" type="button" data-filtro="${k}">${t}</button>`).join("")}</div></div>
      ${d.pagos.map(pago).join("") || vacio("💳", estado === "revisar" ? (d.al_instante ? "Todo revisado. Cuando alguien pague, su Premium se activa al instante y aparece aquí para que confirmes que el dinero llegó." : "Todo revisado. Cuando alguien pague, aparece aquí: revisa el comprobante y pulsa «Aprobar» para activar su Premium.") : "No hay pagos aquí.")}</section>
    <section class="a-sec"><div class="a-sec-cab"><h2>🎁 Dar o quitar Premium a mano</h2></div><div class="a-tarjeta">
      <form id="formPremium" class="a-campos" style="display:grid;grid-template-columns:2fr 1fr auto;gap:10px;align-items:end">
        ${campo("Correo de la cuenta", '<input name="correo" type="email" required placeholder="estudiante@correo.com">')}
        ${campo("Días (0 = quitar)", '<input name="dias" type="number" min="0" max="3650" value="30">')}
        <button class="a-btn pri" type="submit">Aplicar</button></form>
      <p class="a-sub">Para quien te pagó en efectivo, un premio o una beca. Los días se suman a los que ya tenga.</p></div></section>
    <section class="a-sec"><div class="a-sec-cab"><h2>👑 Con Premium (${d.premium.length})</h2></div>
      ${d.premium.length ? `<div class="a-tarjeta">${d.premium.map((u) => `<div style="display:flex;gap:8px;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--borde)"><span><a href="#usuario/${u.id}">${esc(u.nombre)}</a> <span class="a-sub" style="display:inline">${esc(u.email)}</span></span><span class="a-sub" style="display:inline">hasta ${fecha(u.hasta)}</span></div>`).join("")}</div>` : vacio("👑", "Nadie tiene Premium pagado todavía.")}</section>`);
  vista.querySelectorAll(".a-comprobante img").forEach((img) => img.addEventListener("error", () => img.remove(), { once: true }));   // PDF: queda el enlace
  $("premiumSw").onchange = async (e) => {
    const on = e.target.checked;
    if (!(await confirmar(on ? "¿Encender Premium? Las cuentas gratis tendrán límites suaves y verán los planes." : "¿Apagar Premium? Todos tendrán todo gratis y se ocultan los planes.", { ok: on ? "Encender" : "Apagar" }))) { e.target.checked = !on; return; }
    try { await api("/api/admin/premium/interruptor", { activo: on }); toast(on ? "👑 Premium encendido." : "Premium apagado: todo gratis para todos."); premium(estado).catch(fallo); } catch (x) { fallo(x); }
  };
  $("formPremium").onsubmit = async (e) => {
    e.preventDefault();
    const v = valores(e.target);
    try { const r = await api("/api/admin/premium/dar", { correo: v.correo, dias: Number(v.dias) }); toast(r.usuario.hasta ? `👑 ${r.usuario.nombre}: Premium hasta ${fecha(r.usuario.hasta)}` : `Se quitó el Premium a ${r.usuario.nombre}.`); premium(estado).catch(fallo); } catch (x) { fallo(x); }
  };
  vista.onclick = async (e) => {
    const f = e.target.closest("[data-filtro]");
    if (f) { premium(f.dataset.filtro).catch(fallo); return; }
    const b = e.target.closest("[data-pago]");
    if (!b) return;
    let nota = "";
    const acc = b.dataset.pago;
    if (acc === "rechazar" || acc === "revocar") {
      nota = prompt(acc === "revocar" ? "¿Por qué lo revocas? Se le quita el Premium y los diamantes de regalo (la persona lo verá)" : "¿Por qué lo rechazas? (la persona lo verá)", "No encontramos el pago con esos datos.");
      if (nota === null) return;
    } else if (acc === "aprobar" && !(await confirmar("¿Aprobar este pago y activar el Premium?", { ok: "Aprobar" }))) return;
    try {
      await api(`/api/admin/premium/pagos/${b.dataset.id}/${acc}`, { nota });
      toast({ aprobar: "✅ Premium activado. Le llegó un aviso.", confirmar: "✅ Pago confirmado.", revocar: "⛔ Premium revocado.", rechazar: "Pago rechazado." }[acc]);
      premium(estado).catch(fallo); contarAlertas();
    } catch (x) { fallo(x); }
  };
}

const PAGINAS = { resumen, alertas, usuarios, usuario, reportes, comunidad, premium, tienda, disenar, medallas, ofertas, eventos, album, retos, entrevistas, minijuegos, ciudad, almacen, lenguajes, antivirus, papelera, bd };
async function route() {
  menu(false);
  const [sec = "resumen", ...params] = location.hash.slice(1).split("/").map(decodeURIComponent);
  const pagina = PAGINAS[sec] ? sec : "resumen";
  const activa = PADRE[pagina] || pagina;
  document.querySelectorAll("[data-sec]").forEach((a) => a.classList.toggle("on", a.dataset.sec === (pagina === "disenar" ? "disenar" : activa)));
  cerrarHoja();
  vista.onclick = vista.oninput = vista.onchange = null;   // cada página pone sus propios manejadores
  cargando();
  window.scrollTo(0, 0);
  try { await PAGINAS[pagina](...params); } catch (e) {
    if (e?.estado === 404 && /no encontrado/i.test(e.message || "")) { location.reload(); return; }
    vista.innerHTML = vacio("⚠️", esc(e?.message || e));
  }
}
addEventListener("hashchange", route);
const recargar = () => route();

// =============================================================================== resumen ====
async function resumen() {
  cabecera("Resumen", "Lo más importante de CódigoCamp de un vistazo", `<button class="a-btn sm" type="button" id="probarCorreo">✉️ <span class="txt">Probar correo</span></button>`);
  const r = await api("/api/admin/resumen");
  const avisos = [];
  if (!r.correo.configurado) avisos.push(`<div class="a-aviso rojo"><span>⚠️</span><div><b>Los correos NO están saliendo.</b><p>Configura <code>SMTP_USERNAME</code>, <code>SMTP_APP_PASSWORD</code> y <code>SMTP_FROM</code> en backend/.env (contraseña de aplicación de Gmail) y reinicia.</p></div></div>`);
  else if (r.correos_fallidos) avisos.push(`<div class="a-aviso nar"><span>⚠️</span><div><b>${r.correos_fallidos} correos de aviso no se pudieron enviar.</b><p>Revisa las alertas y usa «Reenviar correo».</p></div></div>`);
  if (!r.antivirus.activo) avisos.push('<div class="a-aviso rojo"><span>🛡️</span><div><b>El antivirus está APAGADO (ANTIVIRUS=0).</b></div></div>');
  else if (!r.antivirus.clamav) avisos.push('<div class="a-aviso ama"><span>🛡️</span><div><b>ClamAV no está instalado.</b><p>Para detectar los virus conocidos: <code>sudo apt install clamav clamav-daemon</code></p></div></div>');
  const hora = new Date().getHours();
  const saludo = hora < 12 ? "¡Buenos días" : hora < 19 ? "¡Buenas tardes" : "¡Buenas noches";
  const criticas = (r.por_gravedad?.critica || 0) + (r.por_gravedad?.alta || 0);
  const animo = criticas ? "alarma" : r.pendientes ? "pensando" : "celebra";
  const estado = criticas ? `Ojo: hay <b>${criticas} alerta${criticas === 1 ? "" : "s"} grave${criticas === 1 ? "" : "s"}</b> esperando tu decisión. 🚨`
    : r.pendientes ? `Tienes <b>${r.pendientes} alerta${r.pendientes === 1 ? "" : "s"}</b> por revisar, nada grave.` : "Todo tranquilo por aquí: ninguna alerta pendiente. 🎉";
  const consejo = CONSEJOS[Math.floor(Date.now() / 3.6e6) % CONSEJOS.length];
  vista.innerHTML = `<section class="a-codi-hero ${animo}">
      <div class="a-codi-hero-codi">${codiJefe(animo === "celebra" ? "saludo" : animo, 128)}</div>
      <div class="a-codi-globo"><b>${saludo}, ${esc((usuarioAdmin?.nombre || "jefe").split(" ")[0])}!</b><p>${estado}</p>
        <p class="a-codi-dato">⚡ ${num(r.activos_24h)} estudiantes activos hoy · 🆕 ${num(r.nuevos_7d)} nuevos esta semana</p>
        <p class="a-codi-tip">💡 ${consejo}</p>
        <div class="a-codi-acc">${criticas || r.pendientes ? '<a class="a-btn pri sm" href="#alertas">🚨 Ver alertas</a>' : ""}<a class="a-btn sm" href="#disenar">🎨 Diseñar algo</a><a class="a-btn sm" href="#medallas">🏅 Nueva medalla</a><a class="a-btn sm ghost" href="#antivirus">🛡️ Probar antivirus</a></div>
      </div></section>
    ${avisos.join("")}
    <div class="a-kpis">
      <div class="a-kpi"><i>👥</i><b>${num(r.usuarios)}</b><span>usuarios</span></div>
      <div class="a-kpi verde"><i>⚡</i><b>${num(r.activos_24h)}</b><span>activos en 24 h</span></div>
      <div class="a-kpi"><i>🆕</i><b>${num(r.nuevos_7d)}</b><span>nuevos esta semana</span></div>
      <div class="a-kpi ${r.pendientes ? "rojo" : ""}"><i>🚨</i><b>${num(r.pendientes)}</b><span>alertas sin revisar</span></div>
      <div class="a-kpi"><i>⛔</i><b>${num(r.bloqueados)}</b><span>cuentas bloqueadas</span></div>
    </div>
    ${r.juego ? `<section class="a-sec"><div class="a-sec-cab"><h2>🎓 Aprendizaje y juego (7 días)</h2>${r.juego.evento ? `<span class="a-chip verde">${esc(r.juego.evento.emoji)} ${esc(r.juego.evento.nombre)} activo</span>` : ""}</div>
      <div class="a-kpis">
        ${r.juego.lecciones != null ? `<div class="a-kpi"><i>📚</i><b>${num(r.juego.lecciones)}</b><span>lecciones terminadas</span></div>` : ""}
        <a class="a-kpi" href="#entrevistas"><i>🎤</i><b>${num(r.juego.entrevistas)}</b><span>entrevistas${r.juego.nota_entrevistas != null ? ` · nota ${r.juego.nota_entrevistas}` : ""}</span></a>
        <a class="a-kpi" href="#album"><i>🃏</i><b>${num(r.juego.cartas)}</b><span>cartas nuevas</span></a>
      </div></section>` : ""}
    <section class="a-sec"><div class="a-sec-cab"><h2>Accesos rápidos</h2></div>
      <div class="a-rapidas">
        <a class="a-rapida" href="#disenar"><b>🎨</b><span>Diseñar cosmético<small>Fondos, marcos, temas…</small></span></a>
        <a class="a-rapida" href="#tienda"><b>🛒</b><span>Tienda<small>Precios y artículos</small></span></a>
        <a class="a-rapida" href="#medallas"><b>🏅</b><span>Medallas<small>Crear y entregar</small></span></a>
        <a class="a-rapida" href="#ofertas"><b>🔥</b><span>Ofertas<small>Descuentos de la tienda</small></span></a>
        <a class="a-rapida" href="#eventos"><b>⚡</b><span>Eventos dobles<small>XP o diamantes dobles</small></span></a>
        <a class="a-rapida" href="#album"><b>🃏</b><span>Álbum<small>Cartas y poderes</small></span></a>
        <a class="a-rapida" href="#minijuegos"><b>🎮</b><span>Minijuegos<small>Récords, mascotas y premios</small></span></a>
        <a class="a-rapida" href="#entrevistas"><b>🎤</b><span>Entrevistas<small>Notas y preguntas difíciles</small></span></a>
        <a class="a-rapida" href="#retos"><b>📈</b><span>Retos<small>Lo que más se falla</small></span></a>
      </div></section>
    <section class="a-sec"><div class="a-sec-cab"><h2>Alertas pendientes</h2>
      <div class="a-chips">${Object.entries(r.por_gravedad).map(([g, n]) => gravedad(g, `${{ critica: "Crítica", alta: "Alta", media: "Media", baja: "Baja" }[g]} · ${n}`)).join("")}</div>
      <a class="a-btn sm ghost" href="#alertas">Ver todas →</a></div>
      ${r.incidentes.length ? r.incidentes.map(tarjetaAlerta).join("") : vacio("🎉", "No hay alertas pendientes.")}</section>`;
  $("probarCorreo").addEventListener("click", async (e) => {
    const b = e.currentTarget; b.disabled = true;
    try { toast((await api("/api/admin/correo-prueba", {})).mensaje); } catch (x) { toast(`No salió: ${x.message}`, true); }
    b.disabled = false;
  });
}

// =============================================================================== alertas ====
function tarjetaAlerta(i, { enFicha = false } = {}) {
  const u = i.usuario || {};
  const tipo = { archivo: "📁 Archivo", comando: "⌨️ Comando", enlace: "🔗 Enlace", codigo: "🧬 Código", manual: "✋ Manual" }[i.tipo] || i.tipo;
  const correo = { enviado: ["verde", "✉️ correo enviado"], sin_smtp: ["rojo", "correo NO salió (falta SMTP)"], error: ["rojo", "correo falló"], limite: ["nar", "correo omitido (límite)"], pendiente: ["", "enviando correo…"] }[i.correo_estado] || ["", ""];
  return `<article class="a-alerta g-${esc(i.gravedad)}" data-incidente="${i.id}">
    <div class="a-alerta-cab">${gravedad(i.gravedad, `${i.gravedad_txt} · ${i.puntos} pts`)}<b>${esc(tipo)}</b>
      <span class="a-chip">${esc(i.estado)}</span>${correo[1] ? `<span class="a-chip ${correo[0]}" title="${esc(i.correo_detalle || "")}">${esc(correo[1])}</span>` : ""}
      <span class="a-sub">${esc(i.origen)} · ${fecha(i.creado)}</span></div>
    ${enFicha ? "" : `<div><a href="#usuario/${u.id}"><b>${esc(u.nombre)}</b></a> <span class="a-sub" style="display:inline">${esc(u.email)}</span> · ${impacto(u.impacto || 0)}${u.activo === false ? ' <span class="a-chip rojo">bloqueado</span>' : ""}</div>`}
    <div><b>${esc(i.motivo)}</b></div>
    ${i.evidencia ? `<code>${esc(i.evidencia)}</code>` : ""}
    ${i.explicacion ? `<div class="a-sub">⚖️ ${esc(i.explicacion)}</div>` : ""}
    ${i.correo_detalle && i.correo_estado !== "enviado" ? `<div class="a-err">${esc(i.correo_detalle)}</div>` : ""}
    <div class="a-sub">💡 ${esc(i.recomendacion)}</div>
    ${i.archivo ? `<div class="a-cuarentena ${i.restaurado ? "ok" : i.en_cuarentena ? "" : "vencida"}">${i.restaurado ? `✅ Archivo <code>${esc(i.archivo)}</code> restaurado el ${fecha(i.restaurado)}`
      : i.en_cuarentena ? `🔒 <code>${esc(i.archivo)}</code> está en cuarentena (se borra a las 24 h). «Ignorar» se lo devuelve a su proyecto.`
      : `⌛ <code>${esc(i.archivo)}</code>: la cuarentena venció (ya no se puede restaurar).`}</div>` : ""}
    ${i.en_cuarentena ? '<div class="a-chips" style="gap:8px"><button class="a-conv-btn a-analizar" type="button" data-dec="analizar">🔬 Analizar archivo (¿virus o falso positivo?)</button><button class="a-conv-btn a-borrar-virus" type="button" data-dec="eliminar_virus">🗑️ Eliminar el virus para siempre</button></div>' : ""}
    <button class="a-conv-btn" type="button" data-dec="conversar">💬 Conversación${i.mensajes ? ` (${i.mensajes})` : ""}${i.sin_leer ? ` <em class="a-nuevo">${i.sin_leer} nuevo${i.sin_leer === 1 ? "" : "s"}</em>` : ""}</button>
    <div class="a-conv" hidden></div>
    <div class="a-acc">
      ${i.estado === "pendiente" ? `<button class="a-btn sm" type="button" data-dec="ignorar" title="No era peligroso${i.en_cuarentena ? ": el archivo vuelve a su proyecto" : ""}">${i.en_cuarentena ? "♻️ Ignorar y restaurar" : "Ignorar"}</button><button class="a-btn sm" type="button" data-dec="advertir">✉️ Advertir</button>${u.activo !== false ? '<button class="a-btn sm peligro" type="button" data-dec="bloquear">⛔ Bloquear</button>' : ""}` : ""}
      ${!["enviado", "pendiente"].includes(i.correo_estado) ? '<button class="a-btn sm" type="button" data-dec="reenviar">🔁 Reenviar correo</button>' : ""}
      <button class="a-btn sm ghost" type="button" data-dec="quitar">🗑 Quitar falta</button>
    </div></article>`;
}
/** Análisis del archivo en cuarentena: reglas que lo detectaron, líneas marcadas, cadenas sospechosas y VirusTotal. */
async function abrirAnalisis(id, despues) {
  const d = document.createElement("dialog");
  d.className = "a-analisis";
  d.innerHTML = '<div class="a-an-cab"><h2>🔬 Analizando el archivo…</h2><button type="button" class="a-btn sm ghost" data-x>✕</button></div><p class="a-sub" style="padding:16px">Leyendo el archivo (sin ejecutarlo) y consultando VirusTotal…</p>';
  document.body.appendChild(d);
  d.addEventListener("close", () => d.remove());
  d.addEventListener("click", (e) => { if (e.target.closest("[data-x]") || e.target === d) d.close(); });
  d.showModal();
  let a;
  try { a = await api(`/api/admin/incidentes/${id}/analisis`); }
  catch (error) { d.querySelector("p").outerHTML = `<p class="a-err" style="padding:16px">${esc(error.message)}</p>`; return; }
  const vt = a.virustotal || {};
  const op = { probable_falso: ["ok", "✅ Probable FALSO POSITIVO"], probable_virus: ["mal", "☣️ Probable VIRUS"], revisar: ["med", "🔎 Revísalo con cuidado"] }[a.opinion.nivel] || ["med", "🔎"];
  const kb = (n) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);
  const vtHTML = !vt.configurado
    ? `<p>No hay clave de VirusTotal en el servidor. Puedes <a href="${esc(vt.enlace)}" target="_blank" rel="noopener">buscar esta huella en VirusTotal ↗</a> (solo se busca la huella: el archivo no sale de CódigoCamp).</p>
       <p class="a-sub">Para verlo aquí mismo: crea una cuenta gratis en virustotal.com, copia tu API key y ponla en <code>backend/.env</code> como <code>VIRUSTOTAL_API_KEY=…</code>.</p>`
    : vt.error ? `<p class="a-err">${esc(vt.error)}</p>`
    : vt.encontrado ? `<div class="a-vt-barra"><b class="${vt.malicioso ? "mal" : "ok"}">${vt.malicioso}</b> de ${vt.malicioso + vt.sospechoso + vt.inofensivo + vt.sin_deteccion} antivirus lo marcan como malicioso${vt.sospechoso ? ` · ${vt.sospechoso} sospechoso` : ""}</div>
       ${vt.etiqueta ? `<p>Clasificación: <b>${esc(vt.etiqueta)}</b></p>` : ""}${vt.nombres?.length ? `<p class="a-sub">Nombres: ${vt.nombres.map(esc).join(" · ")}</p>` : ""}
       <p><a href="${esc(vt.enlace)}" target="_blank" rel="noopener">Ver el informe completo en VirusTotal ↗</a></p>`
    : `<p>VirusTotal no conoce este archivo (nadie lo ha subido nunca).</p>
       <button type="button" class="a-btn sm" data-vt-subir>⬆️ Subir a VirusTotal para analizarlo</button>
       <p class="a-sub">⚠️ Lo que subes a VirusTotal lo pueden ver sus socios de seguridad: no lo hagas si el archivo tiene datos privados de la persona.</p>`;
  const vista = a.vista.tipo === "texto"
    ? `<pre class="a-codigo">${a.vista.lineas.map((l) => `<span id="an-l${l.n}" class="${l.marcada ? "marcada" : ""}"><i>${l.n}</i>${esc(l.texto) || " "}</span>`).join("\n")}</pre>${a.vista.total > a.vista.lineas.length ? `<p class="a-sub">… y ${a.vista.total - a.vista.lineas.length} líneas más (el archivo es enorme).</p>` : ""}`
    : `<pre class="a-codigo hex">${a.vista.filas.map((f) => `<i>${f.pos}</i>  ${f.hex.padEnd(47)}  ${esc(f.ascii)}`).join("\n")}</pre>`;
  d.innerHTML = `<div class="a-an-cab"><h2>🔬 ${esc(a.nombre)}</h2><button type="button" class="a-btn sm ghost" data-x>✕</button></div>
    <div class="a-an-cuerpo">
      <div class="a-opinion ${op[0]}"><b>${op[1]}</b><span>${esc(a.opinion.texto)}</span><small>Es una ayuda: la decisión final es tuya.</small></div>
      <div class="a-an-datos">
        <div><small>Qué detectó el escudo</small><b>${esc(a.deteccion?.motivo || "Hoy ya no lo detectaría (¿regla actualizada?)")}</b></div>
        <div><small>Tipo real (por su contenido)</small><b>${esc(a.tipo_real)}</b></div>
        <div><small>Tamaño</small><b>${kb(a.bytes)}</b></div>
        <div><small>Entropía</small><b>${a.entropia} / 8</b><em>${a.entropia > 7.5 ? "muy alta: cifrado o comprimido" : a.entropia > 6 ? "media" : "normal (texto o datos simples)"}</em></div>
        <div class="ancho"><small>Huella SHA-256</small><code>${esc(a.sha256)}</code></div>
      </div>
      <div class="a-ia"><div class="a-ia-cab"><b>🤖 Segunda opinión de la IA</b><button type="button" class="a-btn sm pri" data-ia>Preguntarle a la IA</button></div>
        <div class="a-ia-res"><p class="a-sub">La IA lee el archivo completo y te dice si cree que es un virus o un falso positivo, qué líneas preocupan y por qué. Es un apoyo: tú decides.</p></div></div>
      <h3>🛡️ VirusTotal</h3><div class="a-vt">${vtHTML}</div>
      ${a.por_linea.length ? `<h3>📍 Líneas que activaron las reglas (${a.por_linea.length})</h3><ul class="a-lineas">${a.por_linea.map((x) => `<li><button type="button" class="a-ir" data-ir="${x.linea}">Línea ${x.linea} ↓</button> · ${esc(x.motivo)}<code>${esc(x.texto)}</code></li>`).join("")}</ul>` : ""}
      ${a.cadenas.length ? `<h3>🔗 Cadenas sospechosas dentro del archivo</h3><ul class="a-cadenas">${a.cadenas.map((c) => `<li><span class="a-chip">${esc(c.clase)}</span><code>${esc(c.valor)}</code></li>`).join("")}</ul>` : ""}
      <h3>👁️ Archivo completo (vista segura: no se ejecuta nada)${a.vista.tipo === "texto" ? ` · ${a.vista.total} líneas · <span class="a-leyenda"><i class="r"></i>regla del escudo <i class="ia"></i>señalada por la IA</span>` : ` · binario, primeros ${kb(a.vista.filas.length * 16)} de ${kb(a.vista.total_bytes || a.bytes)}`}</h3>${vista}
    </div>
    <div class="a-an-pie"><button type="button" class="a-btn" data-x>Cerrar</button><span style="flex:1"></span>
      <button type="button" class="a-btn peligro" data-an="bloquear">⛔ Es un virus: bloquear cuenta</button>
      <button type="button" class="a-btn pri" data-an="restaurar">♻️ Es falso positivo: restaurar</button></div>`;
  d.addEventListener("click", async (e) => {
    const ir = e.target.closest("[data-ir]");
    if (ir) { const l = d.querySelector(`#an-l${ir.dataset.ir}`); l?.scrollIntoView({ block: "center", behavior: "smooth" }); l?.classList.add("destello"); setTimeout(() => l?.classList.remove("destello"), 1600); return; }
    const ia = e.target.closest("[data-ia]");
    if (ia) {
      const res = d.querySelector(".a-ia-res");
      ia.disabled = true; ia.textContent = "La IA está leyendo el archivo…";
      try {
        const o = await api(`/api/admin/incidentes/${id}/analisis/ia`, {});
        const v = { virus: ["mal", "☣️ La IA cree que ES un virus"], falso_positivo: ["ok", "✅ La IA cree que es un FALSO POSITIVO"], dudoso: ["med", "🤔 La IA tiene dudas"] }[o.veredicto];
        res.innerHTML = `<div class="a-opinion ${v[0]}"><b>${v[1]} · confianza ${o.confianza}%</b><span>${esc(o.resumen || "")}</span>${o.recomendacion ? `<small>💡 ${esc(o.recomendacion)}</small>` : ""}</div>
          ${o.partes?.length ? `<ul class="a-lineas ia">${o.partes.map((p) => `<li>${p.linea ? `<button type="button" class="a-ir" data-ir="${Number(p.linea)}">Línea ${Number(p.linea)} ↓</button>` : ""} <span class="a-chip ${p.peligro === "alto" ? "rojo" : p.peligro === "medio" ? "nar" : ""}">${esc(p.peligro || "")}</span> ${esc(p.por_que || "")}</li>`).join("")}</ul>` : ""}`;
        for (const p of o.partes || []) d.querySelector(`#an-l${Number(p.linea)}`)?.classList.add("ia");
        ia.textContent = "Preguntar otra vez";
      } catch (error) { res.innerHTML = `<p class="a-err">${esc(error.message)}</p>`; ia.textContent = "Preguntarle a la IA"; }
      ia.disabled = false;
      return;
    }
    const sub = e.target.closest("[data-vt-subir]");
    if (sub) {
      if (!(await confirmar("¿Subir el archivo a VirusTotal?", { ok: "Subir", detalle: "Sus socios de seguridad podrán ver el archivo. No lo hagas si tiene datos privados." }))) return;
      sub.disabled = true;
      try { toast((await api(`/api/admin/incidentes/${id}/virustotal`, {})).mensaje); } catch (error) { toast(error.message); sub.disabled = false; }
      return;
    }
    const an = e.target.closest("[data-an]")?.dataset.an;
    if (!an) return;
    d.close();
    const tarjeta = document.querySelector(`[data-incidente="${id}"]`);
    const b = tarjeta?.querySelector(`[data-dec="${an === "restaurar" ? "ignorar" : "bloquear"}"]`);
    if (b) b.click();
    else if (an === "restaurar") { await api(`/api/admin/incidentes/${id}`, { decision: "ignorar" }); toast("Archivo restaurado."); despues?.(); }
  });
}

/** Conversación del aviso: lo que escribió la persona (web o correo) y tus respuestas. */
async function abrirConversacion(tarjeta) {
  const caja = tarjeta.querySelector(".a-conv");
  if (!caja.hidden) { caja.hidden = true; return; }
  caja.hidden = false;
  caja.innerHTML = '<p class="a-sub">Cargando…</p>';
  const pintar = (mensajes) => {
    caja.innerHTML = `${mensajes.length ? mensajes.map((m) => `<div class="a-msg ${m.autor}"><div>${m.texto === "(adjuntos)" ? "" : esc(m.texto).replace(/\n/g, "<br>")}${(m.adjuntos || []).length ? `<div class="a-adjuntos">${m.adjuntos.map((x) => x.tipo.startsWith("video/")
      ? `<video src="${esc(x.url)}" controls preload="metadata" aria-label="${esc(x.nombre)}"></video>` : `<a href="${esc(x.url)}" target="_blank" rel="noopener"><img src="${esc(x.url)}" alt="${esc(x.nombre)}" loading="lazy"></a>`).join("")}</div>` : ""}</div>
      <small>${m.autor === "admin" ? "Tú" : "Usuario"}${m.via === "correo" ? " · respondió por correo" : ""} · ${fecha(m.creado)}</small></div>`).join("")
      : '<p class="a-sub">Aún no hay mensajes. Puedes escribirle tú primero (le llega por correo y en su página de avisos).</p>'}
      <form class="a-conv-form"><textarea maxlength="2000" rows="2" required placeholder="Responder a la persona…" aria-label="Respuesta"></textarea><button class="a-btn pri sm" type="submit">Enviar</button></form>`;
    caja.querySelector("form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const area = caja.querySelector("textarea"), b = caja.querySelector("button[type=submit]");
      if (!area.value.trim()) return;
      b.disabled = true;
      try {
        await api(`/api/admin/incidentes/${tarjeta.dataset.incidente}/mensajes`, { texto: area.value.trim() });
        const r = await api(`/api/admin/incidentes/${tarjeta.dataset.incidente}/mensajes`);
        pintar(r.mensajes);
        toast("Respuesta enviada (también por correo).");
      } catch (error) { b.disabled = false; toast(error.message); }
    });
  };
  try {
    const r = await api(`/api/admin/incidentes/${tarjeta.dataset.incidente}/mensajes`);
    pintar(r.mensajes);
    tarjeta.querySelector(".a-nuevo")?.remove();
  } catch (error) { caja.innerHTML = `<p class="a-err">${esc(error.message)}</p>`; }
}

/** Botones de las alertas (en Alertas, Resumen y la ficha del usuario). */
async function accionAlerta(boton, despues) {
  const id = boton.closest("[data-incidente]").dataset.incidente;
  const dec = boton.dataset.dec;
  if (dec === "conversar") return abrirConversacion(boton.closest("[data-incidente]"));
  if (dec === "analizar") return abrirAnalisis(id, despues);
  if (dec === "eliminar_virus") {
    if (!(await confirmar("¿Eliminar este archivo para siempre?", { ok: "🗑️ Eliminar", peligro: true, detalle: "Se borra del servidor y ya no se podrá analizar ni restaurar. El aviso se queda en el historial de la persona." }))) return;
    await api(`/api/admin/incidentes/${id}/archivo`, null, "DELETE"); toast("Virus eliminado del servidor."); return despues();
  }
  if (dec === "ignorar" && boton.closest("[data-incidente]").querySelector(".a-cuarentena:not(.ok):not(.vencida)")) {
    return hojaForm({ titulo: "Ignorar y restaurar el archivo", boton: "♻️ Restaurar", cuerpo: `<p class="a-sub" style="margin-bottom:12px">El archivo vuelve a su proyecto y queda permitido (el antivirus ya no lo bloqueará para esta persona). Le llega un mensaje y un correo.</p>${campo("Mensaje para la persona (opcional)", '<textarea name="mensaje" placeholder="Ej.: Revisé tu archivo, es el ejemplo de clase. ¡Todo bien!"></textarea>')}`,
      enviar: async (v) => { await api(`/api/admin/incidentes/${id}`, { decision: "ignorar", mensaje: v.mensaje }); toast("Archivo restaurado en su proyecto."); despues(); } });
  }
  if (dec === "quitar") {
    if (!(await confirmar("¿Quitar esta falta?", { ok: "Quitar falta", detalle: "Ya no contará en el impacto de la persona." }))) return;
    await api(`/api/admin/incidentes/${id}`, null, "DELETE"); toast("Falta quitada."); return despues();
  }
  if (dec === "advertir") {
    return hojaForm({ titulo: "Advertir otra vez", boton: "Enviar advertencia", cuerpo: campo("Mensaje para la persona (opcional)", '<textarea name="mensaje" placeholder="Explica qué no debe volver a hacer"></textarea>'),
      enviar: async (v) => { await api(`/api/admin/incidentes/${id}`, { decision: "advertir", mensaje: v.mensaje }); toast("Advertencia enviada."); despues(); } });
  }
  if (dec === "bloquear") {
    return hojaForm({ titulo: "Bloquear la cuenta", boton: "Bloquear", peligro: true,
      cuerpo: `<p class="a-sub" style="margin-bottom:12px">Se cierran sus sesiones en todos sus dispositivos y le llega un correo con el motivo.</p>${campo("Motivo del bloqueo", '<textarea name="motivo">Subir o ejecutar contenido malicioso en CódigoCamp</textarea>')}`,
      enviar: async (v) => { await api(`/api/admin/incidentes/${id}`, { decision: "bloquear", motivo: v.motivo }); toast("Cuenta bloqueada."); despues(); } });
  }
  await api(`/api/admin/incidentes/${id}`, { decision: dec });
  toast(dec === "reenviar" ? "Correo reenviado." : "Listo.");
  despues();
}

async function alertas(estado = "pendiente") {
  cabecera("Alertas de seguridad", "Lo que bloqueó el escudo. Nada se bloquea solo: tú decides.");
  const r = await api(`/api/admin/incidentes?estado=${encodeURIComponent(estado)}`);
  const filtros = [["pendiente", "Pendientes"], ["advertido", "Advertidas"], ["bloqueado", "Bloqueadas"], ["ignorado", "Ignoradas"], ["todos", "Todas"]];
  vista.innerHTML = `<div class="a-herr"><div class="a-seg" id="filtroAl">${filtros.map(([v, t]) => `<button type="button" data-v="${v}" class="${v === estado ? "on" : ""}">${t}</button>`).join("")}</div></div>
    <div id="listaAl">${r.incidentes.length ? r.incidentes.map((i) => tarjetaAlerta(i)).join("") : vacio("🛡️", "No hay alertas aquí.")}</div>`;
  $("filtroAl").addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b) location.hash = `alertas/${b.dataset.v}`; });
}

// =============================================================================== usuarios ====
const inicial = (n) => esc((n || "?").trim().charAt(0).toUpperCase());
/** Avatar de la persona: su foto de perfil si tiene; si no (o si no carga), la inicial. */
const avatarU = (u, grande = false) => `<span class="a-avatar${grande ? " grande" : ""}${u.foto ? " con-foto" : ""}" data-inicial="${inicial(u.nombre)}">${u.foto && /^\/api\/perfil\/foto\/\d+/.test(u.foto) ? `<img src="${esc(u.foto)}" alt="Foto de ${esc(u.nombre)}" loading="lazy" decoding="async">` : inicial(u.nombre)}</span>`;
// si una foto no carga, queda la inicial (sin onerror en línea: la política de seguridad lo prohíbe)
addEventListener("error", (e) => {
  const img = e.target;
  if (img?.tagName !== "IMG" || !img.parentElement?.classList.contains("con-foto")) return;
  const caja = img.parentElement;
  caja.classList.remove("con-foto");
  caja.textContent = caja.dataset.inicial || "?";
}, true);
async function usuarios(q = "", pagina = "1", filtro = "") {
  pagina = Number(pagina) || 1;
  cabecera("Usuarios", "Busca una cuenta para ver y editar su perfil");
  const r = await api(`/api/admin/usuarios?q=${encodeURIComponent(q)}&pagina=${pagina}&filtro=${encodeURIComponent(filtro)}`);
  const ir = (qq, pp, ff) => { location.hash = `usuarios/${encodeURIComponent(qq)}/${pp}/${encodeURIComponent(ff)}`; };
  vista.innerHTML = `<form class="a-herr" id="buscarU"><div class="a-buscar"><input id="qU" type="search" placeholder="Nombre, correo o alias" value="${esc(q)}" enterkeyhint="search"></div>
      <div class="a-seg" id="filtroU"><button type="button" data-f="" class="${!filtro ? "on" : ""}">Todos (${filtro ? "…" : r.total})</button><button type="button" data-f="bloqueados" class="${filtro ? "on" : ""}">Bloqueados</button></div></form>
    <div class="a-usuarios">${r.usuarios.map((u) => `<button type="button" class="a-usuario" data-ir="usuario/${u.id}">
      ${avatarU(u)}
      <span class="a-usuario-dat"><b>${esc(u.nombre)}${u.admin ? " 🛡️" : ""}</b><span>${esc(u.email)}${u.alias ? ` · @${esc(u.alias)}` : ""}</span></span>
      <span class="a-usuario-num"><span>Nv <b>${u.nivel}</b></span><span>💎 <b>${num(u.diamante)}</b></span><span>🔥 <b>${u.racha}</b></span>${impacto(u.impacto)}
        ${u.bloqueado ? '<span class="a-chip rojo">bloqueado</span>' : '<span class="a-chip verde">activo</span>'}</span></button>`).join("") || vacio("🔍", "No se encontró a nadie.")}</div>
    <div class="a-paginas">${pagina > 1 ? '<button class="a-btn sm" id="pAnt" type="button">← Anterior</button>' : ""}<span class="a-sub">Página ${pagina} de ${Math.max(1, Math.ceil(r.total / 50))}</span>${pagina * 50 < r.total ? '<button class="a-btn sm" id="pSig" type="button">Siguiente →</button>' : ""}</div>`;
  $("buscarU").addEventListener("submit", (e) => { e.preventDefault(); ir($("qU").value.trim(), 1, filtro); });
  $("filtroU").addEventListener("click", (e) => { const b = e.target.closest("[data-f]"); if (b) ir(q, 1, b.dataset.f); });
  $("pAnt")?.addEventListener("click", () => ir(q, pagina - 1, filtro));
  $("pSig")?.addEventListener("click", () => ir(q, pagina + 1, filtro));
}

let catalogoCos = null;
const traerCatalogo = async () => (catalogoCos ??= await api("/api/admin/cosmeticos"));

async function usuario(id, pestana = "cuenta") {
  const [r, { medallas: ms }] = await Promise.all([api(`/api/admin/usuarios/${id}`), api("/api/admin/medallas")]);
  const u = r.usuario, p = r.perfil || {};
  cabecera(u.nombre, u.email, "", "usuarios");
  const pestanas = [["cuenta", "✏️ Cuenta"], ["regalos", "🎁 Regalos"], ["seguridad", `🛡️ Seguridad${r.incidentes.length ? ` (${r.incidentes.length})` : ""}`], ["actividad", "🕒 Actividad"], ["archivos", "📁 Archivos"], ["datos", "🗂️ Datos"]];
  const numero = (name, valor, rapidos = []) => `<div class="a-numero"><button type="button" data-paso="-1">−</button><input type="number" inputmode="numeric" name="${name}" value="${valor ?? 0}" min="0"><button type="button" data-paso="1">+</button></div>
    ${rapidos.length ? `<div class="a-rapidos">${rapidos.map((n) => `<button type="button" class="a-btn sm ghost" data-suma="${n}">+${num(n)}</button>`).join("")}</div>` : ""}`;
  let cuerpo = "";
  if (pestana === "cuenta") {
    cuerpo = `<form id="formCuenta" class="a-tarjeta" novalidate>
      <div class="a-campos">
        <div class="todo a-aviso"><span>🔒</span><div><b>${esc(u.nombre)}${p.alias ? ` · @${esc(p.alias)}` : ""}</b><p>El nombre y el alias los eligió la persona: solo ella puede cambiarlos desde su perfil.</p></div></div>
        ${campo("💎 Diamantes", numero("diamante", p.diamante, [50, 100, 500, 1000]))}
        ${campo("⚡ XP total", numero("xp_total", p.xp_total, [50, 100, 500]))}
        ${campo("❤️ Vidas", numero("vidas", p.vidas))}
        ${campo("🧊 Salvarrachas (máx. 10)", numero("salvarrachas", p.salvarrachas))}
        ${campo("🔥 Racha actual (días)", numero("racha_actual", p.racha_actual))}
        ${campo("🏆 Racha máxima", numero("racha_maxima", p.racha_maxima))}
        ${campo("Mensaje para la persona (opcional)", '<textarea name="nota" placeholder="Ej.: ¡Gracias por reportar el error! Aquí tienes un regalo."></textarea>', "todo")}
        <div class="todo">${interruptor("avisar", "Avisarle por correo lo que cambió («🎁 Recibiste 500 diamantes»…)")}</div>
      </div>
      <p class="a-err" id="errCuenta"></p>
      <div style="display:flex;justify-content:flex-end;margin-top:8px"><button class="a-btn pri" type="submit">Guardar cambios</button></div></form>`;
  } else if (pestana === "regalos") {
    const cat = await traerCatalogo();
    const propios = new Set(r.cosmeticos);
    const porClave = Object.fromEntries(cat.catalogo.map((c) => [c.clave, c]));
    cuerpo = `<div class="a-rejilla">
      <section class="a-tarjeta"><div class="a-sec-cab"><h2>🏅 Medallas especiales</h2></div>
        <div class="a-lista">${r.medallas_especiales.map((m) => `<div class="a-fila"><span>${esc(m.icono)} <b>${esc(m.nombre)}</b> <small>${esc(m.motivo || "")}</small></span><button class="a-btn sm ghost" type="button" data-quitar-medalla="${m.id}">Quitar</button></div>`).join("") || '<p class="a-sub">Todavía no tiene medallas especiales.</p>'}</div>
        <form id="formMedalla" class="a-campos" style="margin-top:12px">
          ${campo("Dar medalla", `<select name="medalla_id" required><option value="">Elige una medalla…</option>${ms.filter((m) => m.activa).map((m) => `<option value="${m.id}">${esc(m.icono)} ${esc(m.nombre)}${m.mes ? ` (medalla de ${esc(MES_NOMBRE(m.mes))})` : ""}</option>`).join("")}</select>`)}
          ${campo("Motivo (opcional)", '<input name="motivo" maxlength="160" placeholder="Por reportar un error">')}
          <div class="todo" style="display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap">${interruptor("avisar", "Avisar por correo")}<button class="a-btn pri sm" type="submit">🏅 Dar medalla</button></div>
        </form>${ms.length ? "" : '<p class="a-sub">Crea medallas en <a href="#medallas">Medallas</a>.</p>'}</section>
      <section class="a-tarjeta"><div class="a-sec-cab"><h2>🎨 Cosméticos (${propios.size})</h2></div>
        <form id="formRegalo" class="a-campos">
          ${campo("Regalar cosmético", `<select name="clave" required><option value="">Elige un cosmético…</option>${Object.entries(TIPOS_COS).map(([t, n]) => `<optgroup label="${n}">${cat.catalogo.filter((c) => c.tipo === t && !propios.has(c.clave)).map((c) => `<option value="${esc(c.clave)}">${esc(c.nombre)} · ${esc(RAREZAS[c.rareza] || c.rareza)}</option>`).join("")}</optgroup>`).join("")}</select>`, "todo")}
          ${campo("Mensaje (opcional)", '<input name="nota" maxlength="300" placeholder="¡Feliz cumpleaños!">', "todo")}
          <div class="todo" style="display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap">${interruptor("avisar", "Avisar por correo")}<button class="a-btn pri sm" type="submit">🎁 Regalar</button></div>
        </form>
        <div class="a-lista" style="margin-top:12px;max-height:320px;overflow:auto">${r.cosmeticos.map((k) => `<div class="a-fila"><span><b>${esc(porClave[k]?.nombre || k)}</b> <small>${esc(TIPO_UNO[porClave[k]?.tipo] || "")}</small></span><button class="a-btn sm ghost" type="button" data-quitar-cos="${esc(k)}">Quitar</button></div>`).join("") || '<p class="a-sub">No tiene cosméticos.</p>'}</div>
      </section></div>`;
  } else if (pestana === "seguridad") {
    cuerpo = `<section class="a-tarjeta"><div class="a-sec-cab"><h2>Estado de la cuenta</h2>${impacto(u.impacto)}</div>
        ${r.bloqueo ? `<div class="a-aviso rojo"><span>⛔</span><div><b>Bloqueada desde ${fecha(r.bloqueo.desde)}</b><p>${esc(r.bloqueo.motivo || "Sin motivo")}</p></div></div>` : '<p class="a-sub" style="margin-bottom:12px">La cuenta está activa.</p>'}
        <div class="a-chips" style="gap:8px">
          ${u.admin ? '<span class="a-chip mor">Tu cuenta de administrador</span>' : u.bloqueado ? '<button class="a-btn ok" type="button" data-acc="desbloquear">✅ Desbloquear</button>' : '<button class="a-btn peligro" type="button" data-acc="bloquear">⛔ Bloquear</button>'}
          <button class="a-btn" type="button" data-acc="advertir">✉️ Advertir por correo</button>
          ${r.incidentes.length ? '<button class="a-btn" type="button" data-acc="limpiar">🧹 Quitar todas las faltas</button>' : ""}
        </div></section>
      <section class="a-sec"><div class="a-sec-cab"><h2>Faltas (${r.incidentes.length})</h2></div>${r.incidentes.map((i) => tarjetaAlerta(i, { enFicha: true })).join("") || vacio("✅", "Sin faltas.")}</section>`;
  } else if (pestana === "actividad") {
    cuerpo = `<section class="a-sec"><div class="a-sec-cab"><h2>Sesiones</h2></div><div class="a-tabla-w"><table class="a-tabla"><thead><tr><th>Dispositivo</th><th>IP</th><th>Método</th><th>Última vez</th><th></th></tr></thead><tbody>
        ${r.sesiones.map((s) => `<tr><td>${esc(s.dispositivo)}</td><td>${esc(s.ip)}</td><td>${esc(s.metodo)}</td><td>${fecha(s.ultima)}</td><td>${s.revocada ? '<span class="a-chip">cerrada</span>' : '<span class="a-chip verde">abierta</span>'}</td></tr>`).join("") || '<tr><td colspan="5" class="a-sub">Sin sesiones.</td></tr>'}</tbody></table></div></section>
      <section class="a-sec"><div class="a-sec-cab"><h2>Compras</h2></div><div class="a-lista">${r.compras.map((c) => `<div class="a-fila"><span><b>${esc(c.articulo)}</b></span><small>${num(c.precio)} 💎 · ${fecha(c.fecha)}</small></div>`).join("") || '<p class="a-sub">Sin compras.</p>'}</div></section>
      <section class="a-sec"><div class="a-sec-cab"><h2>Medallas del mes</h2></div><div class="a-chips">${r.medallas_mes.map((c) => `<span class="a-chip">${esc(c)}</span>`).join("") || '<span class="a-sub">Ninguna.</span>'}</div></section>`;
  } else if (pestana === "archivos") {
    cuerpo = await almacenUsuario(id);
  } else {
    const datos = (o) => `<div class="a-datos">${Object.entries(o || {}).map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(typeof v === "object" && v !== null ? JSON.stringify(v) : v ?? "—")}</b></div>`).join("")}</div>`;
    cuerpo = `<section class="a-tarjeta"><div class="a-sec-cab"><h2>Cuenta</h2></div>${datos(r.cuenta)}</section><section class="a-tarjeta a-sec"><div class="a-sec-cab"><h2>Perfil</h2></div>${datos(r.perfil)}</section>`;
  }
  vista.innerHTML = `<div class="a-ficha-cab">${avatarU(u, true)}<div><h2>${esc(u.nombre)} ${u.admin ? "🛡️" : ""}</h2>
      <div class="a-mini-stats"><span class="a-chip">Nivel ${u.nivel}</span><span class="a-chip cian">💎 ${num(u.diamante)}</span><span class="a-chip nar">🔥 ${u.racha} días</span>${u.alias ? `<span class="a-chip">@${esc(u.alias)}</span>` : ""}${u.google ? '<span class="a-chip">Google</span>' : ""}${u.bloqueado ? '<span class="a-chip rojo">bloqueado</span>' : ""}</div></div></div>
    <div class="a-tabs">${pestanas.map(([k, t]) => `<button type="button" data-tab="${k}" class="${k === pestana ? "on" : ""}">${t}</button>`).join("")}</div>${cuerpo}`;

  vista.querySelector(".a-tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (b) location.hash = `usuario/${id}/${b.dataset.tab}`; });
  const otraVez = () => usuario(id, pestana).catch(fallo);
  // Cuenta
  $("formCuenta")?.addEventListener("click", (e) => {
    const paso = e.target.closest("[data-paso],[data-suma]");
    if (!paso) return;
    const input = paso.closest(".a-campo").querySelector("input[type=number]");
    input.value = Math.max(0, Number(input.value || 0) + Number(paso.dataset.paso || paso.dataset.suma));
  });
  $("formCuenta")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = valores(e.target);
    try {
      const res = await api(`/api/admin/usuarios/${id}`, v, "PATCH");
      toast(res.cambios ? `Guardado.${res.correo ? " ✉️ Le enviamos un correo con los cambios." : ""}` : "No había cambios.");
      otraVez();
    } catch (x) { $("errCuenta").textContent = x.message; }
  });
  // Regalos
  $("formMedalla")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try { await api(`/api/admin/usuarios/${id}/medalla`, valores(e.target)); toast("🏅 Medalla entregada."); otraVez(); } catch (x) { fallo(x); }
  });
  $("formRegalo")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try { await api(`/api/admin/usuarios/${id}/regalar`, valores(e.target)); toast("🎁 Regalo enviado."); otraVez(); } catch (x) { fallo(x); }
  });
  if (pestana === "archivos") activarAlmacen(id, otraVez);
  vista.onclick = async (e) => {
    const qm = e.target.closest("[data-quitar-medalla]"), qc = e.target.closest("[data-quitar-cos]"), acc = e.target.closest("[data-acc]"), dec = e.target.closest("[data-dec]");
    if (e.target.closest("[data-alm]")) return;   // los botones del almacén tienen su propio manejador
    try {
      if (qm) { await api(`/api/admin/usuarios/${id}/quitar-medalla`, { medalla_id: qm.dataset.quitarMedalla }); toast("Medalla quitada."); otraVez(); }
      else if (qc) { if (await confirmar("¿Quitarle este cosmético?")) { await api(`/api/admin/usuarios/${id}/quitar-cosmetico`, { clave: qc.dataset.quitarCos }); toast("Cosmético quitado."); otraVez(); } }
      else if (dec) await accionAlerta(dec, otraVez);
      else if (acc?.dataset.acc === "bloquear") {
        hojaForm({ titulo: `Bloquear a ${u.nombre}`, boton: "Bloquear cuenta", peligro: true, cuerpo: `<p class="a-sub" style="margin-bottom:12px">Se cierran sus sesiones y le llega un correo con el motivo.</p>${campo("Motivo", '<textarea name="motivo" required></textarea>')}`,
          enviar: async (v) => { await api(`/api/admin/usuarios/${id}/bloquear`, v); toast("Cuenta bloqueada."); otraVez(); } });
      } else if (acc?.dataset.acc === "desbloquear") {
        hojaForm({ titulo: `Desbloquear a ${u.nombre}`, boton: "Desbloquear", cuerpo: `${campo("Mensaje (opcional)", '<textarea name="nota"></textarea>')}${interruptor("avisar", "Avisarle por correo")}`,
          enviar: async (v) => { await api(`/api/admin/usuarios/${id}/desbloquear`, v); toast("Cuenta desbloqueada."); otraVez(); } });
      } else if (acc?.dataset.acc === "advertir") {
        hojaForm({ titulo: "Advertencia por correo", boton: "Enviar advertencia", cuerpo: `${campo("Mensaje", '<textarea name="mensaje" required placeholder="Qué hizo y por qué no está permitido"></textarea>')}
          ${campo("Gravedad", `<select name="gravedad">${opciones([["baja", "Baja"], ["media", "Media"], ["alta", "Alta"], ["critica", "Crítica"]], "media")}</select>`)}`,
          enviar: async (v) => { await api(`/api/admin/usuarios/${id}/advertir`, v); toast("Advertencia enviada."); otraVez(); } });
      } else if (acc?.dataset.acc === "limpiar") {
        hojaForm({ titulo: "Quitar todas las faltas", boton: "Quitar faltas", cuerpo: `<p class="a-sub" style="margin-bottom:12px">Se borran sus ${r.incidentes.length} faltas y su impacto vuelve a 0.</p>${interruptor("avisar", "Avisarle por correo que se retiraron")}`,
          enviar: async (v) => { await api(`/api/admin/usuarios/${id}/limpiar-faltas`, v); toast("Faltas retiradas."); otraVez(); } });
      }
    } catch (x) { fallo(x); }
  };
}

// =============================================================================== tienda ====
let vigia = null;
function vistasPerezosas(raiz) {
  vigia?.disconnect();
  vigia = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { vigia.unobserve(e.target); const el = e.target; try { vistaPrevia(el, el.dataset.prev, el.dataset.tipo); } catch { /* nada */ } } }), { rootMargin: "200px" });
  raiz.querySelectorAll("[data-prev]").forEach((el) => vigia.observe(el));
}
async function tienda(filtro = "todos", q = "") {
  cabecera("Artículos de la tienda", "Precios, nombres, rarezas y visibilidad de todo", `<a class="a-btn sm" href="#disenar">🎨 <span class="txt">Diseñar</span></a><button class="a-btn pri sm" type="button" id="nuevoArt">＋ <span class="txt">Con premios</span></button>`);
  const [{ articulos }, { medallas: ms }, cat] = await Promise.all([api("/api/admin/tienda"), api("/api/admin/medallas"), traerCatalogo()]);
  registrarDisenos(cat.disenados.map((d) => ({ clave: d.clave, tipo: d.tipo, activo: d.activo, diseno: d.diseno })));
  const filtros = [["todos", "Todos"], ...Object.entries(TIPOS_COS), ["potenciador", "Potenciadores"], ["panel", "Creados por ti"], ["ocultos", "Ocultos"]];
  const pasa = (a) => (filtro === "todos" ? !a.oculto : filtro === "ocultos" ? !a.activo || a.oculto : filtro === "panel" ? a.origen !== "fabrica"
    : filtro === "potenciador" ? !TIPOS_COS[a.tipo] : a.tipo === filtro) && (!q || `${a.nombre} ${a.descripcion} ${a.clave}`.toLowerCase().includes(q.toLowerCase()));
  const lista = articulos.filter(pasa);
  const redisenados = new Set(cat.disenados.filter((x) => x.diseno?.reemplaza && x.activo).map((x) => x.diseno.reemplaza));
  const origen = { fabrica: "", panel: '<span class="a-chip verde">Con premios</span>', diseno: '<span class="a-chip verde">Diseñado</span>' };
  vista.innerHTML = `<div class="a-herr"><div class="a-buscar"><input id="qT" type="search" placeholder="Buscar artículo" value="${esc(q)}"></div></div>
    <div class="a-seg" id="filtroT" style="margin-bottom:14px">${filtros.map(([v, t]) => `<button type="button" data-v="${v}" class="${v === filtro ? "on" : ""}">${t}</button>`).join("")}</div>
    <div class="a-articulos">${lista.map((a) => `<article class="a-articulo ${a.activo ? "" : "apagado"}" data-art="${a.id}">
      ${TIPOS_COS[a.tipo] && a.tipo !== "codi" ? `<div class="vista" data-prev="${esc(a.clave)}" data-tipo="${esc(a.tipo)}"></div>` : a.extra?.imagen ? `<div class="a-articulo-ico"><img src="${esc(a.extra.imagen)}" alt="" style="width:76px;height:76px;object-fit:contain"></div>` : `<div class="a-articulo-ico">${esc(TIPOS_COS[a.tipo] ? "🤖" : a.icono || "🎁")}</div>`}
      <div class="a-articulo-cuerpo"><b>${esc(a.nombre)}</b><div class="a-chips">${rareza(a.rareza)}<span class="a-chip">${esc(TIPO_UNO[a.tipo] || a.tipo)}</span>${origen[a.origen]}${a.ajustado ? '<span class="a-chip ama">editado</span>' : ""}${redisenados.has(a.clave) ? '<span class="a-chip mor">🎨 rediseñado</span>' : ""}${a.activo ? "" : '<span class="a-chip rojo">oculto</span>'}</div>
        <p>${esc(a.descripcion)}</p><div style="display:flex;justify-content:space-between;gap:8px"><span class="a-precio">💎 ${num(a.precio)}</span><span class="a-sub" style="font-size:12.5px">${a.vendidos} vendidos</span></div></div>
      <div class="a-articulo-pie"><button class="a-btn sm" type="button" data-a="editar">✏️ Editar</button>
        ${a.origen === "fabrica" && TIPOS_COS[a.tipo] ? `<button class="a-btn sm ghost" type="button" data-a="redisenar" title="Rediseñar (cambia cómo se ve)">🎨</button>` : ""}
        <button class="a-btn sm ghost" type="button" data-a="visible">${a.activo ? "🙈" : "👁"}</button>
        ${a.origen === "fabrica" ? (a.ajustado || a.oculto ? '<button class="a-btn sm ghost" type="button" data-a="restaurar" title="Volver a los valores de fábrica">↩️</button>' : "") : '<button class="a-btn sm ghost" type="button" data-a="borrar" title="Eliminar">🗑</button>'}</div></article>`).join("") || vacio("🛒", "No hay artículos con ese filtro.")}</div>`;
  vistasPerezosas(vista);
  $("filtroT").addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b) location.hash = `tienda/${b.dataset.v}/${encodeURIComponent(q)}`; });
  $("qT").addEventListener("change", (e) => { location.hash = `tienda/${filtro}/${encodeURIComponent(e.target.value.trim())}`; });
  $("nuevoArt").addEventListener("click", () => formArticulo(null, ms));
  vista.onclick = async (e) => {
    const b = e.target.closest("[data-a]");
    if (!b) return;
    const a = articulos.find((x) => String(x.id) === b.closest("[data-art]").dataset.art);
    try {
      if (b.dataset.a === "editar") formArticulo(a, ms);
      else if (b.dataset.a === "redisenar") location.hash = `disenar/redisenar:${a.clave}`;
      else if (b.dataset.a === "visible") { await api(`/api/admin/tienda/${a.id}`, { activo: !a.activo }, "PATCH"); toast(a.activo ? "Oculto de la tienda." : "Visible en la tienda."); recargar(); }
      else if (b.dataset.a === "restaurar") { await api(`/api/admin/tienda/${a.id}/restaurar`, {}); toast("Volvió a los valores de fábrica."); recargar(); }
      else if (b.dataset.a === "borrar" && await confirmar(`¿Eliminar «${a.nombre}»?`, { peligro: true, ok: "Eliminar", detalle: a.origen === "diseno" ? "Se quita también a quienes lo tenían." : "Quien ya lo compró conserva lo que recibió." })) {
        await api(`/api/admin/tienda/${a.id}`, null, "DELETE"); catalogoCos = null; toast("Eliminado."); recargar();
      }
    } catch (y) { fallo(y); }
  };
}
function formArticulo(a, ms) {
  const premios = !a || a.origen === "panel";
  const ex = a?.extra || {};
  hojaForm({ titulo: a ? `Editar «${a.nombre}»` : "Nuevo artículo con premios", boton: a ? "Guardar" : "Crear artículo",
    cuerpo: `${a?.origen === "fabrica" ? '<p class="a-sub" style="margin-bottom:12px">Artículo de fábrica: tus cambios se guardan encima del código y puedes volver a los originales con ↩️.</p>' : ""}
      ${a?.origen === "diseno" ? `<p style="margin:0 0 12px"><a class="a-btn sm" href="#disenar/${esc(a.clave)}">🎨 Editar su diseño</a></p>` : ""}
      <div class="a-campos">
      ${campo("Nombre", `<input name="nombre" required maxlength="60" value="${esc(a?.nombre || "")}">`)}
      ${campo("Precio (💎)", `<input type="number" name="precio" min="0" max="1000000" value="${a?.precio ?? 100}">`)}
      ${campo("Rareza", `<select name="rareza">${opciones(Object.entries(RAREZAS), a?.rareza || "comun")}</select>`)}
      ${premios ? campo("Ícono (emoji)", `<input name="icono" maxlength="8" value="${esc(a?.icono || "🎁")}">`) : ""}
      ${campo("Descripción", `<textarea name="descripcion" maxlength="200">${esc(a?.descripcion || "")}</textarea>`, "todo")}
      ${premios ? `${campo("Da XP", `<input type="number" name="xp" min="0" value="${ex.xp || 0}">`)}${campo("Da vidas", `<input type="number" name="vidas" min="0" value="${ex.vidas || 0}">`)}
        ${campo("Da salvarrachas", `<input type="number" name="salvarrachas" min="0" value="${ex.salvarrachas || 0}">`)}
        ${campo("Da medalla", `<select name="medalla_id"><option value="">Ninguna</option>${ms.map((m) => `<option value="${m.id}" ${ex.medalla_id === m.id ? "selected" : ""}>${esc(m.icono)} ${esc(m.nombre)}</option>`).join("")}</select>`)}
        <div class="todo">${interruptor("permanente", "Solo se compra una vez", !!ex.permanente)}</div>` : ""}
      <div class="todo">${interruptor("activo", "Visible en la tienda", a ? a.activo : true)}</div></div>
      ${premios ? `<h3 style="margin:16px 0 10px;font-size:15px">Imagen y vitrina</h3><div class="a-campos" id="artImg"></div><div class="a-campos" id="artVit" style="margin-top:8px"></div>
        <div style="max-width:260px;margin:14px auto 0" id="artPrev"></div>` : ""}`,
    alAbrir: (form) => {
      if (!premios) return;
      const est = { imagen: ex.imagen || "", fuente: "", vitrina: { ...VIT_DEF, ...(ex.vitrina || {}) } };
      const previa = () => {
        const v = valores(form);
        const caja = form.querySelector("#artPrev");
        caja.innerHTML = `<div class="vit-card" data-base="rareza-${esc(v.rareza)}"><span class="producto-rango">${esc(RAREZAS[v.rareza] || "")}</span>
          <div class="vista ${est.imagen ? "vista-img" : ""}">${est.imagen ? `<img class="producto-img" src="${esc(est.imagen)}" alt="">` : `<span style="font-size:54px;line-height:130px">${esc(v.icono || "🎁")}</span>`}</div>
          <h3>${esc(v.nombre || "Sin nombre")}</h3><span class="vit-precio">💎 ${num(v.precio)}</span></div>`;
        adornarVitrina(caja.querySelector(".vit-card"), est.vitrina);
      };
      const pintar = () => {
        form.querySelector("#artImg").innerHTML = bloqueImagen(est.imagen, { texto: "Imagen (en vez del emoji)" });
        form.querySelector("#artVit").innerHTML = controlesVitrina(est.vitrina);
        previa();
      };
      form.__extra = est;
      pintar();
      form.addEventListener("click", async (e) => {
        const vs = e.target.closest("[data-vseg] [data-v]");
        if (vs) { est.vitrina.efecto = vs.dataset.v; pintar(); }
        if (e.target.closest("[data-editar-img]")) { const u = await editarImagen(est.fuente || est.imagen, IMG_TIPO.articulo).catch((x) => { fallo(x); return null; }); if (u) { est.imagen = u; pintar(); } }
        if (e.target.closest("[data-quitar-img]")) { est.imagen = ""; est.fuente = ""; pintar(); }
      });
      form.addEventListener("input", (e) => {
        const k = e.target.dataset.vit;
        if (k === "aura_on") est.vitrina.aura = e.target.checked ? form.querySelector("[data-vit=aura]").value : "";
        else if (k === "aura") { est.vitrina.aura = e.target.value; form.querySelector("[data-vit=aura_on]").checked = true; }
        else if (k) est.vitrina[k] = e.target.checked;
        previa();
      });
      form.addEventListener("change", async (e) => {
        if (!e.target.matches("[data-subir]") || !e.target.files[0]) return;
        try { const r = await elegirYEditar(e.target.files[0], IMG_TIPO.articulo); if (r) { est.imagen = r.imagen; est.fuente = r.fuente; pintar(); } } catch (x) { fallo(x); }
        e.target.value = "";
      });
    },
    enviar: async (v, form) => {
      if (form.__extra) { v.imagen = form.__extra.imagen; v.vitrina = form.__extra.vitrina; }
      if (a) await api(`/api/admin/tienda/${a.id}`, v, "PATCH"); else await api("/api/admin/tienda", v);
      toast(a ? "Artículo guardado." : "Artículo creado."); recargar();
    } });
}

// =============================================================================== diseñador de cosméticos ====
const VIT_DEF = { efecto: "ninguno", aura: "", brillo: false, destellos: false };
const DIS_DEF = {
  fondo: { estilo: "aurora", colores: ["#0b1026", "#7c3aed", "#22d3ee"], imagen: "", animacion: "nieve", capa: "ninguna", oscurecer: 0, oscuro: true,
    modo: "cubrir", movil: "recortar", mosaico: 160, movimiento: "ninguno", desenfoque: 0, stickers: [], lluvia: "ninguna", lluvia_emojis: "⭐ ✨ 💜", lluvia_cantidad: 18 },
  tema: { acc: "#f472b6", acc2: "#be185d", cy: "#38bdf8", fuente: "sistema", neon: false, fluir: false },
  marco: { estilo: "aro", colores: ["#22d3ee", "#a855f7", "#f472b6"], gira: true, velocidad: 5, brillo: true, imagen: "", grosor: 4, orbita: false, pulso: false, insignia: null },
  cursor: { tam: 32, partes: {
    normal: { tipo: "flecha_emoji", c1: "#ffffff", c2: "#0f172a", emoji: "🚀", forma: "estrella", punta: "esquina", imagen: "" },
    mano: { tipo: "mano", c1: "#ffffff", c2: "#0f172a", emoji: "👆", forma: "estrella", punta: "esquina", imagen: "" },
    texto: { tipo: "barra", c1: "#ffffff", c2: "#0f172a", emoji: "✏️", forma: "estrella", punta: "centro", imagen: "" } } },
  efecto: { forma: "estrella", emoji: "✨", emojis: "", palabras: "+1 ¡Bien! 💯", colores: ["#facc15", "#22d3ee", "#a855f7"], cantidad: 10, imagen: "", tam: 28 },
  dedo: { forma: "punto", emoji: "⭐", emojis: "", palabras: "✨", colores: ["#22d3ee", "#a855f7"], cantidad: 8, imagen: "", tam: 22, modo: "particulas" },
  teclado: { estilo: "plano", bg: "#1e293b", fg: "#e2e8f0", borde: "#334155", enter: "#6366f1", fondo: "#0f172a", imagen: "", chispas: false },
  codi: { imagen: "", capa: "cabeza", x: 100, y: 40, tam: 90, girar: 0, anim: "ninguna", sinAntena: false },
};
const ANIMS = [["ninguna", "Quieta"], ["flotar", "Flotar"], ["girar", "Girar"], ["latido", "Latido"], ["rebotar", "Rebotar"], ["balanceo", "Balanceo"], ["parpadeo", "Parpadeo"], ["cruzar", "Cruzar la pantalla"], ["caer", "Caer como lluvia"], ["orbitar", "Dar vueltas (órbita)"]];
// Plantillas «legendarias»: un clic y queda un diseño completo (luego se ajusta lo que quieras)
const LEG = { efecto: "inclinar", brillo: true, destellos: true };
const PLANTILLAS = {
  fondo: [
    ["Nebulosa viva", ["#05010f", "#7c3aed", "#ec4899", "#22d3ee"], { estilo: "aurora", animacion: "nebulosa", capa: "estrellas", oscuro: true, vitrina: { ...LEG, aura: "#a855f7" } }],
    ["Synthwave", ["#12002b", "#5b21b6", "#f472b6"], { estilo: "lineal", animacion: "fugaces", capa: "rejilla", oscuro: true, vitrina: { ...LEG, aura: "#f472b6" } }],
    ["Hiperespacio", ["#000000", "#0c4a6e", "#38bdf8"], { estilo: "radial", animacion: "hiper", capa: "vineta", oscuro: true, vitrina: { ...LEG, aura: "#38bdf8" } }],
    ["Código Matrix", ["#000000", "#052e16", "#22c55e"], { estilo: "lineal", animacion: "matrix", capa: "escaneo", oscuro: true, vitrina: { efecto: "flotar", aura: "#22c55e", brillo: true, destellos: false } }],
    ["Agujero negro", ["#000000", "#1e1b4b", "#f59e0b"], { estilo: "radial", animacion: "agujero", capa: "brillo", oscuro: true, vitrina: { ...LEG, aura: "#f59e0b" } }],
    ["Lluvia de código", ["#020617", "#0f172a", "#38bdf8"], { estilo: "lineal", animacion: "ninguna", capa: "vineta", lluvia: "cae", lluvia_emojis: "0 1 </> {} ; ( ) =>", lluvia_cantidad: 30, oscuro: true, vitrina: { efecto: "flotar", aura: "#38bdf8", brillo: true, destellos: false } }],
    ["Fiesta de pizza", ["#7c2d12", "#ea580c", "#fde047"], { estilo: "diagonal", animacion: "ninguna", capa: "ninguna", lluvia: "remolino", lluvia_emojis: "🍕 🧀 🍅", lluvia_cantidad: 16, oscuro: true, vitrina: { efecto: "latido", aura: "#fde047", brillo: true, destellos: true } }],
    ["Burbujas mágicas", ["#0c4a6e", "#7c3aed", "#f0abfc"], { estilo: "aurora", animacion: "ninguna", capa: "brillo", lluvia: "sube", lluvia_emojis: "🫧 ✨ 💜 🦄", lluvia_cantidad: 22, oscuro: true, vitrina: { ...LEG, aura: "#f0abfc" } }],
    ["Atardecer en la playa", ["#1e1b4b", "#f97316", "#fde047"], { estilo: "lineal", animacion: "ninguna", capa: "brillo", lluvia: "flota", lluvia_emojis: "🌴 🐚 ☀️", lluvia_cantidad: 10, oscuro: true, vitrina: { efecto: "flotar", aura: "#f97316", brillo: true, destellos: false } }],
    ["Bosque de luciérnagas", ["#022c22", "#065f46", "#a3e635"], { estilo: "radial", animacion: "luciernagas", capa: "vineta", oscuro: true, vitrina: { ...LEG, aura: "#a3e635" } }],
    ["Sakura", ["#4a044e", "#db2777", "#fbcfe8"], { estilo: "aurora", animacion: "sakura", capa: "brillo", oscuro: true, vitrina: { ...LEG, aura: "#f9a8d4" } }],
    ["Océano profundo", ["#020617", "#0c4a6e", "#06b6d4"], { estilo: "lineal", animacion: "burbujas", capa: "vineta", lluvia: "sube", lluvia_emojis: "🐠 🐙 🫧 🐳", lluvia_cantidad: 12, oscuro: true, vitrina: { efecto: "flotar", aura: "#06b6d4", brillo: true, destellos: true } }],
    ["Navidad", ["#052e16", "#b91c1c", "#fef2f2"], { estilo: "diagonal", animacion: "nieve", capa: "brillo", lluvia: "cae", lluvia_emojis: "🎄 🎁 ❄️ ⭐", lluvia_cantidad: 14, oscuro: true, vitrina: { ...LEG, aura: "#ef4444" } }],
    ["Halloween", ["#0c0a09", "#7c2d12", "#f97316"], { estilo: "radial", animacion: "ninguna", capa: "vineta", lluvia: "remolino", lluvia_emojis: "🎃 👻 🦇 🕸️", lluvia_cantidad: 14, oscuro: true, vitrina: { ...LEG, aura: "#f97316" } }],
    ["Volcán", ["#1c0a00", "#9a3412", "#facc15"], { estilo: "radial", animacion: "luciernagas", capa: "brillo", lluvia: "sube", lluvia_emojis: "🔥 ✨", lluvia_cantidad: 16, oscuro: true, vitrina: { efecto: "latido", aura: "#f97316", brillo: true, destellos: true } }],
    ["Galaxia de corazones", ["#1e0533", "#9d174d", "#f0abfc"], { estilo: "aurora", animacion: "fugaces", capa: "estrellas", lluvia: "flota", lluvia_emojis: "💜 💖 ✨", lluvia_cantidad: 14, oscuro: true, vitrina: { ...LEG, aura: "#f0abfc" } }],
    ["Retro arcade", ["#0f0326", "#4c1d95", "#22d3ee"], { estilo: "lineal", animacion: "ninguna", capa: "escaneo", lluvia: "cae", lluvia_emojis: "👾 🕹️ ⭐ 🍒", lluvia_cantidad: 12, oscuro: true, vitrina: { efecto: "inclinar", aura: "#22d3ee", brillo: true, destellos: false } }],
    ["Cielo de día", ["#0ea5e9", "#7dd3fc", "#f0f9ff"], { estilo: "lineal", animacion: "ninguna", capa: "ninguna", lluvia: "flota", lluvia_emojis: "☁️ 🕊️ ☀️", lluvia_cantidad: 9, oscuro: false, vitrina: { efecto: "flotar", aura: "#7dd3fc", brillo: false, destellos: false } }],
  ],
  tema: [
    ["Arcade", ["#f43f5e", "#22d3ee", "#facc15"], { acc: "#f43f5e", acc2: "#9f1239", cy: "#22d3ee", fuente: "pixel", neon: true, fluir: true, vitrina: { ...LEG, aura: "#f43f5e" } }],
    ["Cuaderno", ["#2563eb", "#93c5fd", "#fbbf24"], { acc: "#2563eb", acc2: "#1e3a8a", cy: "#f59e0b", fuente: "manuscrita", neon: false, fluir: false, vitrina: { efecto: "flotar", aura: "", brillo: false, destellos: false } }],
    ["Hacker", ["#22c55e", "#14532d", "#a3e635"], { acc: "#22c55e", acc2: "#14532d", cy: "#a3e635", fuente: "mono", neon: true, fluir: false, vitrina: { efecto: "inclinar", aura: "#22c55e", brillo: true, destellos: false } }],
    ["Realeza", ["#a855f7", "#f59e0b", "#fde68a"], { acc: "#a855f7", acc2: "#581c87", cy: "#f59e0b", fuente: "elegante", neon: false, fluir: true, vitrina: { ...LEG, aura: "#f59e0b" } }],
    ["Océano", ["#0891b2", "#164e63", "#5eead4"], { acc: "#0891b2", acc2: "#164e63", cy: "#5eead4", fuente: "redondeada", neon: false, fluir: true, vitrina: { efecto: "flotar", aura: "#0891b2", brillo: true, destellos: false } }],
    ["Atardecer", ["#f97316", "#9a3412", "#facc15"], { acc: "#f97316", acc2: "#9a3412", cy: "#facc15", fuente: "redondeada", neon: false, fluir: true, vitrina: { ...LEG, aura: "#f97316" } }],
    ["Dulce", ["#ec4899", "#9d174d", "#a78bfa"], { acc: "#ec4899", acc2: "#9d174d", cy: "#a78bfa", fuente: "manuscrita", neon: false, fluir: true, vitrina: { efecto: "latido", aura: "#f9a8d4", brillo: true, destellos: true } }],
    ["Bosque", ["#16a34a", "#14532d", "#ca8a04"], { acc: "#16a34a", acc2: "#14532d", cy: "#ca8a04", fuente: "elegante", neon: false, fluir: false, vitrina: { efecto: "flotar", aura: "#16a34a", brillo: false, destellos: false } }],
    ["Medianoche neón", ["#8b5cf6", "#3b0764", "#22d3ee"], { acc: "#8b5cf6", acc2: "#3b0764", cy: "#22d3ee", fuente: "mono", neon: true, fluir: true, vitrina: { ...LEG, aura: "#8b5cf6" } }],
  ],
  marco: [
    ["Plasma", ["#f0abfc", "#6366f1", "#22d3ee", "#a3e635"], { estilo: "holo", gira: true, velocidad: 8, brillo: true, grosor: 5, orbita: true, pulso: false, vitrina: { ...LEG, aura: "#6366f1" } }],
    ["Neón cian", ["#22d3ee", "#a855f7"], { estilo: "neon", gira: false, velocidad: 4, brillo: true, grosor: 3, orbita: false, pulso: true, vitrina: { efecto: "latido", aura: "#22d3ee", brillo: true, destellos: false } }],
    ["Fuego azul", ["#0ea5e9", "#2563eb", "#e0f2fe"], { estilo: "fuego", gira: true, velocidad: 9, brillo: true, grosor: 5, orbita: false, pulso: false, vitrina: { ...LEG, aura: "#0ea5e9" } }],
    ["Diamante", ["#ecfeff", "#67e8f9", "#ffffff", "#a5f3fc"], { estilo: "aro", gira: true, velocidad: 6, brillo: true, grosor: 5, orbita: true, pulso: true, vitrina: { ...LEG, aura: "#a5f3fc" } }],
    ["Oro del jefe", ["#78350f", "#f59e0b", "#fde68a", "#d97706"], { estilo: "holo", gira: true, velocidad: 5, brillo: true, grosor: 6, orbita: true, pulso: true, vitrina: { ...LEG, aura: "#f59e0b" } }],
    ["Arcoíris", ["#ef4444", "#f59e0b", "#84cc16", "#22d3ee", "#a855f7"], { estilo: "holo", gira: true, velocidad: 6, brillo: true, grosor: 5, orbita: false, pulso: false, vitrina: { ...LEG, aura: "#a855f7" } }],
    ["Hielo", ["#e0f2fe", "#7dd3fc", "#ffffff"], { estilo: "neon", gira: false, velocidad: 4, brillo: true, grosor: 4, orbita: true, pulso: true, vitrina: { efecto: "flotar", aura: "#bae6fd", brillo: true, destellos: true } }],
    ["Lava", ["#7f1d1d", "#ef4444", "#facc15"], { estilo: "fuego", gira: true, velocidad: 7, brillo: true, grosor: 6, orbita: false, pulso: true, vitrina: { ...LEG, aura: "#ef4444" } }],
    ["Esmeralda", ["#064e3b", "#10b981", "#a7f3d0"], { estilo: "aro", gira: true, velocidad: 5, brillo: true, grosor: 5, orbita: true, pulso: false, vitrina: { ...LEG, aura: "#10b981" } }],
  ],
  teclado: [
    ["Teclas 3D", ["#334155"], { estilo: "3d", bg: "#334155", fg: "#f8fafc", borde: "#0f172a", enter: "#22c55e", fondo: "#0b1120", chispas: true, vitrina: { efecto: "inclinar", aura: "", brillo: true, destellos: false } }],
    ["Neón", ["#0f172a"], { estilo: "neon", bg: "#0f172a", fg: "#67e8f9", borde: "#22d3ee", enter: "#f472b6", fondo: "#020617", chispas: true, vitrina: { ...LEG, aura: "#22d3ee" } }],
    ["Cristal", ["#e0f2fe"], { estilo: "cristal", bg: "#e0f2fe", fg: "#0f172a", borde: "#bae6fd", enter: "#38bdf8", fondo: "#1e3a8a", chispas: false, vitrina: { efecto: "flotar", aura: "#bae6fd", brillo: true, destellos: false } }],
    ["Arcoíris", ["#ffffff"], { estilo: "arcoiris", bg: "#1e293b", fg: "#ffffff", borde: "#ffffff", enter: "#facc15", fondo: "#0f172a", chispas: true, vitrina: { ...LEG, aura: "#f472b6" } }],
    ["Sakura", ["#fce7f3"], { estilo: "cristal", bg: "#fce7f3", fg: "#831843", borde: "#f9a8d4", enter: "#ec4899", fondo: "#500724", chispas: true, vitrina: { efecto: "flotar", aura: "#f9a8d4", brillo: true, destellos: true } }],
    ["Matrix", ["#022c22"], { estilo: "neon", bg: "#022c22", fg: "#4ade80", borde: "#16a34a", enter: "#22c55e", fondo: "#000000", chispas: true, vitrina: { efecto: "inclinar", aura: "#22c55e", brillo: true, destellos: false } }],
    ["Oro", ["#78350f"], { estilo: "3d", bg: "#92400e", fg: "#fef3c7", borde: "#451a03", enter: "#f59e0b", fondo: "#1c0a00", chispas: true, vitrina: { ...LEG, aura: "#f59e0b" } }],
    ["Gboard oscuro", ["#3c4043"], { estilo: "plano", bg: "#3c4043", fg: "#e8eaed", borde: "#202124", enter: "#8ab4f8", fondo: "#202124", chispas: false, vitrina: { efecto: "ninguno", aura: "", brillo: false, destellos: false } }],
  ],
  efecto: [
    ["Fuegos artificiales", ["#f43f5e", "#facc15", "#22d3ee", "#a855f7", "#84cc16"], { forma: "estrella", cantidad: 18, vitrina: { ...LEG, aura: "#facc15" } }],
    ["Lluvia de monedas", ["#facc15", "#f59e0b"], { forma: "moneda", cantidad: 14, vitrina: { efecto: "latido", aura: "#f59e0b", brillo: true, destellos: true } }],
    ["Corazones", ["#f43f5e", "#f472b6", "#fda4af"], { forma: "corazon", cantidad: 12, vitrina: { efecto: "flotar", aura: "#f472b6", brillo: true, destellos: false } }],
    ["Palabras de ánimo", ["#facc15", "#22d3ee", "#f472b6"], { forma: "texto", palabras: "+1 ¡Bien! 💯 ¡Crack! ¡Eso!", cantidad: 9, vitrina: { efecto: "latido", aura: "#facc15", brillo: true, destellos: false } }],
    ["Onda neón", ["#22d3ee", "#a855f7", "#f472b6"], { forma: "onda", cantidad: 3, vitrina: { efecto: "inclinar", aura: "#22d3ee", brillo: true, destellos: false } }],
    ["Explosión de emojis", ["#facc15"], { forma: "emoji", emojis: "🎉 🚀 💥 ⭐ 🔥", cantidad: 14, vitrina: { ...LEG, aura: "#f97316" } }],
    ["Burbujas", ["#7dd3fc", "#c4b5fd", "#f0abfc"], { forma: "burbuja", cantidad: 12, vitrina: { efecto: "flotar", aura: "#7dd3fc", brillo: true, destellos: false } }],
    ["Confeti", ["#ef4444", "#facc15", "#22c55e", "#3b82f6", "#a855f7"], { forma: "cuadro", cantidad: 22, vitrina: { ...LEG, aura: "#facc15" } }],
    ["Píxeles retro", ["#22d3ee", "#f472b6", "#facc15"], { forma: "pixel", cantidad: 16, vitrina: { efecto: "inclinar", aura: "#f472b6", brillo: true, destellos: false } }],
    ["Código que vuela", ["#38bdf8", "#a3e635"], { forma: "texto", palabras: "{ } </> ; () => 01", cantidad: 10, vitrina: { efecto: "flotar", aura: "#38bdf8", brillo: true, destellos: false } }],
  ],
  dedo: [
    ["Polvo de estrellas", ["#e0f2fe", "#a78bfa", "#fde047"], { forma: "estrella", vitrina: { ...LEG, aura: "#a78bfa" } }],
    ["Píxeles arcoíris", ["#f43f5e", "#f59e0b", "#84cc16", "#22d3ee", "#a855f7"], { forma: "pixel", vitrina: { efecto: "inclinar", aura: "#22d3ee", brillo: true, destellos: false } }],
    ["Cometa", ["#fde047", "#f97316", "#ef4444"], { forma: "punto", cantidad: 14, vitrina: { ...LEG, aura: "#f97316" } }],
    ["Burbujas", ["#bae6fd", "#c4b5fd"], { forma: "burbuja", cantidad: 8, vitrina: { efecto: "flotar", aura: "#bae6fd", brillo: true, destellos: false } }],
    ["Corazones", ["#f43f5e", "#f9a8d4"], { forma: "corazon", cantidad: 8, vitrina: { efecto: "latido", aura: "#f43f5e", brillo: true, destellos: false } }],
    ["Monedas", ["#facc15", "#f59e0b"], { forma: "moneda", cantidad: 8, vitrina: { efecto: "girar", aura: "#facc15", brillo: true, destellos: true } }],
    ["Emojis felices", ["#facc15"], { forma: "emoji", emojis: "😄 🎉 ⭐ 🚀", cantidad: 8, vitrina: { ...LEG, aura: "#facc15" } }],
  ],
};
// Paletas listas (un toque cambia todos los colores del diseño)
const PALETAS = [
  ["Neón", ["#0b1026", "#a855f7", "#22d3ee", "#f472b6"]], ["Atardecer", ["#1e1b4b", "#f97316", "#facc15", "#ef4444"]], ["Océano", ["#020617", "#0c4a6e", "#06b6d4", "#a5f3fc"]],
  ["Bosque", ["#022c22", "#166534", "#84cc16", "#fef08a"]], ["Dulce", ["#fdf2f8", "#f9a8d4", "#c4b5fd", "#a5f3fc"]], ["Fuego", ["#1c0a00", "#b91c1c", "#f97316", "#fde047"]],
  ["Hielo", ["#f0f9ff", "#bae6fd", "#7dd3fc", "#e0e7ff"]], ["Oro", ["#1c1917", "#78350f", "#f59e0b", "#fde68a"]], ["Arcoíris", ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6"]],
  ["Monocromo", ["#030712", "#374151", "#9ca3af", "#f9fafb"]], ["Vaporwave", ["#2e1065", "#f472b6", "#67e8f9", "#fde68a"]], ["Café", ["#1c1410", "#78350f", "#d6a77a", "#fef3c7"]],
];
const claridad = (hex) => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; };
const azarDe = (lista) => lista[Math.floor(Math.random() * lista.length)];
/** 🎲 Sorpréndeme: un diseño al azar que combina bien (paleta + opciones del tipo). */
function disenoAlAzar(tipo, base) {
  const [, pal] = azarDe(PALETAS);
  const c = [...pal].sort(() => Math.random() - 0.5);
  const v = { efecto: azarDe(["inclinar", "flotar", "girar", "latido"]), aura: c[2], brillo: true, destellos: Math.random() < 0.5 };
  if (tipo === "fondo") return { ...base, estilo: azarDe(["lineal", "diagonal", "radial", "aurora"]), colores: pal.slice(0, 3), animacion: azarDe(Object.keys(NOMBRES_ANIM)), capa: azarDe(Object.keys(NOMBRES_CAPA)),
    lluvia: azarDe(["ninguna", "ninguna", "cae", "sube", "flota", "remolino"]), lluvia_emojis: azarDe(["⭐ ✨ 💫", "🌸 🌷 🌼", "🍕 🍩 🍦", "👾 🕹️ 💥", "❄️ ☃️ ⛄", "{ } </> ;", "🐱 🐶 🐰", "💎 👑 ✨"]), lluvia_cantidad: 10 + Math.floor(Math.random() * 16), oscuro: claridad(pal[0]) < 0.55, vitrina: v };
  if (tipo === "tema") return { ...base, acc: c[1], acc2: c[0], cy: c[2], fuente: azarDe(["sistema", "redondeada", "mono", "manuscrita", "pixel", "elegante"]), neon: Math.random() < 0.5, fluir: Math.random() < 0.5, vitrina: v };
  if (tipo === "marco") return { ...base, estilo: azarDe(["aro", "neon", "holo", "fuego"]), colores: c.slice(0, 3), gira: Math.random() < 0.7, velocidad: 3 + Math.floor(Math.random() * 7), brillo: true, grosor: 3 + Math.floor(Math.random() * 4), orbita: Math.random() < 0.5, pulso: Math.random() < 0.5, vitrina: v };
  if (tipo === "teclado") return { ...base, estilo: azarDe(["plano", "3d", "neon", "cristal", "arcoiris"]), bg: pal[1], fg: pal[3], borde: pal[0], enter: pal[2], fondo: pal[0], chispas: Math.random() < 0.6, vitrina: v };
  if (tipo === "efecto" || tipo === "dedo") return { ...base, forma: azarDe(["punto", "estrella", "burbuja", "cuadro", "corazon", "moneda", "pixel"]), colores: c.slice(0, 3), cantidad: tipo === "efecto" ? 8 + Math.floor(Math.random() * 14) : 6 + Math.floor(Math.random() * 8), vitrina: v };
  return { ...base, vitrina: v };
}
const NOMBRES_ANIM = { ninguna: "Sin animación", aurora: "Aurora (se mueve el degradado)", nieve: "Nieve", luciernagas: "Luciérnagas", lluvia: "Lluvia", burbujas: "Burbujas", sakura: "Pétalos de sakura", fugaces: "Estrellas fugaces", matrix: "Lluvia de código", hiper: "Hiperespacio", nebulosa: "Nebulosa", agujero: "Agujero negro" };
const NOMBRES_FORMA = { punto: "Puntos de luz", estrella: "Estrellas", burbuja: "Burbujas", cuadro: "Confeti", corazon: "Corazones", moneda: "Monedas", pixel: "Píxeles", emoji: "Emojis", imagen: "Tu imagen o GIF", texto: "Palabras (+1, ¡Bien!, 💯…)", onda: "Onda expansiva" };
const NOMBRES_CAPA = { ninguna: "Ninguna", vineta: "Viñeta (bordes oscuros)", rejilla: "Rejilla synthwave", estrellas: "Cielo estrellado", escaneo: "Líneas de pantalla retro", brillo: "Resplandor arriba" };
const NOMBRES_VIT = [["ninguno", "Quieto"], ["inclinar", "🧊 Inclinar 3D"], ["flotar", "🎈 Flotar"], ["girar", "🪙 Girar 3D"], ["latido", "💓 Latido"]];
// Tamaño y formato de la imagen que se usa en cada tipo
const IMG_TIPO = {
  // Tamaños pensados para pantallas de celular (2x/3x): el editor guarda hasta el doble si la foto tiene detalle
  fondo: { titulo: "Imagen de fondo", salida: [1920, 1200], formato: "jpg" },
  marco: { titulo: "Imagen del aro", salida: [512, 512], formas: true, forma: "circulo" },
  cursor: { titulo: "Imagen del puntero", salida: [64, 64], formas: true },
  efecto: { titulo: "Imagen de las partículas", salida: [160, 160], formas: true },
  dedo: { titulo: "Imagen del rastro", salida: [160, 160], formas: true },
  teclado: { titulo: "Imagen detrás del teclado", salida: [1600, 700], formato: "jpg" },
  articulo: { titulo: "Imagen del artículo", salida: [640, 640], formas: true, forma: "redondo" },
  sticker: { titulo: "Sticker o GIF para el fondo", salida: [768, 768], formas: true },
  insignia: { titulo: "Insignia del marco", salida: [384, 384], formas: true },
  codi: { titulo: "Accesorio de mascota", salida: [640, 640], formas: true },
  mascota: { titulo: "Mascota que sigue al mouse", salida: [384, 384], formas: true },
};

/** Clases de la vitrina (las mismas que usa la tienda). */
function clasesVitrina(v = {}) {
  const c = [];
  if (v.efecto && v.efecto !== "ninguno") c.push(`vit-${v.efecto}`, ...(v.efecto === "inclinar" && matchMedia("(pointer: coarse)").matches ? ["vit-balanceo"] : []));
  if (/^#[0-9a-f]{6}$/i.test(v.aura || "")) c.push("vit-aura");
  if (v.brillo) c.push("vit-brillo");
  if (v.destellos) c.push("vit-destellos");
  return c;
}
function adornarVitrina(card, v = {}) {
  card.className = `vit-card ${card.dataset.base || ""} ${clasesVitrina(v).join(" ")}`;
  card.style.setProperty("--vit-aura", /^#[0-9a-f]{6}$/i.test(v.aura || "") ? v.aura : "");
  card.querySelectorAll(".vit-destello").forEach((x) => x.remove());
  if (v.destellos) for (let i = 0; i < 6; i++) { const s = document.createElement("span"); s.className = "vit-destello"; s.style.cssText = `left:${8 + i * 15}%;bottom:${8 + (i % 3) * 14}%;animation-delay:${(i * 0.42).toFixed(2)}s`; card.append(s); }
  card.onpointermove = v.efecto === "inclinar" ? (e) => { if (e.pointerType !== "mouse") return; const r = card.getBoundingClientRect(); card.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 22}deg`); card.style.setProperty("--rx", `${(0.5 - (e.clientY - r.top) / r.height) * 18}deg`); } : null;
  card.onpointerleave = () => { card.style.removeProperty("--rx"); card.style.removeProperty("--ry"); };
}
/** Controles de la vitrina (cómo se presenta en la tienda). */
function controlesVitrina(v) {
  return `${campo("Movimiento en la tienda", `<div class="a-seg" data-vseg="efecto">${NOMBRES_VIT.map(([k, t]) => `<button type="button" data-v="${k}" class="${v.efecto === k ? "on" : ""}">${t}</button>`).join("")}</div>`, "todo")}
    <div class="a-interruptor-color"><label class="a-interruptor"><input type="checkbox" data-vit="aura_on" ${v.aura ? "checked" : ""}> Aura de color</label><input type="color" data-vit="aura" value="${esc(v.aura || "#facc15")}"></div>
    <div>${`<label class="a-interruptor"><input type="checkbox" data-vit="brillo" ${v.brillo ? "checked" : ""}> Brillo holográfico</label>`}</div>
    <div>${`<label class="a-interruptor"><input type="checkbox" data-vit="destellos" ${v.destellos ? "checked" : ""}> Destellos que suben</label>`}</div>`;
}
/** Bloque para subir, editar o quitar una imagen. */
function bloqueImagen(url, { redondo = false, texto = "Imagen", clave = "imagen", ayuda = "PNG, JPG, WEBP o GIF animado · hasta 15 MB · se recorta y se ajusta en el editor" } = {}) {
  return campo(texto, `<div class="a-subir">${url ? `<img src="${esc(url)}" alt=""${redondo ? ' class="redondo"' : ""}>` : ""}
    <label class="a-btn sm">📤 ${url ? "Cambiar" : "Subir"}<input type="file" data-subir="${clave}" accept="image/png,image/jpeg,image/webp,image/gif" hidden></label>
    ${url ? `<button type="button" class="a-btn sm" data-editar-img="${clave}">✏️ Editar</button><button type="button" class="a-btn sm ghost" data-quitar-img="${clave}">Quitar</button>` : ""}
    <small>${ayuda}</small></div>`, "todo");
}

async function disenar(clave = "") {
  catalogoCos = null;
  const cat = await traerCatalogo();
  registrarDisenos(cat.disenados.map((d) => ({ clave: d.clave, tipo: d.tipo, activo: d.activo, diseno: d.diseno })));
  // «Rediseñar» un cosmético de fábrica (#disenar/redisenar:fondo_aurora): si ya tiene rediseño, se abre ese
  const fabrica = clave.startsWith("redisenar:") ? cat.catalogo.find((c) => c.clave === clave.slice(10)) || null : null;
  const yaHecho = fabrica ? cat.disenados.find((x) => x.diseno?.reemplaza === fabrica.clave) : null;
  if (yaHecho) { location.hash = `disenar/${yaHecho.clave}`; return; }
  const actual = cat.disenados.find((d) => d.clave === clave) || null;
  const reemplaza = fabrica?.clave || actual?.diseno?.reemplaza || "";
  let tipo = actual?.tipo || fabrica?.tipo || "fondo";
  const nuevo = (t, base = {}) => ({ ...structuredClone(DIS_DEF[t]), ...structuredClone(base), vitrina: { ...VIT_DEF, ...(base.vitrina || {}) } });
  let d = nuevo(tipo, actual?.diseno);
  let parteSel = "normal";
  cabecera(reemplaza ? `Rediseño: ${actual?.nombre || fabrica?.nombre}` : actual ? `Diseño: ${actual.nombre}` : "Diseñar cosmético", "Fondos, temas, marcos, punteros, efectos, rastros y teclados · con imágenes, 3D y efectos legendarios", "", actual ? "tienda" : null);
  const colores = (lista, min, max) => `<div class="a-colores" id="colores">${lista.map((c, i) => `<label>${i + 1}<input type="color" data-color="${i}" value="${esc(c)}"></label>`).join("")}
      ${lista.length < max ? '<button type="button" class="a-btn sm ghost" data-mas-color>＋</button>' : ""}${lista.length > min ? '<button type="button" class="a-btn sm ghost" data-menos-color>−</button>' : ""}</div>${paletas()}`;
  const color = (k, t) => campo(t, `<input type="color" data-k="${k}" value="${esc(d[k])}">`);
  const seg = (k, lista) => `<div class="a-seg" data-seg="${k}">${lista.map(([v, t]) => `<button type="button" data-v="${v}" class="${d[k] === v ? "on" : ""}">${t}</button>`).join("")}</div>`;
  const toggle = (k, t) => `<div><label class="a-interruptor"><input type="checkbox" data-b="${k}" ${d[k] ? "checked" : ""}> ${t}</label></div>`;
  const plantillas = () => (PLANTILLAS[tipo] ? campo(`✨ Plantillas legendarias (${PLANTILLAS[tipo].length}) · un clic y luego ajustas`, `<div class="a-plantillas"><button type="button" data-azar class="a-azar"><i>🎲</i>Sorpréndeme</button>${PLANTILLAS[tipo].map(([n, c], i) => `<button type="button" data-plantilla="${i}"><i style="background:conic-gradient(${[...c, c[0]].join(",")})"></i>${esc(n)}</button>`).join("")}</div>`, "todo") : "");
  const paletas = () => `<div class="a-paletas">${PALETAS.map(([n, c], i) => `<button type="button" data-paleta="${i}" title="${esc(n)}"><i style="background:linear-gradient(90deg,${c.join(",")})"></i>${esc(n)}</button>`).join("")}</div>`;
  const panelTipo = () => {
    if (tipo === "fondo") return `${plantillas()}${campo("Estilo", seg("estilo", [["lineal", "Vertical"], ["diagonal", "Diagonal"], ["radial", "Círculo"], ["aurora", "Aurora"], ["imagen", "🖼 Imagen"]]), "todo")}
      ${d.estilo === "imagen" ? `${bloqueImagen(d.imagen, { texto: "Imagen o GIF de fondo" })}
        ${d.imagen ? `${campo("Cómo se pone", seg("modo", [["cubrir", "Cubrir todo"], ["mosaico", "Mosaico"], ["centrar", "Centrada"]]), "todo")}
        ${d.modo !== "mosaico" ? campo("📱 En el celular (pantalla vertical)", seg("movil", [["recortar", "Llenar la pantalla (nítida)"], ["ver_completa", "Verla completa (bordes difuminados)"]]), "todo") : ""}
        ${d.modo === "mosaico" ? campo(`Tamaño del mosaico (${d.mosaico}px)`, `<input type="range" min="24" max="800" data-k="mosaico" value="${d.mosaico}">`) : ""}
        ${campo("Movimiento de la imagen", `<select data-k="movimiento">${opciones([["ninguno", "Quieta"], ["zoom", "Zoom lento (efecto cine)"], ["paneo", "Paneo de lado a lado"], ["flotar", "Flotar"], ["latido", "Latido"]], d.movimiento)}</select>`)}
        ${campo(`Desenfoque (${d.desenfoque}px)`, `<input type="range" min="0" max="20" data-k="desenfoque" value="${d.desenfoque}">`)}` : ""}` : ""}
      ${campo(d.estilo === "imagen" ? "Color de respaldo" : "Colores", colores(d.colores, d.estilo === "imagen" ? 1 : 2, 4), "todo")}
      ${campo("Animación encima", `<select data-k="animacion">${opciones(Object.entries(NOMBRES_ANIM), d.animacion)}</select>`)}
      ${campo("Capa decorativa", `<select data-k="capa">${opciones(Object.entries(NOMBRES_CAPA), d.capa)}</select>`)}
      ${campo(`Oscurecer (${d.oscurecer}%) · ayuda a leer encima de imágenes claras`, `<input type="range" min="0" max="80" data-k="oscurecer" value="${d.oscurecer}">`, "todo")}
      ${toggle("oscuro", "Fondo oscuro (texto claro)")}
      ${campo("🌧️ Lluvia de emojis o palabras", `<select data-k="lluvia">${opciones([["ninguna", "Sin lluvia"], ["cae", "Caen del cielo"], ["sube", "Suben como burbujas"], ["flota", "Flotan en su sitio"], ["remolino", "Remolino"]], d.lluvia)}</select>`)}
      ${d.lluvia !== "ninguna" ? `${campo("Qué cae (emojis o palabras separados por espacio)", `<input data-k="lluvia_emojis" maxlength="80" value="${esc(d.lluvia_emojis)}" placeholder="🍕 🐱 </> 1 0">`)}
        ${campo(`Cantidad (${d.lluvia_cantidad})`, `<input type="range" min="4" max="40" data-k="lluvia_cantidad" value="${d.lluvia_cantidad}">`, "todo")}` : ""}
      ${campo(`✨ Stickers y GIFs encima del fondo (${d.stickers.length}/8)`, `<div class="a-stickers">${d.stickers.map((x, i) => `<div class="a-sticker">
          <img src="${esc(x.imagen)}" alt=""><div class="a-campos">
          ${campo(`Izquierda ↔ (${x.x}%)`, `<input type="range" min="0" max="100" data-st="${i}" data-sk="x" value="${x.x}">`)}${campo(`Arriba ↕ (${x.y}%)`, `<input type="range" min="0" max="100" data-st="${i}" data-sk="y" value="${x.y}">`)}
          ${campo(`Tamaño (${x.tam}%)`, `<input type="range" min="2" max="80" data-st="${i}" data-sk="tam" value="${x.tam}">`)}${campo(`Giro (${x.girar}°)`, `<input type="range" min="-180" max="180" data-st="${i}" data-sk="girar" value="${x.girar}">`)}
          ${campo(`Opacidad (${x.opacidad}%)`, `<input type="range" min="10" max="100" data-st="${i}" data-sk="opacidad" value="${x.opacidad}">`)}${campo("Animación", `<select data-st="${i}" data-sk="anim">${opciones(ANIMS, x.anim)}</select>`)}
          </div><div class="a-sticker-acc"><button type="button" class="a-btn sm" data-editar-img="sticker:${i}">✏️</button><button type="button" class="a-btn sm" data-dup-st="${i}" title="Duplicar">⧉</button><button type="button" class="a-btn sm ghost" data-quitar-img="sticker:${i}">🗑</button></div></div>`).join("")}
        ${d.stickers.length < 8 ? '<label class="a-btn sm">＋ Agregar imagen o GIF<input type="file" data-subir="sticker" accept="image/png,image/jpeg,image/webp,image/gif" hidden></label>' : ""}
        <small class="a-sub">Pon estrellas, personajes, logos o GIFs animados donde quieras: se ven en todas las páginas del estudiante.</small></div>`, "todo")}`;
    if (tipo === "codi") return `${bloqueImagen(d.imagen, { texto: "Imagen o GIF del accesorio (sombrero, gafas, alas, mascota…)", clave: "imagen" })}
      ${campo("Dónde va", seg("capa", [["cabeza", "🎩 Cabeza"], ["cara", "🕶️ Cara"], ["cuello", "🧣 Cuello"], ["atras", "🪽 Detrás"], ["frente", "🛹 Al frente"]]), "todo")}
      ${campo(`Izquierda ↔ (${d.x})`, `<input type="range" min="0" max="200" data-k="x" value="${d.x}">`)}${campo(`Arriba ↕ (${d.y})`, `<input type="range" min="-40" max="220" data-k="y" value="${d.y}">`)}
      ${campo(`Tamaño (${d.tam})`, `<input type="range" min="10" max="220" data-k="tam" value="${d.tam}">`)}${campo(`Giro (${d.girar}°)`, `<input type="range" min="-180" max="180" data-k="girar" value="${d.girar}">`)}
      ${campo("Animación", `<select data-k="anim">${opciones(ANIMS, d.anim)}</select>`)}${toggle("sinAntena", "Quitar la antena de Codi (para sombreros)")}`;
    if (tipo === "tema") return `${plantillas()}${color("acc", "Color principal")}${color("acc2", "Color oscuro")}${color("cy", "Color de acento")}
      ${campo("Tipo de letra", `<select data-k="fuente">${opciones([["sistema", "La de siempre"], ["redondeada", "Redondeada (amigable)"], ["mono", "De programador"], ["manuscrita", "Manuscrita"], ["pixel", "Pixel (videojuego)"], ["elegante", "Elegante"]], d.fuente)}</select>`)}
      ${toggle("neon", "Brillo neón en botones y títulos")}${toggle("fluir", "Degradado que se mueve en botones y barras (como los legendarios)")}`;
    if (tipo === "marco") return `${plantillas()}${campo("Estilo del aro", seg("estilo", [["aro", "Aro"], ["neon", "Neón"], ["holo", "Holográfico"], ["fuego", "Fuego"], ["imagen", "🖼 Imagen"]]), "todo")}
      ${d.estilo === "imagen" ? bloqueImagen(d.imagen, { redondo: true, texto: "Imagen del aro (se ve alrededor de la foto)" }) : ""}
      ${d.estilo !== "imagen" || d.brillo ? campo(d.estilo === "imagen" ? "Color del brillo" : "Colores del aro", colores(d.colores, 2, 6), "todo") : ""}
      ${toggle("gira", "Que gire")}${toggle("brillo", "Que brille")}${toggle("orbita", "Chispas en órbita")}${toggle("pulso", "Que lata (pulso de luz)")}
      ${campo(`Velocidad de giro (${d.velocidad})`, `<input type="range" min="1" max="10" data-k="velocidad" value="${d.velocidad}">`)}
      ${campo(`Grosor del aro (${d.grosor}px)`, `<input type="range" min="2" max="10" data-k="grosor" value="${d.grosor}">`)}
      ${bloqueImagen(d.insignia?.imagen || "", { texto: "👑 Insignia pegada al aro (imagen o GIF: corona, emblema, mascota…)", clave: "insignia" })}
      ${d.insignia ? `${campo("Posición", `<div class="a-seg" data-iseg="pos">${[["arriba", "Arriba"], ["abajo", "Abajo"], ["derecha", "Derecha"], ["izquierda", "Izquierda"]].map(([v, t]) => `<button type="button" data-v="${v}" class="${d.insignia.pos === v ? "on" : ""}">${t}</button>`).join("")}</div>`, "todo")}
        ${campo(`Tamaño (${d.insignia.tam}%)`, `<input type="range" min="15" max="90" data-ik="tam" value="${d.insignia.tam}">`)}${campo("Animación", `<select data-ik="anim">${opciones(ANIMS.slice(0, 4), d.insignia.anim)}</select>`)}` : ""}`;
    if (tipo === "cursor") {
      const p = d.partes[parteSel];
      const tipos = [["flecha", "➤ Flecha"], ["emoji", "😀 Solo emoji"], ["flecha_emoji", "➤😀 Flecha + emoji"], ["forma", "⭐ Forma"], ["imagen", "🖼 Imagen"], ["mano", "👆 Mano"], ["barra", "𝙸 Barra de texto"], ["sistema", "💻 La normal del equipo"]];
      const usaColor = ["flecha", "flecha_emoji", "forma", "mano", "barra"].includes(p.tipo);
      return `<div class="todo a-aviso"><span>🖱️</span><div><b>Solo se ve en PC</b><p>El puntero aparece cuando se usa mouse. En celulares y tabletas no existe el puntero: allí se ven los «Rastros».</p></div></div>${campo("Cada parte del puntero se diseña por separado", `<div class="a-seg" data-parte>${[["normal", "🖱️ Normal"], ["mano", "👆 Sobre botones y enlaces"], ["texto", "✏️ Sobre texto"]].map(([k, t]) => `<button type="button" data-v="${k}" class="${parteSel === k ? "on" : ""}">${t}</button>`).join("")}</div>`, "todo")}
        ${campo("Qué se ve", `<div class="a-seg a-seg-envuelve" data-pseg="tipo">${tipos.map(([v, t]) => `<button type="button" data-v="${v}" class="${p.tipo === v ? "on" : ""}">${t}</button>`).join("")}</div>`, "todo")}
        ${["emoji", "flecha_emoji"].includes(p.tipo) ? campo("Emoji", `<input data-pk="emoji" maxlength="8" value="${esc(p.emoji)}">`) : ""}
        ${p.tipo === "forma" ? campo("Forma", `<select data-pk="forma">${opciones([["estrella", "Estrella"], ["corazon", "Corazón"], ["circulo", "Bolita"], ["mira", "Mira"], ["rombo", "Diamante"], ["punto", "Punto con aro"], ["rayo", "Rayo"]], p.forma)}</select>`) : ""}
        ${p.tipo === "imagen" ? bloqueImagen(p.imagen, { texto: "Imagen del puntero (PNG con fondo transparente queda mejor)", clave: `parte:${parteSel}` }) : ""}
        ${usaColor ? `${campo("Relleno", `<input type="color" data-pk="c1" value="${esc(p.c1)}">`)}${campo("Borde", `<input type="color" data-pk="c2" value="${esc(p.c2)}">`)}` : ""}
        ${["emoji", "forma", "imagen", "mano"].includes(p.tipo) ? campo("¿Dónde está la punta?", `<div class="a-seg" data-pseg="punta">${[["esquina", "↖ Esquina"], ["centro", "⊙ Centro"]].map(([v, t]) => `<button type="button" data-v="${v}" class="${p.punta === v ? "on" : ""}">${t}</button>`).join("")}</div>`) : ""}
        ${campo(`Tamaño del puntero (${d.tam}px)`, `<input type="range" min="16" max="96" step="4" data-k="tam" value="${d.tam}">`, "todo")}
        <small class="a-sub todo">Pasa el mouse por la vista previa para probar cada parte. Los GIF se ven quietos en el puntero (los navegadores no animan punteros): para algo animado usa un Rastro «mascota».</small>`;
    }
    if (tipo === "dedo" && d.modo === "mascota") return `${campo("Tipo de rastro", seg("modo", [["particulas", "✨ Partículas"], ["mascota", "🐾 Mascota que te sigue"]]), "todo")}
      ${bloqueImagen(d.imagen, { texto: "Imagen o GIF de la mascota (sigue al mouse y al dedo)", clave: "imagen" })}
      ${campo(`Tamaño (${d.tam}px)`, `<input type="range" min="16" max="160" data-k="tam" value="${d.tam}">`, "todo")}`;
    if (tipo === "efecto" || tipo === "dedo") return `${tipo === "dedo" ? campo("Tipo de rastro", seg("modo", [["particulas", "✨ Partículas"], ["mascota", "🐾 Mascota que te sigue"]]), "todo") : ""}${plantillas()}${campo("Partículas", `<select data-k="forma">${opciones(Object.entries(NOMBRES_FORMA), d.forma)}</select>`)}
      ${d.forma === "emoji" ? campo("Emojis (uno o varios separados por espacio: salen al azar)", `<input data-k="emojis" maxlength="80" value="${esc(d.emojis || d.emoji)}" placeholder="🎉 ⭐ 💥 🚀">`, "todo") : ""}
      ${d.forma === "texto" ? campo("Palabras (separadas por espacio)", `<input data-k="palabras" maxlength="100" value="${esc(d.palabras)}" placeholder="+1 ¡Bien! 💯 Crack">`, "todo") : ""}
      ${d.forma === "imagen" ? `${bloqueImagen(d.imagen, { texto: "Imagen de cada partícula" })}${campo(`Tamaño (${d.tam}px)`, `<input type="range" min="12" max="64" data-k="tam" value="${d.tam}">`)}` : ""}
      ${!["emoji", "imagen"].includes(d.forma) ? campo(d.forma === "texto" ? "Colores de las palabras" : "Colores", colores(d.colores, 1, 6), "todo") : ""}
      ${tipo === "efecto" ? campo(`Cantidad por clic (${d.cantidad})`, `<input type="range" min="3" max="20" data-k="cantidad" value="${d.cantidad}">`, "todo") : ""}`;
    if (tipo === "teclado") return `${plantillas()}${campo("Estilo de las teclas", seg("estilo", [["plano", "Plano"], ["3d", "🧊 3D"], ["neon", "Neón"], ["cristal", "Cristal"], ["arcoiris", "🌈 Arcoíris"]]), "todo")}
      ${color("bg", "Teclas")}${color("fg", "Letras")}${color("borde", d.estilo === "neon" ? "Luz neón" : "Borde")}${color("enter", "Tecla Enter")}${color("fondo", "Fondo del teclado")}
      ${toggle("chispas", "Chispas al teclear")}${bloqueImagen(d.imagen, { texto: "Imagen detrás del teclado (opcional)" })}`;
    return "";
  };
  vista.innerHTML = `<div class="a-disenador">
    <form id="formDis" class="a-tarjeta" novalidate>
      ${actual ? "" : `<div class="a-seg" id="segCos" style="margin-bottom:14px">${Object.keys(DIS_DEF).map((t) => `<button type="button" data-t="${t}" class="${t === tipo ? "on" : ""}">${TIPO_UNO[t]}</button>`).join("")}</div>`}
      <div class="a-campos">
        ${reemplaza ? `<p class="a-aviso-med todo" style="margin:0">🏭 Rediseño de un cosmético de fábrica (<b>${esc(fabrica?.nombre || reemplaza)}</b>): se usa EN LUGAR del original y quien ya lo tiene lo ve así. No se vende aparte (el precio y el nombre de la tienda se cambian en Artículos). Para volver al original, apágalo.</p>` : ""}
        ${campo("Nombre", `<input name="nombre" required maxlength="50" value="${esc(actual?.nombre || fabrica?.nombre || "")}" placeholder="Atardecer neón">`)}
        ${campo("Precio (💎)", `<input type="number" name="precio" min="0" max="1000000" value="${actual?.precio ?? 300}">`)}
        ${campo("Rareza", `<select name="rareza">${opciones(Object.entries(RAREZAS), actual?.rareza || "raro")}</select>`)}
        <div style="align-self:end">${interruptor("activo", "A la venta", actual ? actual.activo : true)}</div>
        ${campo("Descripción", `<input name="descripcion" maxlength="200" value="${esc(actual?.descripcion || "")}" placeholder="Lo que verá el estudiante en la tienda">`, "todo")}
      </div>
      <h3 style="margin:18px 0 10px;font-size:15px">Diseño</h3>
      <div class="a-campos" id="panelTipo"></div>
      <h3 style="margin:18px 0 10px;font-size:15px">Vitrina en la tienda</h3>
      <div class="a-campos" id="panelVit"></div>
      <p class="a-err" id="errDis"></p>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;flex-wrap:wrap">${actual ? '<a class="a-btn ghost" href="#disenar">＋ Diseñar otro</a>' : ""}<button class="a-btn pri" type="submit">${actual ? "Guardar diseño" : "Crear y poner a la venta"}</button></div>
    </form>
    <div class="a-prev-caja"><div class="a-tarjeta" style="padding:12px"><div class="a-sec-cab" style="margin-bottom:10px"><h2 style="font-size:14px">Vista previa</h2><span class="a-sub" style="font-size:12px">Así se verá en la tienda</span></div><div id="previa"></div></div></div>
  </div>
  <section class="a-sec"><div class="a-sec-cab"><h2>Tus diseños (${cat.disenados.length})</h2></div>
    <div class="a-articulos">${cat.disenados.map((c) => `<article class="a-articulo ${c.activo ? "" : "apagado"}"><div class="vista" data-prev="${esc(c.clave)}" data-tipo="${esc(c.tipo)}"></div>
      <div class="a-articulo-cuerpo"><b>${esc(c.nombre)}</b><div class="a-chips">${rareza(c.rareza)}<span class="a-chip">${esc(TIPO_UNO[c.tipo])}</span></div><span class="a-precio">💎 ${num(c.precio)}</span></div>
      <div class="a-articulo-pie"><a class="a-btn sm" href="#disenar/${esc(c.clave)}">✏️ Editar</a></div></article>`).join("") || vacio("🎨", "Todavía no has diseñado cosméticos.")}</div></section>`;
  const form = $("formDis");
  if (tipo === "cursor" && !d.partes?.normal) d = nuevo("cursor");   // diseños viejos (flecha + emoji) pasan a partes
  const limpio = () => { const x = structuredClone(d); if (!x.imagen) delete x.fuente; if (reemplaza) x.reemplaza = reemplaza; else delete x.reemplaza; return x; };
  const previa = () => {
    probarDiseno({ clave: "a_vista_previa", tipo, diseno: limpio() });
    const v = valores(form);
    const caja = $("previa");
    caja.innerHTML = `<div class="vit-card" data-base="rareza-${esc(v.rareza)}"><span class="producto-rango">${esc(RAREZAS[v.rareza] || "")}</span>
      ${tipo === "marco" ? '<div class="a-prev-marco"><div class="vista" style="border:0;background:none;height:auto"></div></div>' : '<div class="vista"></div>'}
      <h3>${esc(v.nombre || "Sin nombre")}</h3><small>${esc(v.descripcion || TIPO_UNO[tipo])}</small><span class="vit-precio">💎 ${num(v.precio)} diamantes</span></div>`;
    const el = caja.querySelector(".vista");
    try { vistaPrevia(el, "a_vista_previa", tipo); } catch { /* nada */ }
    adornarVitrina(caja.querySelector(".vit-card"), d.vitrina);
    // Fondos: así se verá en un celular (pantalla vertical), para acomodar imagen y stickers también ahí.
    if (tipo === "fondo") {
      caja.insertAdjacentHTML("beforeend", '<div class="a-prev-movil" aria-label="Vista en celular"><div class="a-prev-movil-pantalla"><div class="vista"></div></div><small>📱 Así se ve en el celular</small></div>');
      try { vistaPrevia(caja.querySelector(".a-prev-movil .vista"), "a_vista_previa", tipo); } catch { /* nada */ }
    }
  };
  const pintar = () => { $("panelTipo").innerHTML = panelTipo(); $("panelVit").innerHTML = controlesVitrina(d.vitrina); previa(); };
  pintar();
  vistasPerezosas(vista);
  // Imágenes: «imagen» (la principal), «insignia» (marco), «sticker» (agregar uno) o «sticker:3» (uno de la lista)
  const opcionesImg = (clave) => (clave.startsWith("parte:") ? { titulo: "Imagen del puntero", salida: [64, 64], formas: true } : clave.startsWith("sticker") ? IMG_TIPO.sticker : clave === "insignia" ? IMG_TIPO.insignia
    : tipo === "codi" ? IMG_TIPO.codi : tipo === "dedo" && d.modo === "mascota" ? IMG_TIPO.mascota : IMG_TIPO[tipo]);
  const ponerImg = (clave, url, fuente) => {
    if (clave === "imagen") { d.imagen = url; if (fuente) d.fuente = fuente; }
    else if (clave === "insignia") d.insignia = { pos: "arriba", tam: 45, anim: "ninguna", ...(d.insignia || {}), imagen: url };
    else if (clave === "sticker") d.stickers.push({ imagen: url, x: 50, y: 30, tam: 18, anim: "flotar", opacidad: 100, girar: 0 });
    else if (clave.startsWith("sticker:")) d.stickers[Number(clave.split(":")[1])].imagen = url;
    else if (clave.startsWith("parte:")) d.partes[clave.split(":")[1]].imagen = url;
  };
  const imgDe = (clave) => (clave === "imagen" ? d.fuente || d.imagen : clave === "insignia" ? d.insignia?.imagen
    : clave.startsWith("parte:") ? d.partes[clave.split(":")[1]].imagen : d.stickers[Number(clave.split(":")[1])]?.imagen);
  const editar = async (clave) => {
    const url = await editarImagen(imgDe(clave), opcionesImg(clave)).catch((x) => { fallo(x); return null; });
    if (url) { ponerImg(clave, url); pintar(); toast("Imagen lista."); }
  };
  form.addEventListener("click", async (e) => {
    const t = e.target.closest("#segCos [data-t]");
    if (t) { tipo = t.dataset.t; d = nuevo(tipo); parteSel = "normal"; form.querySelectorAll("#segCos button").forEach((b) => b.classList.toggle("on", b === t)); pintar(); return; }
    const p = e.target.closest("[data-plantilla]");
    if (p) {
      const [n, c, extra] = PLANTILLAS[tipo][Number(p.dataset.plantilla)];
      d = nuevo(tipo, { ...d, ...structuredClone(extra), ...(["teclado", "tema"].includes(tipo) ? {} : { colores: [...c] }), imagen: extra.estilo === "imagen" ? d.imagen : d.imagen && tipo === "teclado" ? d.imagen : "" });
      if (!form.nombre.value) form.nombre.value = n;
      if (extra.vitrina?.destellos) form.rareza.value = "legendario";
      pintar(); return;
    }
    if (e.target.closest("[data-azar]")) { d = nuevo(tipo, { ...disenoAlAzar(tipo, d), imagen: d.imagen }); pintar(); return; }
    const pal = e.target.closest("[data-paleta]");
    if (pal) {
      const c = PALETAS[Number(pal.dataset.paleta)][1];
      if (Array.isArray(d.colores)) d.colores = c.slice(0, Math.max(d.colores.length, tipo === "fondo" && d.estilo === "imagen" ? 1 : 2));
      pintar(); return;
    }
    const pa = e.target.closest("[data-parte] [data-v]");
    if (pa) { parteSel = pa.dataset.v; pintar(); return; }
    const ps = e.target.closest("[data-pseg] [data-v]");
    if (ps) { d.partes[parteSel][ps.closest("[data-pseg]").dataset.pseg] = ps.dataset.v; pintar(); return; }
    const vs = e.target.closest("[data-vseg] [data-v]");
    if (vs) { d.vitrina.efecto = vs.dataset.v; pintar(); return; }
    const s = e.target.closest("[data-seg] [data-v]");
    if (s) { d[s.closest("[data-seg]").dataset.seg] = s.dataset.v; if (tipo === "fondo" && s.dataset.v === "imagen" && d.colores.length > 1) d.colores = d.colores.slice(0, 1); pintar(); return; }
    if (e.target.closest("[data-mas-color]")) { d.colores.push(d.colores.at(-1) || "#ffffff"); pintar(); }
    if (e.target.closest("[data-menos-color]")) { d.colores.pop(); pintar(); }
    const ed = e.target.closest("[data-editar-img]");
    if (ed) editar(ed.dataset.editarImg);
    const qu = e.target.closest("[data-quitar-img]");
    if (qu) {
      const k = qu.dataset.quitarImg;
      if (k === "imagen") { d.imagen = ""; delete d.fuente; } else if (k === "insignia") d.insignia = null;
      else if (k.startsWith("parte:")) { const p = d.partes[k.split(":")[1]]; p.imagen = ""; p.tipo = "flecha"; } else d.stickers.splice(Number(k.split(":")[1]), 1);
      pintar();
    }
    const du = e.target.closest("[data-dup-st]");
    if (du && d.stickers.length < 8) { const o = d.stickers[Number(du.dataset.dupSt)]; d.stickers.push({ ...o, x: Math.min(100, o.x + 12), y: Math.min(100, o.y + 8) }); pintar(); }
    const is = e.target.closest("[data-iseg] [data-v]");
    if (is && d.insignia) { d.insignia.pos = is.dataset.v; pintar(); }
  });
  form.addEventListener("input", (e) => {
    const el = e.target;
    if (el.dataset.color !== undefined) d.colores[Number(el.dataset.color)] = el.value;
    else if (el.dataset.k) d[el.dataset.k] = el.type === "range" ? Number(el.value) : el.value;
    else if (el.dataset.b) d[el.dataset.b] = el.checked;
    else if (el.dataset.pk) { d.partes[parteSel][el.dataset.pk] = el.value; previa(); if (el.tagName === "SELECT") pintar(); return; }
    else if (el.dataset.st !== undefined) { const x = d.stickers[Number(el.dataset.st)]; x[el.dataset.sk] = el.tagName === "SELECT" ? el.value : Number(el.value); const l = el.closest("label"); if (l && el.type === "range") l.firstChild.textContent = l.firstChild.textContent.replace(/\(.*\)/, `(${el.value}${["x", "y", "tam", "opacidad"].includes(el.dataset.sk) ? "%" : "°"})`); previa(); return; }
    else if (el.dataset.ik && d.insignia) { d.insignia[el.dataset.ik] = el.tagName === "SELECT" ? el.value : Number(el.value); previa(); return; }
    else if (el.dataset.vit) {
      const k = el.dataset.vit;
      if (k === "aura_on") d.vitrina.aura = el.checked ? form.querySelector("[data-vit=aura]").value : "";
      else if (k === "aura") { d.vitrina.aura = el.value; form.querySelector("[data-vit=aura_on]").checked = true; }
      else d.vitrina[k] = el.checked;
    } else if (["nombre", "precio", "descripcion", "rareza"].includes(el.name)) { previa(); return; }
    else return;
    if (el.type === "range" || el.tagName === "SELECT" || el.type === "checkbox") pintar(); else previa();
  });
  form.addEventListener("change", async (e) => {
    if (!e.target.matches("[data-subir]") || !e.target.files[0]) return;
    const clave = e.target.dataset.subir || "imagen";
    try {
      const r = await elegirYEditar(e.target.files[0], opcionesImg(clave));
      if (r) { ponerImg(clave, r.imagen, r.fuente); pintar(); toast("Imagen lista."); }
    } catch (x) { fallo(x); }
    e.target.value = "";
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = { ...valores(form), tipo, diseno: limpio() };
    try {
      const r = actual ? await api(`/api/admin/cosmeticos/${actual.id}`, v, "PATCH") : await api("/api/admin/cosmeticos", v);
      catalogoCos = null;
      toast(actual ? "Diseño guardado." : "¡Creado! Ya está a la venta en la tienda.");
      if (actual) recargar(); else location.hash = `disenar/${r.cosmetico.clave}`;
    } catch (x) { $("errDis").textContent = x.message; }
  });
}

// =============================================================================== medallas ====
const MED_DEF = { forma: "circulo", metal: "oro", c1: "#c4ff3d", c2: "#0ea5e9", centro: "emoji", emoji: "🏅", imagen: "", cinta: "v", cinta1: "#ef4444", cinta2: "#2563eb", texto: "", anim: "brillo", aura: true, estrellas: 0 };
const MED_PLANTILLAS = [
  ["Campeón dorado", { forma: "estrella", metal: "oro", c1: "#fde047", c2: "#b45309", emoji: "🏆", cinta: "v", cinta1: "#dc2626", cinta2: "#f59e0b", texto: "Campeón", anim: "brillo", aura: true, estrellas: 3 }],
  ["Cazador de bugs", { forma: "escudo", metal: "esmeralda", c1: "#86efac", c2: "#14532d", emoji: "🐛", cinta: "doble", cinta1: "#16a34a", cinta2: "#facc15", texto: "Bug hunter", anim: "latido", aura: true, estrellas: 0 }],
  ["Leyenda diamante", { forma: "rombo", metal: "diamante", c1: "#a5f3fc", c2: "#1e3a8a", emoji: "💎", cinta: "laurel", texto: "Leyenda", anim: "destellos", aura: true, estrellas: 5 }],
  ["Racha de fuego", { forma: "circulo", metal: "rubi", c1: "#fb923c", c2: "#7f1d1d", emoji: "🔥", cinta: "v", cinta1: "#f97316", cinta2: "#7f1d1d", texto: "100 días", anim: "girar", aura: true, estrellas: 0 }],
  ["Ingeniero", { forma: "engranaje", metal: "plata", c1: "#cbd5e1", c2: "#334155", emoji: "⚙️", cinta: "doble", cinta1: "#334155", cinta2: "#38bdf8", texto: "Maestro", anim: "girar", aura: false, estrellas: 2 }],
  ["Realeza", { forma: "corona", metal: "arcoiris", c1: "#f0abfc", c2: "#6d28d9", emoji: "👑", cinta: "laurel", texto: "Rey del código", anim: "flotar", aura: true, estrellas: 3 }],
];
const MED_MEDIDAS = [["encargos", "🗓️ Encargos del día superados"], ["xp", "⭐ XP ganada en el mes"], ["lecciones", "📚 Lecciones de Aprende"], ["niveles", "🎯 Niveles de retos"],
  ["perfectos", "💎 Niveles sin fallos"], ["dias", "📅 Días distintos practicando"], ["ia", "🤖 Preguntas al tutor de IA"], ["ejecuciones", "▶️ Veces que ejecuta código en Trabajo"]];
const MES_NOMBRE = (c) => { const [a, m] = String(c || "").split("-").map(Number); return a ? `${["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"][m - 1]} ${a}` : ""; };
const MES_CORTO = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];
/** Diseño «estilo Codi» (como las medallas del mes) a partir de la medalla de fábrica de un mes. */
const codiDeFabrica = (anio, mes) => { const f = disenoMedalla(anio, mes);
  return { forma: f.forma, c1: f.c1, c2: f.c2, borde: f.borde, cinta: f.cinta, cara: f.arte.codi || "feliz", acc: f.arte.acc || "", logo: f.arte.logo || "", adorno: f.adorno, etiqueta: `${MES_CORTO[mes - 1]} ${String(anio).slice(2)}` }; };
const nombreAcc = (k) => k.replace(/^(codi|temp)_/, "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) + (k.startsWith("temp_") ? " (temporada)" : "");
const CARA_TXT = { feliz: "😊 Feliz", fuego: "🔥 Con fuego", preocupado: "😟 Preocupado", alarma: "🚨 Alarma", dormido: "😴 Dormido", saludo: "👋 Saluda", pensando: "🤔 Pensando", triste: "😢 Triste",
  celebra: "🎉 Celebra", guino: "😉 Guiño", asombro: "😮 Asombro", ama: "😍 Enamorado", baila: "💃 Baila", tapa: "🙈 Se tapa", espia: "🕵️ Espía" };
const MED_ESTADO = { actual: ["Este mes", "verde"], pasada: ["Ya pasó", ""], proxima: ["Próxima", "cian"] };
const medExpTxt = (x) => { const t = (MED_MEDIDAS.find(([v]) => v === x.medida) || [, x.medida])[1]; return `${t}: <b>${num(x.meta)}</b>${x.diamante ? ` · ${num(x.diamante)} 💎` : ""}`; };
/** Dibujo de una medalla del mes en el panel: la diseñada aquí o la de fábrica (Codi con la temporada). */
const dibujoMes = (c, tam) => (c.diseno || c.personalizada_id ? medallaSVG({ nombre: c.nombre, icono: c.icono, color: c.color, diseno: c.diseno }, tam) : svgMedalla(c.numero, { anio: c.anio, tam, titulo: c.nombre }));
async function medallas(anioTxt) {
  estilosMedallas();
  const hoy = new Date();
  const anio = /^\d{4}$/.test(anioTxt || "") ? Number(anioTxt) : hoy.getFullYear();
  cabecera("Medallas", "Todas las medallas del mes (las de fábrica y las que diseñas) y las medallas especiales que entregas tú",
    '<button class="a-btn sm" type="button" id="nuevaMedMes">📅 <span class="txt">Nueva medalla del mes</span></button><button class="a-btn pri sm" type="button" id="nuevaMed">＋ <span class="txt">Nueva medalla especial</span></button>');
  const [{ medallas: ms }, cal] = await Promise.all([api("/api/admin/medallas"), api(`/api/admin/medallas/calendario?anio=${anio}`)]);
  ms.sort((a, b) => (b.mes || "").localeCompare(a.mes || "") || b.id - a.id);
  const especiales = ms.filter((m) => !m.mes);
  const apagadasMes = ms.filter((m) => m.mes && !m.activa);
  const actual = cal.meses.find((c) => c.estado === "actual");
  const tarjetaMes = (c) => {
    const [est, color] = MED_ESTADO[c.estado];
    return `<article class="a-mm ${c.estado}${c.antes_de_inicio ? " antes" : ""}" data-mm="${c.clave}">
      <div class="a-mm-cab"><b>${esc(c.mes)}</b>${c.estado === "pasada" ? "" : `<span class="a-chip ${color}">${est}</span>`}</div>
      <div class="a-mm-dibujo">${dibujoMes(c, 84)}</div>
      <strong>${esc(c.nombre)}</strong>
      <small>${esc(c.temporada)}</small>
      <div class="a-mm-chips">${c.personalizada_id ? '<span class="a-chip mor">🎨 Diseñada por ti</span>' : '<span class="a-chip">🏭 De fábrica</span>'}${c.antes_de_inicio ? '<span class="a-chip nar">Antes del lanzamiento</span>' : `<span class="a-chip">🏅 ${num(c.ganadores)}</span>`}</div>
      <div class="a-med-pie"><button class="a-btn sm" type="button" data-mm-acc="editar">✏️ Editar</button>${c.personalizada_id ? '<button class="a-btn sm ghost" type="button" data-mm-acc="fabrica" title="Volver a la de fábrica">↺</button>' : ""}</div></article>`;
  };
  const heroe = actual && anio === hoy.getFullYear() ? `<section class="a-mm-heroe">
      <div class="a-mm-heroe-dib">${dibujoMes(actual, 150)}</div>
      <div class="a-mm-heroe-txt"><span class="a-chip verde">📅 Medalla de este mes · ${esc(actual.mes)} ${actual.anio}</span>
        <h2>${esc(actual.nombre)}</h2><p class="a-sub">${esc(actual.temporada)} · ${actual.antes_de_inicio ? `Las medallas empiezan en ${esc(MES_NOMBRE(cal.desde))}` : (actual.ganadores ? `${num(actual.ganadores)} persona${actual.ganadores === 1 ? "" : "s"} ya la gan${actual.ganadores === 1 ? "ó" : "aron"}` : "Nadie la ha ganado todavía")}</p>
        <ul class="a-mm-exps">${actual.experiencias.map((x) => `<li>${medExpTxt(x)}</li>`).join("")}</ul>
        <div class="a-med-pie"><button class="a-btn pri sm" type="button" data-mm="${actual.clave}" data-mm-acc="editar">✏️ Editar la medalla de ${esc(actual.mes)}</button>${actual.personalizada_id ? `<button class="a-btn sm ghost" type="button" data-mm="${actual.clave}" data-mm-acc="fabrica">↺ Volver a la de fábrica</button>` : ""}</div></div></section>` : "";
  const tarjetaEsp = (m) => `<article class="a-med ${m.activa ? "" : "apagado"}" data-med="${m.id}">
      <div class="a-med-dibujo">${medallaSVG(m, 92)}</div><b>${esc(m.nombre)}</b><small>${esc(m.descripcion || "Sin descripción")}</small>
      ${m.mes ? `<span class="a-chip a-chip-mes">📅 ${esc(MES_NOMBRE(m.mes))} · apagada</span>` : `<span class="a-chip">${m.otorgadas} entregada${m.otorgadas === 1 ? "" : "s"}</span>`}
      <div class="a-med-pie"><button class="a-btn sm" type="button" data-m="editar">✏️ Editar</button><button class="a-btn sm ghost" type="button" data-m="activa" title="${m.activa ? "Ocultar" : "Activar"}">${m.activa ? "🙈" : "👁"}</button><button class="a-btn sm ghost" type="button" data-m="borrar" title="Borrar">🗑</button></div></article>`;
  vista.innerHTML = `${heroe}
    <section class="a-sec"><div class="a-sec-cab"><h2>📅 Medallas del mes ${anio}</h2>
      <div class="a-anios"><button class="a-btn sm ghost" type="button" data-anio="${anio - 1}" aria-label="Año anterior">‹ ${anio - 1}</button><b>${anio}</b><button class="a-btn sm ghost" type="button" data-anio="${anio + 1}" aria-label="Año siguiente">${anio + 1} ›</button>${anio !== hoy.getFullYear() ? `<button class="a-btn sm" type="button" data-anio="${hoy.getFullYear()}">Hoy</button>` : ""}</div></div>
      <p class="a-sub" style="margin:-4px 0 12px">Las 12 del año. Las de fábrica salen solas; pulsa <b>Editar</b> para cambiarle el nombre, el diseño o las experiencias a cualquiera (también a las de meses que ya pasaron).</p>
      <div class="a-mm-grid">${cal.meses.map(tarjetaMes).join("")}</div></section>
    <section class="a-sec"><div class="a-sec-cab"><h2>🏅 Medallas especiales <small class="a-sub">(las entregas tú o se ganan comprando un artículo)</small></h2></div>
      ${especiales.length ? `<div class="a-medallas">${especiales.map(tarjetaEsp).join("")}</div>` : vacioCodi("Todavía no has creado medallas especiales. ¡Diseña la primera, yo la estreno! 🏅", "saludo")}</section>
    ${apagadasMes.length ? `<section class="a-sec"><div class="a-sec-cab"><h2>🙈 Medallas del mes apagadas</h2></div><p class="a-sub" style="margin:-4px 0 12px">No se usan: ese mes tiene la de fábrica u otra activa. Actívala para volver a usarla.</p><div class="a-medallas">${apagadasMes.map(tarjetaEsp).join("")}</div></section>` : ""}`;
  const form = (m = null, delMes = false, pre = null) => {
    // pre: medalla del mes de fábrica que se va a personalizar (nombre, temporada y experiencias de ese mes)
    const esCodi = m?.diseno?.estilo === "codi";
    const d = { ...MED_DEF, ...(esCodi ? {} : m?.diseno || (m ? { emoji: m.icono, c1: m.color } : pre ? { emoji: pre.icono, texto: pre.mes.slice(0, 16) } : {})) };
    // «Estilo Codi» (como las del mes de fábrica): por defecto al editar una de fábrica o al crear una del mes
    const [anioBase, mesBase] = (m?.mes || pre?.clave || `${anio}-${String(anio === hoy.getFullYear() ? hoy.getMonth() + 1 : 1).padStart(2, "0")}`).split("-").map(Number);
    d.estilo = esCodi || pre || (!m && delMes) ? "codi" : "clasico";
    d.cd = esCodi ? { ...m.diseno } : codiDeFabrica(anioBase, mesBase);
    // medalla del mes: mes y experiencias (lista editable)
    const mesActual = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
    const mesD = { es: Boolean(m?.mes) || delMes || Boolean(pre), mes: m?.mes || pre?.clave || (anio === hoy.getFullYear() ? mesActual : `${anio}-01`),
      exps: (m?.experiencias?.length ? m.experiencias : pre?.experiencias?.length ? pre.experiencias : [{ medida: "encargos", meta: 20, diamante: 150 }, { medida: "xp", meta: 800, diamante: 120 }, { medida: "lecciones", meta: 20, diamante: 120 }]).map((x) => ({ ...x })) };
    const pintarMes = (f) => {
      const caja = f.querySelector("#medMes");
      caja.hidden = !mesD.es;
      caja.innerHTML = `<div class="a-campos">${campo("Mes de la medalla", `<input type="month" data-mes value="${esc(mesD.mes)}" required>`)}
        <p class="a-sub todo" style="margin:0">Para ganarla, la persona completa TODAS estas experiencias durante ese mes. Ninguna necesita tener amigos. Al ganarla recibe 500 💎, 150 XP, 5 vidas y 1 salvarrachas.</p></div>
        <div class="a-exps">${mesD.exps.map((x, i) => `<div class="a-exp" data-exp="${i}">
          <select data-ek="medida" aria-label="Experiencia">${MED_MEDIDAS.map(([v, t]) => `<option value="${v}" ${x.medida === v ? "selected" : ""}>${t}</option>`).join("")}</select>
          <label>Meta <input type="number" min="1" max="5000" data-ek="meta" value="${x.meta}"></label>
          <label>Premio 💎 <input type="number" min="0" max="2000" step="10" data-ek="diamante" value="${x.diamante}"></label>
          <button type="button" class="a-btn sm ghost" data-quitar-exp="${i}" aria-label="Quitar experiencia" ${mesD.exps.length < 2 ? "disabled" : ""}>✕</button></div>`).join("")}
        ${mesD.exps.length < 6 ? '<button type="button" class="a-btn sm" data-agregar-exp>＋ Agregar experiencia</button>' : ""}</div>`;
    };
    const seg = (k, lista) => `<div class="a-seg a-seg-envuelve" data-mseg="${k}">${lista.map(([v, t]) => `<button type="button" data-v="${v}" class="${d[k] === v ? "on" : ""}">${t}</button>`).join("")}</div>`;
    const cdSeg = (k, lista) => `<div class="a-seg a-seg-envuelve" data-cdseg="${k}">${lista.map(([v, t]) => `<button type="button" data-v="${v}" class="${(d.cd[k] || "") === v ? "on" : ""}">${t}</button>`).join("")}</div>`;
    const controlesCodi = () => `${campo("📅 Copiar el diseño de un mes (y luego lo cambias)", `<div class="a-plantillas a-meses-cd">${MES_CORTO.map((t, i) => `<button type="button" data-copiar-mes="${i + 1}">${svgMedalla(i + 1, { anio: anioBase, tam: 38 })}${t}</button>`).join("")}</div>`, "todo")}
      ${campo("Forma", cdSeg("forma", [["escudo", "🛡️ Escudo"], ["hexagono", "⬡ Hexágono"], ["octagono", "⯃ Octágono"], ["gota", "💧 Gota"]]), "todo")}
      ${campo("Colores (toca una paleta)", `<div class="a-pal-med">${ESTILO_MESES.PALETAS.map(([a, b2, c], i) => `<button type="button" data-paleta="${i}" style="background:linear-gradient(160deg,${a},${b2});box-shadow:inset 0 0 0 3px ${c}" aria-label="Paleta ${i + 1}" class="${d.cd.c1 === a && d.cd.c2 === b2 ? "on" : ""}"></button>`).join("")}</div>`, "todo")}
      ${campo("Color claro", `<input type="color" data-cd="c1" value="${esc(d.cd.c1)}">`)}${campo("Color oscuro", `<input type="color" data-cd="c2" value="${esc(d.cd.c2)}">`)}
      ${campo("Borde", `<input type="color" data-cd="borde" value="${esc(d.cd.borde)}">`)}${campo("Cinta", `<input type="color" data-cd="cinta" value="${esc(d.cd.cinta)}">`)}
      ${campo("En el centro", `<div class="a-seg" data-cdcentro><button type="button" data-v="codi" class="${d.cd.logo ? "" : "on"}">🤖 Codi</button><button type="button" data-v="logo" class="${d.cd.logo ? "on" : ""}">💻 Logo de un lenguaje</button></div>`, "todo")}
      ${d.cd.logo ? campo("Logo", `<select data-cd="logo">${ESTILO_MESES.LOGOS_M.map((l) => `<option value="${l}" ${d.cd.logo === l ? "selected" : ""}>${l}</option>`).join("")}</select>`)
        : `${campo("Cara de Codi", `<select data-cd="cara">${CARAS_CODI.map((c) => `<option value="${c}" ${d.cd.cara === c ? "selected" : ""}>${CARA_TXT[c] || c}</option>`).join("")}</select>`)}
          ${campo("Disfraz / accesorio", `<select data-cd="acc"><option value="">Sin accesorio</option>${ACCESORIOS_LISTA.map((k) => `<option value="${k}" ${d.cd.acc === k ? "selected" : ""}>${esc(nombreAcc(k))}</option>`).join("")}</select>`)}`}
      ${campo("Adornos a los lados", `<div class="a-seg a-seg-envuelve" data-cdseg="adorno">${["", ...ESTILO_MESES.ADORNOS].map((a) => `<button type="button" data-v="${esc(a)}" class="${(d.cd.adorno || "") === a ? "on" : ""}">${a ? esc(a) : "Ninguno"}</button>`).join("")}</div>`, "todo")}
      ${campo("…o escribe el tuyo", `<input data-cd="adorno" maxlength="4" value="${esc(d.cd.adorno || "")}" placeholder="✦">`)}
      ${campo("Texto de la cinta", `<input data-cd="etiqueta" maxlength="10" value="${esc(d.cd.etiqueta || "")}" placeholder="DIC 26">`)}`;
    const controles = () => `${campo("Estilo", `<div class="a-seg" data-estilo-med><button type="button" data-v="codi" class="${d.estilo === "codi" ? "on" : ""}">🤖 Como las del mes (Codi)</button><button type="button" data-v="clasico" class="${d.estilo === "clasico" ? "on" : ""}">🏅 Medalla clásica (emoji o imagen)</button></div>`, "todo")}
      ${d.estilo === "codi" ? controlesCodi() : controlesClasicos()}`;
    const controlesClasicos = () => `${m ? "" : campo("✨ Plantillas (un clic y luego ajustas)", `<div class="a-plantillas">${MED_PLANTILLAS.map(([t, x], i) => `<button type="button" data-mplant="${i}">${medallaSVG({ diseno: { ...MED_DEF, ...x, anim: "ninguna" } }, 40)}${esc(t)}</button>`).join("")}</div>`, "todo")}
      ${campo("Forma", seg("forma", FORMAS_MEDALLA), "todo")}${campo("Metal del borde", seg("metal", METALES_MEDALLA), "todo")}
      ${campo("Color de adentro", `<input type="color" data-mk="c1" value="${esc(d.c1)}">`)}${campo("Color de adentro (sombra)", `<input type="color" data-mk="c2" value="${esc(d.c2)}">`)}
      ${campo("En el centro", seg("centro", [["emoji", "😀 Emoji"], ["imagen", "🖼 Imagen o GIF en el centro"], ["completa", "🖼 Imagen o GIF en toda la medalla"]]), "todo")}
      ${d.centro !== "emoji" ? bloqueImagen(d.imagen, { texto: "Imagen o GIF (los GIF se mueven en la medalla)", clave: "medalla", redondo: d.centro === "imagen" }) : campo("Emoji", `<input data-mk="emoji" maxlength="8" value="${esc(d.emoji)}">`)}
      ${campo("Cinta", seg("cinta", [["ninguna", "Sin cinta"], ["v", "🎗️ En V"], ["doble", "Rayada"], ["laurel", "🌿 Laureles"]]), "todo")}
      ${d.cinta === "v" || d.cinta === "doble" ? `${campo("Color de la cinta 1", `<input type="color" data-mk="cinta1" value="${esc(d.cinta1)}">`)}${campo("Color de la cinta 2", `<input type="color" data-mk="cinta2" value="${esc(d.cinta2)}">`)}` : ""}
      ${campo("Letrero (opcional)", `<input data-mk="texto" maxlength="16" value="${esc(d.texto)}" placeholder="Campeón">`)}
      ${campo(`Estrellas arriba (${d.estrellas})`, `<input type="range" min="0" max="5" data-mk="estrellas" value="${d.estrellas}">`)}
      ${campo("Animación", seg("anim", ANIM_MEDALLA), "todo")}
      <div class="todo"><label class="a-interruptor"><input type="checkbox" data-mk="aura" ${d.aura ? "checked" : ""}> Aura de luz alrededor</label></div>`;
    hojaForm({ titulo: m ? "Editar medalla" : pre ? `Editar la medalla de ${pre.mes} ${pre.anio}` : delMes ? "Nueva medalla del mes" : "Nueva medalla especial", boton: m ? "Guardar" : pre ? "Guardar mi versión" : "Crear medalla", ancha: true,
      cuerpo: `<div class="a-med-editor"><div class="a-med-vista">${pre ? `<div class="a-med-antes">${svgMedalla(pre.numero, { anio: pre.anio, tam: 64 })}<small>La de fábrica</small></div>` : ""}<div id="medVista"></div><small class="a-sub">Así la verá el estudiante en su perfil</small></div>
        <div>${pre ? `<p class="a-aviso-med">🏭 Esta es la medalla de fábrica de <b>${esc(pre.mes)} ${pre.anio}</b>. Al guardar se usa tu versión en su lugar (quien ya la ganó la ve con el diseño nuevo). Puedes volver a la de fábrica cuando quieras con ↺.</p>` : ""}
          <div class="a-campos">${campo("Nombre", `<input name="nombre" required maxlength="50" value="${esc(m?.nombre || pre?.nombre || "")}" placeholder="Cazador de bugs">`)}
          ${campo("Descripción", `<input name="descripcion" maxlength="160" value="${esc(m?.descripcion || pre?.temporada || "")}" placeholder="Por reportar un error de la plataforma">`)}
          <div class="todo">${interruptor("activa", "Activa", m ? m.activa : true)}</div>
          <div class="todo"><div class="a-seg" data-tipo-med><button type="button" data-tm="especial" class="${mesD.es ? "" : "on"}">🏅 Especial (la entregas tú)</button><button type="button" data-tm="mes" class="${mesD.es ? "on" : ""}">📅 Medalla del mes</button></div></div></div>
          <div id="medMes" class="a-med-mes"></div>
          <h3 style="margin:16px 0 10px;font-size:15px">Diseño</h3><div class="a-campos" id="medCtrl"></div></div></div>`,
      alAbrir: (f) => {
        const pintarVista = () => { f.querySelector("#medVista").innerHTML = medallaSVG({ nombre: f.nombre.value, diseno: d.estilo === "codi" ? { estilo: "codi", ...d.cd } : d }, 170); };
        const pintar = () => { f.querySelector("#medCtrl").innerHTML = controles(); pintarVista(); };
        f.__diseno = d;
        f.__mes = mesD;
        pintar();
        pintarMes(f);
        f.addEventListener("click", async (e) => {
          const est = e.target.closest("[data-estilo-med] [data-v]");
          if (est) { d.estilo = est.dataset.v; pintar(); return; }
          const cm = e.target.closest("[data-copiar-mes]");
          if (cm) { d.cd = codiDeFabrica(anioBase, Number(cm.dataset.copiarMes)); pintar(); return; }
          const pa = e.target.closest("[data-paleta]");
          if (pa) { const [a, b2, c] = ESTILO_MESES.PALETAS[Number(pa.dataset.paleta)]; Object.assign(d.cd, { c1: a, c2: b2, borde: c, cinta: b2 }); pintar(); return; }
          const cc = e.target.closest("[data-cdcentro] [data-v]");
          if (cc) { d.cd.logo = cc.dataset.v === "logo" ? d.cd.logo || "python" : ""; pintar(); return; }
          const cs = e.target.closest("[data-cdseg] [data-v]");
          if (cs) { d.cd[cs.closest("[data-cdseg]").dataset.cdseg] = cs.dataset.v; pintar(); return; }
          const tm = e.target.closest("[data-tm]");
          if (tm) { mesD.es = tm.dataset.tm === "mes"; f.querySelectorAll("[data-tm]").forEach((b) => b.classList.toggle("on", b === tm)); pintarMes(f); return; }
          if (e.target.closest("[data-agregar-exp]")) { const usadas = new Set(mesD.exps.map((x) => x.medida)); mesD.exps.push({ medida: (MED_MEDIDAS.find(([v]) => !usadas.has(v)) || MED_MEDIDAS[0])[0], meta: 10, diamante: 100 }); pintarMes(f); return; }
          const qx = e.target.closest("[data-quitar-exp]");
          if (qx) { mesD.exps.splice(Number(qx.dataset.quitarExp), 1); pintarMes(f); return; }
          const pl = e.target.closest("[data-mplant]");
          if (pl) { const [t, x] = MED_PLANTILLAS[Number(pl.dataset.mplant)]; Object.assign(d, MED_DEF, x); if (!f.nombre.value) f.nombre.value = t; pintar(); return; }
          const sg = e.target.closest("[data-mseg] [data-v]");
          if (sg) { d[sg.closest("[data-mseg]").dataset.mseg] = sg.dataset.v; pintar(); return; }
          if (e.target.closest("[data-editar-img=medalla]")) { const u = await editarImagen(d.imagen, { titulo: "Imagen de la medalla", salida: [512, 512], formas: true, forma: d.centro === "imagen" ? "circulo" : "cuadro" }).catch((x) => { fallo(x); return null; }); if (u) { d.imagen = u; pintar(); } }
          if (e.target.closest("[data-quitar-img=medalla]")) { d.imagen = ""; d.centro = "emoji"; pintar(); }
        });
        f.addEventListener("input", (e) => {
          if (e.target.matches("[data-mes]")) { mesD.mes = e.target.value; return; }
          const ek = e.target.dataset.ek;
          if (ek) { const x = mesD.exps[Number(e.target.closest("[data-exp]").dataset.exp)]; x[ek] = ek === "medida" ? e.target.value : Number(e.target.value); return; }
          const ck = e.target.dataset.cd;
          if (ck) { d.cd[ck] = e.target.value; if (e.target.tagName === "SELECT") pintar(); else pintarVista(); return; }
          const k = e.target.dataset.mk;
          if (k) { d[k] = e.target.type === "checkbox" ? e.target.checked : e.target.type === "range" ? Number(e.target.value) : e.target.value; if (e.target.type === "range") pintar(); else pintarVista(); }
          else if (e.target.name === "nombre") pintarVista();
        });
        f.addEventListener("change", async (e) => {
          if (!e.target.matches("[data-subir=medalla]") || !e.target.files[0]) return;
          try { const r = await elegirYEditar(e.target.files[0], { titulo: "Imagen de la medalla", salida: [512, 512], formas: true, forma: d.centro === "imagen" ? "circulo" : "cuadro" }); if (r) { d.imagen = r.imagen; pintar(); } } catch (x) { fallo(x); }
          e.target.value = "";
        });
      },
      enviar: async (v, f) => {
        v.diseno = d.estilo === "codi" ? { estilo: "codi", ...d.cd } : f.__diseno;
        v.mes = f.__mes.es ? f.__mes.mes : "";
        v.experiencias = f.__mes.es ? f.__mes.exps : [];
        if (m) await api(`/api/admin/medallas/${m.id}`, v, "PATCH"); else await api("/api/admin/medallas", v);
        toast("Medalla guardada."); recargar();
      } });
  };
  $("nuevaMed").addEventListener("click", () => form());
  $("nuevaMedMes")?.addEventListener("click", () => form(null, true));
  vista.onclick = async (e) => {
    if (e.target.closest("[data-codi-accion]")) { form(); return; }
    const an = e.target.closest("[data-anio]");
    if (an) { location.hash = `#medallas/${an.dataset.anio}`; return; }
    const mm = e.target.closest("[data-mm-acc]");
    if (mm) {
      const c = cal.meses.find((x) => x.clave === (mm.dataset.mm || mm.closest("[data-mm]")?.dataset.mm));
      if (!c) return;
      const propia = ms.find((x) => x.id === c.personalizada_id);
      try {
        if (mm.dataset.mmAcc === "editar") form(propia || null, true, propia ? null : c);
        else if (propia && await confirmar(`¿Volver a la medalla de fábrica de ${c.mes} ${c.anio}?`, { ok: "Sí, la de fábrica", detalle: `Tu diseño «${propia.nombre}» queda guardado (apagado) por si lo quieres usar otra vez.` })) {
          await api(`/api/admin/medallas/${propia.id}`, { activa: false }, "PATCH"); toast("Listo: vuelve la medalla de fábrica."); recargar();
        }
      } catch (y) { fallo(y); }
      return;
    }
    const b = e.target.closest("[data-m]");
    if (!b) return;
    const m = ms.find((x) => String(x.id) === b.closest("[data-med]").dataset.med);
    try {
      if (b.dataset.m === "editar") form(m);
      else if (b.dataset.m === "activa") { await api(`/api/admin/medallas/${m.id}`, { activa: !m.activa }, "PATCH"); toast(m.activa ? "Medalla oculta." : "Medalla activada."); recargar(); }
      else if (await confirmar(`¿Borrar la medalla «${m.nombre}»?`, { peligro: true, ok: "Borrar", detalle: m.otorgadas ? `Se le quitará a ${m.otorgadas} persona${m.otorgadas === 1 ? "" : "s"}.` : "" })) {
        await api(`/api/admin/medallas/${m.id}`, null, "DELETE"); toast("Medalla borrada."); recargar();
      }
    } catch (y) { fallo(y); }
  };
}

// =============================================================================== base de datos ====
// =============================================================================== antivirus ====
const GRAV = { critica: ["Crítica", "rojo"], alta: ["Alta", "nar"], media: ["Media", "ama"], baja: ["Baja", "cian"] };
async function antivirus() {
  cabecera("Antivirus de CódigoCamp", "Revisa todo lo que llega al servidor: subidas, lo que se escribe en Trabajo, adjuntos de chats e IA y el código que se ejecuta",
    '<button class="a-btn pri sm" type="button" id="probarAv">🧪 <span class="txt">Probar antivirus</span></button>');
  const e = await api("/api/admin/antivirus");
  const capas = [
    ["🧬", "Firmas de virus conocidos", `${num(e.huellas)} huellas SHA-256 + firma EICAR. Aprende sola cada virus crítico que bloquea.`, true],
    ["🦠", "Motor ClamAV", e.clamav.activo ? `Activo (${esc(e.clamav.modo)}) · ${esc(e.clamav.version)}` : "No instalado en este servidor: instálalo para sumar más de 8 millones de firmas de virus reales.", e.clamav.activo],
    ["🎭", "Archivos disfrazados", "Programas (.exe, Linux, macOS), accesos directos .lnk y scripts escondidos en imágenes o documentos.", true],
    ["📄", "Documentos peligrosos", "PDF con JavaScript o que abren programas, macros de Office, plantillas remotas, DDE y RTF con exploits.", true],
    ["🗜️", "Comprimidos", "Revisa por dentro cada archivo, bombas zip y zips con contraseña.", true],
    ["💻", "Código malicioso", "Shell reversa, webshells, ladrones de contraseñas, ransomware, keyloggers, mineros, persistencia, descargadores, ataques DoS, phishing.", true],
    ["⌨️", "Órdenes peligrosas", "En scripts .sh/.bat/.ps1 línea por línea y en lo que se ejecuta: borrar el sistema, desactivar el antivirus, borrar copias de seguridad…", true],
  ];
  vista.innerHTML = `<div class="a-kpis">
      <div class="a-kpi ${e.activo ? "verde" : "rojo"}"><i>🛡️</i><b>${e.activo ? "Activo" : "Apagado"}</b><span>${e.activo ? "protegiendo el servidor" : "ANTIVIRUS=0 en el .env"}</span></div>
      <div class="a-kpi"><i>🧬</i><b>${num(e.huellas)}</b><span>huellas de virus</span></div>
      <div class="a-kpi ${e.clamav.activo ? "verde" : ""}"><i>🦠</i><b>${e.clamav.activo ? "Sí" : "No"}</b><span>ClamAV</span></div>
      <div class="a-kpi"><i>🚫</i><b>${num(e.bloqueos_30d)}</b><span>bloqueos en 30 días</span></div>
    </div>
    <section class="a-sec"><div class="a-sec-cab"><h2>Capas de protección</h2></div>
      <div class="a-capas">${capas.map(([i, t, d, on]) => `<div class="a-capa ${on ? "" : "off"}"><span>${i}</span><div><b>${t}</b><small>${d}</small></div><em class="a-chip ${on ? "verde" : "ama"}">${on ? "Activa" : "Opcional"}</em></div>`).join("")}</div>
    </section>
    <section class="a-sec" id="avPrueba"><div class="a-sec-cab"><h2>Prueba en vivo</h2></div>
      <p class="a-sub">«Probar antivirus» pasa por el motor real decenas de amenazas de prueba inofensivas (imitan virus reales por dentro) y código normal de estudiantes que NO debe bloquearse. No registra faltas ni envía correos.</p></section>`;
  $("probarAv").addEventListener("click", async (ev) => {
    const b = ev.currentTarget; b.disabled = true; b.innerHTML = "⏳ <span class=\"txt\">Probando…</span>";
    try {
      const r = await api("/api/admin/antivirus/probar", {});
      const fila = (x) => `<div class="a-av-fila ${x.ok ? "ok" : "mal"}"><span class="a-av-ic">${x.ok ? "✅" : "❌"}</span>
        <div><b>${esc(x.nombre)}</b> <small>${esc(x.que || "código normal de estudiante")}</small><br><small class="a-sub">${x.detectado ? `🛡️ ${esc(x.motivo)}` : "Pasó sin problema"} · ${x.ms} ms</small></div>
        ${x.gravedad ? `<em class="a-chip ${GRAV[x.gravedad]?.[1] || ""}">${GRAV[x.gravedad]?.[0] || esc(x.gravedad)}</em>` : ""}</div>`;
      const bien = r.detectadas === r.total_peligrosas && !r.falsos_positivos;
      $("avPrueba").innerHTML = `<div class="a-sec-cab"><h2>Prueba en vivo</h2></div>
        <div class="a-kpis"><div class="a-kpi ${r.detectadas === r.total_peligrosas ? "verde" : "rojo"}"><i>🎯</i><b>${r.detectadas}/${r.total_peligrosas}</b><span>amenazas detectadas</span></div>
          <div class="a-kpi ${r.falsos_positivos ? "rojo" : "verde"}"><i>👌</i><b>${r.falsos_positivos}/${r.total_normales}</b><span>falsos positivos</span></div></div>
        <p class="a-sub" style="margin:12px 0">${bien ? "✅ El antivirus atrapó todas las amenazas y no bloqueó nada del código normal." : "⚠️ Revisa las filas en rojo."}</p>
        <h3 style="font-size:15px;margin:14px 0 8px">Amenazas (deben bloquearse)</h3><div class="a-av-lista">${r.resultados.filter((x) => x.peligrosa).map(fila).join("")}</div>
        <h3 style="font-size:15px;margin:18px 0 8px">Código normal (no debe bloquearse)</h3><div class="a-av-lista">${r.resultados.filter((x) => !x.peligrosa).map(fila).join("")}</div>`;
      toast(bien ? "Antivirus funcionando: todas las amenazas bloqueadas." : "La prueba encontró problemas.", !bien);
    } catch (x) { fallo(x); } finally { b.disabled = false; b.innerHTML = "🧪 <span class=\"txt\">Probar otra vez</span>"; }
  });
}

// =============================================================================== archivos de una cuenta ====
const peso = (b) => (b >= 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(1)} GB` : b >= 1024 ** 2 ? `${(b / 1024 ** 2).toFixed(1)} MB` : b >= 1024 ? `${Math.round(b / 1024)} KB` : `${b} B`);
const iconoArchivo = (tipo = "", ruta = "") => (/^image\//.test(tipo) ? "🖼️" : /^video\//.test(tipo) ? "🎬" : /^audio\//.test(tipo) ? "🎵" : /pdf/.test(tipo) ? "📕"
  : /\.(py)$/.test(ruta) ? "🐍" : /\.(js|ts|jsx|tsx)$/.test(ruta) ? "📜" : /\.(html?)$/.test(ruta) ? "🌐" : /\.(css)$/.test(ruta) ? "🎨" : /\.(sql|db|sqlite)$/.test(ruta) ? "🗄️" : /zip|octet/.test(tipo) ? "📦" : "📄");
let almacenActual = null;

async function almacenUsuario(id) {
  const a = await api(`/api/admin/usuarios/${id}/almacen`);
  almacenActual = a;
  const fila = (zona, ref, nombre, detalle, tipo, extra = "") => `<label class="a-alm-fila"><input type="checkbox" data-alm-sel data-zona="${zona}" value="${esc(ref)}">
      <span class="a-alm-ic">${iconoArchivo(tipo, nombre)}</span><span class="a-alm-nom"><b>${esc(nombre)}</b><small>${detalle}</small></span>${extra}
      <span class="a-alm-acc"><button class="a-btn sm ghost" type="button" data-alm="ver" data-zona="${zona}" data-ref="${esc(ref)}" data-tipo="${esc(tipo)}" data-nombre="${esc(nombre)}">👁️ Ver</button><button class="a-btn sm ghost peligro" type="button" data-alm="borrar" data-zona="${zona}" data-ref="${esc(ref)}" data-nombre="${esc(nombre)}">🗑️</button></span></label>`;
  const proyecto = a.proyecto.map((x) => fila("proyecto", x.ruta, x.ruta, `${x.binario ? "archivo subido" : "texto"} · ${peso(x.bytes)}`, x.tipo)).join("");
  const subidos = a.subidos.map((x) => fila("subido", x.hash, x.usado_en[0] || `${x.hash.slice(0, 12)}…`, `${esc(x.tipo)} · ${peso(x.bytes)} · ${fecha(x.creado)}`, x.tipo,
    `${x.usado_en.length ? `<span class="a-chip verde">en el proyecto${x.usado_en.length > 1 ? ` ×${x.usado_en.length}` : ""}</span>` : ""}${x.adjunto ? '<span class="a-chip cian">adjunto</span>' : ""}${!x.usado_en.length && !x.adjunto ? '<span class="a-chip">sin usar</span>' : ""}`)).join("");
  const otros = a.otros.map((x) => fila(x.zona, x.ref, x.nombre, `${esc(x.que)} · ${peso(x.bytes)} · ${fecha(x.fecha)}`, x.zona === "cuarentena" ? "application/octet-stream" : "",
    `${x.en_uso ? '<span class="a-chip verde">en uso</span>' : ""}${x.zona === "cuarentena" ? '<span class="a-chip rojo">virus</span>' : ""}`)).join("");
  const seccion = (titulo, ayuda, html, n) => `<section class="a-tarjeta a-sec"><div class="a-sec-cab"><h2>${titulo} <small class="a-sub" style="display:inline">(${n})</small></h2>${n ? '<button class="a-btn sm ghost" type="button" data-alm="todos">☑️ Elegir todos</button>' : ""}</div>
      <p class="a-sub" style="margin:-4px 0 10px">${ayuda}</p><div class="a-alm-lista">${html || '<p class="a-sub">Nada por aquí.</p>'}</div></section>`;
  return `<div id="almRaiz"><div class="a-kpis"><div class="a-kpi"><i>💾</i><b>${peso(a.total)}</b><span>ocupa en el servidor</span></div>
      <div class="a-kpi"><i>📂</i><b>${num(a.proyecto.length)}</b><span>archivos en Trabajo</span></div><div class="a-kpi"><i>☁️</i><b>${num(a.subidos.length)}</b><span>subidos (imágenes, PDF…)</span></div>
      <div class="a-kpi"><i>🗃️</i><b>${num(a.otros.length)}</b><span>otros (foto, fondo, versiones…)</span></div></div>
    <div class="a-alm-barra" id="almBarra" hidden><b id="almCuenta">0 elegidos</b><button class="a-btn sm peligro" type="button" data-alm="borrar-sel">🗑️ Borrar los elegidos</button><button class="a-btn sm ghost" type="button" data-alm="ninguno">Quitar selección</button></div>
    ${seccion("💻 Proyecto de Trabajo (su nube)", "Lo que ve en el explorador de Trabajo. Borrar un archivo lo quita de su proyecto; si era una imagen o un PDF que nada más usa, se borra también del disco.", proyecto, a.proyecto.length)}
    ${seccion("☁️ Archivos subidos y adjuntos", "Imágenes, videos, PDF y documentos guardados en el disco (también los adjuntos de chats y de la IA). Borrar uno lo quita también del proyecto.", subidos, a.subidos.length)}
    ${seccion("🗃️ Otros archivos de la cuenta", "Foto de perfil, fondo propio de Premium, adjuntos de avisos, versiones guardadas del proyecto y archivos en cuarentena.", otros, a.otros.length)}</div>`;
}

function activarAlmacen(id, otraVez) {
  const raiz = $("almRaiz");
  if (!raiz) return;
  const elegidos = () => [...raiz.querySelectorAll("[data-alm-sel]:checked")];
  const pintar = () => { const n = elegidos().length; $("almBarra").hidden = !n; $("almCuenta").textContent = `${n} elegido${n === 1 ? "" : "s"}`; };
  raiz.addEventListener("change", (e) => { if (e.target.matches("[data-alm-sel]")) pintar(); });
  const borrar = async (grupos, total) => {
    if (!(await confirmar(`¿Borrar ${total === 1 ? "este archivo" : `${total} archivos`} de la cuenta?`, { ok: "🗑️ Borrar", peligro: true, detalle: "No se puede deshacer. Si están en su proyecto de Trabajo, desaparecen de ahí también." }))) return;
    let n = 0;
    for (const [zona, refs] of Object.entries(grupos)) n += (await api(`/api/admin/usuarios/${id}/almacen`, { zona, refs }, "DELETE")).borrados || 0;
    toast(`🗑️ ${n} archivo${n === 1 ? "" : "s"} borrado${n === 1 ? "" : "s"}.`); otraVez();
  };
  raiz.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-alm]");
    if (!b) return;
    e.preventDefault();
    const accion = b.dataset.alm;
    try {
      if (accion === "todos") { b.closest("section").querySelectorAll("[data-alm-sel]").forEach((c) => { c.checked = true; }); pintar(); }
      else if (accion === "ninguno") { elegidos().forEach((c) => { c.checked = false; }); pintar(); }
      else if (accion === "borrar") await borrar({ [b.dataset.zona]: [b.dataset.ref] }, 1);
      else if (accion === "borrar-sel") {
        const grupos = {};
        elegidos().forEach((c) => { (grupos[c.dataset.zona] ||= []).push(c.value); });
        await borrar(grupos, elegidos().length);
      } else if (accion === "ver") verArchivoAlmacen(id, b.dataset);
    } catch (x) { fallo(x); }
  });
}

async function verArchivoAlmacen(id, { zona, ref, nombre, tipo }) {
  const url = `/api/admin/usuarios/${id}/almacen/ver?zona=${encodeURIComponent(zona)}&ref=${encodeURIComponent(ref)}&nombre=${encodeURIComponent(nombre || "")}`;
  let cuerpo;
  const item = zona === "proyecto" ? almacenActual?.proyecto.find((x) => x.ruta === ref) : null;
  if (zona === "proyecto" && item && !item.binario) {
    const r = await api(url);
    cuerpo = `<pre class="a-alm-texto">${esc(r.texto)}</pre>${r.cortado ? '<p class="a-sub">(Se muestran los primeros 400.000 caracteres.)</p>' : ""}`;
  } else {
    const t = item?.tipo || tipo || "";
    const nombreB = nombre || ref;
    cuerpo = /^image\//.test(t) || /\.(png|jpe?g|gif|webp|avif)$/i.test(nombreB) ? `<img class="a-alm-media" src="${url}" alt="">`
      : /^video\//.test(t) || /\.(mp4|webm|mov)$/i.test(nombreB) ? `<video class="a-alm-media" src="${url}" controls></video>`
      : /^audio\//.test(t) || /\.(mp3|wav|ogg|m4a)$/i.test(nombreB) ? `<audio src="${url}" controls style="width:100%"></audio>`
      : /pdf/.test(t) || /\.pdf$/i.test(nombreB) ? `<iframe class="a-alm-media" src="${url}" sandbox style="height:70vh;width:100%;border:0"></iframe>`
      : `<p class="a-sub">Este tipo de archivo no se abre aquí por seguridad (${zona === "cuarentena" ? "está en cuarentena por el antivirus" : "podría ejecutarse"}).</p>`;
    cuerpo += `<div style="display:flex;justify-content:flex-end;margin-top:12px"><a class="a-btn sm" href="${url}" download>⬇️ Descargar</a></div>`;
  }
  hoja({ titulo: nombre || ref, cuerpo, ancha: true });
}

// =============================================================================== ofertas de la tienda ====
async function ofertas() {
  cabecera("Ofertas de la tienda", "Tú eliges qué rebajar, el porcentaje y hasta cuándo. Las automáticas cambian solas cada día",
    '<button class="a-btn pri sm" type="button" id="ofGuardar">💾 <span class="txt">Guardar</span></button>');
  let d = await api("/api/admin/ofertas");
  let filas = d.manuales.map((m) => ({ ...m }));
  const opciones = (sel) => d.articulos.map((a) => `<option value="${esc(a.clave)}" ${a.clave === sel ? "selected" : ""}>${esc(a.nombre)} · 💎 ${num(a.precio)}</option>`).join("");
  const precioDe = (f) => { const a = d.articulos.find((x) => x.clave === f.clave); return a ? Math.max(1, Math.round(a.precio * (100 - (Number(f.descuento) || 0)) / 100)) : 0; };
  const pintar = () => {
    vista.innerHTML = `<section class="a-sec"><div class="a-sec-cab"><h2>🔥 Activas hoy</h2></div>
      ${d.hoy.length ? `<div class="a-tabla-w"><table class="a-tabla"><thead><tr><th>Artículo</th><th>Descuento</th><th>Precio</th><th>Origen</th></tr></thead><tbody>
        ${d.hoy.map((x) => `<tr><td><b>${esc(x.nombre)}</b></td><td>-${x.descuento}%</td><td><s>${num(x.precio)}</s> → 💎 ${num(x.precio_oferta)}</td><td>${x.origen === "panel" ? '<span class="a-chip verde">Tuya</span>' : '<span class="a-chip">Automática</span>'}</td></tr>`).join("")}</tbody></table></div>`
        : vacio("🛒", "Hoy no hay ofertas.")}</section>
      <section class="a-sec"><div class="a-sec-cab"><h2>Ofertas automáticas</h2></div>
        ${interruptor("auto", "Además de las mías, rebajar 4 artículos al azar cada día (20 % a 50 %)", d.automaticas)}</section>
      <section class="a-sec"><div class="a-sec-cab"><h2>Mis ofertas</h2><button class="a-btn sm" type="button" id="ofNueva">＋ Agregar oferta</button></div>
        ${filas.length ? `<div class="a-tabla-w"><table class="a-tabla"><thead><tr><th>Artículo</th><th>Descuento</th><th>Desde</th><th>Hasta</th><th>Queda en</th><th></th></tr></thead><tbody>
          ${filas.map((f, i) => `<tr data-i="${i}"><td><select data-f="clave">${opciones(f.clave)}</select></td>
            <td><input type="number" min="1" max="95" step="5" data-f="descuento" value="${f.descuento}" style="width:76px"> %</td>
            <td><input type="date" data-f="desde" value="${esc(f.desde || "")}"></td><td><input type="date" data-f="hasta" value="${esc(f.hasta || "")}"></td>
            <td>💎 <b data-precio>${num(precioDe(f))}</b></td><td><button class="a-btn sm ghost peligro" type="button" data-quitar="${i}">🗑️</button></td></tr>`).join("")}</tbody></table></div>
          <p class="a-sub" style="font-size:12.5px">Sin fechas = desde ya y sin final. Si un artículo también sale en las automáticas, manda tu porcentaje.</p>`
        : vacio("🏷️", "Aún no pusiste ofertas. Agrega una para elegir el artículo y el porcentaje.")}</section>`;
  };
  pintar();
  vista.onchange = (e) => { if (e.target.name === "auto") d.automaticas = e.target.checked; };
  vista.oninput = (e) => {
    const tr = e.target.closest("[data-i]"); if (!tr || !e.target.dataset.f) return;
    const f = filas[tr.dataset.i]; f[e.target.dataset.f] = e.target.dataset.f === "descuento" ? Number(e.target.value) : e.target.value || null;
    tr.querySelector("[data-precio]").textContent = num(precioDe(f));
  };
  vista.onclick = (e) => {
    if (e.target.closest("#ofNueva")) { filas.push({ clave: d.articulos[0]?.clave, descuento: 30, desde: null, hasta: null }); pintar(); }
    const q = e.target.closest("[data-quitar]"); if (q) { filas.splice(Number(q.dataset.quitar), 1); pintar(); }
  };
  $("ofGuardar").onclick = async () => {
    try {
      d = await api("/api/admin/ofertas", { automaticas: vista.querySelector("[name=auto]").checked, manuales: filas });
      filas = d.manuales.map((m) => ({ ...m })); pintar(); toast("🔥 Ofertas guardadas.");
    } catch (x) { fallo(x); }
  };
}

// =============================================================================== eventos de juego ====
async function eventos() {
  cabecera("Eventos", "XP doble, diamantes dobles (con un cofre legendario al día) o los dos. Fines de semana automáticos y eventos que tú programas",
    '<button class="a-btn pri sm" type="button" id="evGuardar">💾 <span class="txt">Guardar</span></button>');
  let d = await api("/api/admin/eventos");
  let filas = d.manuales.map((m) => ({ ...m }));
  const opt = (sel) => Object.entries(d.tipos).map(([k, t]) => `<option value="${k}" ${k === sel ? "selected" : ""}>${t.emoji} ${esc(t.nombre)}</option>`).join("");
  const pintar = () => {
    vista.innerHTML = `<section class="a-sec"><div class="a-sec-cab"><h2>Ahora mismo</h2></div>
      ${d.ahora ? `<div class="a-kpis"><div class="a-kpi"><i>${d.ahora.emoji}</i><b style="font-size:18px">${esc(d.ahora.nombre)}</b><span>hasta ${fecha(d.ahora.hasta)} · ${esc(d.ahora.texto)}</span></div></div>` : vacio("😴", "No hay ningún evento activo en este momento (hora del servidor).")}</section>
      <section class="a-sec"><div class="a-sec-cab"><h2>Fines de semana</h2></div>
        <div class="a-seg" id="evFinde">${[["turnar", "🔁 Turnar cada semana"], ["xp", "⚡ XP doble"], ["diamantes", "💎 Diamantes dobles"], ["todo", "🎉 Doble de todo"], ["apagado", "⏸️ Apagado"]]
          .map(([v, t]) => `<button type="button" data-v="${v}" class="${d.fin_de_semana === v ? "on" : ""}">${t}</button>`).join("")}</div>
        <p class="a-sub" style="font-size:12.5px;margin-top:8px">Sábado y domingo, en la hora de cada persona. «Turnar»: una semana XP doble, la siguiente diamantes dobles y la otra los dos.</p></section>
      <section class="a-sec"><div class="a-sec-cab"><h2>Eventos programados</h2><button class="a-btn sm" type="button" id="evNuevo">＋ Programar evento</button></div>
        ${filas.length ? `<div class="a-tabla-w"><table class="a-tabla"><thead><tr><th>Nombre</th><th>Tipo</th><th>Desde</th><th>Hasta</th><th></th></tr></thead><tbody>
          ${filas.map((f, i) => `<tr data-i="${i}"><td><input data-f="nombre" maxlength="60" value="${esc(f.nombre || "")}" placeholder="Ej.: Semana del programador"></td><td><select data-f="tipo">${opt(f.tipo)}</select></td>
            <td><input type="datetime-local" data-f="desde" value="${esc(f.desde || "")}"></td><td><input type="datetime-local" data-f="hasta" value="${esc(f.hasta || "")}"></td>
            <td><button class="a-btn sm ghost peligro" type="button" data-quitar="${i}">🗑️</button></td></tr>`).join("")}</tbody></table></div>
          <p class="a-sub" style="font-size:12.5px">Las horas son las de cada persona. Un evento programado manda sobre el del fin de semana.</p>`
          : vacio("📅", "No hay eventos programados.")}</section>`;
  };
  pintar();
  vista.oninput = (e) => { const tr = e.target.closest("[data-i]"); if (tr && e.target.dataset.f) filas[tr.dataset.i][e.target.dataset.f] = e.target.value; };
  vista.onclick = (e) => {
    const s = e.target.closest("#evFinde [data-v]"); if (s) { d.fin_de_semana = s.dataset.v; pintar(); }
    if (e.target.closest("#evNuevo")) {
      const ini = new Date(); ini.setMinutes(0, 0, 0); const fin = new Date(ini.getTime() + 48 * 3600000);
      const iso = (x) => new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      filas.push({ nombre: "", tipo: "xp", desde: iso(ini), hasta: iso(fin) }); pintar();
    }
    const q = e.target.closest("[data-quitar]"); if (q) { filas.splice(Number(q.dataset.quitar), 1); pintar(); }
  };
  $("evGuardar").onclick = async () => {
    try { d = await api("/api/admin/eventos", { fin_de_semana: d.fin_de_semana, manuales: filas }); filas = d.manuales.map((m) => ({ ...m })); pintar(); toast("⚡ Eventos guardados."); } catch (x) { fallo(x); }
  };
}

// =============================================================================== álbum de cartas ====
async function album(paginaSel = "") {
  cabecera("Álbum de cartas", "Crea páginas y cartas, cambia las de fábrica, ocúltalas o regálale sobres y cartas a alguien",
    '<button class="a-btn sm" type="button" id="alDar">🎁 <span class="txt">Regalar sobres</span></button> <button class="a-btn sm" type="button" id="alNuevaPag">＋ <span class="txt">Página</span></button> <button class="a-btn pri sm" type="button" id="alNueva">＋ <span class="txt">Carta</span></button>');
  const d = await api("/api/admin/album");
  const pag = d.paginas.find((p) => p.id === paginaSel) ? paginaSel : d.paginas[0]?.id;
  const RZ = { comun: "Común", rara: "Rara", epica: "Épica", legendaria: "Legendaria" };
  const cartas = d.cartas.filter((c) => c.pagina === pag);
  const cp = d.config_poderes;
  vista.innerHTML = `<section class="a-sec"><div class="a-sec-cab"><h2>⚡ Poderes de las cartas</h2><span class="a-sub">${num(d.en_mazo)} persona${d.en_mazo === 1 ? "" : "s"} usan su mazo</span></div>
      <p class="a-sub" style="margin:0 0 10px">Cada persona pone cartas en su mazo y le ayudan: <b>Conceptos</b> ⚡ más XP · <b>Lenguajes</b> 💎 más diamantes · <b>Leyendas</b> ❤️ recarga de vidas al día · <b>Codi</b> 🧊 salvarrachas cada pocos días. Más rareza = más poder; las holográficas, todavía más.</p>
      <div class="a-chips" style="gap:10px;align-items:center">${interruptor("poderesOn", "Poderes encendidos", cp.activo)}
        <label class="a-campo" style="margin:0;max-width:220px">Cartas en el mazo<select id="poderesMazo">${[1, 2, 3, 4, 5].map((n) => `<option ${n === cp.mazo ? "selected" : ""}>${n}</option>`).join("")}</select></label>
        <button class="a-btn sm pri" type="button" id="poderesGuardar">Guardar</button></div></section>
    <div class="a-seg" id="alPags" style="margin-bottom:12px;flex-wrap:wrap">${d.paginas.map((p) => `<button type="button" data-v="${esc(p.id)}" class="${p.id === pag ? "on" : ""}">${esc(p.emoji)} ${esc(p.nombre)} (${p.cartas})</button>`).join("")}</div>
    ${d.paginas.find((p) => p.id === pag)?.admin ? `<div class="a-sec-cab" style="margin-bottom:10px"><small class="a-sub">Página creada en el panel</small><span><button class="a-btn sm" type="button" id="alEditPag">✏️ Editar página</button> <button class="a-btn sm ghost peligro" type="button" id="alBorrarPag">🗑️ Borrar página</button></span></div>` : ""}
    <section class="a-sec">${cartas.length ? `<div class="a-tabla-w"><table class="a-tabla"><thead><tr><th>Carta</th><th>Rareza</th><th>Poder</th><th>En sobres</th><th>La tienen</th><th></th></tr></thead><tbody>
      ${cartas.map((c) => `<tr style="${c.oculta ? "opacity:.5" : ""}"><td><b>${esc(c.emoji || c.sigla || "🃏")} ${esc(c.nombre)}</b>${c.oculta ? ' <span class="a-chip">Oculta</span>' : ""}${c.admin ? ' <span class="a-chip verde">Tuya</span>' : ""}<br><small>${esc(c.texto || "")}</small></td>
        <td>${RZ[c.rareza]}</td><td><small>${esc(c.poder.emoji)} ${esc(c.poder.texto)}</small></td><td>${c.en_sobres ? "Sí" : "No"}</td><td>${num(c.duenos)}</td>
        <td style="white-space:nowrap"><button class="a-btn sm" type="button" data-editar="${esc(c.clave)}">✏️</button> <button class="a-btn sm" type="button" data-ocultar="${esc(c.clave)}" data-o="${c.oculta ? 0 : 1}" title="${c.oculta ? "Mostrar" : "Ocultar"}">${c.oculta ? "👁️" : "🙈"}</button>
          ${c.admin ? `<button class="a-btn sm ghost peligro" type="button" data-borrar="${esc(c.clave)}">🗑️</button>` : ""}</td></tr>`).join("")}</tbody></table></div>`
      : vacio("🃏", "Esta página no tiene cartas. Crea una con «＋ Carta».")}</section>
    <p class="a-sub" style="font-size:12.5px">Las cartas de fábrica no se borran (solo se ocultan) para no quitarle nada a quien ya las tiene. Las que crees aquí sí se pueden borrar.</p>`;
  vista.onclick = async (e) => {
    const p = e.target.closest("#alPags [data-v]"); if (p) { location.hash = `album/${p.dataset.v}`; return; }
    const ed = e.target.closest("[data-editar]"); if (ed) return formCarta(d, d.cartas.find((c) => c.clave === ed.dataset.editar), pag);
    const oc = e.target.closest("[data-ocultar]");
    if (oc) { try { await api("/api/admin/album/ocultar", { clave: oc.dataset.ocultar, ocultar: oc.dataset.o === "1" }); album(pag).catch(fallo); } catch (x) { fallo(x); } return; }
    const bo = e.target.closest("[data-borrar]");
    if (bo && await confirmar("¿Borrar esta carta?", { ok: "Sí, borrar", peligro: true, detalle: "Quien la tenga la pierde." })) {
      try { await api("/api/admin/album/carta", { clave: bo.dataset.borrar }, "DELETE"); toast("🗑️ Carta borrada."); album(pag).catch(fallo); } catch (x) { fallo(x); }
    }
    if (e.target.closest("#alEditPag")) formPagina(d.paginas.find((x) => x.id === pag));
    if (e.target.closest("#alBorrarPag") && await confirmar("¿Borrar esta página?", { ok: "Sí, borrar", peligro: true, detalle: "Se borran también sus cartas (y quien las tenga las pierde)." })) {
      try { await api("/api/admin/album/pagina", { id: pag }, "DELETE"); toast("🗑️ Página borrada."); location.hash = "album"; } catch (x) { fallo(x); }
    }
  };
  $("poderesGuardar").onclick = async () => {
    try { await api("/api/admin/album/poderes", { activo: vista.querySelector("[name=poderesOn]")?.checked ?? true, mazo: Number($("poderesMazo").value) }); toast("⚡ Poderes guardados."); } catch (x) { fallo(x); }
  };
  $("alNueva").onclick = () => formCarta(d, null, pag);
  $("alNuevaPag").onclick = () => formPagina(null);
  $("alDar").onclick = () => hojaForm({
    titulo: "🎁 Regalar sobres o una carta", boton: "Regalar",
    cuerpo: `<label class="a-campo">ID de la cuenta<input name="uid" type="number" min="1" required placeholder="Lo ves en Usuarios"></label>
      <label class="a-campo">Sobres<input name="sobres" type="number" min="0" max="50" value="3"></label>
      <label class="a-campo">…o una carta concreta<select name="clave"><option value="">— Ninguna —</option>${d.cartas.map((c) => `<option value="${esc(c.clave)}">${esc(c.nombre)}</option>`).join("")}</select></label>`,
    enviar: async (_v, f) => { await api("/api/admin/album/dar", f.clave.value ? { usuario_id: Number(f.uid.value), clave: f.clave.value } : { usuario_id: Number(f.uid.value), sobres: Number(f.sobres.value) }); toast("🎁 Listo."); },
  });
  function formCarta(d, c, pagina) {
    hojaForm({
      titulo: c ? `✏️ ${c.nombre}` : "＋ Nueva carta", boton: "Guardar",
      cuerpo: `<label class="a-campo">Nombre<input name="nombre" maxlength="40" required value="${esc(c?.nombre || "")}"></label>
        <label class="a-campo">Emoji<input name="emoji" maxlength="8" value="${esc(c?.emoji || "🃏")}"></label>
        <label class="a-campo">Página<select name="pagina" ${c && !c.admin ? "disabled" : ""}>${d.paginas.map((p) => `<option value="${esc(p.id)}" ${p.id === (c?.pagina || pagina) ? "selected" : ""}>${esc(p.nombre)}</option>`).join("")}</select></label>
        <label class="a-campo">Rareza<select name="rareza">${d.rarezas.map((r) => `<option value="${r}" ${r === (c?.rareza || "comun") ? "selected" : ""}>${RZ[r]}</option>`).join("")}</select></label>
        <label class="a-campo">Texto<textarea name="texto" maxlength="160" rows="3">${esc(c?.texto || "")}</textarea></label>
        <label class="a-campo">Poder<select name="poder"><option value="">Según la página</option>${Object.entries(d.poderes).map(([k, p]) => `<option value="${k}" ${k === c?.poder_fijo ? "selected" : ""}>${p.emoji} ${esc(p.nombre)}</option>`).join("")}</select></label>
        ${interruptor("en_sobres", "Puede salir en los sobres", c ? c.en_sobres : true)}`,
      enviar: async (_v, f) => {
        await api("/api/admin/album/carta", { clave: c?.clave || "", nombre: f.nombre.value, emoji: f.emoji.value, pagina: f.pagina.value || c?.pagina, rareza: f.rareza.value, texto: f.texto.value, en_sobres: f.en_sobres.checked, poder: f.poder.value });
        toast("🃏 Carta guardada."); album(f.pagina.value || pagina).catch(fallo);
      },
    });
  }
  function formPagina(p) {
    hojaForm({
      titulo: p ? `✏️ ${p.nombre}` : "＋ Nueva página", boton: "Guardar",
      cuerpo: `<label class="a-campo">Nombre<input name="nombre" maxlength="40" required value="${esc(p?.nombre || "")}"></label>
        <label class="a-campo">Emoji<input name="emoji" maxlength="8" value="${esc(p?.emoji || "📘")}"></label>
        <label class="a-campo">Premio al completarla (💎)<input name="premio" type="number" min="0" max="5000" value="${p?.premio ?? 150}"></label>
        <label class="a-campo">Título que gana<input name="titulo" maxlength="40" value="${esc(p?.titulo || "")}" placeholder="Ej.: Elfo del código"></label>
        <label class="a-campo">Texto<input name="texto" maxlength="160" value="${esc(p?.texto || "")}"></label>`,
      enviar: async (_v, f) => {
        const r = await api("/api/admin/album/pagina", { id: p?.id || "", nombre: f.nombre.value, emoji: f.emoji.value, premio: Number(f.premio.value), titulo: f.titulo.value, texto: f.texto.value });
        toast("📘 Página guardada."); location.hash = `album/${r.id}`;
      },
    });
  }
}

// =============================================================================== minijuegos y mascotas ====
async function minijuegos() {
  cabecera("Minijuegos y mascotas", "Cuánto se juega, los mejores récords, las mascotas favoritas y los premios");
  const [r, C] = await Promise.all([api("/api/admin/minijuegos"), import("/js/corredores.js")]);
  const total = r.juegos.reduce((s, j) => s + j.partidas, 0);
  const maxP = Math.max(1, ...r.juegos.map((j) => j.partidas));
  const totM = Object.values(r.mascotas).reduce((s, n) => s + n, 0) || 1;
  vista.innerHTML = `<div class="a-kpis"><div class="a-kpi"><i>🎮</i><b>${num(total)}</b><span>partidas jugadas</span></div>
      <div class="a-kpi"><i>⭐</i><b style="font-size:18px">${esc(r.juego_del_dia || "—")}</b><span>juego del día (premio doble)</span></div>
      <div class="a-kpi"><i>🎁</i><b>${r.config.premiadas} / ${r.config.premiadas_premium}</b><span>partidas con premio al día (gratis / Premium)</span></div></div>
    <section class="a-sec"><div class="a-sec-cab"><h2>🏆 Por juego</h2></div><div class="a-tabla-w"><table class="a-tabla"><thead><tr><th>Juego</th><th>Partidas</th><th>Jugadores</th><th>Carreras ganadas</th><th>Mejor récord</th></tr></thead><tbody>
      ${r.juegos.map((j) => `<tr><td><b>${esc(j.nombre)}</b></td><td><span class="a-impacto"><i style="--p:${Math.round((100 * j.partidas) / maxP)}%"></i>${num(j.partidas)}</span></td><td>${num(j.jugadores)}</td><td>${j.id.startsWith("carrera") ? num(j.ganadas) : "—"}</td>
        <td>${j.mejor ? `<a href="#usuario/${j.mejor.usuario_id}">${esc(j.mejor.nombre)}</a> · <b>${j.mejor.valor}</b> ${j.id.startsWith("carrera") || j.id === "mecanografia" ? "PPM" : "pts"}` : "—"}</td></tr>`).join("")}</tbody></table></div></section>
    <section class="a-sec"><div class="a-sec-cab"><h2>🤖 Mascotas favoritas</h2><span class="a-sub">la que cada persona eligió en su perfil</span></div>
      <div class="a-mascotas">${Object.entries(r.mascotas).map(([id, n]) => `<div class="a-masc">${C.corredorSVG(id, 48, { animo: "feliz" })}<b>${esc(C.POR_ID[id]?.nombre || id)}</b><small>${n} · ${Math.round((100 * n) / totM)} %</small></div>`).join("") || '<p class="a-sub">Nadie ha elegido mascota aún.</p>'}</div></section>
    <section class="a-sec"><div class="a-sec-cab"><h2>⚙️ Premios</h2></div>
      <form class="a-form" id="mjCfg" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px">
        <label class="a-campo">Partidas con premio al día (gratis)<input class="a-input" type="number" min="1" max="50" name="premiadas" value="${r.config.premiadas}"></label>
        <label class="a-campo">Partidas con premio al día (Premium)<input class="a-input" type="number" min="1" max="100" name="premiadas_premium" value="${r.config.premiadas_premium}"></label>
        <label class="a-campo">Cofre Premium: diamantes al día<input class="a-input" type="number" min="0" max="10000" name="cofre_diamantes" value="${r.cofre.diamantes}"></label>
        <label class="a-campo">Cofre Premium: polvo al día<input class="a-input" type="number" min="0" max="10000" name="cofre_polvo" value="${r.cofre.polvo}"></label>
        <label class="a-campo">Cofre Premium: sobres por semana<input class="a-input" type="number" min="0" max="20" name="cofre_sobres" value="${r.cofre.sobres}"></label>
        <div style="align-self:end"><button class="a-btn pri" type="submit">Guardar</button></div></form></section>`;
  $("mjCfg").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    try { await api("/api/admin/minijuegos/config", Object.fromEntries(["premiadas", "premiadas_premium", "cofre_diamantes", "cofre_polvo", "cofre_sobres"].map((k) => [k, Number(f[k].value)]))); toast("🎮 Guardado."); minijuegos(); } catch (x) { fallo(x); }
  };
}


// =============================================================================== ciudad del código ====
// Control total de la ciudad: interruptores, reglas, catálogo (agregar / editar / quitar / volver a fábrica),
// encargos propios, moderación del chat y de jugadores, y la bitácora de todo lo que se cambia.
const NOMBRE_REGLA = {
  trabajos_isla: "Trabajos para abrir la siguiente isla", diarios: "Trabajos nuevos por barrio cada día", premiadas_dia: "Trabajos con XP y diamantes al día",
  robos_dia: "Golpes (robos) permitidos al día", multa_estrella: "Multa por estrella (0 a 0,5 del dinero)", precio_despiste: "Precio del despiste por estrella",
  precio_pintura: "Precio de cada pintura", carreras_dia: "Carreras con premio al día", premio_isla_dinero: "Premio al abrir isla ($)",
  premio_isla_gemas: "Premio al abrir isla (diamantes)", paquete_dinero: "Paquete escondido ($)", paquete_gemas: "Paquete escondido (diamantes)",
};
const NOMBRE_INTERRUPTOR = { abierta: "Ciudad abierta (si se apaga, nadie entra)", online: "Modo en línea (ver a otros)", chat: "Chat de la ciudad",
  fechorias: "Fechorías (robos, virus, hackeos)", policia: "Policía y estrellas de búsqueda", imprevistos: "Imprevistos en los golpes", carreras: "Carreras callejeras", historia: "Modo historia" };
const NOMBRE_CATALOGO = { vehiculos: "Vehículos", mejoras: "Mejoras del taller", kiosco: "Kiosco", propiedades: "Propiedades" };
async function ciudad(pestana = "control") {
  cabecera("Ciudad del Código", "Todo lo del juego de Ligas: reglas, tiendas, encargos, chat y jugadores. Cada cambio queda en la bitácora.");
  const r = await api("/api/admin/ciudad");
  const tabs = [["control", "⚙️ Control"], ["catalogo", "🚗 Tiendas"], ["encargos", "📋 Encargos"], ["chat", "💬 Chat"], ["jugadores", "👥 Jugadores"], ["bitacora", "📜 Bitácora"]];
  const tabla = (cab, filas) => filas.length ? `<div class="a-tabla-w"><table class="a-tabla"><thead><tr>${cab.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${filas.join("")}</tbody></table></div>` : vacio("📭", "No hay nada aquí todavía.");
  const kpis = `<div class="a-kpis"><div class="a-kpi"><i>👥</i><b>${num(r.resumen.jugadores)}</b><span>jugadores</span></div>
    <div class="a-kpi verde"><i>🟢</i><b>${num(r.resumen.en_linea)}</b><span>en línea ahora</span></div>
    <div class="a-kpi"><i>🛠️</i><b>${num(r.resumen.trabajos)}</b><span>trabajos hechos</span></div>
    <div class="a-kpi"><i>💵</i><b>$ ${num(r.resumen.dinero)}</b><span>dinero en la ciudad</span></div>
    <div class="a-kpi ${r.resumen.buscados ? "rojo" : ""}"><i>🚨</i><b>${num(r.resumen.buscados)}</b><span>buscados por la policía · ${num(r.resumen.arrestos)} arrestos</span></div>
    <div class="a-kpi"><i>💬</i><b>${num(r.resumen.mensajes_24h)}</b><span>mensajes en 24 h</span></div></div>`;
  let cuerpo = "";
  if (pestana === "control") {
    cuerpo = `<section class="a-sec"><div class="a-sec-cab"><h2>🔌 Interruptores</h2><span class="a-sub">apaga al instante lo que esté dando problemas</span></div>
      <form id="ciInter" class="a-form" style="display:grid;gap:8px">${Object.entries(r.interruptores).map(([k, v]) => interruptor(k, `${esc(NOMBRE_INTERRUPTOR[k] || k)}${v ? "" : ' · <b style="color:#ef4444">APAGADO</b>'}`, v)).join("")}
      <div><button class="a-btn pri" type="submit">Guardar interruptores</button></div></form></section>
    <section class="a-sec"><div class="a-sec-cab"><h2>📏 Reglas y premios</h2><button class="a-btn ghost" type="button" id="ciRestaurar">Volver a fábrica</button></div>
      <form id="ciReglas" class="a-form" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px">
      ${Object.entries(r.reglas).map(([k, v]) => `<label class="a-campo">${esc(NOMBRE_REGLA[k] || k)}<input class="a-input" type="number" name="${k}" step="${String(r.limites[k][1]).includes(".") || r.limites[k][1] < 1 ? "0.01" : "1"}" min="${r.limites[k][0]}" max="${r.limites[k][1]}" value="${v}" required>
        <small class="a-sub">${r.limites[k][0]}–${r.limites[k][1]} · fábrica: ${r.reglas_base[k]}</small></label>`).join("")}
      <div style="align-self:end"><button class="a-btn pri" type="submit">Guardar reglas</button></div></form></section>
    <section class="a-sec"><div class="a-sec-cab"><h2>🚫 Palabras prohibidas en el chat</h2><span class="a-sub">una por línea; se tapan con ###. Las groserías comunes y los datos personales ya se tapan solos.</span></div>
      <form id="ciPalabras" class="a-form"><textarea class="a-input" name="palabras" rows="5" placeholder="palabra1\npalabra2">${esc((r.palabras || []).join("\n"))}</textarea><div><button class="a-btn pri" type="submit">Guardar palabras</button></div></form></section>`;
  } else if (pestana === "catalogo") {
    cuerpo = Object.entries(r.catalogos).map(([cat, items]) => {
      const borr = r.borrados[cat] || [];
      const filas = Object.entries(items).map(([id, it]) => `<tr><td><b>${esc(it.nombre)}</b><br><small class="a-sub">${esc(id)}${it.forma ? ` · dibujo ${esc(it.forma)}` : ""}${{ anfibio: " · tierra y agua", agua: " · solo agua", aire: " · vuela" }[it.medio || (it.agua ? "anfibio" : "")] || ""}${it.premio ? " · premio (no se vende)" : ""}</small></td>
        <td>$ ${num(it.precio)}</td><td>${cat === "vehiculos" ? `vel. ${it.vel}` : cat === "propiedades" ? `renta $ ${num(it.renta)} · ${esc(it.isla)}` : esc(it.desc || "")}</td>
        <td>${it.activo === false ? '<span class="a-chip rojo">fuera de venta</span>' : '<span class="a-chip verde">a la venta</span>'}${cat === "vehiculos" && r.garajes[id] ? ` <span class="a-chip">${r.garajes[id]} lo tienen</span>` : ""}</td>
        <td style="white-space:nowrap"><button class="a-btn ghost" type="button" data-editar="${cat}:${esc(id)}">Editar</button> ${id in (r.base[cat] || {}) ? `<button class="a-btn ghost" type="button" data-fabrica="${cat}:${esc(id)}">Fábrica</button> ` : ""}<button class="a-btn peligro" type="button" data-borrar="${cat}:${esc(id)}">Borrar</button></td></tr>`);
      return `<section class="a-sec"><div class="a-sec-cab"><h2>${NOMBRE_CATALOGO[cat]}</h2><button class="a-btn pri" type="button" data-nuevo="${cat}">＋ Agregar</button></div>
        ${tabla(["Nombre", "Precio", "Detalle", "Estado", ""], filas)}${borr.length ? `<p class="a-sub">Borrados de fábrica: ${borr.map((x) => `<button class="a-btn ghost" type="button" data-fabrica="${cat}:${esc(x)}">↩ ${esc(x)}</button>`).join(" ")}</p>` : ""}</section>`;
    }).join("");
  } else if (pestana === "encargos") {
    const oc = new Set(r.ocultas);
    cuerpo = `<section class="a-sec"><div class="a-sec-cab"><h2>✍️ Encargos propios</h2><button class="a-btn pri" type="button" id="ciNuevaMision">＋ Crear encargo</button></div>
      ${tabla(["Id", "Barrio", "Quién", "Tipo", "Pregunta", ""], r.extra.map((m) => `<tr><td>${esc(m.id)}${oc.has(m.id) ? ' <span class="a-chip rojo">oculto</span>' : ""}</td><td>${esc(m.distrito)}</td><td>${esc(m.quien)}</td><td>${esc(m.tipo)} · ${esc(m.dif)}${m.jefe ? " · jefe" : ""}</td><td>${esc(m.pregunta)}</td>
        <td style="white-space:nowrap"><button class="a-btn ghost" type="button" data-mision="${esc(m.id)}">Editar</button> <button class="a-btn ghost" type="button" data-ocultar="${esc(m.id)}:${oc.has(m.id) ? 0 : 1}">${oc.has(m.id) ? "Mostrar" : "Ocultar"}</button> <button class="a-btn peligro" type="button" data-borrar-mision="${esc(m.id)}">Borrar</button></td></tr>`))}</section>
    <section class="a-sec"><div class="a-sec-cab"><h2>🏭 Encargos de fábrica</h2><span class="a-sub">se pueden ocultar (no borrar). Los retos de Aprende de cada día se ocultan con su id «a123».</span></div>
      <form id="ciOcultarId" class="a-form" style="display:flex;gap:8px;margin-bottom:10px"><input class="a-input" name="id" placeholder="Id a ocultar, p. ej. a1234" pattern="[a-z][0-9]{1,6}" style="max-width:220px"><button class="a-btn" type="submit">Ocultar</button></form>
      ${tabla(["Id", "Barrio", "Quién", "Tipo", "Pregunta", ""], r.fabrica.map((m) => `<tr${oc.has(m.id) ? ' style="opacity:.5"' : ""}><td>${esc(m.id)}</td><td>${esc(m.barrio)}</td><td>${esc(m.quien)}</td><td>${esc(m.tipo)} · ${esc(m.dif)}${m.jefe ? " · jefe" : ""}</td><td>${esc(m.pregunta)}</td>
        <td><button class="a-btn ghost" type="button" data-ocultar="${esc(m.id)}:${oc.has(m.id) ? 0 : 1}">${oc.has(m.id) ? "Mostrar" : "Ocultar"}</button></td></tr>`))}
      ${r.ocultas.filter((x) => /^a\d/.test(x)).length ? `<p class="a-sub">Retos de Aprende ocultos: ${r.ocultas.filter((x) => /^a\d/.test(x)).map((x) => `<button class="a-btn ghost" type="button" data-ocultar="${x}:0">↩ ${x}</button>`).join(" ")}</p>` : ""}</section>
    <section class="a-sec"><div class="a-sec-cab"><h2>📖 Modo historia</h2></div><div class="a-chips">${r.historia.map((h) => `<span class="a-chip">${esc(h.titulo)} · ${h.pasos} pasos</span>`).join("")}</div></section>`;
  } else if (pestana === "chat") {
    cuerpo = `<section class="a-sec"><div class="a-sec-cab"><h2>🟢 En línea ahora</h2></div><div class="a-chips">${r.en_linea.map((p) => `<a class="a-chip" href="#usuario/${p.usuario_id}">${esc(p.nombre)} · ${esc(p.barrio || "?")}${p.en_auto ? " 🚗" : ""}</a>`).join("") || '<span class="a-sub">Nadie en este momento.</span>'}</div></section>
      <section class="a-sec"><div class="a-sec-cab"><h2>💬 Últimos mensajes</h2><button class="a-btn peligro" type="button" id="ciBorrarSel">Borrar seleccionados</button></div>
      ${tabla(["", "Quién", "Mensaje", "Fecha", ""], r.chat.map((m) => `<tr><td><input type="checkbox" data-sel="${m.id}" aria-label="Seleccionar"></td><td><a href="#usuario/${m.usuario_id}">${esc(m.nombre)}</a></td><td>${esc(m.texto)}</td><td>${fecha(m.fecha)}</td>
        <td style="white-space:nowrap"><button class="a-btn ghost" type="button" data-jug="${m.usuario_id}:silenciar">Silenciar</button> <button class="a-btn peligro" type="button" data-borrar-msj="${m.id}">Borrar</button></td></tr>`))}</section>`;
  } else if (pestana === "jugadores") {
    const ahora = Date.now();
    const vig = (t) => t && new Date(t).getTime() > ahora;
    cuerpo = `<section class="a-sec"><div class="a-sec-cab"><h2>👥 Jugadores</h2><input class="a-input" id="ciBuscaJug" placeholder="Buscar por nombre…" style="max-width:240px"></div>
      ${tabla(["Jugador", "Trabajos", "Dinero", "Reputación", "Confianza", "Búsqueda", "Historia", "Estado", "Acciones"], r.jugadores.map((j) => `<tr data-nombre="${esc(j.nombre.toLowerCase())}"><td><a href="#usuario/${j.usuario_id}">${esc(j.nombre)}</a>${j.titulo ? `<br><small class="a-sub">${esc(j.titulo)}</small>` : ""}</td><td>${num(j.trabajos)}</td><td>$ ${num(j.dinero)}</td><td>${num(j.reputacion)}</td><td>${j.confianza}%</td>
        <td>${j.busqueda ? `<span class="a-chip rojo">${"★".repeat(j.busqueda)}</span>` : "—"} <small class="a-sub">${j.arrestos} arr. · ${j.fechorias} golpes</small></td><td>cap. ${Math.min(j.historia + 1, r.historia.length)}${j.historia >= r.historia.length ? " ✔" : ""}${j.camino ? `<br><small class="a-sub">${esc({ policia: "Policía", delincuente: "Delincuente", ciudadano: "Ciudadano" }[j.camino] || j.camino)} · niv. ${Math.min(j.camino_nivel, 100)}${j.camino_nivel > 100 ? " ✔" : ""}</small>` : ""}</td>
        <td>${vig(j.expulsado_hasta) ? `<span class="a-chip rojo">expulsado</span>` : ""}${vig(j.silencio_hasta) ? ` <span class="a-chip">silenciado</span>` : ""}${!vig(j.expulsado_hasta) && !vig(j.silencio_hasta) ? '<span class="a-chip verde">normal</span>' : ""}</td>
        <td><select class="a-input" data-accion-jug="${j.usuario_id}" style="min-width:150px"><option value="">Elegir…</option><option value="silenciar">Silenciar en el chat</option><option value="quitar_silencio">Quitar silencio</option><option value="expulsar">Expulsar de la ciudad</option><option value="perdonar">Dejar volver</option>
          <option value="quitar_busqueda">Quitar la búsqueda</option><option value="dar_dinero">Dar dinero</option><option value="quitar_dinero">Quitar dinero</option><option value="borrar_chat">Borrar todos sus mensajes</option><option value="reiniciar_camino">Reiniciar su camino (policía/delincuente/ciudadano)</option><option value="reiniciar">Reiniciar su partida</option></select></td></tr>`))}</section>`;
  } else {
    cuerpo = `<section class="a-sec"><div class="a-sec-cab"><h2>📜 Bitácora</h2><span class="a-sub">los últimos 300 cambios: quién, qué y cuándo</span></div>
      ${tabla(["Cuándo", "Quién", "Qué"], r.bitacora.map((x) => `<tr><td>${fecha(x.cuando)}</td><td>${esc(x.quien)}</td><td>${esc(x.que)}</td></tr>`))}</section>`;
  }
  vista.innerHTML = `${kpis}<div class="a-seg" style="margin:6px 0 14px;flex-wrap:wrap">${tabs.map(([k, t]) => `<button type="button" data-tab="${k}" class="${k === pestana ? "on" : ""}">${t}</button>`).join("")}</div>${cuerpo}`;
  const recargar = () => ciudad(pestana);
  const pedirMotivo = (titulo, extra = "") => new Promise((listo) => {
    let dato = null;
    hojaForm({ titulo, boton: "Aplicar", peligro: true, cuerpo: `${extra}<label class="a-campo">Motivo (queda en la bitácora)<input class="a-input" name="motivo" minlength="5" maxlength="200" required></label>`,
      enviar: async (v) => { if ((v.motivo || "").trim().length < 5) throw new Error("Escribe un motivo de al menos 5 letras."); dato = v; } });
    $("hoja").addEventListener("close", () => listo(dato), { once: true });
  });
  async function accionJugador(uid, accion) {
    const graves = ["silenciar", "expulsar", "quitar_dinero", "reiniciar", "reiniciar_camino", "borrar_chat"];
    let cuerpo = { usuario_id: uid, accion };
    if (["silenciar", "expulsar"].includes(accion)) {
      const v = await pedirMotivo(accion === "silenciar" ? "Silenciar en el chat" : "Expulsar de la ciudad", `<label class="a-campo">Horas<input class="a-input" type="number" name="horas" min="1" max="8760" value="24" required></label>`);
      if (!v) return; cuerpo = { ...cuerpo, horas: Number(v.horas), motivo: v.motivo };
    } else if (["dar_dinero", "quitar_dinero"].includes(accion)) {
      const v = await pedirMotivo(accion === "dar_dinero" ? "Dar dinero de la ciudad" : "Quitar dinero de la ciudad", `<label class="a-campo">Cantidad ($)<input class="a-input" type="number" name="valor" min="1" max="1000000" required></label>`);
      if (!v) return; cuerpo = { ...cuerpo, valor: Number(v.valor), motivo: v.motivo };
    } else if (graves.includes(accion)) {
      if (accion === "reiniciar" && !(await confirmar("¿Reiniciar toda su partida de la ciudad?", { peligro: true, ok: "Sí, reiniciar", detalle: "Pierde dinero, vehículos, propiedades, trabajos e historia. No se puede deshacer." }))) return;
      if (accion === "reiniciar_camino" && !(await confirmar("¿Reiniciar su camino?", { peligro: true, ok: "Sí, reiniciar", detalle: "Pierde el nivel y las decisiones de su camino y vuelve a elegir entre policía, delincuente o ciudadano." }))) return;
      const v = await pedirMotivo({ reiniciar: "Reiniciar partida", reiniciar_camino: "Reiniciar camino" }[accion] || "Borrar sus mensajes");
      if (!v) return; cuerpo = { ...cuerpo, motivo: v.motivo, confirmo: true };
    }
    try { await api("/api/admin/ciudad/jugador", cuerpo); toast("Hecho."); recargar(); } catch (x) { fallo(x); }
  }
  function formItem(cat, id, it = {}) {
    const veh = cat === "vehiculos", prop = cat === "propiedades";
    hojaForm({ titulo: id ? `Editar ${esc(it.nombre || id)}` : `Agregar a ${NOMBRE_CATALOGO[cat]}`, ancha: true,
      cuerpo: `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px">
        <label class="a-campo">Id (minúsculas, sin espacios)<input class="a-input" name="id" value="${esc(id || "")}" ${id ? "readonly" : ""} pattern="[a-z][a-z0-9_]{1,29}" required></label>
        <label class="a-campo">Nombre<input class="a-input" name="nombre" value="${esc(it.nombre || "")}" minlength="2" maxlength="40" required></label>
        <label class="a-campo">Precio ($)<input class="a-input" type="number" name="precio" min="0" max="1000000" value="${it.precio ?? 100}" required></label>
        ${veh ? `<label class="a-campo">Velocidad (0,5 a 5)<input class="a-input" type="number" step="0.1" name="vel" min="0.5" max="5" value="${it.vel ?? 2}" required></label>
          <label class="a-campo">Dibujo<select class="a-input" name="forma">${r.formas.map((f) => `<option ${f === (it.forma || "compacto") ? "selected" : ""}>${f}</option>`).join("")}</select></label>
          <label class="a-campo">Por dónde anda<select class="a-input" name="medio">${[["tierra", "Tierra"], ["anfibio", "Tierra y agua"], ["agua", "Solo agua (bote)"], ["aire", "Aire (vuela)"]].map(([k, t]) => `<option value="${k}" ${k === (it.medio || (it.agua ? "anfibio" : "tierra")) ? "selected" : ""}>${t}</option>`).join("")}</select></label>` : ""}
        ${cat === "kiosco" ? `<label class="a-campo">Qué hace<select class="a-input" name="clave">${[["pistas", "Da una pista"], ["cafes", "Café turbo (velocidad)"], ["mapas", "Mapa del tesoro"]].map(([k, t]) => `<option value="${k}" ${k === (it.clave || "pistas") ? "selected" : ""}>${t}</option>`).join("")}</select></label>` : ""}
        ${prop ? `<label class="a-campo">Renta diaria ($)<input class="a-input" type="number" name="renta" min="0" max="100000" value="${it.renta ?? 30}" required></label>
          <label class="a-campo">Barrio<select class="a-input" name="isla">${r.barrios.map((x) => `<option value="${x.id}" ${x.id === it.isla ? "selected" : ""}>${esc(x.nombre)} · ${esc(x.isla)}</option>`).join("")}</select></label>` : ""}
        </div><label class="a-campo">Descripción<input class="a-input" name="desc" maxlength="140" value="${esc(it.desc || "")}"></label>
        ${interruptor("activo", "A la venta", it.activo !== false)}${veh ? interruptor("premio", "Es un premio (no se vende)", !!it.premio) : ""}`,
      enviar: async (v) => {
        const datos = { nombre: v.nombre, precio: Number(v.precio), desc: v.desc, activo: v.activo };
        if (veh) Object.assign(datos, { vel: Number(v.vel), forma: v.forma, medio: v.medio, premio: v.premio });
        if (prop) Object.assign(datos, { renta: Number(v.renta), isla: v.isla });
        if (cat === "kiosco") datos.clave = v.clave;
        await api("/api/admin/ciudad/catalogo", { catalogo: cat, id: v.id.trim(), accion: "guardar", datos }); toast("Guardado."); recargar();
      } });
  }
  function formMision(m = {}) {
    hojaForm({ titulo: m.id ? `Editar encargo ${m.id}` : "Crear encargo", ancha: true, boton: m.id ? "Guardar" : "Crear",
      cuerpo: `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px">
        <label class="a-campo">Barrio<select class="a-input" name="distrito">${r.barrios.map((x) => `<option value="${x.id}" ${x.id === m.distrito ? "selected" : ""}>${esc(x.nombre)}</option>`).join("")}</select></label>
        <label class="a-campo">Tipo<select class="a-input" name="tipo">${[["opcion", "Elegir opción"], ["escribir", "Escribir la respuesta"], ["linea", "Tocar la línea con error"], ["ordenar", "Ordenar líneas"]].map(([k, t]) => `<option value="${k}" ${k === (m.tipo || "opcion") ? "selected" : ""}>${t}</option>`).join("")}</select></label>
        <label class="a-campo">Dificultad<select class="a-input" name="dif">${[["facil", "Fácil"], ["medio", "Medio"], ["dificil", "Difícil"]].map(([k, t]) => `<option value="${k}" ${k === (m.dif || "medio") ? "selected" : ""}>${t}</option>`).join("")}</select></label>
        <label class="a-campo">Lenguaje<select class="a-input" name="lenguaje">${["html", "css", "javascript", "python", "sql", "bash", "java", "csharp", "php", "otro"].map((k) => `<option ${k === (m.lenguaje || "otro") ? "selected" : ""}>${k}</option>`).join("")}</select></label>
        <label class="a-campo">Quién lo pide<input class="a-input" name="quien" minlength="2" maxlength="50" value="${esc(m.quien || "")}" required></label>
        <label class="a-campo">Pago ($)<input class="a-input" type="number" name="pago" min="10" max="100000" value="${m.pago ?? 150}"></label></div>
        <label class="a-campo">Historia del cliente<input class="a-input" name="historia" minlength="5" maxlength="300" value="${esc(m.historia || "")}" required></label>
        <label class="a-campo">Pregunta<input class="a-input" name="pregunta" minlength="5" maxlength="200" value="${esc(m.pregunta || "")}" required></label>
        <label class="a-campo">Código (opcional; para «tocar la línea» es obligatorio)<textarea class="a-input" name="codigo" rows="5" maxlength="1500" style="font-family:monospace">${esc(m.codigo || "")}</textarea></label>
        <label class="a-campo">Opciones (una por línea) · para «elegir opción»<textarea class="a-input" name="opciones" rows="4">${esc((m.opciones || []).join("\n"))}</textarea></label>
        <label class="a-campo">Número de la opción correcta o de la línea con error (empieza en 1)<input class="a-input" type="number" name="correcta" min="1" max="50" value="${(m.correcta ?? 0) + 1}"></label>
        <label class="a-campo">Respuestas aceptadas (una por línea) · para «escribir»<textarea class="a-input" name="aceptadas" rows="3">${esc((m.aceptadas || []).join("\n"))}</textarea></label>
        <label class="a-campo">Líneas en el orden correcto (una por línea) · para «ordenar»<textarea class="a-input" name="lineas" rows="4" style="font-family:monospace">${esc((m.lineas || []).join("\n"))}</textarea></label>
        <label class="a-campo">Explicación (se muestra al acertar)<input class="a-input" name="explicacion" minlength="5" maxlength="300" value="${esc(m.explicacion || "")}" required></label>
        ${interruptor("jefe", "Es un gran trabajo (jefe)", !!m.jefe)}`,
      enviar: async (v) => {
        const mision = { distrito: v.distrito, tipo: v.tipo, dif: v.dif, lenguaje: v.lenguaje, quien: v.quien, pago: Number(v.pago), historia: v.historia, pregunta: v.pregunta,
          codigo: v.codigo, explicacion: v.explicacion, jefe: v.jefe, opciones: lineas(v.opciones), correcta: Number(v.correcta) - 1, aceptadas: lineas(v.aceptadas), lineas: lineas(v.lineas) };
        await api("/api/admin/ciudad/mision", { mision, id: m.id }); toast("Encargo guardado."); recargar();
      } });
  }
  vista.onclick = async (e) => {
    const t = e.target.closest("[data-tab]"); if (t) { location.hash = `ciudad/${t.dataset.tab}`; return; }
    const el = (sel) => e.target.closest(sel);
    try {
      if (el("#ciRestaurar")) { if (await confirmar("¿Volver todas las reglas a los valores de fábrica?", { peligro: true })) { await api("/api/admin/ciudad/ajustes", { restaurar: "reglas" }); toast("Reglas de fábrica."); recargar(); } return; }
      if (el("[data-nuevo]")) return formItem(el("[data-nuevo]").dataset.nuevo, "");
      if (el("[data-editar]")) { const [cat, id] = el("[data-editar]").dataset.editar.split(":"); return formItem(cat, id, r.catalogos[cat][id]); }
      if (el("[data-fabrica]")) { const [cat, id] = el("[data-fabrica]").dataset.fabrica.split(":"); await api("/api/admin/ciudad/catalogo", { catalogo: cat, id, accion: "restaurar" }); toast("Restaurado."); return recargar(); }
      if (el("[data-borrar]")) {
        const [cat, id] = el("[data-borrar]").dataset.borrar.split(":");
        const n = cat === "vehiculos" ? r.garajes[id] || 0 : 0;
        if (!(await confirmar(`¿Borrar «${esc(r.catalogos[cat][id]?.nombre || id)}»?`, { peligro: true, ok: "Sí, borrar", detalle: n ? `${n} jugador(es) lo tienen y dejarán de poder usarlo. Si solo quieres sacarlo de la venta, edítalo y apaga «A la venta».` : "Si venía de fábrica lo puedes restaurar después." }))) return;
        await api("/api/admin/ciudad/catalogo", { catalogo: cat, id, accion: "borrar", confirmo: true }); toast("Borrado."); return recargar();
      }
      if (el("#ciNuevaMision")) return formMision();
      if (el("[data-mision]")) return formMision(r.extra.find((m) => m.id === el("[data-mision]").dataset.mision));
      if (el("[data-ocultar]")) { const [id, si] = el("[data-ocultar]").dataset.ocultar.split(":"); await api("/api/admin/ciudad/ocultar", { id, oculta: si === "1" }); toast(si === "1" ? "Oculto." : "Visible otra vez."); return recargar(); }
      if (el("[data-borrar-mision]")) { const id = el("[data-borrar-mision]").dataset.borrarMision; if (await confirmar(`¿Borrar el encargo ${id}?`, { peligro: true, ok: "Sí, borrar" })) { await api("/api/admin/ciudad/mision/borrar", { id, confirmo: true }); toast("Borrado."); recargar(); } return; }
      if (el("[data-borrar-msj]")) { await api("/api/admin/ciudad/chat/borrar", { id: Number(el("[data-borrar-msj]").dataset.borrarMsj) }); toast("Mensaje borrado."); return recargar(); }
      if (el("#ciBorrarSel")) {
        const ids = [...vista.querySelectorAll("[data-sel]:checked")].map((x) => Number(x.dataset.sel));
        if (!ids.length) return toast("Selecciona mensajes.", true);
        if (await confirmar(`¿Borrar ${ids.length} mensaje(s)?`, { peligro: true })) { await api("/api/admin/ciudad/chat/borrar", { ids }); toast("Borrados."); recargar(); }
        return;
      }
      if (el("[data-jug]")) { const [uid, acc] = el("[data-jug]").dataset.jug.split(":"); return accionJugador(Number(uid), acc); }
    } catch (x) { fallo(x); }
  };
  vista.onchange = (e) => { const s = e.target.closest("[data-accion-jug]"); if (s && s.value) { const acc = s.value; s.value = ""; accionJugador(Number(s.dataset.accionJug), acc); } };
  vista.oninput = (e) => { if (e.target.id === "ciBuscaJug") { const q = e.target.value.trim().toLowerCase(); vista.querySelectorAll("tr[data-nombre]").forEach((tr) => { tr.hidden = q && !tr.dataset.nombre.includes(q); }); } };
  const enviarForm = (id, fn) => { const f = $(id); if (f) f.onsubmit = async (e) => { e.preventDefault(); try { await fn(valores(f)); toast("Guardado."); recargar(); } catch (x) { fallo(x); } }; };
  enviarForm("ciInter", (v) => api("/api/admin/ciudad/ajustes", { interruptores: v }).then(async (x) => { if (!v.abierta) toast("⚠️ La ciudad quedó CERRADA para todos.", true); return x; }));
  enviarForm("ciReglas", (v) => api("/api/admin/ciudad/ajustes", { reglas: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Number(x)])) }));
  enviarForm("ciPalabras", (v) => api("/api/admin/ciudad/ajustes", { palabras: lineas(v.palabras) }));
  enviarForm("ciOcultarId", (v) => api("/api/admin/ciudad/ocultar", { id: v.id.trim(), oculta: true }));
}

// =============================================================================== entrevistas ====
async function entrevistas(dias = "30") {
  cabecera("Entrevistas simuladas", "Cuántas se hacen, cómo les va y qué preguntas cuestan más");
  const r = await api(`/api/admin/entrevistas?dias=${encodeURIComponent(dias)}`);
  const VER = { contratado: "✅ Contratado", segunda: "🤝 Segunda entrevista", casi: "💪 Casi", aun_no: "📚 Aún no" };
  const nota = (n) => n == null ? "—" : `<span class="a-impacto"><i style="--p:${n}%;${n < 50 ? "background:#ef4444" : n < 70 ? "background:#f59e0b" : ""}"></i>${n}</span>`;
  const tabla = (cab, filas) => filas.length ? `<div class="a-tabla-w"><table class="a-tabla"><thead><tr>${cab.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${filas.join("")}</tbody></table></div>` : vacio("📭", "Aún no hay datos en este periodo.");
  vista.innerHTML = `<div class="a-seg" id="entDias" style="margin-bottom:12px">${[["7", "7 días"], ["30", "30 días"], ["90", "3 meses"], ["365", "1 año"]].map(([v, t]) => `<button type="button" data-v="${v}" class="${String(r.dias) === v ? "on" : ""}">${t}</button>`).join("")}</div>
    <div class="a-kpis"><div class="a-kpi"><i>🎤</i><b>${num(r.total)}</b><span>entrevistas</span></div>
      <div class="a-kpi verde"><i>✅</i><b>${num(r.terminadas)}</b><span>terminadas</span></div>
      <div class="a-kpi"><i>👥</i><b>${num(r.personas)}</b><span>personas</span></div>
      <div class="a-kpi"><i>⭐</i><b>${r.promedio ?? "—"}</b><span>nota promedio</span></div>
      <div class="a-kpi ${r.abandonadas ? "rojo" : ""}"><i>🚪</i><b>${num(r.abandonadas)}</b><span>abandonadas</span></div>
      <div class="a-kpi"><i>✨</i><b>${num(r.con_ia)}</b><span>con IA</span></div></div>
    <section class="a-sec"><div class="a-sec-cab"><h2>Resultados</h2></div>
      <div class="a-chips">${Object.entries(r.veredictos).filter(([k]) => k !== "?").map(([k, n]) => `<span class="a-chip">${esc(VER[k] || k)} · ${n}</span>`).join("") || '<span class="a-sub">Sin entrevistas terminadas.</span>'}</div></section>
    <section class="a-sec"><div class="a-sec-cab"><h2>🧠 Competencias (promedio)</h2></div>
      ${tabla(["Competencia", "Nota"], Object.entries(r.competencias).sort((a, b) => (a[1] ?? 0) - (b[1] ?? 0)).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${nota(v)}</td></tr>`))}</section>
    <section class="a-sec"><div class="a-sec-cab"><h2>💼 Por cargo</h2></div>
      ${tabla(["Cargo", "Entrevistas", "Nota promedio"], r.por_rol.map((x) => `<tr><td>${esc(x.emoji)} ${esc(x.rol)}</td><td>${num(x.cantidad)}</td><td>${nota(x.promedio)}</td></tr>`))}</section>
    <section class="a-sec"><div class="a-sec-cab"><h2>❌ Preguntas que más cuestan</h2></div>
      ${tabla(["Pregunta", "Veces", "Nota promedio"], r.dificiles.map((x) => `<tr><td>${esc(x.pregunta)}</td><td>${num(x.veces)}</td><td>${nota(x.promedio)}</td></tr>`))}</section>
    <section class="a-sec"><div class="a-sec-cab"><h2>🤖 Entrevistadores</h2></div>
      <div class="a-chips">${Object.entries(r.entrevistadores).map(([k, n]) => `<span class="a-chip">${esc(k)} · ${n}</span>`).join("") || '<span class="a-sub">—</span>'}</div></section>
    <section class="a-sec"><div class="a-sec-cab"><h2>🕒 Recientes</h2></div>
      ${tabla(["Persona", "Cargo", "Empresa", "Entrevistador", "Estado", "Nota", "Fecha"], r.recientes.map((x) => `<tr><td><a href="#usuario/${x.usuario_id}">${esc(x.nombre)}</a></td><td>${esc(x.rol)}</td><td>${esc(x.empresa || "—")}</td><td>${esc(x.entrevistador)}</td>
        <td><span class="a-chip ${x.estado === "terminada" ? "verde" : x.estado === "abandonada" ? "rojo" : ""}">${esc(x.estado.replace("_", " "))}</span></td><td>${nota(x.puntaje)}</td><td>${fecha(x.fecha)}</td></tr>`))}</section>`;
  vista.onclick = (e) => { const b = e.target.closest("#entDias [data-v]"); if (b) location.hash = `entrevistas/${b.dataset.v}`; };
}

// =============================================================================== estadísticas de retos ====
async function retos(curso = "") {
  cabecera("Estadísticas de retos", "Qué retos se fallan más, qué lecciones son muy difíciles o muy fáciles y dónde deja de avanzar la gente");
  const r = await api(`/api/admin/estadisticas-retos${curso ? `?curso=${curso}` : ""}`);
  const donde = (x) => `<small>${esc(x.curso)} · ${esc(x.seccion)} · ${esc(x.nivel)}</small>`;
  const tabla = (cab, filas) => filas.length ? `<div class="a-tabla-w"><table class="a-tabla"><thead><tr>${cab.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${filas.join("")}</tbody></table></div>`
    : vacio("📭", "Aún no hay suficientes datos (hacen falta al menos 3 personas por lección).");
  const barra = (p, rojo) => `<span class="a-impacto"><i style="--p:${Math.min(100, p)}%;${rojo ? "background:#ef4444" : ""}"></i>${p}%</span>`;
  vista.innerHTML = `<div class="a-sec-cab" style="margin-bottom:12px"><select id="retCurso" class="a-input" style="max-width:320px"><option value="">Todos los cursos</option>${r.cursos.map((c) => `<option value="${c.id}" ${String(c.id) === String(r.curso ?? "") ? "selected" : ""}>${esc(c.nombre)}</option>`).join("")}</select></div>
    <div class="a-kpis"><div class="a-kpi"><i>✅</i><b>${num(r.completados)}</b><span>lecciones terminadas</span></div>
      <div class="a-kpi ${r.en_repaso ? "rojo" : ""}"><i>❌</i><b>${num(r.en_repaso)}</b><span>retos fallados en repaso</span></div>
      <div class="a-kpi"><i>📚</i><b>${num(r.lecciones_con_datos)}</b><span>lecciones con datos</span></div></div>
    <section class="a-sec"><div class="a-sec-cab"><h2>❌ Retos que más se fallan</h2></div>
      ${tabla(["Reto", "Personas que fallaron", "Tasa de fallo", "Fallos"], r.fallados.map((x) => `<tr><td><b>${esc(x.enunciado)}</b><br>${donde(x)}</td><td>${num(x.personas)}</td><td>${barra(x.tasa, x.tasa >= 50)}</td><td>${num(x.fallos)}</td></tr>`))}</section>
    <section class="a-sec"><div class="a-sec-cab"><h2>🔥 Lecciones muy difíciles</h2></div>
      ${tabla(["Lección", "Terminadas", "Estrellas promedio", "Veces promedio"], r.dificiles.map((x) => `<tr><td>${donde(x)}</td><td>${num(x.completados)}</td><td>⭐ ${x.estrellas}</td><td>${x.veces}</td></tr>`))}</section>
    <section class="a-sec"><div class="a-sec-cab"><h2>😴 Lecciones demasiado fáciles</h2></div>
      ${tabla(["Lección", "Terminadas", "Estrellas promedio"], r.faciles.map((x) => `<tr><td>${donde(x)}</td><td>${num(x.completados)}</td><td>⭐ ${x.estrellas}</td></tr>`))}</section>
    <section class="a-sec"><div class="a-sec-cab"><h2>🚪 Dónde deja de avanzar la gente</h2></div>
      ${tabla(["Lección", "Venían", "Siguieron", "Abandono"], r.abandono.map((x) => `<tr><td>${donde(x)}<br><small>después de «${esc(x.desde)}»</small></td><td>${num(x.antes)}</td><td>${num(x.despues)}</td><td>${barra(x.caida, x.caida >= 40)}</td></tr>`))}</section>`;
  $("retCurso").onchange = (e) => retos(e.target.value).catch(fallo);
}

// =============================================================================== lenguajes del servidor ====
async function lenguajes() {
  cabecera("Lenguajes del servidor", "Qué lenguajes ejecuta tu servidor por su cuenta (sin depender del navegador ni de servicios en línea) y cómo instalar los que faltan");
  const d = await api("/api/admin/lenguajes");
  vista.innerHTML = `<div class="a-kpis"><div class="a-kpi"><i>✅</i><b>${d.instalados} de ${d.total}</b><span>instalados en el servidor</span></div>
      <div class="a-kpi"><i>🐳</i><b>${d.piston ? "Sí" : "No"}</b><span>Piston (Docker)</span></div><div class="a-kpi"><i>☁️</i><b>${d.en_linea ? "Sí" : "No"}</b><span>respaldo en línea</span></div></div>
    <section class="a-sec"><div class="a-tabla-w"><table class="a-tabla"><thead><tr><th>Lenguaje</th><th>Cómo se ejecuta</th><th>Dónde está</th><th>Instalar (Windows / Linux)</th></tr></thead><tbody>
      ${d.lenguajes.map((x) => `<tr><td><b>${esc(x.nombre)}</b></td><td>${esc(d.modos[x.modo])}</td><td><small>${esc(x.ruta || "—")}</small></td>
        <td><small>${x.instalado ? "—" : [x.winget ? `<code>winget install --id ${esc(x.winget)}</code>` : "", x.apt ? `<code>apt install ${esc(x.apt)}</code>` : ""].filter(Boolean).join("<br>") || "Con Piston"}</small></td></tr>`).join("")}</tbody></table></div></section>
    <section class="a-sec"><div class="a-sec-cab"><h2>Instalar todo de una vez</h2></div>
      <p class="a-sub">En la carpeta <code>backend</code> del servidor:</p>
      <ul class="a-sub" style="line-height:1.9"><li><b>Windows</b>: <code>powershell -ExecutionPolicy Bypass -File herramientas\\instalar_lenguajes.ps1 -Todos</code></li>
        <li><b>Linux</b>: <code>sudo bash herramientas/instalar_lenguajes.sh --todos</code></li>
        <li><b>Docker (todos los lenguajes)</b>: <code>bash herramientas/piston.sh --todos</code> y en <code>.env</code>: <code>PISTON_URL=http://127.0.0.1:2000/api/v2</code></li></ul>
      <p class="a-sub">Después reinicia CódigoCamp. También puedes revisar desde la terminal con <code>flask lenguajes</code>.</p></section>`;
}

// =============================================================================== almacén de archivos ====
async function almacen(modo = "carpeta", ...resto) {
  const pestanas = `<div class="a-seg" id="almModo" style="margin-bottom:14px"><button type="button" data-v="carpeta" class="${modo === "carpeta" ? "on" : ""}">🗂️ Carpeta del servidor</button><button type="button" data-v="cuentas" class="${modo === "cuentas" ? "on" : ""}">👥 Por cuenta</button></div>`;
  const conPestanas = () => $("almModo").addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b) location.hash = `almacen/${b.dataset.v}`; });
  if (modo === "cuentas") return almacenCuentas(resto[0] || "", pestanas, conPestanas);
  return almacenCarpeta(resto.join("/"), pestanas, conPestanas);
}

// 🗂️ La carpeta real del servidor (backend/almacen_archivos): entrar a carpetas, ver archivos y borrar
async function almacenCarpeta(ruta, pestanas, conPestanas) {
  cabecera("Almacén de archivos", "La carpeta donde el servidor guarda todo. Las carpetas con número son cuentas. Ver o borrar: lo borrado no se puede recuperar");
  const r = await api(`/api/admin/almacen/explorar?ruta=${encodeURIComponent(ruta)}`);
  const partes = r.ruta ? r.ruta.split("/") : [];
  const migas = [`<a href="#almacen/carpeta">📁 almacen_archivos</a>`, ...partes.map((p, i) => `<a href="#almacen/carpeta/${partes.slice(0, i + 1).map(encodeURIComponent).join("/")}">${esc(p)}</a>`)].join(" / ");
  const icono = (x) => (x.carpeta ? (/^\d+$/.test(x.nombre) ? "👤" : x.nombre === "_cuarentena" ? "🦠" : "📁") : /^image\//.test(x.tipo) ? "🖼️" : /^video\//.test(x.tipo) ? "🎬" : /^audio\//.test(x.tipo) ? "🎵" : /pdf/.test(x.tipo) ? "📕" : x.nombre.endsWith(".bin") ? "🦠" : "📄");
  const total = r.items.reduce((a, x) => a + x.bytes, 0);
  vista.innerHTML = `${pestanas}<div class="a-sec-cab" style="margin-bottom:10px"><div style="font-size:14px">${migas}</div><small class="a-sub">${esc(r.raiz)}</small></div>
    <div class="a-kpis"><div class="a-kpi"><i>💾</i><b>${peso(total)}</b><span>en esta carpeta</span></div><div class="a-kpi"><i>📄</i><b>${num(r.items.length)}</b><span>elementos</span></div></div>
    <div class="a-alm-barra" id="carBarra" hidden><b id="carCuenta"></b><button class="a-btn sm peligro" type="button" id="carBorrarSel">🗑️ Borrar los elegidos</button></div>
    <section class="a-sec">${r.items.length ? `<div class="a-alm-lista">${partes.length ? `<a class="a-alm-fila" href="#almacen/carpeta/${partes.slice(0, -1).map(encodeURIComponent).join("/")}"><span></span><span class="a-alm-ic">⬆️</span><span class="a-alm-nom"><b>..</b><small>Subir una carpeta</small></span></a>` : ""}
      ${r.items.map((x) => `<label class="a-alm-fila"><input type="checkbox" data-car value="${esc(x.ruta)}"><span class="a-alm-ic">${icono(x)}</span>
        <span class="a-alm-nom"><b>${esc(x.nombre)}</b><small>${x.nota ? `${esc(x.nota)} · ` : ""}${peso(x.bytes)}${x.carpeta ? ` · ${num(x.archivos)} archivo${x.archivos === 1 ? "" : "s"}` : ""} · ${fecha(x.fecha)}</small></span>
        <span class="a-alm-acc">${x.carpeta ? `<a class="a-btn sm" href="#almacen/carpeta/${x.ruta.split("/").map(encodeURIComponent).join("/")}">Abrir</a>` : `<button class="a-btn sm" type="button" data-car-ver="${esc(x.ruta)}" data-tipo="${esc(x.tipo)}">👁 Ver</button>`}
        <button class="a-btn sm ghost peligro" type="button" data-car-borrar="${esc(x.ruta)}">🗑️ Borrar</button></span></label>`).join("")}</div>`
      : vacio("📭", "Esta carpeta está vacía.")}</section>`;
  conPestanas();
  const borrar = async (rutas) => {
    const carpetas = r.items.filter((x) => x.carpeta && rutas.includes(x.ruta)).length;
    if (!await confirmar(`¿Borrar ${rutas.length === 1 ? `«${rutas[0].split("/").pop()}»` : `${rutas.length} elementos`}?`, { ok: "Sí, borrar", peligro: true,
      detalle: `${carpetas ? "Se borra la carpeta con todo lo que tiene adentro. " : ""}No se puede deshacer. Si es el proyecto o un archivo de una cuenta, esa persona lo pierde.` })) return;
    try { const res = await api("/api/admin/almacen/archivo", { rutas }, "DELETE"); toast(`🗑️ ${res.borrados} borrado${res.borrados === 1 ? "" : "s"}.`); almacenCarpeta(ruta, pestanas, conPestanas).catch(fallo); } catch (e) { fallo(e); }
  };
  const marcar = () => { const n = vista.querySelectorAll("[data-car]:checked").length; $("carBarra").hidden = !n; $("carCuenta").textContent = `${n} elegido${n === 1 ? "" : "s"}`; };
  vista.onchange = (e) => { if (e.target.matches("[data-car]")) marcar(); };
  vista.onclick = (e) => {
    const v = e.target.closest("[data-car-ver]"); const b = e.target.closest("[data-car-borrar]");
    if (v || b) e.preventDefault();
    if (v) verArchivoCarpeta(v.dataset.carVer, v.dataset.tipo);
    if (b) borrar([b.dataset.carBorrar]);
    if (e.target.closest("#carBorrarSel")) borrar([...vista.querySelectorAll("[data-car]:checked")].map((x) => x.value));
  };
}

async function verArchivoCarpeta(ruta, tipo) {
  const url = `/api/admin/almacen/archivo?ruta=${encodeURIComponent(ruta)}`;
  const nombre = ruta.split("/").pop();
  const cuarentena = ruta.split("/").includes("_cuarentena");
  let cuerpo;
  if (cuarentena) cuerpo = '<p class="a-sub">🦠 Está en cuarentena por el antivirus: no se abre aquí. Puedes descargarlo (con cuidado) o borrarlo.</p>';
  else if (/^image\//.test(tipo)) cuerpo = `<img class="a-alm-media" src="${url}" alt="">`;
  else if (/^video\//.test(tipo)) cuerpo = `<video class="a-alm-media" src="${url}" controls></video>`;
  else if (/^audio\//.test(tipo)) cuerpo = `<audio src="${url}" controls style="width:100%"></audio>`;
  else if (/pdf/.test(tipo)) cuerpo = `<iframe class="a-alm-media" src="${url}" sandbox style="height:70vh;width:100%;border:0"></iframe>`;
  else if (/^text\/|json|javascript|xml/.test(tipo) || /\.(json|eml|txt|md|log|py|js|css|html|sql|csv)$/i.test(nombre)) {
    const t = await (await fetch(url, { credentials: "same-origin" })).text();
    cuerpo = `<pre class="a-alm-texto">${esc(t.slice(0, 400000))}</pre>${t.length > 400000 ? '<p class="a-sub">(Se muestran los primeros 400.000 caracteres.)</p>' : ""}`;
  } else cuerpo = '<p class="a-sub">Este tipo de archivo no se abre aquí (podría ejecutarse). Descárgalo para verlo.</p>';
  cuerpo += `<div style="display:flex;justify-content:flex-end;margin-top:12px"><a class="a-btn sm" href="${url}" download>⬇️ Descargar</a></div>`;
  hoja({ titulo: nombre, cuerpo, ancha: true });
}

// 👥 Cada cuenta con lo que ocupa (para entrar a su pestaña de archivos)
async function almacenCuentas(q, pestanas, conPestanas) {
  cabecera("Almacén de archivos", "Todo lo que cada cuenta guarda en el servidor: su Trabajo en la nube, archivos subidos, foto, fondos y adjuntos. Entra a una para ver y borrar");
  const r = await api("/api/admin/almacen");
  const lista = r.cuentas.filter((c) => !q || `${c.nombre} ${c.email}`.toLowerCase().includes(q.toLowerCase()));
  const mayor = Math.max(1, ...r.cuentas.map((c) => c.bytes));
  vista.innerHTML = `${pestanas}<div class="a-kpis"><div class="a-kpi"><i>💾</i><b>${peso(r.total)}</b><span>ocupan en total</span></div>
      <div class="a-kpi"><i>👥</i><b>${num(r.cuentas.length)}</b><span>cuentas con archivos</span></div></div>
    <div class="a-herr"><div class="a-buscar"><input id="qAlm" type="search" placeholder="Buscar por nombre o correo" value="${esc(q)}"></div></div>
    <section class="a-sec">${lista.length ? `<div class="a-tabla-w"><table class="a-tabla"><thead><tr><th>Cuenta</th><th>Ocupa</th><th>Archivos</th><th>Subidos</th><th></th></tr></thead><tbody>
      ${lista.map((c) => `<tr><td><b>${esc(c.nombre)}</b><br><small>${esc(c.email)}</small></td>
        <td><span class="a-impacto"><i style="--p:${Math.round(100 * c.bytes / mayor)}%"></i>${peso(c.bytes)}</span></td><td>${num(c.archivos)}</td><td>${num(c.subidos)}</td>
        <td><a class="a-btn sm" href="#usuario/${c.id}/archivos">📁 Ver y borrar</a></td></tr>`).join("")}</tbody></table></div>`
      : vacio("📭", q ? "Ninguna cuenta coincide con la búsqueda." : "Ninguna cuenta tiene archivos guardados todavía.")}</section>`;
  conPestanas();
  $("qAlm").addEventListener("change", (e) => { location.hash = `almacen/cuentas/${encodeURIComponent(e.target.value.trim())}`; });
}

// =============================================================================== papelera de virus ====
async function papelera() {
  cabecera("Papelera de virus", "Todo lo que el antivirus bloqueó y quedó en cuarentena. Se borra solo a las 24 h; aquí lo eliminas ya",
    '<button class="a-btn sm peligro" type="button" id="vaciarPapelera">🗑️ <span class="txt">Vaciar papelera</span></button>');
  const r = await api("/api/admin/papelera");
  const fila = (x) => `<label class="a-alm-fila"><input type="checkbox" data-pap value="${x.usuario_id}|${esc(x.token)}">
      <span class="a-alm-ic">🦠</span><span class="a-alm-nom"><b>${esc(x.nombre)}</b>
      <small><a href="#usuario/${x.usuario_id}/seguridad">${esc(x.usuario)}</a> · ${peso(x.bytes)} · ${fecha(x.fecha)} · se borra solo ${fecha(x.vence)}${x.motivo ? `<br>🛡️ ${esc(x.motivo)}` : ""}</small></span>
      ${x.gravedad ? gravedad(x.gravedad, GRAV[x.gravedad]?.[0] || x.gravedad) : ""}<span class="a-alm-acc">${x.incidente ? `<a class="a-btn sm ghost" href="#alertas">Ver aviso</a>` : ""}<button class="a-btn sm ghost peligro" type="button" data-pap-borrar="${x.usuario_id}|${esc(x.token)}">🗑️ Eliminar</button></span></label>`;
  vista.innerHTML = `<div class="a-kpis"><div class="a-kpi ${r.archivos.length ? "rojo" : "verde"}"><i>🦠</i><b>${num(r.archivos.length)}</b><span>archivos en cuarentena</span></div>
      <div class="a-kpi"><i>💾</i><b>${peso(r.total)}</b><span>ocupan</span></div></div>
    <div class="a-alm-barra" id="papBarra" hidden><b id="papCuenta"></b><button class="a-btn sm peligro" type="button" id="papBorrarSel">🗑️ Eliminar los elegidos</button></div>
    <section class="a-sec" id="papRaiz">${r.archivos.length ? `<div class="a-alm-lista">${r.archivos.map(fila).join("")}</div>` : vacio("✅", "La papelera está vacía: no hay virus guardados.")}</section>`;
  $("vaciarPapelera").disabled = !r.archivos.length;
  const elegidos = () => [...vista.querySelectorAll("[data-pap]:checked")].map((c) => c.value);
  const items = (vals) => vals.map((v) => { const [usuario_id, token] = v.split("|"); return { usuario_id: Number(usuario_id), token }; });
  $("papRaiz").addEventListener("change", () => { const n = elegidos().length; $("papBarra").hidden = !n; $("papCuenta").textContent = `${n} elegido${n === 1 ? "" : "s"}`; });
  const eliminar = async (cuerpo, texto) => {
    if (!(await confirmar(texto, { ok: "🗑️ Eliminar para siempre", peligro: true, detalle: "Se borran del servidor y ya no se pueden analizar ni restaurar. Los avisos quedan en el historial." }))) return;
    const res = await api("/api/admin/papelera", cuerpo, "DELETE");
    toast(`🗑️ ${res.eliminados} archivo${res.eliminados === 1 ? "" : "s"} eliminado${res.eliminados === 1 ? "" : "s"}.`); papelera().catch(fallo);
  };
  $("vaciarPapelera").onclick = () => eliminar({ todos: true }, `¿Vaciar la papelera (${r.archivos.length} archivos)?`).catch(fallo);
  $("papBorrarSel").onclick = () => eliminar({ items: items(elegidos()) }, `¿Eliminar ${elegidos().length} archivos?`).catch(fallo);
  vista.onclick = (e) => { const b = e.target.closest("[data-pap-borrar]"); if (b) { e.preventDefault(); eliminar({ items: items([b.dataset.papBorrar]) }, "¿Eliminar este virus?").catch(fallo); } };
}

async function bd(nombre = "", pagina = "1", q = "") {
  pagina = Number(pagina) || 1;
  cabecera("Base de datos", "Solo lectura · contraseñas, tokens y chats privados ocultos");
  const { tablas } = await api("/api/admin/tablas");
  nombre = nombre || "usuarios";
  const r = await api(`/api/admin/tablas/${encodeURIComponent(nombre)}?pagina=${pagina}&q=${encodeURIComponent(q)}`);
  const ir = (n, p, qq) => { location.hash = `bd/${encodeURIComponent(n)}/${p}/${encodeURIComponent(qq)}`; };
  vista.innerHTML = `<div class="a-tablas-lista">${tablas.map((t) => `<button type="button" data-tabla="${esc(t.nombre)}" class="${t.nombre === nombre ? "on" : ""}">${esc(t.nombre)}<small>${t.filas ?? "—"}</small></button>`).join("")}</div>
    <form class="a-herr" id="buscarT"><div class="a-buscar"><input id="qBD" type="search" placeholder="Buscar en ${esc(nombre)}" value="${esc(q)}"></div><span class="a-sub">${num(r.total)} filas</span></form>
    <div class="a-tabla-w"><table class="a-tabla"><thead><tr>${r.columnas.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead>
      <tbody>${r.filas.map((f) => `<tr>${r.columnas.map((c) => `<td class="${String(f[c] ?? "").length > 40 ? "ancho" : ""}">${esc(f[c] ?? "—")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
    <div class="a-paginas">${pagina > 1 ? '<button class="a-btn sm" id="tAnt" type="button">← Anterior</button>' : ""}<span class="a-sub">Página ${pagina}</span>${pagina * r.por_pagina < r.total ? '<button class="a-btn sm" id="tSig" type="button">Siguiente →</button>' : ""}</div>`;
  vista.querySelector(".a-tablas-lista").addEventListener("click", (e) => { const b = e.target.closest("[data-tabla]"); if (b) ir(b.dataset.tabla, 1, ""); });
  vista.querySelector(".a-tablas-lista .on")?.scrollIntoView({ inline: "center", block: "nearest" });
  $("buscarT").addEventListener("submit", (e) => { e.preventDefault(); ir(nombre, 1, $("qBD").value.trim()); });
  $("tAnt")?.addEventListener("click", () => ir(nombre, pagina - 1, q));
  $("tSig")?.addEventListener("click", () => ir(nombre, pagina + 1, q));
}

// Navegación con data-ir (tarjetas que son botones) y alertas en Resumen/Alertas
document.addEventListener("click", (e) => {
  const ir = e.target.closest("[data-ir]");
  if (ir) {
    const control = e.target.closest("button,a,input,select,textarea,label");
    if (!control || control === ir) { location.hash = ir.dataset.ir; return; }
  }
  const dec = e.target.closest("[data-dec]");
  if (dec && !location.hash.startsWith("#usuario/")) accionAlerta(dec, recargar).catch(fallo);
});

arrancar();
