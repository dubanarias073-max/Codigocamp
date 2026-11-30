// Comunidad: proyectos de Trabajo publicados por los estudiantes. Se ven, se prueban, se les da ❤️ y se copian.
import { iniciar, api, esc, aviso, fotoDe } from "/js/app.js";

const { user } = await iniciar("comunidad");
import("/js/pestanas-ligas.js").then((m) => m.pestanasLigas("comunidad"));
const $ = (id) => document.getElementById(id);
let orden = "populares", pagina = 1, lenguaje = "", buscar = "";
const ICONO = { Python: "🐍", JavaScript: "🟨", React: "⚛️", TypeScript: "🔷", Web: "🌐", Java: "☕", C: "🔧", "C++": "⚙️", "C#": "🎯", Go: "🐹", Rust: "🦀", Ruby: "💎", PHP: "🐘", Kotlin: "🟣", Swift: "🕊️", SQL: "🗄️", Lua: "🌙", R: "📊", Terminal: "💻" };

function tarjeta(p) {
  return `<article class="co-card" data-id="${p.id}">
    <div class="co-vista">${p.web ? `<iframe src="/c/${p.id}/" loading="lazy" sandbox="allow-scripts" tabindex="-1" title="Vista de ${esc(p.titulo)}"></iframe>` : `<pre>${esc(p.vista || "")}</pre>`}${p.oculto ? '<span class="co-oculto">🙈 Oculto</span>' : ""}</div>
    <div class="co-info"><b>${esc(p.titulo)}</b><span class="co-leng">${ICONO[p.lenguaje] || "📄"} ${esc(p.lenguaje)}</span>
      <div class="co-autor">${fotoDe({ nombre: p.autor.nombre, foto: p.autor.foto }, { tam: 22, marco: null })}<small>${esc(p.autor.nombre)}</small></div>
      <div class="co-nums"><span>${p.yo_gusta ? "❤️" : "🤍"} ${p.me_gusta}</span><span>📥 ${p.copias}</span><span>👁️ ${p.vistas}</span></div></div></article>`;
}

async function cargar(mas = false) {
  if (!mas) pagina = 1;
  const qs = new URLSearchParams({ orden: orden === "mios" ? "nuevos" : orden, pagina, ...(orden === "mios" ? { mios: "1" } : {}), ...(buscar ? { q: buscar } : {}), ...(lenguaje ? { lenguaje } : {}) });
  const d = await api(`/api/comunidad/?${qs}`);
  const html = d.proyectos.map(tarjeta).join("");
  if (mas) $("coGrid").insertAdjacentHTML("beforeend", html);
  else $("coGrid").innerHTML = html || `<div class="so-vacio"><p style="font-size:46px;margin:0">🌱</p>${orden === "mios" ? "Aún no publicas nada. Toca «＋ Publicar» para compartir un proyecto de Trabajo." : "Todavía no hay proyectos aquí. ¡Sé el primero en publicar!"}</div>`;
  $("coMas").hidden = !d.hay_mas;
  $("coLenguajes").innerHTML = ["", ...d.lenguajes].map((l) => `<button type="button" data-leng="${esc(l)}" class="${l === lenguaje ? "on" : ""}">${l ? `${ICONO[l] || "📄"} ${esc(l)}` : "Todos"}</button>`).join("");
}

document.querySelector(".co-filtros").addEventListener("click", (e) => {
  const b = e.target.closest("[data-orden]");
  if (!b) return;
  orden = b.dataset.orden;
  document.querySelectorAll(".co-filtros button").forEach((x) => x.classList.toggle("on", x === b));
  cargar();
});
$("coLenguajes").addEventListener("click", (e) => { const b = e.target.closest("[data-leng]"); if (b) { lenguaje = b.dataset.leng; cargar(); } });
let espera;
$("coBuscar").addEventListener("input", (e) => { clearTimeout(espera); espera = setTimeout(() => { buscar = e.target.value.trim(); cargar(); }, 350); });
$("coMas").onclick = () => { pagina++; cargar(true); };

