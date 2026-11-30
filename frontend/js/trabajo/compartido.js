// 👥 Equipo y Pareja DENTRO de Trabajo: la misma interfaz (explorador con carpetas, pestañas, editor, terminal,
// ▶ Ejecutar, vista previa, IA) con los archivos del repositorio del equipo o de la sala en vivo, más una barra arriba
// (quién está, rama, ⬇ traer / ⬆ enviar) y el chat del equipo al lado (en el celular, una pestaña «Chat»).
//
//  · Repositorio del equipo: lo que cambias se guarda como borrador en este navegador hasta que lo envías (un commit).
//    Si alguien cambió lo mismo mientras tanto, se avisa y se traen sus cambios (como git pull) sin perder los tuyos.
//  · Sala en vivo (pareja): todos escriben a la vez (Yjs), con el cursor y el nombre de cada uno.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const hora = (iso) => { try { return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); } catch { return ""; } };
const iniciales = (n) => String(n || "?").trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join("").toUpperCase();
const COLORES = ["#22d3ee", "#a78bfa", "#f472b6", "#fb923c", "#4ade80", "#facc15"];
const colorDe = (id) => COLORES[Math.abs(Number(id) || 0) % COLORES.length];

export async function iniciarCompartido(modo, P) {
  const ui = montarUI(P, modo);
  if (modo.tipo === "repo") await modoRepo(modo, P, ui);
  else await modoPareja(modo, P, ui);
}

