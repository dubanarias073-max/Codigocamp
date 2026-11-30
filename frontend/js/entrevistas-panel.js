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

    <div class="en-empezar">
      <label class="en-voz"><input type="checkbox" data-voz ${localStorage.getItem("cc_entrevista_voz") === "1" ? "checked" : ""}> 🔊 Que Codi lea las preguntas en voz alta</label>
      <button type="button" class="bj en-go" data-empezar ${sinCupo ? "disabled" : ""}>${sinCupo ? "⏳ Ya usaste tu entrevista de esta semana" : "🎤 Comenzar entrevista"}</button>
      <p class="en-sub">Consejo: busca un lugar tranquilo y responde como si fuera de verdad. Puedes escribir o dictar con el micrófono.</p>
    </div>

    <section class="en-sec"><h2>📋 Tus entrevistas</h2>
      ${d.historial.length ? `<div class="en-hist">${d.historial.map((h) => `<div class="en-h-fila"><a class="en-h" href="/pages/entrevista.html?id=${h.id}">
        <span class="en-h-nota" style="--c:${color(h.puntaje)}">${h.puntaje ?? (h.estado === "en_curso" ? "▶" : "—")}</span>
        <span class="en-h-txt"><b>${h.emoji} ${esc(h.rol_nombre)}</b><small>${esc(h.nivel)} · ${esc(h.tipo)} · ${fecha(h.fecha)}</small>
        <small>${h.estado === "terminada" ? esc(h.veredicto || "") : h.estado === "en_curso" ? "En curso: toca para continuar" : "Sin terminar"}</small></span><span aria-hidden="true">›</span></a>
        <button type="button" class="en-h-borrar" data-borrar="${h.id}" aria-label="Borrar la entrevista de ${esc(h.rol_nombre)} del ${fecha(h.fecha)}" title="Borrar">🗑</button></div>`).join("")}</div>
        <button type="button" class="en-borrar-todas" data-borrar-todas>🗑 Borrar todas mis entrevistas</button>`
        : '<p class="en-vacio">Aún no has hecho entrevistas. ¡La primera es la más difícil! 💪</p>'}
      ${d.promedio != null ? `<p class="en-sub">Tu promedio: <b>${d.promedio}</b> / 100</p>` : ""}
    </section>`;
  };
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
    else if (b.dataset.tec) { const t = b.dataset.tec; sel.tecnologias.has(t) ? sel.tecnologias.delete(t) : sel.tecnologias.add(t); b.classList.toggle("on"); }
    else if (b.dataset.empezar !== undefined) {
      const vacante = raiz.querySelector("[data-vacante]")?.value || "";
      const voz = raiz.querySelector("[data-voz]").checked;
      localStorage.setItem("cc_entrevista_voz", voz ? "1" : "0");
      const empresa = raiz.querySelector("[data-empresa]")?.value.trim() || "";
      const datos = { rol: sel.rol, nivel: sel.nivel, tipo: sel.tipo, duracion: sel.duracion, tecnologias: [...sel.tecnologias], vacante, empresa, codigo: llevaCodigo() };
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