// --------------------------------------------------------------------------------- ver un proyecto ----
function dialogo(html) {
  const d = document.createElement("dialog");
  d.className = "co-dlg";
  d.innerHTML = html;
  document.body.appendChild(d);
  d.showModal();
  d.addEventListener("close", () => d.remove());
  d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-cerrar]")) d.close(); });
  return d;
}

async function abrir(id) {
  let p;
  try { p = (await api(`/api/comunidad/${id}`)).proyecto; } catch (x) { aviso(x.message, true); return; }
  const rutas = Object.keys(p.archivos_contenido).sort();
  const d = dialogo(`<header><div><h2>${esc(p.titulo)}</h2><div class="co-autor">${fotoDe({ nombre: p.autor.nombre, foto: p.autor.foto }, { tam: 26, marco: null })}<small>${esc(p.autor.nombre)} · ${ICONO[p.lenguaje] || "📄"} ${esc(p.lenguaje)} · ${new Date(p.creado).toLocaleDateString("es")}</small></div></div><button type="button" class="so-x" data-cerrar aria-label="Cerrar">✕</button></header>
    ${p.descripcion ? `<p class="co-desc">${esc(p.descripcion)}</p>` : ""}
    ${p.oculto && p.motivo_oculto ? `<p class="co-aviso-oculto">🙈 <b>Este proyecto está oculto</b> y solo lo ves tú${user.admin ? " (y el administrador)" : ""}: ${esc(p.motivo_oculto)}</p>` : ""}
    <div class="co-acciones"><button type="button" class="bj sec" data-gusta>${p.yo_gusta ? "❤️" : "🤍"} <span>${p.me_gusta}</span></button>
      ${p.web ? `<a class="bj sec" href="/c/${p.id}/" target="_blank" rel="noopener">▶ Ver en vivo</a>` : ""}
      <button type="button" class="bj" data-copiar>📥 Copiar a mi Trabajo</button>
      ${p.mio || user.admin ? '<button type="button" class="bj sec peligro" data-borrar>🗑️ Borrar</button>' : '<button type="button" class="bj sec" data-reportar>🚩 Reportar proyecto</button><button type="button" class="bj sec" data-reportar-autor>👤 Reportar a ${esc(p.autor.nombre.split(" ")[0])}</button>'}</div>
    <div class="co-codigo"><nav>${rutas.map((r, i) => `<button type="button" data-ruta="${esc(r)}" class="${r === (p.principal || rutas[0]) ? "on" : ""}">${esc(r)}</button>`).join("")}</nav><pre data-cod></pre></div>`);
  const ver = (r) => { d.querySelector("[data-cod]").textContent = p.archivos_contenido[r] ?? ""; d.querySelectorAll("[data-ruta]").forEach((b) => b.classList.toggle("on", b.dataset.ruta === r)); };
  ver(p.principal || rutas[0]);
  d.addEventListener("click", async (e) => {
    const r = e.target.closest("[data-ruta]");
    if (r) return ver(r.dataset.ruta);
    try {
      if (e.target.closest("[data-gusta]")) {
        const x = await api(`/api/comunidad/${p.id}/megusta`, {});
        e.target.closest("[data-gusta]").innerHTML = `${x.yo_gusta ? "❤️" : "🤍"} <span>${x.me_gusta}</span>`;
      } else if (e.target.closest("[data-copiar]")) {
        const x = await api(`/api/comunidad/${p.id}/copiar`, {});
        d.close();
        aviso(`📥 Copiado en tu Trabajo: ${x.carpeta}`);
        setTimeout(() => { location.href = "/pages/trabajo.html"; }, 900);
      } else if (e.target.closest("[data-borrar]")) {
        if (!confirm("¿Borrar este proyecto de la Comunidad? (En tu Trabajo no se borra nada.)")) return;
        await api(`/api/comunidad/${p.id}`, null, "DELETE"); d.close(); cargar();
      } else if (e.target.closest("[data-reportar-autor]")) {
        const { reportarPersona } = await import("/js/reportar.js");
        reportarPersona({ usuario_id: p.autor.id, nombre: p.autor.nombre }, "comunidad", aviso);
      } else if (e.target.closest("[data-reportar]")) {
        d.close();
        reportar(p);
      }
    } catch (x) { aviso(x.message, true); }
  });
}
/** Reportar: se elige el motivo; le llega al administrador, que decide si lo oculta y advierte al autor. */
async function reportar(p) {
  let motivos = [];
  try { motivos = (await api("/api/comunidad/motivos-reporte")).motivos; } catch { motivos = [{ clave: "otro", texto: "Otro motivo" }]; }
  const d = dialogo(`<header><h2>🚩 Reportar «${esc(p.titulo)}»</h2><button type="button" class="so-x" data-cerrar aria-label="Cerrar">✕</button></header>
    <form class="co-form co-reporte"><p class="co-desc">¿Qué tiene de malo? El administrador lo revisa. Quien lo publicó no sabe quién lo reportó.</p>
      <fieldset>${motivos.map((m, i) => `<label class="co-motivo"><input type="radio" name="categoria" value="${esc(m.clave)}" ${i ? "" : "required"}><span>${esc(m.texto)}</span></label>`).join("")}</fieldset>
      <label>Cuéntanos más <small>(opcional)</small><textarea name="motivo" maxlength="200" rows="3" placeholder="Ej.: en la página se ve una imagen ofensiva"></textarea></label>
      <div class="co-acciones"><button type="button" class="bj sec" data-cerrar>Cancelar</button><button class="bj peligro">Enviar reporte</button></div></form>`);
  d.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    try {
      const r = await api(`/api/comunidad/${p.id}/reportar`, v);
      d.close();
      aviso(r.ya ? "Ya lo habías reportado: lo estamos revisando." : r.oculto ? "Gracias: lo ocultamos mientras el administrador lo revisa." : "Gracias: el administrador lo revisará.");
      if (r.oculto) cargar();
    } catch (x) { aviso(x.message, true); }
  };
}