// =============================================================================================== interfaz ====
function montarUI(P, modo) {
  const barra = document.createElement("div");
  barra.className = "comp-barra";
  barra.setAttribute("role", "toolbar");
  barra.innerHTML = `<div class="comp-id"><span class="comp-ico" data-ico>👥</span><div class="comp-tit"><b data-titulo>Cargando…</b><small data-sub></small></div></div>
    <div class="comp-gente" data-gente aria-label="Quién está trabajando"></div>
    <div class="comp-acc" data-acc></div>
    <button type="button" class="comp-b comp-chat-b" data-chat aria-pressed="false" title="Chat del equipo">💬 <span class="comp-txt">Chat</span><em data-no-leidos hidden>0</em></button>
    <button type="button" class="comp-b comp-salir" data-salir title="Volver a tu proyecto">✕ <span class="comp-txt">Salir</span></button>`;
  const chat = document.createElement("aside");
  chat.className = "comp-chat";
  chat.setAttribute("aria-label", "Chat");
  chat.innerHTML = `<header class="comp-chat-cab"><b data-chat-tit>💬 Chat</b><button type="button" class="comp-x" data-cerrar-chat aria-label="Cerrar chat">✕</button></header>
    <div class="comp-personas" data-personas></div>
    <ol class="comp-msgs" data-msgs aria-live="polite"><li class="comp-vacio">Cargando mensajes…</li></ol>
    <form class="comp-form" data-form><button type="button" class="comp-adj" data-codigo title="Compartir el archivo y la línea donde estás" aria-label="Compartir dónde estás en el código">&lt;/&gt;</button>
      <textarea name="m" rows="1" maxlength="1000" placeholder="Escribe al equipo…" aria-label="Mensaje"></textarea><button class="comp-env" type="submit" aria-label="Enviar">➤</button></form>`;
  P.cuerpo.prepend(barra);
  P.cuerpo.appendChild(chat);
  // Celular: pestaña «Chat» junto a Archivos · Código · Terminal · IA
  const tabs = document.getElementById("movilTabs");
  const tabChat = document.createElement("button");
  tabChat.type = "button"; tabChat.setAttribute("role", "tab"); tabChat.dataset.movil = "chat";
  tabChat.innerHTML = 'Chat<em class="comp-tab-num" hidden>0</em>';
  tabs.insertBefore(tabChat, document.getElementById("movilMenu"));
  tabs.classList.add("con-chat");

  let noLeidos = 0;
  const chatVisible = () => (P.MOVIL.matches ? P.ide.dataset.movil === "chat" : P.ide.classList.contains("ver-chat"));
  const pintarNoLeidos = () => {
    for (const el of [barra.querySelector("[data-no-leidos]"), tabChat.querySelector(".comp-tab-num")]) { el.hidden = !noLeidos; el.textContent = noLeidos > 9 ? "9+" : String(noLeidos); }
  };
  const abrirChat = (si = !chatVisible()) => {
    if (P.MOVIL.matches) { P.seccionMovil(si ? "chat" : "codigo"); }
    else { P.ide.classList.toggle("ver-chat", si); dispatchEvent(new Event("resize")); }
    barra.querySelector("[data-chat]").setAttribute("aria-pressed", String(si));
    if (si) { noLeidos = 0; pintarNoLeidos(); const ol = chat.querySelector("[data-msgs]"); ol.scrollTop = ol.scrollHeight; setTimeout(() => chat.querySelector("textarea").focus({ preventScroll: true }), 50); }
    try { localStorage.setItem("cc_comp_chat", si ? "1" : "0"); } catch { /* nada */ }
  };
  barra.querySelector("[data-chat]").onclick = () => abrirChat();
  chat.querySelector("[data-cerrar-chat]").onclick = () => abrirChat(false);
  tabChat.addEventListener("click", () => { noLeidos = 0; pintarNoLeidos(); });
  if (!P.MOVIL.matches) { let ver = true; try { ver = localStorage.getItem("cc_comp_chat") !== "0"; } catch { /* nada */ } if (ver) abrirChat(true); }

  const ta = chat.querySelector("textarea");
  ta.addEventListener("input", () => { ta.style.height = "auto"; ta.style.height = `${Math.min(120, ta.scrollHeight)}px`; });
  ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); chat.querySelector("[data-form]").requestSubmit(); } });

  const ui = {
    barra, chat,
    titulo(t, sub, ico) { barra.querySelector("[data-titulo]").textContent = t; barra.querySelector("[data-sub]").textContent = sub || ""; if (ico) barra.querySelector("[data-ico]").textContent = ico; document.title = `${t} · Trabajo · CódigoCamp`; },
    acciones(html) { barra.querySelector("[data-acc]").innerHTML = html; return barra.querySelector("[data-acc]"); },
    gente(lista) {
      barra.querySelector("[data-gente]").innerHTML = lista.slice(0, 6).map((p) => `<span class="comp-av" style="--c:${esc(p.color || colorDe(p.id))}" title="${esc(p.nombre)}${p.donde ? ` · ${esc(p.donde)}` : ""}">${p.foto ? `<img src="${esc(p.foto)}" alt="">` : esc(iniciales(p.nombre))}</span>`).join("")
        + (lista.length > 6 ? `<span class="comp-av mas">+${lista.length - 6}</span>` : "");
      chat.querySelector("[data-personas]").innerHTML = lista.length ? lista.map((p) => `<span class="comp-persona" style="--c:${esc(p.color || colorDe(p.id))}"><i></i>${esc(p.nombre)}${p.donde ? `<small>${esc(p.donde)}</small>` : ""}</span>`).join("") : "";
    },
    mensajes(lista, { yo, reemplazar = false } = {}) {
      const ol = chat.querySelector("[data-msgs]");
      if (reemplazar) ol.innerHTML = "";
      ol.querySelector(".comp-vacio")?.remove();
      const abajo = ol.scrollHeight - ol.scrollTop - ol.clientHeight < 60;
      for (const m of lista) {
        if (m.sistema) { ol.insertAdjacentHTML("beforeend", `<li class="comp-sis">${esc(m.texto)}</li>`); continue; }
        const mio = m.autor?.id === yo;
        const cod = m.datos?.archivo ? `<button type="button" class="comp-ref" data-ir="${esc(m.datos.archivo)}" data-linea="${esc(m.datos.linea || "")}">📄 ${esc(m.datos.archivo)}${m.datos.linea ? `:${esc(m.datos.linea)}` : ""}</button>` : "";
        const pre = m.datos?.codigo ? `<pre>${esc(m.datos.codigo)}</pre>` : "";
        ol.insertAdjacentHTML("beforeend", `<li class="comp-msg${mio ? " mio" : ""}">${mio ? "" : `<span class="comp-av sm" style="--c:${esc(m.autor?.color || colorDe(m.autor?.id))}">${m.autor?.foto ? `<img src="${esc(m.autor.foto)}" alt="">` : esc(iniciales(m.autor?.nombre))}</span>`}
          <div class="comp-burbuja">${mio ? "" : `<b>${esc(m.autor?.nombre || "")}</b>`}<p>${esc(m.texto)}</p>${cod}${pre}<time>${esc(hora(m.fecha))}</time></div></li>`);
        if (!mio && !reemplazar && !chatVisible()) noLeidos++;
      }
      if (!ol.children.length) ol.innerHTML = '<li class="comp-vacio">Aún no hay mensajes. ¡Saluda a tu equipo! 👋</li>';
      if (abajo || reemplazar) ol.scrollTop = ol.scrollHeight;
      pintarNoLeidos();
    },
    alEnviar(fn) {
      chat.querySelector("[data-form]").onsubmit = async (e) => {
        e.preventDefault();
        const v = ta.value.trim();
        if (!v) return;
        ta.value = ""; ta.style.height = "auto";
        try { await fn(v, null); } catch (x) { P.aviso(x.message, { tipo: "error" }); ta.value = v; }
      };
      chat.querySelector("[data-codigo]").onclick = async () => {
        const ruta = P.activo();
        if (!ruta || ruta.startsWith("::")) { P.aviso("Abre un archivo para compartir dónde estás.", { tipo: "info" }); return; }
        const ed = P.editorDe(ruta)?.editor;
        const sel = ed?.getSelection?.(), modelo = ed?.getModel?.();
        const linea = sel?.startLineNumber || ed?.getPosition?.()?.lineNumber || 1;
        const codigo = modelo && sel && !sel.isEmpty() ? modelo.getValueInRange(sel).slice(0, 2000) : "";
        const v = ta.value.trim() || (codigo ? "Miren este pedazo:" : "Estoy aquí 👇");
        ta.value = "";
        try { await fn(v, { archivo: ruta, linea: String(linea), ...(codigo ? { codigo } : {}) }); } catch (x) { P.aviso(x.message, { tipo: "error" }); }
      };
    },
    abrirChat,
  };
  // Tocar «📄 archivo:línea» en el chat abre ese archivo en esa línea
  chat.querySelector("[data-msgs]").addEventListener("click", (e) => {
    const b = e.target.closest("[data-ir]");
    if (!b) return;
    P.abrir(b.dataset.ir);
    const n = Number(b.dataset.linea) || 0;
    if (n) setTimeout(() => { const ed = P.editorDe(b.dataset.ir)?.editor; ed?.revealLineInCenter?.(n); ed?.setPosition?.({ lineNumber: n, column: 1 }); ed?.focus?.(); }, 120);
  });
  return ui;
}

