// Trabajo → 👥 Equipo: programar en grupo como en GitHub, con repositorios alojados en CódigoCamp.
// Equipos e invitaciones, repositorios (código, commits, ramas, .zip), tareas en tablero, solicitudes de cambio
// con revisión y fusión, actividad, miembros, la sesión en vivo (pareja) y cómo usarlo con Git en tu computador
// (Conector, tu editor, GitHub Desktop). trabajo.js le pasa un «puente» con lo que necesita de Trabajo.
import { api, esc } from "/js/app.js";

const E = (s) => esc(s ?? "");
const ROL = { dueno: "Dueño", editor: "Editor", lector: "Lector" };
const ESTADOS = [["pendiente", "Por hacer", "📝"], ["en_curso", "En curso", "🔨"], ["hecha", "Hecha", "✅"]];
const ETIQUETAS = { "": "", error: "🐞 Error", mejora: "✨ Mejora", idea: "💡 Idea", duda: "❓ Duda", docs: "📄 Docs" };
const EMOJIS = ["🚀", "💻", "🐍", "⚛️", "🎮", "🌐", "🧪", "🛠️", "📱", "🤖", "🦄", "🔥", "🌱", "🎨", "📊", "🏆"];
const LENG = { js: "javascript", mjs: "javascript", jsx: "javascript", ts: "typescript", tsx: "typescript", py: "python", html: "html", htm: "html",
  css: "css", json: "json", md: "markdown", java: "java", c: "c", h: "c", cpp: "cpp", cs: "csharp", php: "php", rb: "ruby", go: "go", rs: "rust",
  sql: "sql", sh: "shell", yml: "yaml", yaml: "yaml", xml: "xml", kt: "kotlin", dart: "dart", swift: "swift" };

const hace = (iso) => {
  if (!iso) return "";
  const t = typeof iso === "number" ? iso * 1000 : Date.parse(iso.endsWith?.("Z") || /[+-]\d\d:\d\d$/.test(iso) ? iso : iso + "Z");
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return "hace un momento";
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  if (s < 86400 * 30) return `hace ${Math.floor(s / 86400)} d`;
  return new Date(t).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" });
};
const bytes = (n) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);

function avatar(p, tam = 28) {
  if (!p) return `<span class="eq-av" style="--t:${tam}px">?</span>`;
  const ini = E((p.nombre || "?").trim()[0]?.toUpperCase() || "?");
  if (p.foto) return `<img class="eq-av" style="--t:${tam}px" src="${E(p.foto)}" alt="" title="${E(p.nombre)}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'eq-av',textContent:'${ini}'}))">`;
  return `<span class="eq-av" style="--t:${tam}px" title="${E(p.nombre)}">${p.avatar ? E(p.avatar) : ini}</span>`;
}

