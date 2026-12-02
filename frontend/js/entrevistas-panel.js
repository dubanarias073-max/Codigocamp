// 🎤 Práctica → Entrevistas: elegir cargo, nivel, tipo y duración (y, si quieres, la vacante) y ver el historial.
// La entrevista en sí ocurre en /pages/entrevista.html?id=…
import { api, esc } from "/js/app.js";
import { codiSVG } from "/js/codi.js";

const TECNOS = {
  backend: ["Python", "Django", "Flask", "Node.js", "Java", "Spring", "C#", ".NET", "PHP", "Laravel", "SQL", "PostgreSQL", "MySQL", "MongoDB"],
  frontend: ["HTML", "CSS", "JavaScript", "TypeScript", "React", "Angular", "Vue", "Tailwind"],
  fullstack: ["JavaScript", "TypeScript", "React", "Node.js", "Python", "Django", "SQL", "MongoDB"],
  movil: ["Kotlin", "Android", "Swift", "Flutter", "React Native", "Firebase"],
  datos: ["SQL", "Python", "pandas", "Excel", "Power BI", "Tableau"],
  qa: ["Pruebas manuales", "Selenium", "Playwright", "Cypress", "Postman", "Jira"],
  soporte: ["Windows", "Office 365", "Active Directory", "Redes", "Mesa de ayuda", "ITIL"],
  redes: ["Cisco", "TCP/IP", "Linux", "Windows Server", "Firewall", "VPN"],
  devops: ["Linux", "Docker", "Kubernetes", "AWS", "Azure", "CI/CD", "Terraform"],
  practicante: ["Python", "JavaScript", "Java", "HTML", "SQL", "Git"],
};
const CON_CODIGO = new Set(["backend", "frontend", "fullstack", "movil", "datos", "qa", "devops", "practicante"]);
const FASES = {
  completa: ["👋 Rompehielo", "🙋 Sobre ti", "🏆 Tu mejor proyecto", "🤝 Comportamiento", "⚙️ Técnica", "🧯 Caso real", "⌨️ Prueba técnica", "🤔 ¿Por qué tú?", "💰 Salario y disponibilidad", "❓ Tus preguntas"],
  tecnica: ["👋 Rompehielo", "🙋 Sobre ti", "🏆 Tu mejor proyecto", "⚙️ Preguntas técnicas", "🧯 Casos reales", "⌨️ Escribir código", "🐞 Corregir código", "❓ Tus preguntas"],
  rrhh: ["👋 Rompehielo", "🙋 Sobre ti", "🏆 Tu mejor proyecto", "🤝 Comportamiento", "🤔 ¿Por qué tú?", "🧯 Caso real", "💰 Salario y disponibilidad", "❓ Tus preguntas"],
  codigo: ["👋 Rompehielo", "🙋 Sobre ti", "⌨️ Reto de código", "⚙️ Técnica", "🐞 Corregir código", "⌨️ Segundo reto", "❓ Tus preguntas"],
};
const fecha = (iso) => new Date(iso).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });
const color = (p) => (p == null ? "var(--sub)" : p >= 80 ? "#22c55e" : p >= 60 ? "#eab308" : p >= 40 ? "#f97316" : "#ef4444");