// ====================================================================================== repositorio del equipo ====
async function modoRepo(modo, P, ui) {
  const { equipo: eid, repo: rid } = modo;
  const BASE = `/api/equipos/${eid}/repos/${rid}`;
  let d;
  try { d = await P.api(`${BASE}/espacio${modo.rama ? `?rama=${encodeURIComponent(modo.rama)}` : ""}`); }
  catch (e) { ui.titulo("No se pudo abrir el repositorio", e.message, "⚠️"); P.aviso(e.message, { tipo: "error", ms: 9000 }); conectarSalir(ui, P, () => false); return; }
  const rama = d.rama;
  const clave = `cc_eq_borrador_${P.user.id}_${eid}_${rid}_${rama}`;
  let base = d.sha, original = { ...d.archivos }, mensajesDesde = 0, puedeEnviar = d.mi_rol !== "lector";
  let shaRemoto = base;

  // Lo que quedó sin enviar la última vez (en este navegador) vuelve encima de lo del equipo
  let archivos = { ...original };
  let borrador = null;
  try { borrador = JSON.parse(localStorage.getItem(clave) || "null"); } catch { /* nada */ }
  if (borrador && (Object.keys(borrador.cambios || {}).length || (borrador.borrados || []).length)) {
    for (const [r, t] of Object.entries(borrador.cambios || {})) archivos[r] = t;
    for (const r of borrador.borrados || []) delete archivos[r];
    if (borrador.base && borrador.base !== base) setTimeout(() => P.aviso("Recuperé tus cambios sin enviar. El equipo envió cosas nuevas desde entonces: usa ⬇ Traer antes de enviar.", { tipo: "info", ms: 9000 }), 800);
    else setTimeout(() => P.aviso("💾 Recuperé tus cambios sin enviar de la última vez.", { tipo: "info", ms: 5000 }), 800);
    if (borrador.base) base = borrador.base;
  }
  P.nombre(d.repo.nombre);
  P.ponerTodo(archivos, { abrirInicial: true });

  ui.titulo(`${d.equipo.emoji || "👥"} ${d.equipo.nombre} / ${d.repo.nombre}`, `Rama ${rama}${d.rama_nueva ? " (nueva)" : ""}${d.binarios?.length ? ` · ${d.binarios.length} archivo(s) binario(s) no se muestran` : ""}`, "📦");
  const acc = ui.acciones(`<div class="comp-rama-w"><button type="button" class="comp-b comp-rama" data-rama title="Cambiar de rama">⑂ <span>${esc(rama)}</span> ▾</button></div>
    <button type="button" class="comp-b" data-traer title="Traer los cambios del equipo (git pull)">⬇ <span class="comp-txt">Traer</span><em class="comp-punto" data-nuevo hidden></em></button>
    <button type="button" class="comp-b pri" data-enviar ${puedeEnviar ? "" : "disabled"} title="${puedeEnviar ? "Enviar tus cambios al equipo (commit + push)" : "Eres lector: puedes ver y probar, pero no enviar"}">⬆ <span class="comp-txt">Enviar</span> <em class="comp-num" data-num hidden>0</em></button>
    <button type="button" class="comp-b comp-solo-ic" data-hub title="Repositorio, tareas y solicitudes de cambio">⋯</button>`);

  const cambios = () => {
    const actual = P.archivos();
    const c = {}, b = [];
    for (const [r, t] of Object.entries(actual)) if (original[r] !== t) c[r] = t;
    for (const r of Object.keys(original)) if (!(r in actual)) b.push(r);
    return { cambios: c, borrados: b, n: Object.keys(c).length + b.length };
  };
  let relojBorrador = 0;
  const pintarCambios = () => {
    const { cambios: c, borrados: b, n } = cambios();
    const num = acc.querySelector("[data-num]");
    num.hidden = !n; num.textContent = String(n);
    try {
      if (n) localStorage.setItem(clave, JSON.stringify({ base, cambios: c, borrados: b, fecha: Date.now() }));
      else localStorage.removeItem(clave);
    } catch { P.aviso("No hay espacio en este navegador para guardar el borrador: envía tus cambios pronto.", { tipo: "error" }); }
  };
  P.alCambiar((info) => { if (info.origen === "ui") return; clearTimeout(relojBorrador); relojBorrador = setTimeout(pintarCambios, 500); });
  pintarCambios();

  // ---- ⬆ Enviar (commit + push)
  acc.querySelector("[data-enviar]").onclick = async () => {
    P.guardarArchivos();
    const { cambios: c, borrados: b, n } = cambios();
    if (!n) { P.aviso("No tienes cambios para enviar.", { tipo: "info" }); return; }
    const res = await dialogoEnviar(P, { c, b, rama, principal: d.principal, protegida: d.protegida });
    if (!res) return;
    try {
      const r = await P.api(`${BASE}/enviar`, { base, rama: res.rama, cambios: c, borrados: b, mensaje: res.mensaje });
      if (res.rama !== rama) {
        try { localStorage.removeItem(clave); } catch { /* nada */ }
        P.aviso(`⬆ Enviado a la rama nueva «${res.rama}». Puedes abrir una solicitud de cambio desde ⋯.`, { tipo: "info", ms: 8000 });
        location.href = urlRepo(eid, rid, res.rama);
        return;
      }
      original = { ...P.archivos() }; base = r.sha; shaRemoto = r.sha;
      pintarCambios();
      acc.querySelector("[data-nuevo]").hidden = true;
      P.aviso(`⬆ ¡Enviado! ${n} cambio${n === 1 ? "" : "s"} a ${rama}.`, { tipo: "info" });
      P.api(`/api/equipos/${eid}/chat`, { texto: `⬆ Envié ${n} cambio${n === 1 ? "" : "s"} a ${rama}: «${res.mensaje}»` }).then(leerChat).catch(() => {});
    } catch (e) {
      if (e.estado === 409 && e.datos?.choques) {
        const si = await P.dialogo({ titulo: "Alguien cambió lo mismo que tú", mensaje: `Mientras trabajabas, el equipo cambió: ${e.datos.choques.slice(0, 6).join(", ")}${e.datos.choques.length > 6 ? "…" : ""}.\n\nTrae sus cambios primero (tus cambios no se pierden) y vuelve a enviar.`, botones: [{ texto: "⬇ Traer cambios", valor: true }, { texto: "Cancelar", valor: false, cancelar: true }] });
        if (si) await traer();
      } else P.aviso(e.message, { tipo: "error", ms: 8000 });
    }
  };

  // ---- ⬇ Traer (git pull) sin perder lo tuyo
  async function traer() {
    P.guardarArchivos();
    let n;
    try { n = await P.api(`${BASE}/espacio?rama=${encodeURIComponent(rama)}`); } catch (e) { P.aviso(e.message, { tipo: "error" }); return; }
    const local = P.archivos(), suyo = n.archivos, mezcla = {}, choques = [];
    const rutas = new Set([...Object.keys(local), ...Object.keys(suyo), ...Object.keys(original)]);
    for (const r of rutas) {
      const o = original[r], l = local[r], s = suyo[r];
      const cambieYo = l !== o, cambioEl = s !== o;
      if (!cambieYo) { if (s !== undefined) mezcla[r] = s; }
      else if (!cambioEl || l === s) { if (l !== undefined) mezcla[r] = l; }
      else { choques.push(r); if (l !== undefined) mezcla[r] = l; }
    }
    let usarSuyos = false;
    if (choques.length) {
      usarSuyos = await P.dialogo({ titulo: "Tú y el equipo cambiaron los mismos archivos", mensaje: `${choques.slice(0, 8).join(", ")}${choques.length > 8 ? "…" : ""}\n\n¿Con cuál versión te quedas en esos archivos? (En los demás se juntan los cambios de los dos.)`, botones: [{ texto: "La mía", valor: false }, { texto: "La del equipo", valor: true }] });
      if (usarSuyos) for (const r of choques) { if (suyo[r] === undefined) delete mezcla[r]; else mezcla[r] = suyo[r]; }
    }
    original = { ...suyo }; base = n.sha; shaRemoto = n.sha;
    P.ponerTodo(mezcla);
    pintarCambios();
    acc.querySelector("[data-nuevo]").hidden = true;
    P.aviso(choques.length ? `⬇ Listo. ${choques.length} archivo(s) tenían cambios de los dos: te quedaste con ${usarSuyos ? "los del equipo" : "los tuyos"}.` : "⬇ Tienes lo último del equipo.", { tipo: "info", ms: 6000 });
  }
  acc.querySelector("[data-traer]").onclick = traer;

  // ---- ramas
  acc.querySelector("[data-rama]").onclick = async (e) => {
    const lista = (d.ramas || []).map((x) => x.nombre);
    const caja = document.createElement("div");
    caja.className = "comp-menu";
    caja.innerHTML = `${lista.map((n) => `<button type="button" data-r="${esc(n)}" class="${n === rama ? "on" : ""}">⑂ ${esc(n)}${n === d.principal ? " <small>principal</small>" : ""}</button>`).join("")}<hr><button type="button" data-nueva>＋ Rama nueva…</button>`;
    e.currentTarget.parentElement.appendChild(caja);
    const cerrar = () => { caja.remove(); document.removeEventListener("pointerdown", fuera, true); };
    const fuera = (ev) => { if (!caja.contains(ev.target)) cerrar(); };
    setTimeout(() => document.addEventListener("pointerdown", fuera, true));
    caja.onclick = (ev) => {
      const b = ev.target.closest("button");
      if (!b) return;
      cerrar();
      let destino = b.dataset.r;
      if (b.dataset.nueva) destino = (prompt("Nombre de la rama nueva (por ejemplo: arreglo-login):", `${(P.user.nombre || "yo").split(" ")[0].toLowerCase()}/cambio`) || "").trim();
      if (!destino || destino === rama) return;
      if (cambios().n && !confirm("Tus cambios sin enviar se quedan guardados como borrador en esta rama. ¿Cambiar de rama?")) return;
      location.href = urlRepo(eid, rid, destino);
    };
  };
  acc.querySelector("[data-hub]").onclick = () => P.abrirHubEquipo({ equipo: eid, repo: rid });

  // ---- ¿el equipo envió algo nuevo? (cada 45 s)
  setInterval(async () => {
    if (document.hidden) return;
    try {
      const r = await P.api(`${BASE}?rama=${encodeURIComponent(rama)}`);
      const sha = (r.ramas || []).find((x) => x.nombre === rama)?.sha;
      if (sha && sha !== shaRemoto && sha !== base) acc.querySelector("[data-nuevo]").hidden = false;
    } catch { /* sin red */ }
  }, 45000);

  // ---- chat del equipo + quién está
  ui.chat.querySelector("[data-chat-tit]").textContent = `💬 ${d.equipo.nombre}`;
  ui.chat.querySelector("textarea").placeholder = `Escribe a ${d.equipo.nombre}…`;
  async function leerChat() {
    try {
      const archivo = P.activo() && !P.activo().startsWith("::") ? P.activo() : "";
      const r = await P.api(`/api/equipos/${eid}/chat?desde=${mensajesDesde}&repo=${encodeURIComponent(d.repo.nombre)}&rama=${encodeURIComponent(rama)}&archivo=${encodeURIComponent(archivo)}`);
      if (r.mensajes.length || !mensajesDesde) ui.mensajes(r.mensajes, { yo: r.yo, reemplazar: !mensajesDesde });
      if (r.mensajes.length) mensajesDesde = r.mensajes[r.mensajes.length - 1].id;
      else if (!mensajesDesde) mensajesDesde = -1;
      ui.gente(r.en_linea.map((p) => ({ ...p, donde: p.repo === d.repo.nombre && p.archivo ? `en ${p.archivo}` : p.repo ? `en ${p.repo}` : "" })));
    } catch { /* sin red */ }
  }
  ui.alEnviar(async (texto, datos) => {
    await P.api(`/api/equipos/${eid}/chat`, { texto, datos: datos ? { ...datos, repo: d.repo.nombre, rama } : undefined });
    await leerChat();
  });
  await leerChat();
  if (mensajesDesde === -1) mensajesDesde = 0.5;   // ya se cargó (vacío): desde aquí solo lo nuevo
  setInterval(() => { if (!document.hidden) leerChat(); }, 4000);

  conectarSalir(ui, P, () => cambios().n > 0, "Tus cambios sin enviar quedan guardados en este navegador (vuelven al abrir el repositorio). ¿Volver a tu proyecto?");
}