$("coGrid").addEventListener("click", (e) => { const c = e.target.closest(".co-card"); if (c) abrir(Number(c.dataset.id)); });

// ------------------------------------------------------------------------------------------ publicar ----
$("coPublicar").onclick = async () => {
  let carpetas = [];
  try {
    const t = await api("/api/trabajo/");
    const files = Object.keys(t.proyecto?.files || {});
    carpetas = [...new Set(files.filter((r) => r.includes("/") && !/node_modules|\.git\//.test(r)).map((r) => r.split("/")[0]))].sort();
  } catch { /* sin proyecto */ }
  const d = dialogo(`<header><h2>🌎 Publicar en la Comunidad</h2><button type="button" class="so-x" data-cerrar aria-label="Cerrar">✕</button></header>
    <form class="co-form"><label>Título<input name="titulo" maxlength="80" required placeholder="Mi calculadora en Python"></label>
      <label>Descripción<textarea name="descripcion" maxlength="500" rows="3" placeholder="Qué hace y qué aprendiste"></textarea></label>
      <label>¿Qué publicas?<select name="carpeta"><option value="">Todo mi proyecto</option>${carpetas.map((c) => `<option value="${esc(c)}">📁 ${esc(c)}</option>`).join("")}</select></label>
      <p class="sub">Se publica una copia de lo que tienes guardado en Trabajo (sin node_modules ni archivos .env). Todos podrán verla y copiarla. Pasa por el escudo antivirus.</p>
      <button class="bj" type="submit">Publicar</button></form>`);
  d.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const b = e.target.querySelector("button[type=submit]");
    b.disabled = true; b.textContent = "Publicando…";
    try {
      const r = await api("/api/comunidad/", { titulo: f.get("titulo"), descripcion: f.get("descripcion"), carpeta: f.get("carpeta") });
      d.close(); aviso("🎉 ¡Publicado!"); orden = "mios";
      document.querySelectorAll(".co-filtros button").forEach((x) => x.classList.toggle("on", x.dataset.orden === "mios"));
      await cargar(); abrir(r.proyecto.id);
    } catch (x) { aviso(x.message, true); b.disabled = false; b.textContent = "Publicar"; }
  };
};

await cargar().catch((x) => { $("coGrid").innerHTML = `<p class="so-vacio">${esc(x.message)}</p>`; });
const pedido = Number(new URLSearchParams(location.search).get("p"));
if (pedido) abrir(pedido);