export async function pintarPanel(raiz) {
  const d = await api("/api/entrevistas/opciones");
  let ultimo = {};
  try { ultimo = JSON.parse(localStorage.getItem("cc_entrevista_ultima") || "{}"); } catch { /* nada */ }
  const sel = { rol: ultimo.rol || "practicante", nivel: ultimo.nivel ?? 1, tipo: ultimo.tipo || "completa", duracion: ultimo.duracion || "normal", tecnologias: new Set(ultimo.tecnologias || []), codigo: ultimo.codigo ?? null };
  // ¿lleva reto de código? (completa: si lo pides; técnica y código: sí; recursos humanos: no)
  const llevaCodigo = () => CON_CODIGO.has(sel.rol) && (sel.tipo === "codigo" || (sel.tipo === "rrhh" ? false : sel.codigo ?? true));
  const sinCupo = !d.cupo.premium && d.cupo.restantes <= 0;
  // 📄 La hoja de vida vive en su propio elemento (no se vuelve a pintar al cambiar opciones)
  const hvCaja = document.createElement("div");
  let tieneCv = false, usarCv = ultimo.usar_cv ?? true;
  import("/js/hoja-vida.js").then((m) => m.montarHojaVida(hvCaja, sel.rol, (t) => { tieneCv = t; const c = raiz.querySelector("[data-usar-cv-fila]"); if (c) c.hidden = !t; })).catch(() => {});

  const pintar = () => {
    // lo que la persona ya escribió no se pierde al cambiar de opción
    const emp = raiz.querySelector("[data-empresa]"), vac = raiz.querySelector("[data-vacante]"), ext = raiz.querySelector(".en-extra");
    if (emp) ultimo.empresa = emp.value;
    if (vac) ultimo.vacante = vac.value;
    const extraAbierto = ext?.open;
    raiz.innerHTML = `
    <header class="en-hero">
      <div class="en-hero-txt"><p class="en-eti">🎤 Entrevistas con Codi</p>
        <h1>Prepárate para tu entrevista de trabajo</h1>
        <p>Una entrevista de trabajo <b>completa</b>, como las de verdad, para cargos de programación, ingeniería de sistemas y afines. Codi te presenta la empresa y te pregunta sobre ti, tu experiencia, cómo trabajas en equipo, temas técnicos, casos reales y tu aspiración salarial. Si te quedas corto, te repregunta, y si quieres agrega una prueba de código. Al final recibes tu <b>nota, el veredicto, cómo te comunicaste y la respuesta modelo</b> de cada pregunta.</p>
        <div class="en-chips">${d.cupo.premium ? '<span class="en-chip oro">👑 Sin límite</span>' : `<span class="en-chip">${d.cupo.restantes ? "🎟️ 1 entrevista gratis esta semana" : `⏳ Próxima gratis: ${fecha(d.cupo.proxima)}`}</span><a class="en-chip oro" href="/pages/premium.html">👑 Ilimitadas con Premium</a>`}
          ${d.ia ? '<span class="en-chip">✨ Se adapta a tu vacante</span>' : ""}${d.mejor != null ? `<span class="en-chip">🏆 Tu mejor nota: ${d.mejor}</span>` : ""}</div></div>
      <div class="en-hero-codi" aria-hidden="true">${codiSVG("guino", { tam: 124, accesorio: "codi_traje" })}</div>
    </header>

    <section class="en-sec"><h2>1. ¿Para qué cargo te presentas?</h2>
      <div class="en-roles">${d.roles.map((r) => `<button type="button" class="en-rol${sel.rol === r.clave ? " on" : ""}" data-rol="${r.clave}" aria-pressed="${sel.rol === r.clave}"><span class="en-rol-ic">${r.emoji}</span><b>${esc(r.nombre)}</b><small>${esc(r.texto)}</small></button>`).join("")}</div></section>

    <section class="en-sec en-dos">
      <div><h2>2. Tu nivel</h2><div class="en-seg">${d.niveles.map((n) => `<button type="button" data-nivel="${n.clave}" class="${sel.nivel === n.clave ? "on" : ""}" title="${esc(n.texto)}"><b>${esc(n.nombre)}</b><small>${esc(n.texto)}</small></button>`).join("")}</div></div>
      <div><h2>3. Duración</h2><div class="en-seg">${d.duraciones.map((x) => `<button type="button" data-dur="${x.clave}" class="${sel.duracion === x.clave ? "on" : ""}"><b>${x.nombre}</b><small>unas ${x.preguntas} preguntas</small></button>`).join("")}</div></div>
    </section>

    <section class="en-sec"><h2>4. Tipo de entrevista</h2>
      <div class="en-tipos">${d.tipos.filter((t) => t.clave !== "codigo" || CON_CODIGO.has(sel.rol)).map((t) => `<button type="button" class="en-tipo${sel.tipo === t.clave ? " on" : ""}" data-tipo="${t.clave}"><span>${t.emoji}</span><b>${esc(t.nombre)}</b><small>${esc(t.texto)}</small></button>`).join("")}</div>
      ${CON_CODIGO.has(sel.rol) && (sel.tipo === "completa" || sel.tipo === "tecnica") ? `<label class="en-codigo"><input type="checkbox" data-codigo ${llevaCodigo() ? "checked" : ""}><span class="en-sw"></span> ⌨️ Incluir prueba técnica <small>(escribir o corregir código en vivo, como en las empresas de software)</small></label>` : ""}
      <div class="en-fases" aria-label="Así será tu entrevista"><b>Así será tu entrevista:</b> ${(FASES[sel.tipo] || []).filter((f) => llevaCodigo() || !(f.includes("⌨️") || f.includes("🐞"))).filter((f) => !(sel.duracion === "corta" && (f.includes("¿Por qué tú?") || f.includes("Segundo")))).map((f) => `<span>${f}</span>`).join('<i aria-hidden="true">›</i>')}</div></section>

    <details class="en-sec en-extra" ${sel.tecnologias.size || extraAbierto ? "open" : ""}><summary><h2>5. Hazla más real <small>(opcional)</small></h2></summary>
      <p class="en-sub">Elige las tecnologías de la vacante${d.ia ? " o pega la oferta de trabajo: Codi adapta las preguntas técnicas a ella" : ""}.</p>
      <div class="en-tecnos">${(TECNOS[sel.rol] || []).map((t) => `<button type="button" class="en-tec${sel.tecnologias.has(t) ? " on" : ""}" data-tec="${esc(t)}">${esc(t)}</button>`).join("")}</div>
      <label class="en-vacante">Empresa a la que te presentas <input type="text" maxlength="80" placeholder="Ej: Bancolombia, Rappi… (si la dejas vacía: CódigoCamp Labs, la empresa de práctica)" data-empresa value="${esc(ultimo.empresa || "")}"></label>
      ${d.ia ? `<label class="en-vacante">Oferta de trabajo<textarea rows="4" maxlength="4000" placeholder="Pega aquí la descripción de la vacante: requisitos, funciones, tecnologías…" data-vacante>${esc(ultimo.vacante || "")}</textarea></label>` : ""}
    </details>

    <div data-hv-sitio></div>
    <div class="en-empezar">
      <label class="en-voz" data-usar-cv-fila ${tieneCv ? "" : "hidden"}><input type="checkbox" data-usar-cv ${usarCv ? "checked" : ""}> 📄 Que Codi me pregunte sobre mi hoja de vida</label>
      <label class="en-voz"><input type="checkbox" data-voz ${localStorage.getItem("cc_entrevista_voz") === "1" ? "checked" : ""}> 🔊 Que Codi lea las preguntas en voz alta</label>
      <button type="button" class="bj en-go" data-empezar ${sinCupo ? "disabled" : ""}>${sinCupo ? "⏳ Ya usaste tu entrevista de esta semana" : "🎤 Comenzar entrevista"}</button>
      <p class="en-sub">Consejo: busca un lugar tranquilo y responde como si fuera de verdad. Puedes escribir o dictar con el micrófono.</p>
    </div>

    ${progreso()}

    <section class="en-sec"><h2>📋 Tus entrevistas</h2>
      ${d.historial.length ? `<div class="en-hist">${d.historial.map((h) => `<div class="en-h-fila"><a class="en-h" href="/pages/entrevista.html?id=${h.id}">
        <span class="en-h-nota" style="--c:${color(h.puntaje)}">${h.puntaje ?? (h.estado === "en_curso" ? "▶" : "—")}</span>
        <span class="en-h-txt"><b>${h.emoji} ${esc(h.rol_nombre)}</b><small>${esc(h.nivel)} · ${esc(h.tipo)} · ${fecha(h.fecha)}</small>
        <small>${h.estado === "terminada" ? esc(h.veredicto || "") : h.estado === "en_curso" ? "En curso: toca para continuar" : "Sin terminar"}</small></span><span aria-hidden="true">›</span></a>
        ${h.config ? `<button type="button" class="en-h-borrar en-h-repetir" data-repetir="${h.id}" aria-label="Repetir con la misma configuración" title="Repetir con la misma configuración">🔁</button>` : ""}
        <button type="button" class="en-h-borrar" data-borrar="${h.id}" aria-label="Borrar la entrevista de ${esc(h.rol_nombre)} del ${fecha(h.fecha)}" title="Borrar">🗑</button></div>`).join("")}</div>
        <button type="button" class="en-borrar-todas" data-borrar-todas>🗑 Borrar todas mis entrevistas</button>`
        : '<p class="en-vacio">Aún no has hecho entrevistas. ¡La primera es la más difícil! 💪</p>'}
    </section>`;
    raiz.querySelector("[data-hv-sitio]")?.replaceWith(hvCaja);
  };

  // 📈 Cómo vas: notas, línea de evolución (con la meta de 80 para «pasarías») y competencias
  function progreso() {
    const p = d.progreso;
    if (!p || !p.terminadas) return "";
    const notas = p.notas || [];
    const W = 320, H = 96, x0 = 8, x1 = W - 8, y = (v) => 8 + (100 - v) * (H - 16) / 100;
    const xs = (i) => (notas.length < 2 ? (x0 + x1) / 2 : x0 + (i * (x1 - x0)) / (notas.length - 1));
    const linea = notas.map((n, i) => `${i ? "L" : "M"}${xs(i).toFixed(1)} ${y(n.puntaje).toFixed(1)}`).join(" ");
    const area = notas.length > 1 ? `${linea} L${xs(notas.length - 1).toFixed(1)} ${H} L${xs(0).toFixed(1)} ${H}Z` : "";
    const graf = `<svg class="en-graf" viewBox="0 0 ${W} ${H}" role="img" aria-label="Tus notas de entrevista, de la más vieja a la más nueva: ${notas.map((n) => n.puntaje).join(", ")}">
      <defs><linearGradient id="enArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6366f1" stop-opacity=".35"/><stop offset="1" stop-color="#6366f1" stop-opacity="0"/></linearGradient></defs>
      <line x1="0" x2="${W}" y1="${y(80)}" y2="${y(80)}" class="en-graf-meta"/>
      ${area ? `<path d="${area}" fill="url(#enArea)"/>` : ""}${notas.length > 1 ? `<path d="${linea}" class="en-graf-linea"/>` : ""}
      ${notas.map((n, i) => `<circle cx="${xs(i).toFixed(1)}" cy="${y(n.puntaje).toFixed(1)}" r="4.5" fill="${color(n.puntaje)}"><title>${n.puntaje} · ${esc(n.rol)} · ${fecha(n.fecha)}</title></circle>`).join("")}
    </svg>`;
    const t = p.tendencia;
    const tend = t == null ? "" : t > 2 ? `<span class="en-tend sube">↑ ${t} puntos vs. antes</span>` : t < -2 ? `<span class="en-tend baja">↓ ${Math.abs(t)} puntos vs. antes</span>` : '<span class="en-tend">→ Estable</span>';
    const flojo = p.competencias.length > 1 ? p.competencias[p.competencias.length - 1] : null;
    return `<section class="en-sec en-prog"><h2>📈 Cómo vas</h2>
      <div class="en-stats">
        <div><b>${p.terminadas}</b><small>entrevista${p.terminadas === 1 ? "" : "s"}</small></div>
        <div><b style="color:${color(d.promedio)}">${d.promedio ?? "—"}</b><small>promedio</small></div>
        <div><b style="color:${color(d.mejor)}">${d.mejor ?? "—"}</b><small>mejor nota</small></div>
        <div><b>${p.aprobadas}</b><small>con 80 o más</small></div>
      </div>
      <div class="en-prog-dos">
        <div class="en-caja"><div class="en-caja-cab"><b>Tus notas</b>${tend}</div>${graf}<p class="en-nota-meta"><i></i> 80: pasarías a la siguiente etapa</p></div>
        ${p.competencias.length ? `<div class="en-caja"><div class="en-caja-cab"><b>Competencias</b><small>promedio</small></div>
          <div class="en-comps">${p.competencias.map((c) => `<div class="en-comp"><span>${esc(c.nombre)}</span><i><em style="width:${c.nota}%;background:${color(c.nota)}"></em></i><b>${c.nota}</b></div>`).join("")}</div>
          ${flojo && flojo.nota < 80 ? `<p class="en-sub en-refuerza">💡 Para subir tu nota, refuerza <b>${esc(flojo.nombre.toLowerCase())}</b>.</p>` : ""}</div>` : ""}
      </div></section>`;
  }
  pintar();

  raiz.onchange = (e) => {
    if (e.target.matches("[data-codigo]")) { sel.codigo = e.target.checked; pintar(); }
  };
  if (raiz._alBorrar) raiz.removeEventListener("click", raiz._alBorrar, true);
  raiz._alBorrar = async (ev) => {
    const b = ev.target.closest("[data-borrar], [data-borrar-todas]");
    if (!b) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    const todas = b.hasAttribute("data-borrar-todas");
    if (!confirm(todas ? "¿Borrar TODAS tus entrevistas y sus informes? No se puede deshacer." : "¿Borrar esta entrevista y su informe? No se puede deshacer.")) return;
    b.disabled = true;
    try {
      await api(todas ? "/api/entrevistas/" : `/api/entrevistas/${b.dataset.borrar}`, undefined, "DELETE");
      d.historial = todas ? [] : d.historial.filter((h) => String(h.id) !== b.dataset.borrar);
      const notas = d.historial.map((h) => h.puntaje).filter((x) => x != null);
      d.promedio = notas.length ? Math.round(notas.reduce((a, x) => a + x, 0) / notas.length) : null;
      pintar();
    } catch (x) { alert(x.message); b.disabled = false; }
  };
  raiz.addEventListener("click", raiz._alBorrar, true);
  raiz.onclick = async (e) => {
    const b = e.target.closest("button");
    if (!b || !raiz.contains(b)) return;
    if (b.dataset.rol) { sel.rol = b.dataset.rol; sel.tecnologias.clear(); if (sel.tipo === "codigo" && !CON_CODIGO.has(sel.rol)) sel.tipo = "completa"; pintar(); }
    else if (b.dataset.nivel) { sel.nivel = Number(b.dataset.nivel); pintar(); }
    else if (b.dataset.dur) { sel.duracion = b.dataset.dur; pintar(); }
    else if (b.dataset.tipo) { sel.tipo = b.dataset.tipo; pintar(); }
    else if (b.dataset.repetir) {
      const c = d.historial.find((h) => String(h.id) === b.dataset.repetir)?.config;
      if (!c) return;
      Object.assign(sel, { rol: c.rol, nivel: c.nivel, tipo: c.tipo, duracion: c.duracion, tecnologias: new Set(c.tecnologias || []), codigo: c.codigo });
      ultimo.empresa = c.empresa || "";
      const emp = raiz.querySelector("[data-empresa]");
      if (emp) emp.value = ultimo.empresa;   // pintar() lee lo escrito en el campo
      pintar();
      const go = raiz.querySelector("[data-empezar]");
      go?.scrollIntoView({ behavior: "smooth", block: "center" });
      go?.classList.add("en-go-listo");
      setTimeout(() => go?.focus({ preventScroll: true }), 400);
    }
    else if (b.dataset.tec) { const t = b.dataset.tec; sel.tecnologias.has(t) ? sel.tecnologias.delete(t) : sel.tecnologias.add(t); b.classList.toggle("on"); }
    else if (b.dataset.empezar !== undefined) {
      const vacante = raiz.querySelector("[data-vacante]")?.value || "";
      const voz = raiz.querySelector("[data-voz]").checked;
      localStorage.setItem("cc_entrevista_voz", voz ? "1" : "0");
      const empresa = raiz.querySelector("[data-empresa]")?.value.trim() || "";
      usarCv = Boolean(raiz.querySelector("[data-usar-cv]")?.checked);
      const datos = { rol: sel.rol, nivel: sel.nivel, tipo: sel.tipo, duracion: sel.duracion, tecnologias: [...sel.tecnologias], vacante, empresa, codigo: llevaCodigo(), usar_cv: tieneCv && usarCv };
      localStorage.setItem("cc_entrevista_ultima", JSON.stringify(datos));
      b.disabled = true;
      b.textContent = vacante || sel.tecnologias.size ? "✨ Codi está preparando tus preguntas…" : "Preparando la sala…";
      try {
        const r = await api("/api/entrevistas/", datos);
        sessionStorage.setItem(`cc_entrevista_saludo_${r.entrevista.id}`, r.entrevista.transicion || "");
        location.href = `/pages/entrevista.html?id=${r.entrevista.id}`;
      } catch (x) { alert(x.message); b.disabled = false; pintar(); }
    }
  };
}