/** Markdown sencillo (README, tareas, comentarios): títulos, listas, código, negrita, enlaces. Todo escapado. */
export function markdown(texto) {
  const bloques = ("\n" + String(texto || "").replace(/\r/g, "")).split(/\n```/);
  let html = "";
  bloques.forEach((b, i) => {
    if (i % 2 === 1) { const nl = b.indexOf("\n"); html += `<pre class="eq-md-code"><code>${E(nl < 0 ? "" : b.slice(nl + 1))}</code></pre>`; return; }
    const lineas = (i === 0 ? b : b.replace(/^[^\n]*\n?/, "")).split("\n");
    let lista = null;
    const cerrar = () => { if (lista) { html += `</${lista}>`; lista = null; } };
    const inline = (s) => E(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/(^|\W)_([^_]+)_(?=\W|$)/g, "$1<i>$2</i>")
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    for (const l of lineas) {
      let m;
      if ((m = l.match(/^(#{1,4})\s+(.*)/))) { cerrar(); html += `<h${m[1].length + 2}>${inline(m[2])}</h${m[1].length + 2}>`; }
      else if ((m = l.match(/^\s*[-*]\s+(?:\[( |x)\]\s+)?(.*)/))) { if (lista !== "ul") { cerrar(); html += "<ul>"; lista = "ul"; } html += `<li>${m[1] ? (m[1] === "x" ? "☑ " : "☐ ") : ""}${inline(m[2])}</li>`; }
      else if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) { if (lista !== "ol") { cerrar(); html += "<ol>"; lista = "ol"; } html += `<li>${inline(m[1])}</li>`; }
      else if (!l.trim()) cerrar();
      else { cerrar(); html += `<p>${inline(l)}</p>`; }
    }
    cerrar();
  });
  return html;
}

function diffHtml(texto) {
  return `<pre class="eq-diff">${String(texto || "").split("\n").map((l) => {
    const c = l.startsWith("@@") ? "h" : l.startsWith("+++") || l.startsWith("---") ? "f" : l.startsWith("+") ? "a" : l.startsWith("-") ? "d" : "";
    return `<span class="${c}">${E(l) || " "}</span>`;
  }).join("")}</pre>`;
}

function cambiosHtml(cambios) {
  if (!cambios?.length) return `<p class="eq-vacio">Sin cambios de archivos.</p>`;
  const mas = cambios.reduce((a, c) => a + (c.mas || 0), 0), menos = cambios.reduce((a, c) => a + (c.menos || 0), 0);
  return `<p class="eq-sub"><b>${cambios.length}</b> archivo${cambios.length === 1 ? "" : "s"} · <span class="eq-mas">+${mas}</span> <span class="eq-menos">−${menos}</span></p>
    ${cambios.map((c, i) => `<details class="eq-cambio" ${i < 6 ? "open" : ""}><summary><span class="eq-tipo t-${E(c.tipo)}">${{ nuevo: "A", eliminado: "D", renombrado: "R" }[c.tipo] || "M"}</span>
      <code>${c.antes ? `${E(c.antes)} → ` : ""}${E(c.ruta)}</code><small><span class="eq-mas">+${c.mas || 0}</span> <span class="eq-menos">−${c.menos || 0}</span></small></summary>
      ${c.binario ? `<p class="eq-vacio">Archivo binario o muy grande: no se muestra.</p>` : diffHtml(c.diff)}${c.recortado ? `<p class="eq-vacio">… recortado (muy largo)</p>` : ""}</details>`).join("")}`;
}

// ================================================================================================= ventana ====
export async function abrirEquipos(puente, inicio = {}) {
  document.querySelector("dialog.eq-hub")?.close();
  const d = document.createElement("dialog");
  d.className = "eq-hub";
  d.setAttribute("aria-label", "Equipo");
  d.innerHTML = `<div class="eq-app">
    <aside class="eq-lado" aria-label="Tus equipos">
      <header class="eq-lado-cab"><span class="eq-logo">👥</span><b>Equipo</b><button type="button" class="eq-x" data-cerrar aria-label="Cerrar">✕</button></header>
      <div class="eq-lado-cuerpo"></div>
    </aside>
    <main class="eq-main" aria-live="polite"></main>
  </div>`;
  document.body.appendChild(d);
  d.showModal();
  const lado = d.querySelector(".eq-lado-cuerpo"), main = d.querySelector(".eq-main"), app = d.querySelector(".eq-app");
  const st = { lista: null, equipo: null, datos: null, tab: "codigo", repo: null, rama: null, ruta: "", sub: "archivos" };
  d.addEventListener("close", () => { d.remove(); puente.alCerrarEquipos?.(); });
  d.addEventListener("cancel", (e) => { if (app.classList.contains("ver-main") && matchMedia("(max-width: 760px)").matches) { e.preventDefault(); app.classList.remove("ver-main"); } });

  const aviso = (t, error = false) => puente.aviso(t, error);
  const cargando = (donde = main) => { donde.innerHTML = `<div class="eq-cargando"><span class="eq-spin"></span> Cargando…</div>`; };
  const copiar = async (texto, boton) => { try { await navigator.clipboard.writeText(texto); if (boton) { const t = boton.textContent; boton.textContent = "¡Copiado!"; setTimeout(() => { boton.textContent = t; }, 1400); } } catch { aviso("No se pudo copiar: selecciónalo y cópialo a mano.", true); } };
  const base = () => `/api/equipos/${st.equipo}`;
  const repoBase = () => `${base()}/repos/${st.repo.id}`;
  const ver = () => app.classList.add("ver-main");

  // ------------------------------------------------------------------------------------------ barra lateral ----
  async function pintarLado() {
    try { st.lista = await api("/api/equipos/"); } catch (e) { lado.innerHTML = `<p class="eq-error">${E(e.message)}</p>`; return; }
    const { equipos, invitaciones } = st.lista;
    puente.alContarEquipo?.(invitaciones.length + equipos.reduce((a, x) => a + (x.mis_tareas || 0), 0));
    lado.innerHTML = `
      ${invitaciones.length ? `<section class="eq-invs"><h4>Invitaciones</h4>${invitaciones.map((i) => `<div class="eq-inv"><span class="eq-emoji-s">${E(i.emoji)}</span>
        <div><b>${E(i.nombre)}</b><small>${i.por ? `${E(i.por.nombre)} te invitó` : "Te invitaron"}</small></div>
        <div class="eq-inv-bt"><button type="button" class="eq-b pri sm" data-acepto="${i.id}">Unirme</button><button type="button" class="eq-b sm" data-rechazo="${i.id}" aria-label="Rechazar">✕</button></div></div>`).join("")}</section>` : ""}
      <h4>Tus equipos</h4>
      <nav class="eq-equipos">${equipos.map((x) => `<button type="button" class="eq-item ${x.id === st.equipo ? "on" : ""}" data-equipo="${x.id}">
        <span class="eq-emoji-s">${E(x.emoji)}</span><span class="eq-item-t"><b>${E(x.nombre)}</b><small>${x.miembros} persona${x.miembros === 1 ? "" : "s"} · ${x.repos} repo${x.repos === 1 ? "" : "s"}</small></span>
        ${x.mis_tareas ? `<em class="eq-num" title="Tareas asignadas a ti">${x.mis_tareas}</em>` : ""}</button>`).join("") || `<p class="eq-vacio">Aún no estás en ningún equipo.</p>`}</nav>
      <button type="button" class="eq-b ancho" data-ir="crear">＋ Crear equipo</button>
      <hr>
      <nav class="eq-otros">
        <button type="button" class="eq-item ${st.vista === "vivo" ? "on" : ""}" data-ir="vivo"><span class="eq-emoji-s">🔴</span><span class="eq-item-t"><b>Sesión en vivo</b><small>Editar a la vez con un enlace</small></span></button>
        <button type="button" class="eq-item ${st.vista === "git" ? "on" : ""}" data-ir="git"><span class="eq-emoji-s">🔑</span><span class="eq-item-t"><b>Git en tu computador</b><small>Conector, editor y claves</small></span></button>
      </nav>`;
  }
  lado.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.equipo) return abrirEquipo(+b.dataset.equipo);
    if (b.dataset.ir === "crear") return vistaCrear();
    if (b.dataset.ir === "vivo") return vistaVivo();
    if (b.dataset.ir === "git") return vistaGit();
    if (b.dataset.acepto || b.dataset.rechazo) {
      const id = +(b.dataset.acepto || b.dataset.rechazo);
      try { await api(`/api/equipos/${id}/responder`, { aceptar: !!b.dataset.acepto }); } catch (x) { return aviso(x.message, true); }
      await pintarLado();
      if (b.dataset.acepto) { aviso("🎉 ¡Ya eres parte del equipo!"); abrirEquipo(id); }
    }
  });
  d.addEventListener("click", (e) => { if (e.target.closest("[data-cerrar]")) d.close(); if (e.target.closest("[data-volver-lado]")) app.classList.remove("ver-main"); });

  // ------------------------------------------------------------------------------------------- inicio ----
  function vistaInicio() {
    st.vista = "inicio"; st.equipo = null;
    const hay = st.lista?.equipos?.length;
    main.innerHTML = `<div class="eq-bienvenida">
      <p class="eq-grande">👥</p><h2>Programa en equipo, como en GitHub</h2>
      <p class="eq-sub">Crea un equipo con tus compañeros: tendrán <b>repositorios Git</b> para el código, <b>tareas</b> para repartirse el trabajo y
        <b>solicitudes de cambio</b> para revisar antes de unir. Funciona desde Trabajo y desde tu computador (Conector, tu editor o GitHub Desktop).</p>
      <div class="eq-pasos"><div><b>1</b><span>Crea el equipo e invita por @alias, código o correo</span></div><div><b>2</b><span>Crea un repositorio o sube tu proyecto</span></div>
        <div><b>3</b><span>Cada uno trabaja en su rama, hace push y abre una solicitud</span></div><div><b>4</b><span>El equipo revisa, aprueba y fusiona 🎉</span></div></div>
      <div class="eq-botones">${hay ? "" : `<button type="button" class="eq-b pri" data-crear>＋ Crear mi primer equipo</button>`}<button type="button" class="eq-b" data-vivo>🔴 Sesión en vivo rápida</button></div></div>`;
    main.querySelector("[data-crear]")?.addEventListener("click", vistaCrear);
    main.querySelector("[data-vivo]").onclick = vistaVivo;
  }

  function vistaCrear() {
    st.vista = "crear"; ver();
    main.innerHTML = `<div class="eq-pagina eq-estrecha"><button type="button" class="eq-volver" data-volver-lado>‹ Equipos</button><h2>Crear un equipo</h2>
      <form class="eq-form"><label>Nombre<input name="nombre" maxlength="60" required placeholder="Los del proyecto final" autofocus></label>
      <label>Descripción <small>(opcional)</small><input name="descripcion" maxlength="300" placeholder="¿En qué van a trabajar?"></label>
      <fieldset class="eq-emojis"><legend>Ícono</legend>${EMOJIS.map((x, i) => `<label><input type="radio" name="emoji" value="${x}" ${i ? "" : "checked"}><span>${x}</span></label>`).join("")}</fieldset>
      <button class="eq-b pri">Crear equipo</button></form></div>`;
    main.querySelector("form").onsubmit = async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      try { const r = await api("/api/equipos/", f); await pintarLado(); abrirEquipo(r.id, "miembros"); aviso("🎉 Equipo creado. Ahora invita a tus compañeros."); }
      catch (x) { aviso(x.message, true); }
    };
  }

  // ------------------------------------------------------------------------------------------- equipo ----
  async function abrirEquipo(id, tab = "codigo") {
    st.vista = "equipo"; st.equipo = id; st.tab = tab; st.repo = null; ver();
    lado.querySelectorAll(".eq-item").forEach((b) => b.classList.toggle("on", +b.dataset.equipo === id));
    cargando();
    try { st.datos = await api(base()); } catch (e) { main.innerHTML = `<p class="eq-error">${E(e.message)}</p>`; return; }
    pintarEquipo();
  }
  const recargarEquipo = async () => { st.datos = await api(base()); };

  function cabecera() {
    const { equipo, miembros, mi_rol, tareas, solicitudes } = st.datos;
    const activos = miembros.filter((m) => m.estado === "activo");
    const tabs = [["codigo", "Código", st.datos.repos.length], ["tareas", "Tareas", tareas], ["solicitudes", "Solicitudes", solicitudes], ["actividad", "Actividad"],
      ["miembros", "Miembros", activos.length], ...(mi_rol === "dueno" ? [["ajustes", "Ajustes"]] : [])];
    return `<div class="eq-fijo"><header class="eq-cab"><button type="button" class="eq-volver solo-movil" data-volver-lado aria-label="Volver a equipos">‹</button>
      <span class="eq-emoji">${E(equipo.emoji)}</span><div class="eq-cab-t"><h2>${E(equipo.nombre)}</h2>${equipo.descripcion ? `<p>${E(equipo.descripcion)}</p>` : ""}</div>
      <div class="eq-avs">${activos.slice(0, 5).map((m) => avatar(m, 30)).join("")}${activos.length > 5 ? `<span class="eq-av" style="--t:30px">+${activos.length - 5}</span>` : ""}</div>
      <span class="eq-rol r-${mi_rol}">${ROL[mi_rol]}</span></header>
      <nav class="eq-tabs" role="tablist">${tabs.map(([k, t, n]) => `<button type="button" role="tab" data-tab="${k}" class="${st.tab === k ? "on" : ""}" aria-selected="${st.tab === k}">${t}${n ? `<em>${n}</em>` : ""}</button>`).join("")}</nav></div>`;
  }
  /** Vuelve a pintar la cabecera (contadores de tareas y solicitudes) sin tocar la página. */
  function refrescarCab() {
    const viejo = main.querySelector(".eq-fijo");
    if (!viejo || !st.datos) return;
    viejo.outerHTML = cabecera();
    main.querySelector(".eq-tabs").onclick = (e) => { const b = e.target.closest("[data-tab]"); if (b) { st.tab = b.dataset.tab; st.repo = null; pintarEquipo(); } };
  }

  function pintarEquipo() {
    main.innerHTML = cabecera() + `<div class="eq-pagina" id="eqPagina"></div>`;
    main.querySelector(".eq-tabs").onclick = (e) => { const b = e.target.closest("[data-tab]"); if (b) { st.tab = b.dataset.tab; st.repo = null; pintarEquipo(); } };
    const pag = main.querySelector("#eqPagina");
    ({ codigo: tabCodigo, tareas: tabTareas, solicitudes: tabSolicitudes, actividad: tabActividad, miembros: tabMiembros, ajustes: tabAjustes }[st.tab] || tabCodigo)(pag);
  }

  // ------------------------------------------------------------------------------------- tab: código ----
  function tarjetaRepo(r) {
    return `<article class="eq-repo" data-repo="${r.id}">
      <header><button type="button" class="eq-repo-n" data-ver="${r.id}">📦 ${E(r.nombre)}</button>${r.protegida ? `<span class="eq-chip" title="La rama principal solo cambia con solicitudes aprobadas">🛡️ protegida</span>` : ""}
        ${r.solicitudes ? `<span class="eq-chip az">${r.solicitudes} solicitud${r.solicitudes === 1 ? "" : "es"}</span>` : ""}</header>
      ${r.descripcion ? `<p>${E(r.descripcion)}</p>` : ""}
      <small class="eq-sub">${r.vacio ? "Vacío: sube tu proyecto o haz el primer push" : `${r.ultimo ? `«${E(r.ultimo.titulo)}» · ${E(r.ultimo.autor)} · ${hace(r.ultimo.fecha)}` : ""} · ${r.ramas} rama${r.ramas === 1 ? "" : "s"}`}</small>
      <div class="eq-repo-acc">
        <button type="button" class="eq-b pri sm" data-trabajo="${r.id}" title="Trabajar el repositorio en Trabajo: archivos, editor, terminal, ▶ y el chat del equipo">▶ Trabajar aquí</button>
        <button type="button" class="eq-b sm" data-pc="${r.id}" title="Clonar en tu computador o celular con el Conector">🖥 En mi PC</button>
        <button type="button" class="eq-b sm" data-subir="${r.id}" ${st.datos.mi_rol === "lector" ? "hidden" : ""}>⬆ Subir archivos</button>
        <button type="button" class="eq-b sm ghost" data-url="${E(r.url)}" title="${E(r.url)}">📋 Dirección</button>
      </div></article>`;
  }

  function tabCodigo(pag) {
    const { repos, mi_rol, limites } = st.datos;
    pag.innerHTML = `<div class="eq-barra"><h3>Repositorios</h3>${mi_rol !== "lector" ? `<button type="button" class="eq-b pri sm" data-nuevo>＋ Nuevo repositorio</button>` : ""}</div>
      ${repos.length ? `<div class="eq-repos">${repos.map(tarjetaRepo).join("")}</div>` : `<div class="eq-vacio grande">📦<p>Todavía no hay repositorios. ${mi_rol !== "lector" ? "Crea uno vacío o sube la carpeta que tienes en Trabajo." : "Pídele al dueño que cree uno."}</p></div>`}
      <p class="eq-sub eq-nota">Cada repositorio es Git de verdad (hasta ${limites.repo_mb} MB). Desde tu computador: <code>git clone &lt;dirección&gt;</code> con tu correo y una <button type="button" class="eq-link" data-ir-git>clave de Git</button>.</p>`;
    pag.onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const r = repos.find((x) => x.id === +(b.dataset.ver || b.dataset.trabajo || b.dataset.pc || b.dataset.subir));
      if (b.dataset.nuevo !== undefined) return dialogoNuevoRepo();
      if (b.dataset.irGit !== undefined) return vistaGit();
      if (b.dataset.url) return copiar(b.dataset.url, b);
      if (b.dataset.ver) return abrirRepo(r);
      if (b.dataset.trabajo) return clonar(r, "trabajo");
      if (b.dataset.pc) return clonar(r, "pc");
      if (b.dataset.subir) return dialogoSubir(r);
    };
  }

  function clonar(r, donde) {
    if (donde === "pc") { if (r.vacio) aviso("El repositorio está vacío: se clona sin archivos. Agrega archivos, haz commit y push."); puente.clonarEnPc(r.url, r.nombre); d.close(); return; }
    // ▶ Trabajar aquí: el repositorio se abre en Trabajo con la misma interfaz (y el chat del equipo al lado)
    const rama = st.repo && st.repo.id === r.id && st.rama ? `&rama=${encodeURIComponent(st.rama)}` : "";
    location.href = `/pages/trabajo.html?equipo=${st.equipo}&repo=${r.id}${rama}`;
  }

  function dialogoNuevoRepo() {
    const carpetas = puente.carpetas();
    main.querySelector("#eqPagina").innerHTML = `<div class="eq-estrecha"><button type="button" class="eq-volver" data-atras>‹ Repositorios</button><h3>Nuevo repositorio</h3>
      <form class="eq-form"><label>Nombre<input name="nombre" maxlength="60" required pattern="[A-Za-z0-9][A-Za-z0-9 ._-]*" placeholder="tienda-web" autofocus></label>
      <label>Descripción <small>(opcional)</small><input name="descripcion" maxlength="300"></label>
      <fieldset class="eq-radios"><legend>¿Con qué empieza?</legend>
        <label><input type="radio" name="inicio" value="readme" checked><span><b>Con un README</b><small>Listo para clonar y empezar.</small></span></label>
        <label><input type="radio" name="inicio" value="subir"><span><b>Con una carpeta de Trabajo</b><small>Sube tu proyecto como primer commit.</small></span></label>
        <label><input type="radio" name="inicio" value="vacio"><span><b>Vacío</b><small>Para hacer el primer push desde tu computador.</small></span></label></fieldset>
      <label class="eq-sub-carpeta" hidden>Carpeta<select name="carpeta">${carpetas.map((c) => `<option value="${E(c)}">📁 ${E(c || "Todo el proyecto")}</option>`).join("")}</select></label>
      ${st.datos.mi_rol === "dueno" ? `<label class="eq-check"><input type="checkbox" name="protegida"> 🛡️ Proteger la rama principal (solo cambia con solicitudes aprobadas)</label>` : ""}
      <button class="eq-b pri">Crear repositorio</button></form></div>`;
    const f = main.querySelector("form");
    f.onchange = () => { f.querySelector(".eq-sub-carpeta").hidden = f.inicio.value !== "subir"; };
    main.querySelector("[data-atras]").onclick = () => pintarEquipo();
    f.onsubmit = async (e) => {
      e.preventDefault();
      const datos = Object.fromEntries(new FormData(f));
      const b = f.querySelector("button.pri"); b.disabled = true; b.textContent = "Creando…";
      try {
        const { repo } = await api(`${base()}/repos`, { nombre: datos.nombre, descripcion: datos.descripcion, readme: datos.inicio === "readme", protegida: !!datos.protegida });
        if (datos.inicio === "subir") {
          const { archivos, omitidos } = await puente.archivosParaSubir(datos.carpeta || "");
          if (Object.keys(archivos).length) await api(`${base()}/repos/${repo.id}/subir`, { archivos, reemplazar: true, mensaje: `Primer commit: ${datos.carpeta || "proyecto"} desde Trabajo` });
          if (omitidos) aviso(`${omitidos} archivo${omitidos === 1 ? "" : "s"} no se subieron (muy pesados o dependencias como node_modules).`);
        }
        await recargarEquipo(); await pintarLado();
        aviso(`📦 Repositorio ${repo.nombre} creado.`);
        abrirRepo(st.datos.repos.find((x) => x.id === repo.id) || repo);
      } catch (x) { aviso(x.message, true); b.disabled = false; b.textContent = "Crear repositorio"; }
    };
  }

  async function dialogoSubir(r) {
    const carpetas = puente.carpetas();
    const dlg = document.createElement("dialog");
    dlg.className = "eq-mini";
    dlg.innerHTML = `<form method="dialog" class="eq-form"><h3>⬆ Subir archivos a ${E(r.nombre)}</h3>
      <p class="eq-sub">Como «Subir archivos» de GitHub: se hace un commit con los archivos de texto de esa carpeta de Trabajo.</p>
      <label>Carpeta de Trabajo<select name="carpeta">${carpetas.map((c) => `<option value="${E(c)}">📁 ${E(c || "Todo el proyecto")}</option>`).join("")}</select></label>
      <label>¿A qué rama?<input name="rama" value="${E(r.protegida && st.datos.mi_rol !== "dueno" ? "mi-cambio" : r.rama)}" maxlength="120"></label>
      <label>Mensaje del commit<input name="mensaje" maxlength="300" placeholder="Agrego la página de inicio"></label>
      <label class="eq-check"><input type="checkbox" name="reemplazar"> Dejar la rama EXACTAMENTE como esa carpeta (borra lo que no esté)</label>
      <div class="eq-botones"><button value="no" class="eq-b">Cancelar</button><button value="si" class="eq-b pri">Subir</button></div></form>`;
    d.appendChild(dlg); dlg.showModal();
    dlg.addEventListener("close", async () => {
      const f = dlg.querySelector("form"); const v = Object.fromEntries(new FormData(f)); dlg.remove();
      if (dlg.returnValue !== "si") return;
      try {
        const { archivos, omitidos } = await puente.archivosParaSubir(v.carpeta || "");
        if (!Object.keys(archivos).length) return aviso("Esa carpeta no tiene archivos de texto para subir.", true);
        const res = await api(`${base()}/repos/${r.id}/subir`, { archivos, rama: v.rama, mensaje: v.mensaje, reemplazar: !!v.reemplazar });
        aviso(`⬆ Subido a ${res.rama} (${res.sha.slice(0, 7)}).${omitidos ? ` ${omitidos} archivo(s) pesados no se subieron.` : ""}`);
        await recargarEquipo();
        if (res.rama !== r.rama) aviso(`Abre una solicitud de cambio para unir «${res.rama}» a ${r.rama}.`);
        abrirRepo(st.datos.repos.find((x) => x.id === r.id) || r, res.rama);
      } catch (x) { aviso(x.message, true); }
    });
  }

  // ------------------------------------------------------------------------------------------- repositorio ----
  async function abrirRepo(r, rama = null, ruta = "", sub = "archivos") {
    st.repo = r; st.rama = rama; st.ruta = ruta; st.sub = sub;
    const pag = main.querySelector("#eqPagina") || (pintarEquipo(), main.querySelector("#eqPagina"));
    cargando(pag);
    let dat;
    try { dat = await api(`${repoBase()}?${new URLSearchParams({ ...(rama ? { rama } : {}), ruta })}`); } catch (e) { pag.innerHTML = `<p class="eq-error">${E(e.message)}</p>`; return; }
    st.rama = dat.rama; st.repo = { ...r, ...dat.repo }; st.ramasLista = dat.ramas;
    const migas = ruta ? ruta.split("/") : [];
    pag.innerHTML = `<div class="eq-repo-cab"><button type="button" class="eq-volver" data-atras>‹ Repositorios</button>
        <h3>📦 ${E(st.repo.nombre)}</h3>${st.repo.protegida ? `<span class="eq-chip">🛡️ ${E(st.repo.rama)} protegida</span>` : ""}
        <div class="eq-repo-acc derecha"><button type="button" class="eq-b pri sm" data-clonar="trabajo" title="Archivos, editor, terminal, ▶ y el chat del equipo">▶ Trabajar aquí</button><button type="button" class="eq-b sm" data-clonar="pc">🖥 En mi PC</button>
          <a class="eq-b sm ghost" href="${repoBase()}/zip?rama=${encodeURIComponent(st.rama)}" download>⬇ .zip</a></div></div>
      <div class="eq-clon"><code>${E(st.repo.url)}</code><button type="button" class="eq-b sm" data-copiar-url>📋 Copiar</button></div>
      <nav class="eq-subtabs">${[["archivos", "📁 Archivos"], ["commits", "🕓 Commits"], ["ramas", `🌿 Ramas <em>${dat.ramas.length}</em>`], ["solicitudes", "🔀 Solicitudes"]].map(([k, t]) => `<button type="button" data-sub="${k}" class="${st.sub === k ? "on" : ""}">${t}</button>`).join("")}</nav>
      <div class="eq-sub-pag"></div>`;
    pag.querySelector("[data-atras]").onclick = () => { st.repo = null; pintarEquipo(); };
    pag.querySelector("[data-copiar-url]").onclick = (e) => copiar(st.repo.url, e.target);
    pag.querySelectorAll("[data-clonar]").forEach((b) => { b.onclick = () => clonar(st.repo, b.dataset.clonar); });
    pag.querySelector(".eq-subtabs").onclick = (e) => { const b = e.target.closest("[data-sub]"); if (b) { st.sub = b.dataset.sub; pag.querySelectorAll(".eq-subtabs button").forEach((x) => x.classList.toggle("on", x === b)); pintarSub(dat, migas); } };
    pintarSub(dat, migas);
  }

  function selectorRama(actual) {
    return `<select class="eq-rama" aria-label="Rama">${(st.ramasLista || []).map((r) => `<option ${r.nombre === actual ? "selected" : ""}>${E(r.nombre)}</option>`).join("")}</select>`;
  }

  function pintarSub(dat, migas) {
    const p = main.querySelector(".eq-sub-pag");
    if (st.sub === "commits") return subCommits(p);
    if (st.sub === "ramas") return subRamas(p);
    if (st.sub === "solicitudes") return listaSolicitudes(p, [st.repo]);
    if (dat.vacio) {
      p.innerHTML = `<div class="eq-vacio grande">🌱<p><b>Repositorio vacío.</b> Súbele archivos desde Trabajo o haz el primer push:</p>
        <pre class="eq-cmd">git remote add origin ${E(st.repo.url)}\ngit push -u origin main</pre>${st.datos.mi_rol !== "lector" ? `<button type="button" class="eq-b pri" data-subir-vacio>⬆ Subir una carpeta de Trabajo</button>` : ""}</div>`;
      p.querySelector("[data-subir-vacio]")?.addEventListener("click", () => dialogoSubir(st.repo));
      return;
    }
    p.innerHTML = `<div class="eq-arbol-cab">${selectorRama(st.rama)}
        <nav class="eq-migas"><button type="button" data-ruta="">${E(st.repo.nombre)}</button>${migas.map((m, i) => `<span>/</span><button type="button" data-ruta="${E(migas.slice(0, i + 1).join("/"))}">${E(m)}</button>`).join("")}</nav>
        ${dat.commit ? `<small class="eq-ultimo">${avatar({ nombre: dat.commit.autor }, 20)} <b>${E(dat.commit.autor)}</b> ${E(dat.commit.titulo)} · <code>${dat.commit.corto}</code> · ${hace(dat.commit.fecha)}</small>` : ""}</div>
      <ul class="eq-arbol">${st.ruta ? `<li><button type="button" data-ruta="${E(migas.slice(0, -1).join("/"))}">📁 ..</button></li>` : ""}
        ${dat.entradas.map((x) => `<li><button type="button" ${x.tipo === "carpeta" ? `data-ruta="${E(x.ruta)}"` : `data-archivo="${E(x.ruta)}"`}>${x.tipo === "carpeta" ? "📁" : "📄"} ${E(x.nombre)}</button>${x.tamano != null ? `<small>${bytes(x.tamano)}</small>` : ""}</li>`).join("")}</ul>
      ${dat.readme ? `<article class="eq-readme"><header>📖 ${E(dat.readme.nombre)}</header><div class="eq-md">${/\.md$/i.test(dat.readme.nombre) ? markdown(dat.readme.texto) : `<pre>${E(dat.readme.texto)}</pre>`}</div></article>` : ""}`;
    p.querySelector(".eq-rama").onchange = (e) => abrirRepo(st.repo, e.target.value, "", "archivos");
    p.onclick = (e) => {
      const b = e.target.closest("button");
      if (b?.dataset.ruta !== undefined) abrirRepo(st.repo, st.rama, b.dataset.ruta, "archivos");
      else if (b?.dataset.archivo) verArchivo(b.dataset.archivo);
    };
  }

  async function verArchivo(ruta) {
    const p = main.querySelector(".eq-sub-pag");
    cargando(p);
    let a;
    try { a = await api(`${repoBase()}/archivo?${new URLSearchParams({ rama: st.rama, ruta })}`); } catch (e) { p.innerHTML = `<p class="eq-error">${E(e.message)}</p>`; return; }
    const descarga = `${repoBase()}/archivo?${new URLSearchParams({ rama: st.rama, ruta, descargar: 1 })}`;
    p.innerHTML = `<div class="eq-arbol-cab"><button type="button" class="eq-volver" data-ruta="${E(ruta.split("/").slice(0, -1).join("/"))}">‹ ${E(ruta.split("/").slice(0, -1).join("/") || st.repo.nombre)}</button>
      <b class="eq-archivo-n">📄 ${E(ruta)}</b><small>${bytes(a.tamano)}</small><span class="eq-esp"></span>
      <button type="button" class="eq-b sm" data-historia>🕓 Historial</button>${a.texto != null ? `<button type="button" class="eq-b sm" data-copiar>📋 Copiar</button>` : ""}<a class="eq-b sm ghost" href="${descarga}" download>⬇</a></div>
      ${a.binario ? `<div class="eq-vacio grande">🗂️<p>Archivo binario o muy grande: descárgalo para verlo.</p></div>` : /\.md$/i.test(ruta) ? `<article class="eq-readme"><div class="eq-md">${markdown(a.texto)}</div></article>` : `<pre class="eq-codigo"><code>${E(a.texto)}</code></pre>`}`;
    p.querySelector("[data-ruta]").onclick = (e) => abrirRepo(st.repo, st.rama, e.currentTarget.dataset.ruta);
    p.querySelector("[data-copiar]")?.addEventListener("click", (e) => copiar(a.texto, e.target));
    p.querySelector("[data-historia]").onclick = () => subCommits(p, ruta);
    if (a.texto != null && !/\.md$/i.test(ruta)) colorear(p.querySelector(".eq-codigo code"), a.texto, ruta);
  }

  async function colorear(el, texto, ruta) {
    const lang = LENG[(ruta.split(".").pop() || "").toLowerCase()];
    if (!lang || texto.length > 200000) return numerar(el, texto);
    try {
      await puente.cargarMonaco();
      const html = await globalThis.monaco.editor.colorize(texto, lang, { tabSize: 4 });
      el.innerHTML = html;
      el.parentElement.classList.add("coloreado");
    } catch { /* sin colores */ }
    numerar(el, texto);
  }
  function numerar(el, texto) {
    const n = (texto.replace(/\n$/, "").match(/\n/g) || []).length + 1;
    el.parentElement.style.setProperty("--digitos", String(String(n).length));
    el.parentElement.insertAdjacentHTML("afterbegin", `<span class="eq-nums" aria-hidden="true">${Array.from({ length: n }, (_, i) => i + 1).join("\n")}</span>`);
  }

  async function subCommits(p, ruta = null, saltar = 0) {
    if (!saltar) cargando(p);
    let r;
    try { r = await api(`${repoBase()}/commits?${new URLSearchParams({ rama: st.rama || "", saltar, ...(ruta ? { ruta } : {}) })}`); } catch (e) { p.innerHTML = `<p class="eq-error">${E(e.message)}</p>`; return; }
    const filas = r.commits.map((c) => `<li><button type="button" data-sha="${c.sha}">${avatar({ nombre: c.autor }, 26)}<span><b>${E(c.titulo)}</b><small>${E(c.autor)} · ${hace(c.fecha)}</small></span><code>${c.corto}</code></button></li>`).join("");
    if (saltar) { p.querySelector(".eq-commits").insertAdjacentHTML("beforeend", filas); p.querySelector("[data-mas]")?.remove(); }
    else p.innerHTML = `<div class="eq-arbol-cab">${selectorRama(st.rama)}${ruta ? `<b>🕓 Historial de ${E(ruta)}</b>` : ""}</div>
      <ul class="eq-commits">${filas || `<p class="eq-vacio">Sin commits todavía.</p>`}</ul>`;
    if (r.hay_mas) p.insertAdjacentHTML("beforeend", `<button type="button" class="eq-b ancho" data-mas>Ver más</button>`);
    p.querySelector(".eq-rama")?.addEventListener("change", (e) => { st.rama = e.target.value; subCommits(p, ruta); });
    p.querySelector("[data-mas]")?.addEventListener("click", () => subCommits(p, ruta, saltar + r.commits.length));
    p.querySelector(".eq-commits").onclick = (e) => { const b = e.target.closest("[data-sha]"); if (b) verCommit(b.dataset.sha); };
  }

  async function verCommit(sha) {
    const p = main.querySelector(".eq-sub-pag");
    cargando(p);
    try {
      const r = await api(`${repoBase()}/commits/${sha}`);
      const c = r.commit;
      p.innerHTML = `<button type="button" class="eq-volver" data-atras>‹ Commits</button>
        <div class="eq-commit-cab">${avatar({ nombre: c.autor }, 36)}<div><h3>${E(c.titulo)}</h3><small>${E(c.autor)} · ${hace(c.fecha)} · <code>${c.sha.slice(0, 10)}</code></small>
        ${c.mensaje.includes("\n") ? `<pre class="eq-msg">${E(c.mensaje.split("\n").slice(1).join("\n").trim())}</pre>` : ""}</div></div>${cambiosHtml(r.cambios)}`;
      p.querySelector("[data-atras]").onclick = () => subCommits(p);
    } catch (e) { p.innerHTML = `<p class="eq-error">${E(e.message)}</p>`; }
  }

  function subRamas(p) {
    const lista = st.ramasLista || [];
    const principal = st.repo.rama;
    p.innerHTML = `<ul class="eq-ramas">${lista.map((r) => `<li><span class="eq-rama-n">🌿 <b>${E(r.nombre)}</b>${r.nombre === principal ? ` <span class="eq-chip">principal</span>` : ""}</span>
        <small>${E(r.titulo)} · ${E(r.autor)} · ${hace(r.fecha)}</small>
        <span class="eq-rama-acc">${r.nombre !== principal && st.datos.mi_rol !== "lector" ? `<button type="button" class="eq-b sm pri" data-pr="${E(r.nombre)}">🔀 Solicitud</button><button type="button" class="eq-b sm ghost peligro" data-borrar="${E(r.nombre)}" aria-label="Borrar la rama ${E(r.nombre)}">🗑</button>` : ""}
        <button type="button" class="eq-b sm ghost" data-ver-rama="${E(r.nombre)}">Ver</button></span></li>`).join("")}</ul>
      <p class="eq-sub eq-nota">Crea ramas en tu Git: <code>git switch -c mi-cambio</code> → trabaja → <code>git push -u origin mi-cambio</code>. Luego abre una solicitud aquí.</p>`;
    p.onclick = async (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.verRama) return abrirRepo(st.repo, b.dataset.verRama, "", "archivos");
      if (b.dataset.pr) return nuevaSolicitud(st.repo, b.dataset.pr);
      if (b.dataset.borrar && confirm(`¿Borrar la rama «${b.dataset.borrar}» del repositorio? (Si alguien la tiene clonada, la conserva en su computador.)`)) {
        try { await api(`${repoBase()}/ramas/${encodeURIComponent(b.dataset.borrar)}`, {}, "DELETE"); aviso("Rama borrada."); abrirRepo(st.repo, null, "", "ramas"); } catch (x) { aviso(x.message, true); }
      }
    };
  }

  // -------------------------------------------------------------------------------- solicitudes de cambio ----
  async function listaSolicitudes(p, repos) {
    cargando(p);
    const todas = [];
    try {
      for (const r of repos) {
        const { solicitudes } = await api(`${base()}/repos/${r.id}/solicitudes`);
        solicitudes.forEach((s) => todas.push({ ...s, repo: r }));
      }
    } catch (e) { p.innerHTML = `<p class="eq-error">${E(e.message)}</p>`; return; }
    todas.sort((a, b) => (a.estado !== "abierta") - (b.estado !== "abierta") || Date.parse(b.actualizada) - Date.parse(a.actualizada));
    const puedeCrear = st.datos.mi_rol !== "lector" && repos.some((r) => !r.vacio);
    p.innerHTML = `<div class="eq-barra"><p class="eq-sub">Una solicitud de cambio (pull request) pide unir una rama a otra. El equipo la revisa, la aprueba y se fusiona.</p>
        ${puedeCrear ? `<button type="button" class="eq-b pri sm" data-nueva>＋ Nueva solicitud</button>` : ""}</div>
      <ul class="eq-prs">${todas.map((s) => `<li><button type="button" data-repo="${s.repo.id}" data-n="${s.numero}">
        <span class="eq-pr-ic e-${s.estado}">${{ abierta: "🔀", fusionada: "🟣", cerrada: "⛔" }[s.estado]}</span>
        <span><b>${E(s.titulo)}</b><small>${repos.length > 1 ? `${E(s.repo.nombre)} · ` : ""}#${s.numero} · <code>${E(s.origen)} → ${E(s.destino)}</code> · ${E(s.autor?.nombre || "")} · ${hace(s.actualizada)}</small></span>
        <span class="eq-pr-meta">${s.aprobada_por.length ? `👍 ${s.aprobada_por.length}` : ""} ${s.comentarios ? `💬 ${s.comentarios}` : ""}</span></button></li>`).join("") || `<div class="eq-vacio grande">🔀<p>No hay solicitudes todavía.</p></div>`}</ul>`;
    p.onclick = (e) => {
      const b = e.target.closest("button");
      if (b?.dataset.nueva !== undefined) return nuevaSolicitud(repos.length === 1 ? repos[0] : null);
      if (b?.dataset.n) { const r = repos.find((x) => x.id === +b.dataset.repo); st.repo = r; verSolicitud(r, +b.dataset.n, p); }
    };
  }

  async function nuevaSolicitud(repo, origen = "") {
    const p = main.querySelector(".eq-sub-pag") || main.querySelector("#eqPagina");
    const repos = st.datos.repos.filter((r) => !r.vacio);
    repo = repo || repos[0];
    if (!repo) return aviso("Primero necesitas un repositorio con commits.", true);
    st.repo = repo;
    let ramas = [];
    try { ramas = (await api(`${base()}/repos/${repo.id}`)).ramas; } catch (e) { return aviso(e.message, true); }
    const otras = ramas.filter((r) => r.nombre !== repo.rama);
    p.innerHTML = `<div class="eq-estrecha"><button type="button" class="eq-volver" data-atras>‹ Volver</button><h3>🔀 Nueva solicitud de cambio</h3>
      ${otras.length ? `<form class="eq-form">
        ${repos.length > 1 ? `<label>Repositorio<select name="repo">${repos.map((r) => `<option value="${r.id}" ${r.id === repo.id ? "selected" : ""}>${E(r.nombre)}</option>`).join("")}</select></label>` : ""}
        <div class="eq-dos"><label>Rama con los cambios<select name="origen">${otras.map((r) => `<option ${r.nombre === origen ? "selected" : ""}>${E(r.nombre)}</option>`).join("")}</select></label>
        <label>Unir a<select name="destino">${ramas.map((r) => `<option ${r.nombre === repo.rama ? "selected" : ""}>${E(r.nombre)}</option>`).join("")}</select></label></div>
        <label>Título<input name="titulo" maxlength="120" placeholder="(por defecto: el último commit)"></label>
        <label>¿Qué cambiaste y cómo probarlo? <small>(Markdown)</small><textarea name="cuerpo" rows="5" maxlength="8000" placeholder="- Agregué el formulario de login\n- Para probar: abre /login"></textarea></label>
        <div class="eq-previa"></div>
        <button class="eq-b pri">Abrir solicitud</button></form>`
        : `<div class="eq-vacio grande">🌿<p>Solo existe la rama <b>${E(repo.rama)}</b>. Crea una rama, haz commits y envíala:</p><pre class="eq-cmd">git switch -c mi-cambio\ngit add .\ngit commit -m "Mi cambio"\ngit push -u origin mi-cambio</pre></div>`}</div>`;
    p.querySelector("[data-atras]").onclick = () => (st.tab === "solicitudes" && !main.querySelector(".eq-subtabs") ? pintarEquipo() : abrirRepo(repo, null, "", "solicitudes"));
    const f = p.querySelector("form");
    if (!f) return;
    const previa = async () => {
      const caja = f.querySelector(".eq-previa");
      if (f.origen.value === f.destino.value) { caja.innerHTML = `<p class="eq-error">Elige dos ramas distintas.</p>`; return; }
      caja.innerHTML = `<p class="eq-sub">Comparando…</p>`;
      try {
        const c = await api(`${base()}/repos/${repo.id}/comparar?${new URLSearchParams({ destino: f.destino.value, origen: f.origen.value })}`);
        caja.innerHTML = `${estadoFusion(c.estado, c.conflictos)}<p class="eq-sub">${c.commits.length} commit${c.commits.length === 1 ? "" : "s"}: ${c.commits.slice(0, 3).map((x) => `«${E(x.titulo)}»`).join(", ")}${c.commits.length > 3 ? "…" : ""}</p>`;
      } catch (e) { caja.innerHTML = `<p class="eq-error">${E(e.message)}</p>`; }
    };
    f.onchange = async (e) => {
      if (e.target.name === "repo") return nuevaSolicitud(st.datos.repos.find((r) => r.id === +e.target.value));
      previa();
    };
    previa();
    f.onsubmit = async (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(f));
      try { const { solicitud } = await api(`${base()}/repos/${repo.id}/solicitudes`, v); aviso(`🔀 Solicitud #${solicitud.numero} abierta: el equipo recibió el aviso.`); await recargarEquipo(); refrescarCab(); verSolicitud(repo, solicitud.numero, p); }
      catch (x) { aviso(x.message, true); }
    };
  }

  function estadoFusion(estado, conflictos = []) {
    return {
      directo: `<p class="eq-ok">✅ Se puede unir sin problemas (avance directo).</p>`,
      fusion: `<p class="eq-ok">✅ Se puede unir: no hay conflictos (se crea un commit de fusión).</p>`,
      al_dia: `<p class="eq-aviso">ℹ️ El destino ya tiene todos estos cambios.</p>`,
      conflictos: `<div class="eq-mal"><b>⚠️ Hay conflictos</b> en ${conflictos.map((c) => `<code>${E(c)}</code>`).join(", ")}.<br>Resuélvelos en tu rama:<pre class="eq-cmd">git pull origin main\n# arregla los archivos marcados con <<<<<<< y >>>>>>>\ngit add .\ngit commit -m "Resuelvo conflictos"\ngit push</pre></div>`,
    }[estado] || "";
  }

  async function verSolicitud(repo, numero, p) {
    p = p || main.querySelector(".eq-sub-pag") || main.querySelector("#eqPagina");
    cargando(p);
    let r;
    try { r = await api(`${base()}/repos/${repo.id}/solicitudes/${numero}`); } catch (e) { p.innerHTML = `<p class="eq-error">${E(e.message)}</p>`; return; }
    const s = r.solicitud, c = r.comparacion;
    const yoAprobe = s.aprobada_por.some((x) => x.id === r.yo);
    const esAutor = s.autor?.id === r.yo;
    p.innerHTML = `<button type="button" class="eq-volver" data-atras>‹ Solicitudes</button>
      <div class="eq-pr-cab"><h3>${E(s.titulo)} <span class="eq-gris">#${s.numero}</span></h3>
        <p><span class="eq-estado e-${s.estado}">${{ abierta: "🔀 Abierta", fusionada: "🟣 Fusionada", cerrada: "⛔ Cerrada" }[s.estado]}</span>
        ${avatar(s.autor, 22)} <b>${E(s.autor?.nombre || "")}</b> quiere unir <code>${E(s.origen)}</code> → <code>${E(s.destino)}</code> en ${E(repo.nombre)} · ${hace(s.creada)}</p></div>
      ${s.cuerpo ? `<article class="eq-readme"><div class="eq-md">${markdown(s.cuerpo)}</div></article>` : ""}
      ${s.estado === "abierta" ? `<section class="eq-fusion">${c.error ? `<p class="eq-error">${E(c.error)}</p>` : estadoFusion(c.estado, c.conflictos)}
        <div class="eq-aprob">${s.aprobada_por.length ? `👍 Aprobada por ${s.aprobada_por.map((x) => `${avatar(x, 20)} ${E(x.nombre)}`).join(", ")}` : `<span class="eq-gris">Nadie la ha aprobado todavía${r.protegida ? " (la rama está protegida: necesita una aprobación)" : ""}.</span>`}</div>
        <div class="eq-botones">${!esAutor ? `<button type="button" class="eq-b ${yoAprobe ? "" : "pri"}" data-acc="aprobar">${yoAprobe ? "Quitar mi aprobación" : "👍 Aprobar"}</button>` : ""}
          ${r.mi_rol !== "lector" ? `<button type="button" class="eq-b pri morado" data-acc="fusionar" ${r.puede_fusionar ? "" : "disabled"} title="${E(r.motivo)}">🟣 Fusionar</button>
          <label class="eq-check"><input type="checkbox" id="eqBorrarRama" checked> Borrar la rama ${E(s.origen)} después</label>` : ""}
          ${esAutor || r.mi_rol !== "lector" ? `<button type="button" class="eq-b ghost peligro" data-acc="cerrar">Cerrar sin unir</button>` : ""}</div>
        ${!r.puede_fusionar && r.motivo && r.mi_rol !== "lector" ? `<p class="eq-sub">${E(r.motivo)}</p>` : ""}</section>`
        : s.estado === "cerrada" ? `<div class="eq-botones"><button type="button" class="eq-b" data-acc="reabrir">Reabrir</button></div>` : ""}
      ${c.commits?.length ? `<details class="eq-commits-pr" open><summary>🕓 ${c.commits.length} commit${c.commits.length === 1 ? "" : "s"}</summary><ul class="eq-commits">${c.commits.map((x) => `<li><span>${avatar({ nombre: x.autor }, 22)}<b>${E(x.titulo)}</b> <small>${E(x.autor)} · ${hace(x.fecha)}</small></span><code>${x.corto}</code></li>`).join("")}</ul></details>` : ""}
      ${c.cambios?.length ? `<details class="eq-cambios-pr" open><summary>📄 Archivos cambiados</summary>${cambiosHtml(c.cambios)}</details>` : ""}
      <section class="eq-coms"><h4>💬 Conversación</h4>${comentariosHtml(r.comentarios)}
        <form class="eq-com-form"><textarea name="texto" rows="2" maxlength="4000" placeholder="Escribe una revisión o pregunta (Markdown)…" required></textarea><button class="eq-b pri sm">Comentar</button></form></section>`;
    p.querySelector("[data-atras]").onclick = () => (main.querySelector(".eq-subtabs") ? abrirRepo(repo, null, "", "solicitudes") : pintarEquipo());
    p.querySelectorAll("[data-acc]").forEach((b) => {
      b.onclick = async () => {
        const acc = b.dataset.acc;
        if (acc === "fusionar" && !confirm(`¿Unir «${s.origen}» en «${s.destino}»?`)) return;
        b.disabled = true;
        try {
          await api(`${base()}/repos/${repo.id}/solicitudes/${numero}/${acc}`, acc === "fusionar" ? { borrar_rama: p.querySelector("#eqBorrarRama")?.checked } : {});
          if (acc === "fusionar") aviso("🎉 ¡Fusionada! Los demás traen los cambios con git pull.");
          await recargarEquipo(); refrescarCab();
          verSolicitud(repo, numero, p);
        } catch (x) { aviso(x.message, true); b.disabled = false; }
      };
    });
    p.querySelector(".eq-com-form").onsubmit = async (e) => {
      e.preventDefault();
      try { await api(`${base()}/repos/${repo.id}/solicitudes/${numero}/comentar`, { texto: e.target.texto.value }); verSolicitud(repo, numero, p); } catch (x) { aviso(x.message, true); }
    };
  }

  function comentariosHtml(lista) {
    return `<ul class="eq-com-lista">${lista.map((c) => `<li>${avatar(c.autor, 28)}<div><small><b>${E(c.autor?.nombre || "Alguien")}</b> · ${hace(c.fecha)}</small><div class="eq-md">${markdown(c.texto)}</div></div></li>`).join("") || `<li class="eq-gris">Sin comentarios todavía.</li>`}</ul>`;
  }

  function tabSolicitudes(pag) {
    const repos = st.datos.repos;
    if (!repos.length) { pag.innerHTML = `<div class="eq-vacio grande">🔀<p>Primero creen un repositorio en «Código».</p></div>`; return; }
    listaSolicitudes(pag, repos);
  }

  // -------------------------------------------------------------------------------------- tareas (tablero) ----
  async function tabTareas(pag) {
    cargando(pag);
    let tareas;
    try { tareas = (await api(`${base()}/tareas`)).tareas; } catch (e) { pag.innerHTML = `<p class="eq-error">${E(e.message)}</p>`; return; }
    const activos = st.datos.miembros.filter((m) => m.estado === "activo");
    const filtro = st.filtroTareas || "todas";
    const visibles = tareas.filter((t) => filtro === "todas" || (filtro === "mias" && t.asignado?.id === st.datos.yo) || (filtro === "libres" && !t.asignado));
    pag.innerHTML = `<div class="eq-barra"><div class="eq-filtros">${[["todas", "Todas"], ["mias", "Mías"], ["libres", "Sin asignar"]].map(([k, t]) => `<button type="button" data-filtro="${k}" class="${filtro === k ? "on" : ""}">${t}</button>`).join("")}</div>
        <button type="button" class="eq-b pri sm" data-nueva>＋ Nueva tarea</button></div>
      <div class="eq-tablero">${ESTADOS.map(([k, t, ic]) => {
        const col = visibles.filter((x) => x.estado === k);
        return `<section class="eq-col" data-col="${k}"><h4>${ic} ${t} <em>${col.length}</em></h4><div class="eq-col-lista">${col.map((x) => `<article class="eq-tarea" draggable="true" data-tarea="${x.id}" tabindex="0">
          <small class="eq-gris">#${x.numero}${x.etiqueta ? ` · <span class="eq-et et-${x.etiqueta}">${ETIQUETAS[x.etiqueta]}</span>` : ""}</small><b>${E(x.titulo)}</b>
          <footer>${x.asignado ? `${avatar(x.asignado, 22)}<small>${E(x.asignado.nombre)}</small>` : `<small class="eq-gris">Sin asignar</small>`}${x.comentarios ? `<small class="eq-esp-izq">💬 ${x.comentarios}</small>` : ""}</footer></article>`).join("") || `<p class="eq-col-vacia">${k === "pendiente" ? "Agrega lo que falta por hacer" : "Arrastra tareas aquí"}</p>`}</div></section>`;
      }).join("")}</div>`;
    pag.querySelector("[data-nueva]").onclick = () => editarTarea(null, activos);
    pag.querySelector(".eq-filtros").onclick = (e) => { const b = e.target.closest("[data-filtro]"); if (b) { st.filtroTareas = b.dataset.filtro; tabTareas(pag); } };
    pag.querySelectorAll(".eq-tarea").forEach((el) => {
      const t = tareas.find((x) => x.id === +el.dataset.tarea);
      el.onclick = () => editarTarea(t, activos);
      el.onkeydown = (e) => { if (e.key === "Enter") editarTarea(t, activos); };
      el.ondragstart = (e) => { e.dataTransfer.setData("text/plain", el.dataset.tarea); el.classList.add("arrastrando"); };
      el.ondragend = () => el.classList.remove("arrastrando");
    });
    pag.querySelectorAll(".eq-col").forEach((col) => {
      col.ondragover = (e) => { e.preventDefault(); col.classList.add("sobre"); };
      col.ondragleave = () => col.classList.remove("sobre");
      col.ondrop = async (e) => {
        e.preventDefault(); col.classList.remove("sobre");
        const id = +e.dataTransfer.getData("text/plain");
        const t = tareas.find((x) => x.id === id);
        if (!t || t.estado === col.dataset.col) return;
        try { await api(`${base()}/tareas/${id}`, { estado: col.dataset.col }, "PATCH"); if (col.dataset.col === "hecha") aviso("✅ ¡Tarea terminada!"); await recargarEquipo(); tabTareas(pag); actualizarNumTabs(); } catch (x) { aviso(x.message, true); }
      };
    });
  }

  const actualizarNumTabs = () => refrescarCab();

  async function editarTarea(t, activos) {
    const dlg = document.createElement("dialog");
    dlg.className = "eq-mini eq-tarea-dlg";
    const comentarios = t ? (await api(`${base()}/tareas/${t.id}/comentarios`).catch(() => ({ comentarios: [] }))).comentarios : [];
    dlg.innerHTML = `<form class="eq-form" method="dialog"><header class="eq-mini-cab"><h3>${t ? `Tarea #${t.numero}` : "Nueva tarea"}</h3><button type="button" class="eq-x" value="no" data-x aria-label="Cerrar">✕</button></header>
      <label>Título<input name="titulo" maxlength="120" required value="${E(t?.titulo || "")}" placeholder="Hacer la página de login"></label>
      <div class="eq-tres"><label>Estado<select name="estado">${ESTADOS.map(([k, n]) => `<option value="${k}" ${(t?.estado || "pendiente") === k ? "selected" : ""}>${n}</option>`).join("")}</select></label>
        <label>Asignada a<select name="asignado_id"><option value="">Nadie</option>${activos.map((m) => `<option value="${m.id}" ${t?.asignado?.id === m.id ? "selected" : ""}>${E(m.nombre)}${m.id === st.datos.yo ? " (yo)" : ""}</option>`).join("")}</select></label>
        <label>Etiqueta<select name="etiqueta">${Object.entries(ETIQUETAS).map(([k, n]) => `<option value="${k}" ${(t?.etiqueta || "") === k ? "selected" : ""}>${n || "Ninguna"}</option>`).join("")}</select></label></div>
      <label>Detalles <small>(Markdown: - listas, \`código\`, **negrita**)</small><textarea name="cuerpo" rows="5" maxlength="8000">${E(t?.cuerpo || "")}</textarea></label>
      <div class="eq-botones">${t ? `<button type="button" class="eq-b ghost peligro" data-borrar>🗑 Borrar</button><span class="eq-esp"></span>` : ""}<button value="no" class="eq-b">Cancelar</button><button value="si" class="eq-b pri">${t ? "Guardar" : "Crear tarea"}</button></div>
      ${t ? `<section class="eq-coms"><h4>💬 Comentarios</h4>${comentariosHtml(comentarios)}<div class="eq-com-form"><textarea data-com rows="2" maxlength="4000" placeholder="Escribe un comentario…"></textarea><button type="button" class="eq-b sm pri" data-comentar>Comentar</button></div></section>` : ""}</form>`;
    d.appendChild(dlg); dlg.showModal();
    dlg.querySelector("[data-x]").onclick = () => dlg.close("no");
    dlg.querySelector("[data-borrar]")?.addEventListener("click", async () => {
      if (!confirm("¿Borrar esta tarea?")) return;
      try { await api(`${base()}/tareas/${t.id}`, {}, "DELETE"); dlg.close("borrada"); } catch (x) { aviso(x.message, true); }
    });
    dlg.querySelector("[data-comentar]")?.addEventListener("click", async () => {
      const ta = dlg.querySelector("[data-com]");
      if (!ta.value.trim()) return;
      try { const r = await api(`${base()}/tareas/${t.id}/comentarios`, { texto: ta.value }); dlg.querySelector(".eq-com-lista").outerHTML = comentariosHtml(r.comentarios); ta.value = ""; } catch (x) { aviso(x.message, true); }
    });
    dlg.querySelector("form").onsubmit = async (e) => {
      if (e.submitter?.value !== "si") return;
      e.preventDefault();
      const v = Object.fromEntries(new FormData(e.target));
      v.asignado_id = v.asignado_id ? +v.asignado_id : null;
      try { await (t ? api(`${base()}/tareas/${t.id}`, v, "PATCH") : api(`${base()}/tareas`, v)); dlg.close("si"); } catch (x) { aviso(x.message, true); }
    };
    dlg.addEventListener("close", async () => {
      dlg.remove();
      if (dlg.returnValue === "si" || dlg.returnValue === "borrada") { await recargarEquipo(); actualizarNumTabs(); if (st.tab === "tareas") tabTareas(main.querySelector("#eqPagina")); }
    });
  }

  // -------------------------------------------------------------------------------------------- actividad ----
  async function tabActividad(pag) {
    cargando(pag);
    try {
      const { actividad } = await api(`${base()}/actividad`);
      const ic = { push: "⬆️", repo: "📦", tarea: "📝", solicitud: "🔀", miembro: "👤", equipo: "👥" };
      pag.innerHTML = `<ul class="eq-actividad">${actividad.map((a) => `<li><span class="eq-act-ic">${ic[a.tipo] || "•"}</span>${avatar(a.quien, 26)}
        <div><p><b>${E(a.quien?.nombre || "Alguien")}</b> ${E(a.texto)}</p>${(a.datos?.commits || []).length ? `<ul class="eq-act-commits">${a.datos.commits.map((c) => `<li><code>${E(c.sha)}</code> ${E(c.titulo)}</li>`).join("")}</ul>` : ""}<small>${hace(a.fecha)}</small></div></li>`).join("") || `<div class="eq-vacio grande">📭<p>Aún no hay actividad.</p></div>`}</ul>`;
    } catch (e) { pag.innerHTML = `<p class="eq-error">${E(e.message)}</p>`; }
  }

  // --------------------------------------------------------------------------------------------- miembros ----
  async function tabMiembros(pag) {
    const { miembros, mi_rol, yo, limites } = st.datos;
    let amigos = [];
    if (mi_rol !== "lector") { try { amigos = (await api("/api/amigos/lista-simple")).amigos.filter((a) => !miembros.some((m) => m.id === a.id)); } catch { /* sin amigos */ } }
    pag.innerHTML = `${mi_rol !== "lector" ? `<form class="eq-invitar"><h3>Invitar</h3><div class="eq-fila"><input name="quien" placeholder="@alias, código de amigo o correo" required>
        <select name="rol"><option value="editor">Editor (puede enviar código)</option><option value="lector">Lector (solo ve y clona)</option></select><button class="eq-b pri">Invitar</button></div>
        ${amigos.length ? `<div class="eq-amigos"><small class="eq-gris">Tus amigos:</small>${amigos.slice(0, 12).map((a) => `<button type="button" class="eq-amigo" data-amigo="${a.id}">${avatar(a, 22)} ${E(a.nombre)}</button>`).join("")}</div>` : ""}
        <small class="eq-gris">${miembros.length}/${limites.miembros} personas</small></form>` : ""}
      <ul class="eq-miembros">${miembros.map((m) => `<li>${avatar(m, 36)}<div><b>${E(m.nombre)}${m.id === yo ? " (tú)" : ""}</b><small>${m.alias ? `@${E(m.alias)} · ` : ""}${m.estado === "invitado" ? "⏳ Invitación enviada" : `${m.tareas} tarea${m.tareas === 1 ? "" : "s"} pendiente${m.tareas === 1 ? "" : "s"}`}</small></div>
        ${mi_rol === "dueno" && m.id !== yo ? `<select data-rol="${m.id}" aria-label="Rol de ${E(m.nombre)}">${["editor", "lector", ...(m.estado === "activo" ? ["dueno"] : [])].map((r) => `<option value="${r}" ${m.rol === r ? "selected" : ""}>${r === "dueno" ? "👑 Pasarle el equipo" : ROL[r]}</option>`).join("")}</select>
          <button type="button" class="eq-b sm ghost peligro" data-quitar="${m.id}" aria-label="Sacar a ${E(m.nombre)}">✕</button>` : `<span class="eq-rol r-${m.rol}">${ROL[m.rol]}</span>`}${m.id !== yo ? `<button type="button" class="eq-b sm ghost" data-reportar="${m.id}" title="Reportar a ${E(m.nombre)}" aria-label="Reportar a ${E(m.nombre)}">🚩</button>` : ""}</li>`).join("")}</ul>
      ${mi_rol !== "dueno" ? `<button type="button" class="eq-b ghost peligro" data-salir>Salir del equipo</button>` : ""}
      <details class="eq-roles"><summary>¿Qué puede hacer cada rol?</summary><ul><li><b>Dueño:</b> todo, incluso proteger ramas, borrar repositorios y el equipo.</li>
        <li><b>Editor:</b> crear repositorios, enviar código (push), abrir y fusionar solicitudes, invitar.</li><li><b>Lector:</b> ver, clonar, comentar y crear tareas; no envía código.</li></ul></details>`;
    const invitar = async (datos) => {
      try { await api(`${base()}/invitar`, datos); aviso("📨 Invitación enviada."); await recargarEquipo(); tabMiembros(pag); } catch (x) { aviso(x.message, true); }
    };
    pag.querySelector(".eq-invitar")?.addEventListener("submit", (e) => { e.preventDefault(); invitar(Object.fromEntries(new FormData(e.target))); });
    pag.onclick = async (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.reportar) {
        const m = miembros.find((x) => x.id === +b.dataset.reportar);
        const { reportarPersona } = await import("/js/reportar.js");
        return reportarPersona({ usuario_id: m.id, nombre: m.nombre }, "equipo", aviso);
      }
      if (b.dataset.amigo) return invitar({ usuario_id: +b.dataset.amigo, rol: pag.querySelector("[name=rol]").value });
      if (b.dataset.quitar && confirm("¿Sacar a esta persona del equipo?")) {
        try { await api(`${base()}/miembros/${b.dataset.quitar}`, {}, "DELETE"); await recargarEquipo(); tabMiembros(pag); } catch (x) { aviso(x.message, true); }
      }
      if (b.dataset.salir !== undefined && confirm("¿Salir del equipo? Necesitarás otra invitación para volver.")) {
        try { await api(`${base()}/miembros/${yo}`, {}, "DELETE"); await pintarLado(); vistaInicio(); app.classList.remove("ver-main"); } catch (x) { aviso(x.message, true); }
      }
    };
    pag.querySelectorAll("[data-rol]").forEach((s) => {
      s.onchange = async () => {
        if (s.value === "dueno" && !confirm("¿Pasarle el equipo? Tú quedarás como editor.")) { s.value = miembros.find((m) => m.id === +s.dataset.rol).rol; return; }
        try { await api(`${base()}/miembros/${s.dataset.rol}`, { rol: s.value }, "PATCH"); await recargarEquipo(); pintarEquipo(); } catch (x) { aviso(x.message, true); }
      };
    });
  }

  function tabAjustes(pag) {
    const { equipo, repos } = st.datos;
    pag.innerHTML = `<div class="eq-estrecha"><form class="eq-form" data-datos><h3>Datos del equipo</h3>
      <label>Nombre<input name="nombre" maxlength="60" value="${E(equipo.nombre)}" required></label>
      <label>Descripción<input name="descripcion" maxlength="300" value="${E(equipo.descripcion)}"></label>
      <fieldset class="eq-emojis"><legend>Ícono</legend>${[...new Set([equipo.emoji, ...EMOJIS])].map((x) => `<label><input type="radio" name="emoji" value="${E(x)}" ${x === equipo.emoji ? "checked" : ""}><span>${E(x)}</span></label>`).join("")}</fieldset>
      <button class="eq-b pri">Guardar</button></form>
      ${repos.length ? `<h3>Repositorios</h3><ul class="eq-ajustes-repos">${repos.map((r) => `<li><b>📦 ${E(r.nombre)}</b>
        <label class="eq-check"><input type="checkbox" data-proteger="${r.id}" ${r.protegida ? "checked" : ""}> 🛡️ Proteger ${E(r.rama)}</label>
        <button type="button" class="eq-b sm ghost peligro" data-borrar-repo="${r.id}">Borrar</button></li>`).join("")}</ul>` : ""}
      <section class="eq-peligro"><h3>Zona de peligro</h3><p class="eq-sub">Borrar el equipo borra sus tareas y solicitudes. Los repositorios se guardan aparte en el servidor por si acaso.</p>
      <button type="button" class="eq-b peligro" data-borrar-equipo>Borrar el equipo</button></section></div>`;
    pag.querySelector("[data-datos]").onsubmit = async (e) => {
      e.preventDefault();
      try { await api(base(), Object.fromEntries(new FormData(e.target)), "PATCH"); await recargarEquipo(); await pintarLado(); pintarEquipo(); aviso("Guardado."); } catch (x) { aviso(x.message, true); }
    };
    pag.onchange = async (e) => {
      if (!e.target.dataset.proteger) return;
      try { await api(`${base()}/repos/${e.target.dataset.proteger}`, { protegida: e.target.checked }, "PATCH"); await recargarEquipo(); } catch (x) { aviso(x.message, true); e.target.checked = !e.target.checked; }
    };
    pag.onclick = async (e) => {
      const b = e.target.closest("button");
      if (b?.dataset.borrarRepo) {
        const r = repos.find((x) => x.id === +b.dataset.borrarRepo);
        const conf = prompt(`Para borrar el repositorio escribe su nombre: ${r.nombre}`);
        if (conf == null) return;
        try { await api(`${base()}/repos/${r.id}`, { confirmar: conf }, "DELETE"); await recargarEquipo(); await pintarLado(); tabAjustes(pag); aviso("Repositorio borrado."); } catch (x) { aviso(x.message, true); }
      }
      if (b?.dataset.borrarEquipo !== undefined) {
        const conf = prompt(`Para borrar el equipo escribe su nombre: ${equipo.nombre}`);
        if (conf == null) return;
        try { await api(base(), { confirmar: conf }, "DELETE"); await pintarLado(); vistaInicio(); app.classList.remove("ver-main"); aviso("Equipo borrado."); } catch (x) { aviso(x.message, true); }
      }
    };
  }

  // ---------------------------------------------------------------------------------------- en vivo y Git ----
  async function vistaVivo() {
    st.vista = "vivo"; st.equipo = null; ver();
    lado.querySelectorAll(".eq-item").forEach((b) => b.classList.toggle("on", b.dataset.ir === "vivo"));
    main.innerHTML = `<div class="eq-pagina"><button type="button" class="eq-volver solo-movil" data-volver-lado>‹ Equipo</button><div class="eq-vivo"></div></div>`;
    puente.pintarPareja(main.querySelector(".eq-vivo"));
  }

  async function vistaGit() {
    st.vista = "git"; st.equipo = null; ver();
    lado.querySelectorAll(".eq-item").forEach((b) => b.classList.toggle("on", b.dataset.ir === "git"));
    cargando();
    let claves = [], correo = "";
    try { ({ claves, correo } = await api("/api/equipos/claves")); } catch (e) { main.innerHTML = `<p class="eq-error">${E(e.message)}</p>`; return; }
    const ejemplo = st.lista?.equipos?.length ? `${st.lista.base}/git/${st.lista.equipos[0].id}/mi-repo.git` : `${location.origin}/git/1/mi-repo.git`;
    main.innerHTML = `<div class="eq-pagina eq-estrecha"><button type="button" class="eq-volver solo-movil" data-volver-lado>‹ Equipo</button>
      <h2>🔑 Git en tu computador</h2>
      <p class="eq-sub">Los repositorios del equipo funcionan con <b>cualquier Git</b>: el de tu PC con el <b>Conector</b>, tu editor, GitHub Desktop, la terminal… Igual que con GitHub.</p>
      <div class="eq-tarjetas3">
        <div class="eq-paso"><b>1. Clona</b><pre class="eq-cmd">git clone ${E(ejemplo)}</pre><small>Copia la dirección exacta en Código → 📋 Dirección.</small></div>
        <div class="eq-paso"><b>2. Cuando Git pida usuario y contraseña</b><p>Usuario: <code>${E(correo)}</code></p><p>Contraseña: una <b>clave de Git</b> (abajo). Tu contraseña de CódigoCamp no sirve aquí.</p></div>
        <div class="eq-paso"><b>3. Trabaja como siempre</b><pre class="eq-cmd">git switch -c mi-cambio\ngit add .\ngit commit -m "..."\ngit push -u origin mi-cambio</pre></div>
      </div>
      <h3>Tus claves de Git</h3>
      <form class="eq-fila eq-nueva-clave"><input name="nombre" maxlength="40" placeholder="¿Para qué equipo? (PC de la casa)"><button class="eq-b pri">Crear clave</button></form>
      <div class="eq-clave-nueva" hidden></div>
      <ul class="eq-claves">${claves.map((c) => `<li><span>🔑 <b>${E(c.nombre)}</b> <code>…${E(c.final)}</code></span><small>creada ${hace(c.creada)}${c.usada ? ` · usada ${hace(c.usada)}` : " · sin usar"}</small><button type="button" class="eq-b sm ghost peligro" data-borrar-clave="${c.id}">Borrar</button></li>`).join("") || `<li class="eq-gris">Aún no tienes claves.</li>`}</ul>
      <details class="eq-roles"><summary>🖥 ¿Y con el Conector?</summary><p>Con el Conector abierto en tu PC, el botón <b>«🖥 En mi PC»</b> de cada repositorio ejecuta <code>git clone</code> en la terminal de tu equipo.
        Cuando termine, usa ⋯ → <b>Abrir carpeta</b> y trabaja en ella desde Trabajo: el panel Git usa el Git de tu PC (commit, pull, push, ramas). Git te pedirá el usuario y la clave la primera vez; en Windows el «Administrador de credenciales» la recuerda.</p></details></div>`;
    main.querySelector(".eq-nueva-clave").onsubmit = async (e) => {
      e.preventDefault();
      try {
        const r = await api("/api/equipos/claves", Object.fromEntries(new FormData(e.target)));
        const caja = main.querySelector(".eq-clave-nueva");
        caja.hidden = false;
        caja.innerHTML = `<p><b>⚠️ Cópiala ahora:</b> no se vuelve a mostrar.</p><div class="eq-fila"><input readonly value="${E(r.clave)}" onclick="this.select()"><button type="button" class="eq-b pri" data-copiar-clave>📋 Copiar</button></div>`;
        caja.querySelector("[data-copiar-clave]").onclick = (ev) => copiar(r.clave, ev.target);
        const lista = (await api("/api/equipos/claves")).claves;
        main.querySelector(".eq-claves").innerHTML = lista.map((c) => `<li><span>🔑 <b>${E(c.nombre)}</b> <code>…${E(c.final)}</code></span><small>creada ${hace(c.creada)}</small><button type="button" class="eq-b sm ghost peligro" data-borrar-clave="${c.id}">Borrar</button></li>`).join("");
      } catch (x) { aviso(x.message, true); }
    };
    main.querySelector(".eq-claves").onclick = async (e) => {
      const b = e.target.closest("[data-borrar-clave]");
      if (!b || !confirm("¿Borrar esta clave? Los computadores que la usan ya no podrán enviar ni clonar.")) return;
      try { await api(`/api/equipos/claves/${b.dataset.borrarClave}`, {}, "DELETE"); b.closest("li").remove(); } catch (x) { aviso(x.message, true); }
    };
  }

  // ---------------------------------------------------------------------------------------------- arranque ----
  await pintarLado();
  if (inicio.seccion === "vivo") vistaVivo();
  else if (inicio.seccion === "git") vistaGit();
  else if (inicio.equipo) { abrirEquipo(inicio.equipo); }
  else if (st.lista?.equipos?.length === 1 && !st.lista.invitaciones.length) abrirEquipo(st.lista.equipos[0].id);
  else vistaInicio();
  if (!matchMedia("(max-width: 760px)").matches) app.classList.remove("ver-main");
  return d;
}

/** Número para la insignia del botón 👥 Equipo: invitaciones + tareas asignadas a ti. */
export async function contarEquipo() {
  try {
    const r = await api("/api/equipos/");
    return r.invitaciones.length + r.equipos.reduce((a, x) => a + (x.mis_tareas || 0), 0);
  } catch { return 0; }
}