const urlRepo = (eid, rid, rama) => `/pages/trabajo.html?equipo=${eid}&repo=${rid}${rama ? `&rama=${encodeURIComponent(rama)}` : ""}`;

function dialogoEnviar(P, { c, b, rama, principal, protegida }) {
  return new Promise((ok) => {
    const d = document.createElement("dialog");
    d.className = "ide-dialogo comp-enviar";
    const filas = [...Object.keys(c).map((r) => [r, "M"]), ...b.map((r) => [r, "D"])].sort();
    const sugerida = `${(P.user.nombre || "yo").split(" ")[0].toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "")}/cambio`;
    d.innerHTML = `<form method="dialog"><h3>⬆ Enviar al equipo</h3>
      <ul class="comp-lista">${filas.slice(0, 40).map(([r, t]) => `<li><em class="${t === "D" ? "del" : "mod"}">${t === "D" ? "Borrado" : "Cambio"}</em><code>${esc(r)}</code></li>`).join("")}${filas.length > 40 ? `<li>… y ${filas.length - 40} más</li>` : ""}</ul>
      <label>¿Qué cambiaste? <input name="mensaje" maxlength="300" required placeholder="Ej: arreglé el botón de iniciar sesión" autocomplete="off"></label>
      <fieldset class="comp-donde"><legend>¿A dónde?</legend>
        <label><input type="radio" name="donde" value="esta" ${protegida ? "disabled" : "checked"}> A la rama <b>${esc(rama)}</b>${protegida ? " <small>(protegida: solo con solicitud de cambio)</small>" : ""}</label>
        <label><input type="radio" name="donde" value="nueva" ${protegida ? "checked" : ""}> A una rama nueva <input name="nueva" value="${esc(sugerida)}" maxlength="120" aria-label="Nombre de la rama nueva"></label></fieldset>
      <div class="ide-dialogo-botones"><button class="ide-boton" value="" formnovalidate>Cancelar</button><button class="ide-boton primario" value="ok">⬆ Enviar</button></div></form>`;
    document.body.appendChild(d);
    d.showModal();
    d.querySelector("[name=mensaje]").focus();
    d.addEventListener("close", () => {
      const f = new FormData(d.querySelector("form"));
      const v = d.returnValue;
      d.remove();
      if (v !== "ok") return ok(null);
      const nueva = String(f.get("nueva") || "").trim();
      ok({ mensaje: String(f.get("mensaje") || "").trim() || "Cambios desde Trabajo", rama: f.get("donde") === "nueva" && nueva ? nueva : rama, principal });
    });
  });
}

function conectarSalir(ui, P, hayPendiente, pregunta = "¿Volver a tu proyecto?") {
  ui.barra.querySelector("[data-salir]").onclick = async () => {
    if (hayPendiente() && !(await P.dialogo({ titulo: "Salir", mensaje: pregunta, botones: [{ texto: "Salir", valor: true }, { texto: "Quedarme", valor: false, cancelar: true }] }))) return;
    location.href = "/pages/trabajo.html";
  };
}

// ============================================================================================ sala en vivo ====
async function modoPareja(modo, P, ui) {
  const codigo = modo.sala;
  const URL_SALA = `/api/pareja/${encodeURIComponent(codigo)}`;
  let sala;
  try { sala = (await P.api(URL_SALA)).sala; }
  catch (e) { ui.titulo("La sala se cerró", e.message, "🚪"); P.aviso(`${e.message} Pídele un enlace nuevo a quien creó la sala.`, { tipo: "error", ms: 9000 }); conectarSalir(ui, P, () => false); return; }
  P.forzarAutoguardado();   // así lo que escribes llega al instante a los demás
  P.nombre(sala.titulo);
  ui.titulo(`🔴 ${sala.titulo}`, "Sesión en vivo · todos escriben a la vez", "👥");
  const acc = ui.acciones(`<button type="button" class="comp-b" data-invitar title="Copiar el enlace para invitar">🔗 <span class="comp-txt">Invitar</span></button>
    <button type="button" class="comp-b pri" data-guardar title="Guardar una copia de estos archivos en tu proyecto">💾 <span class="comp-txt">Guardar en mi proyecto</span></button>`);
  ui.chat.querySelector("[data-chat-tit]").textContent = "💬 Chat de la sala";
  ui.chat.querySelector("textarea").placeholder = "Escribe a la sala…";

  if (!P.monaco) P.aviso("Este navegador usa el editor simple: verás los cambios de los demás, pero sin cursores en vivo.", { tipo: "info", ms: 7000 });
  const { Y, MonacoBinding, awarenessProtocol } = await import("/vendor/yjs/yjs-monaco.js");
  const doc = new Y.Doc();
  const mapa = doc.getMap("archivos");
  const awareness = new awarenessProtocol.Awareness(doc);
  awareness.setLocalStateField("user", { name: (P.user.nombre || "").split(" ")[0], color: sala.color });
  const b64 = (u) => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  // ---- red (long polling: el servidor solo reenvía)
  let desde = 0, chatDesde = 0, awFirma = "", cerrada = false, pendientes = [], envio = null, primera = true;
  const enviar = (datos) => P.api(`${URL_SALA}/enviar`, datos).catch((e) => { if (e.estado === 410) terminar(); return null; });
  doc.on("update", (u, origen) => {
    if (origen === "remoto") return;
    pendientes.push(u);
    if (!envio) envio = setTimeout(async () => {
      const lote = Y.mergeUpdates(pendientes); pendientes = []; envio = null;
      const r = await enviar({ update: b64(lote) });
      if (r?.compactar) P.api(`${URL_SALA}/compactar`, { estado: b64(Y.encodeStateAsUpdate(doc)), hasta: desde }).catch(() => {});
    }, 60);
  });
  let awEnvio = 0;
  awareness.on("update", (_c, origen) => {
    if (origen === "remoto") return;
    clearTimeout(awEnvio);
    awEnvio = setTimeout(() => enviar({ awareness: b64(awarenessProtocol.encodeAwarenessUpdate(awareness, [doc.clientID])) }), 120);
  });
  setInterval(() => { if (!cerrada) enviar({ awareness: b64(awarenessProtocol.encodeAwarenessUpdate(awareness, [doc.clientID])) }); }, 25000);

  // ---- los archivos de la sala ⇄ el proyecto de Trabajo
  const atados = new Map();   // ruta → MonacoBinding
  globalThis.__ccSala = { doc, mapa, atados };   // para diagnosticar desde la consola
  let aplicandoRemoto = false;
  const textoDe = (r) => mapa.get(r)?.toString() ?? "";
  function atar(ruta) {
    if (!P.monaco || !ruta || atados.has(ruta) || !mapa.has(ruta)) return;
    const ed = P.editorDe(ruta);
    const modelo = ed?.editor?.getModel?.();
    if (!modelo) return;
    atados.set(ruta, new MonacoBinding(mapa.get(ruta), modelo, new Set([ed.editor]), awareness));
    awareness.setLocalStateField("archivo", ruta);
  }
  const soltarSobrantes = () => { for (const [r, b] of atados) { const ed = P.editorDe(r); if (!mapa.has(r) || !ed?.editor?.getModel?.() || ed.editor.getModel() !== b.monacoModel) { try { b.destroy(); } catch { /* ya */ } atados.delete(r); } } };
  P.alActivar((ruta) => { soltarSobrantes(); atar(ruta); if (ruta && mapa.has(ruta)) awareness.setLocalStateField("archivo", ruta); });

  // Lo que otra persona cambió → Trabajo (los archivos atados al editor ya los actualiza el binding)
  let relojRefresco = 0;
  mapa.observeDeep((eventos, tx) => {
    if (tx.origin !== "remoto") return;
    const rutas = new Set();
    for (const ev of eventos) {
      if (ev.target === mapa) for (const k of ev.keysChanged) rutas.add(k);
      else { for (const [k, v] of mapa) if (v === ev.target) rutas.add(k); }
    }
    aplicandoRemoto = true;
    let estructura = false;
    for (const r of rutas) {
      if (mapa.has(r)) { const antes = P.archivos()[r]; if (antes === undefined) estructura = true; P.ponerArchivo(r, textoDe(r)); }
      else { estructura = true; P.ponerArchivo(r, null); }
    }
    aplicandoRemoto = false;
    clearTimeout(relojRefresco);
    relojRefresco = setTimeout(() => { aplicandoRemoto = true; P.refrescar(); aplicandoRemoto = false; atar(P.activo()); }, estructura ? 30 : 250);
  });

  // Lo que hiciste en Trabajo sin el editor (terminal, explorador: crear, renombrar, borrar) → la sala
  const reemplazarTexto = (yt, nuevo) => {
    const viejo = yt.toString();
    if (viejo === nuevo) return;
    let i = 0;
    while (i < viejo.length && i < nuevo.length && viejo[i] === nuevo[i]) i++;
    let j = 0;
    while (j < viejo.length - i && j < nuevo.length - i && viejo[viejo.length - 1 - j] === nuevo[nuevo.length - 1 - j]) j++;
    if (viejo.length - i - j) yt.delete(i, viejo.length - i - j);
    if (nuevo.length - i - j) yt.insert(i, nuevo.slice(i, nuevo.length - j));
  };
  P.alCambiar((info) => {
    if (aplicandoRemoto || primera || info.origen === "ui" || info.origen === "remoto") return;
    const actual = P.archivos();
    doc.transact(() => {
      for (const [r, t] of Object.entries(actual)) {
        if (!mapa.has(r)) { const y = new Y.Text(); y.insert(0, t); mapa.set(r, y); }
        else if (!atados.has(r)) reemplazarTexto(mapa.get(r), t);
      }
      for (const r of [...mapa.keys()]) if (!(r in actual)) mapa.delete(r);
    });
    atar(P.activo());
  });

  // ---- personas y cursores
  const estilo = document.createElement("style");
  document.head.appendChild(estilo);
  awareness.on("change", () => {
    let css = "";
    const enArchivo = {};
    awareness.getStates().forEach((st, id) => {
      if (st.archivo && st.user?.name) enArchivo[st.user.name] = st.archivo;
      if (id === doc.clientID) return;
      const c = st.user?.color || "#22d3ee", n = (st.user?.name || "").replace(/["\\]/g, "");
      css += `.yRemoteSelection-${id}{background:${c}44}.yRemoteSelectionHead-${id}{position:absolute;border-left:2px solid ${c};height:100%;box-sizing:border-box}
        .yRemoteSelectionHead-${id}::after{content:"${n}";position:absolute;top:-1.4em;left:-2px;background:${c};color:#fff;font:600 11px system-ui;padding:1px 5px;border-radius:4px 4px 4px 0;white-space:nowrap;z-index:5}`;
    });
    estilo.textContent = css;
    pintarPersonas(sala, enArchivo);
  });
  function pintarPersonas(s, enArchivo = {}) {
    if (!s) return;
    sala = s;
    ui.gente(s.personas.map((p, i) => ({ id: i, nombre: `${p.nombre}${p.dueno ? " 👑" : ""}`, color: p.color, donde: enArchivo[p.nombre] ? `en ${enArchivo[p.nombre]}` : "" })));
    const salir = ui.barra.querySelector("[data-salir] .comp-txt");
    if (salir) salir.textContent = s.soy_dueno ? "Cerrar sala" : "Salir";
  }

  // ---- chat de la sala
  ui.alEnviar(async (texto, datos) => {
    const extra = datos ? ` (📄 ${datos.archivo}:${datos.linea})${datos.codigo ? `\n${datos.codigo}` : ""}` : "";
    await enviar({ mensaje: (texto + extra).slice(0, 1000) });
  });
  const nombres = {};
  const pintarChat = (lista) => ui.mensajes(lista.map((m) => (m.id === 0 ? { sistema: true, texto: m.texto }
    : { texto: m.texto, autor: { id: m.id, nombre: m.nombre, color: nombres[m.nombre] }, fecha: new Date(m.t || Date.now()).toISOString() })), { yo: P.user.id });

  async function escuchar() {
    while (!cerrada) {
      try {
        const r = await P.api(`${URL_SALA}/recibir?desde=${desde}&chat=${chatDesde}&aw=${encodeURIComponent(awFirma)}&esperar=${primera ? 0 : 20}`);
        if (r.cerrada) { terminar(); return; }
        doc.transact(() => {
          if (r.estado) Y.applyUpdate(doc, bytes(r.estado), "remoto");
          for (const u of r.updates || []) Y.applyUpdate(doc, bytes(u), "remoto");
        }, "remoto");
        desde = r.hasta;
        for (const u of Object.values(r.aw || {})) { try { awarenessProtocol.applyAwarenessUpdate(awareness, bytes(u), "remoto"); } catch { /* viejo */ } }
        awFirma = r.aw_firma || "";
        for (const p of r.sala?.personas || []) nombres[p.nombre] = p.color;
        if (r.chat?.length) { pintarChat(r.chat); chatDesde = r.chat_hasta; }
        else if (primera) ui.mensajes([], { yo: P.user.id, reemplazar: true });
        pintarPersonas(r.sala);
        if (primera) {
          primera = false;
          const files = {};
          for (const [k] of mapa) files[k] = textoDe(k);
          aplicandoRemoto = true;
          P.ponerTodo(files, { abrirInicial: true });
          aplicandoRemoto = false;
          setTimeout(() => atar(P.activo()), 60);
        }
      } catch (e) {
        if (e.estado === 410 || e.estado === 404) { terminar(); return; }
        await new Promise((ok) => setTimeout(ok, 2000));
      }
    }
  }
  function terminar() {
    if (cerrada) return;
    cerrada = true;
    ui.titulo(`🚪 ${sala.titulo}`, "La sala se cerró: ya no se comparten cambios. Guarda una copia si la quieres.", "👥");
    P.aviso("🚪 La sala se cerró. Puedes guardar una copia en tu proyecto con 💾.", { tipo: "info", ms: 9000 });
  }

  // ---- invitar, guardar, salir
  acc.querySelector("[data-invitar]").onclick = async () => {
    const url = `${location.origin}/pages/trabajo.html?sala=${encodeURIComponent(codigo)}`;
    try { if (navigator.share && P.MOVIL.matches) await navigator.share({ title: `Programa conmigo: ${sala.titulo}`, url }); else { await navigator.clipboard.writeText(url); P.aviso("🔗 Enlace copiado: envíaselo a tus amigos (necesitan cuenta en CódigoCamp).", { tipo: "info" }); } }
    catch { prompt("Copia este enlace:", url); }
  };
  acc.querySelector("[data-guardar]").onclick = async () => {
    P.guardarArchivos();
    let origen = null;
    try { origen = localStorage.getItem(`cc_pareja_origen_${codigo}`); } catch { /* nada */ }
    const sugerida = origen !== null ? origen : `pareja/${sala.titulo.toLowerCase().replace(/[^a-z0-9áéíóúñ_-]+/gi, "-").replace(/^-|-$/g, "")}`;
    const carpeta = prompt(origen !== null ? "Se guarda en la carpeta original de tu proyecto (puedes cambiarla):" : "¿En qué carpeta de tu proyecto lo guardo?", sugerida);
    if (carpeta === null) return;
    try { const r = await P.api("/api/pareja/guardar-en-trabajo", { carpeta: carpeta.trim(), archivos: P.archivos() }); P.aviso(`💾 ${r.guardados} archivos guardados en tu proyecto${carpeta ? ` (${carpeta})` : ""}.`, { tipo: "info" }); }
    catch (e) { P.aviso(e.message, { tipo: "error" }); }
  };
  ui.barra.querySelector("[data-salir]").onclick = async () => {
    const ok = await P.dialogo({ titulo: sala.soy_dueno ? "¿Cerrar la sala para todos?" : "¿Salir de la sala?", mensaje: sala.soy_dueno ? "Guarda antes con 💾 si quieres conservar los cambios en tu proyecto." : "Puedes volver con el mismo enlace mientras la sala siga abierta.", botones: [{ texto: sala.soy_dueno ? "Cerrar sala" : "Salir", valor: true, peligro: sala.soy_dueno }, { texto: "Quedarme", valor: false, cancelar: true }] });
    if (!ok) return;
    cerrada = true;
    await P.api(`${URL_SALA}/cerrar`, {}).catch(() => {});
    location.href = "/pages/trabajo.html";
  };
  addEventListener("beforeunload", () => { try { awarenessProtocol.removeAwarenessStates(awareness, [doc.clientID], "local"); } catch { /* nada */ } });
  escuchar();
}
