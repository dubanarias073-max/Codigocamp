// Práctica: retos de código con pruebas ocultas, entrevistas con Codi, rutas «quiero ser…» y certificados.
import { iniciar, api, esc, aviso } from "/js/app.js";
import { sonar, vibrar } from "/js/sonidos.js";

await iniciar("practica");
const $ = (id) => document.getElementById(id);
const DIF = { facil: ["🟢", "Fácil"], media: ["🟡", "Media"], dificil: ["🔴", "Difícil"] };
const LENG = { python: "🐍 Python", javascript: "🟨 JavaScript" };
const premiar = (lista) => { if (lista?.length) import("/js/cofres.js").then((m) => m.abrirPremiosNuevos(lista)).catch(() => {}); };
const valor = (v) => esc(JSON.stringify(v));
const llamada = (fn, args) => `${fn}(${args.map((a) => JSON.stringify(a)).join(", ")})`;

// ---------------------------------------------------------------------------------------------- pestañas ----
const PANEL = { retos: "pRetos", proyectos: "pProyectos", entrevistas: "pEntrevistas", rutas: "pRutas", certificados: "pCertificados" };
const cargado = {};
function mostrar(tab) {
  if (!PANEL[tab]) tab = "retos";
  document.querySelectorAll(".pr-tabs a").forEach((a) => { a.classList.toggle("on", a.dataset.tab === tab); a.toggleAttribute("aria-current", a.dataset.tab === tab); });
  for (const [k, id] of Object.entries(PANEL)) $(id).hidden = k !== tab;
  if (!cargado[tab]) { cargado[tab] = true; ({ retos: cargarRetos, proyectos: cargarProyectos, entrevistas: () => import("/js/entrevistas-panel.js").then((m) => m.pintarPanel($("pEntrevistas"))), rutas: cargarRutas, certificados: cargarCertificados })[tab]().catch((e) => { $(PANEL[tab]).innerHTML = `<p class="pr-vacio">${esc(e.message)}</p>`; cargado[tab] = false; }); }
}
addEventListener("hashchange", () => mostrar(location.hash.slice(1)));

// ---------------------------------------------------------------------------------- proyectos guiados ----
async function cargarProyectos() {
  const d = await api("/api/proyectos-guiados/");
  const ICONO_LENG = { html: "🌐 HTML y CSS", javascript: "🟨 JavaScript", python: "🐍 Python", sql: "🗄️ SQL" };
  $("pProyectos").innerHTML = `<header class="pr-cab"><h1 class="titulo-pag">Proyectos guiados</h1><p class="sub">Construye un proyecto real en <b>Trabajo</b>, paso a paso. Codi revisa cada paso y, al terminar, ganas <b>💎 ${d.premio}</b>.</p></header>
    <div class="pg-grid">${d.proyectos.map((p) => {
      const pct = Math.round((p.paso / p.pasos.length) * 100);
      return `<article class="pg-card${p.terminado ? " hecho" : ""}"><div class="pg-ic">${p.icono}</div><div class="pg-cuerpo"><h2>${esc(p.titulo)}</h2>
        <p>${esc(p.descripcion)}</p><div class="pg-meta"><span>${ICONO_LENG[p.lenguaje] || esc(p.lenguaje)}</span><span>${esc(p.nivel)}</span><span>⏱️ ${p.minutos} min</span><span>${p.pasos.length} pasos</span></div>
        ${p.empezado ? `<div class="pg-barra"><i style="width:${pct}%"></i></div><small class="pg-av">${p.terminado ? "✅ Terminado" : `Paso ${p.paso + 1} de ${p.pasos.length}`}</small>` : ""}
        <a class="bj" href="/pages/trabajo.html?guiado=${encodeURIComponent(p.id)}">${p.terminado ? "Ver en Trabajo" : p.empezado ? "Continuar" : "Empezar"}</a></div></article>`;
    }).join("")}</div>`;
}
// el editor flotante lleva el teclado propio y la tecla Tab
function editorDeCodigo(ta) {
  ta.addEventListener("keydown", (e) => {
    const { selectionStart: a, selectionEnd: b, value: v } = ta;
    if (e.key === "Tab") { e.preventDefault(); ta.setRangeText("    ", a, b, "end"); }
    else if (e.key === "Enter") {
      const linea = v.slice(v.lastIndexOf("\n", a - 1) + 1, a);
      let sangria = linea.match(/^\s*/)[0];
      if (/[:{(\[]\s*$/.test(linea)) sangria += "    ";
      e.preventDefault(); ta.setRangeText("\n" + sangria, a, b, "end");
    }
  });
}

// ---------------------------------------------------------------------------------- resultados de pruebas ----
function resultados(r, fn) {
  if (!r.ejemplos?.length && r.salida) return `<div class="pr-res mal"><b>⚠️ Tu código no se pudo probar</b><pre>${esc(r.salida)}</pre></div>`;
  const filas = r.ejemplos.map((e) => `<li class="${e.ok ? "ok" : "no"}">${e.ok ? "✅" : "❌"} <code>${esc(llamada(fn, e.args))}</code> → esperado <code>${valor(e.esperado)}</code>${e.ok ? "" : `, obtuviste <code>${esc(e.obtenido)}</code>`}</li>`).join("");
  const oc = r.ocultas ? `<p class="pr-ocultas ${r.ocultas.pasan === r.ocultas.total ? "ok" : "no"}">🔒 Pruebas ocultas: <b>${r.ocultas.pasan}/${r.ocultas.total}</b>${r.ocultas.primera_falla ? ` · falla la prueba oculta #${r.ocultas.primera_falla} (piensa en casos especiales: vacío, cero, negativos…)` : ""}</p>` : "";
  return `<div class="pr-res ${r.ok ? "bien" : ""}">${r.ok ? `<b>${r.ocultas || r.avanzo ? "🎉 ¡Todo correcto!" : "✅ Pasan los ejemplos. Ahora envíalo para las pruebas ocultas."}</b>` : ""}<ul>${filas}</ul>${oc}${r.salida ? `<details><summary>Lo que imprimió tu programa</summary><pre>${esc(r.salida)}</pre></details>` : ""}</div>`;
}

// ---------------------------------------------------------------------------------------------- katas ----
let KATAS = [];
async function cargarRetos() {
  const d = await api("/api/katas/");
  KATAS = d.katas;
  let num = 0;
  const grupo = (dif) => KATAS.filter((k) => k.dificultad === dif).map((k) => { num++; return `<button type="button" class="pr-kata d-${k.dificultad}${k.resuelta.length ? " hecha" : ""}" data-kata="${esc(k.clave)}" style="animation-delay:${Math.min(num, 20) * 25}ms">
      <span class="pr-kata-n">${String(num).padStart(2, "0")}</span>${k.resuelta.length ? '<span class="pr-kata-ok" title="Resuelto">✓</span>' : ""}<b>${esc(k.titulo)}</b>
      <small>${k.resuelta.length ? `✅ ${k.resuelta.map((l) => LENG[l].split(" ")[0]).join(" · ")}` : `<span class="pr-kata-p">+${k.premio.xp} XP</span><span class="pr-kata-p">💎 ${k.premio.diamantes}</span>`}</small></button>`; }).join("");
  const por = (dif) => { const t = KATAS.filter((k) => k.dificultad === dif); return [t.filter((k) => k.resuelta.length).length, t.length]; };
  $("pRetos").innerHTML = `<header class="pr-cab"><h1 class="titulo-pag">Retos de código</h1><p class="sub">Escribe una función y el servidor la prueba con <b>pruebas ocultas</b>, como en las entrevistas de trabajo. Puedes resolver cada reto en Python y en JavaScript. Llevas <b>${d.resueltas}/${KATAS.length}</b>.</p></header>
    <div class="pr-avance"><div class="pr-avance-barra"><i style="width:${Math.round((100 * d.resueltas) / Math.max(1, KATAS.length))}%"></i></div><span>${d.resueltas} de ${KATAS.length} retos resueltos</span></div>
    ${["facil", "media", "dificil"].map((x) => { const [h, t] = por(x); return `<h2 class="pr-h2 d-${x}"><i class="pr-punto"></i>${DIF[x][1]} <small>${h}/${t}</small></h2><div class="pr-grid">${grupo(x)}</div>`; }).join("")}`;
}
$("pRetos").addEventListener("click", (e) => { const b = e.target.closest("[data-kata]"); if (b) abrirKata(KATAS.find((k) => k.clave === b.dataset.kata)); });

function abrirKata(k) {
  let lenguaje = localStorage.getItem("cc_kata_leng") || "python";
  const guardado = (l) => localStorage.getItem(`cc_kata_${k.clave}_${l}`);
  const capa = $("editorCapa");
  capa.hidden = false;
  document.body.style.overflow = "hidden";
  const plantilla = (l) => guardado(l) || k.plantilla[l] || (l === "python" ? `def ${k.funcion.python}(${k.ejemplos[0].args.map((_a, i) => "abcdef"[i]).join(", ")}):\n    \n` : `function ${k.funcion.javascript}(${k.ejemplos[0].args.map((_a, i) => "abcdef"[i]).join(", ")}) {\n  \n}\n`);
  capa.innerHTML = `<div class="pr-editor"><header><button type="button" class="pr-x" data-cerrar aria-label="Cerrar">✕</button><b>${DIF[k.dificultad][0]} ${esc(k.titulo)}</b>
      <div class="pr-lengs">${Object.entries(LENG).map(([l, t]) => `<button type="button" data-leng="${l}" class="${l === lenguaje ? "on" : ""}">${t}${k.resuelta.includes(l) ? " ✅" : ""}</button>`).join("")}</div></header>
    <div class="pr-cuerpo"><div class="pr-enunciado"><p>${esc(k.enunciado).replace(/`([^`]+)`/g, "<code>$1</code>")}</p>
      <p class="pr-firma">Tu función: <code data-firma></code></p><h4>Ejemplos</h4><ul>${k.ejemplos.map((e) => `<li><code data-ej='${esc(JSON.stringify(e.args))}'></code> → <code>${valor(e.esperado)}</code></li>`).join("")}</ul>
      <p class="pr-sub">🔒 Además hay <b>${k.ocultas}</b> pruebas ocultas.</p>${k.pista ? `<details><summary>💡 Pista</summary><p>${esc(k.pista)}</p></details>` : ""}</div>
      <div class="pr-codigo"><textarea spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Tu código"></textarea>
        <div class="pr-botones"><button type="button" class="bj sec" data-probar>▶ Probar ejemplos</button><button type="button" class="bj" data-enviar>Enviar</button></div><div data-res></div></div></div></div>`;
  const ta = capa.querySelector("textarea");
  editorDeCodigo(ta);
  const pintarLeng = () => {
    const fn = k.funcion[lenguaje];
    capa.querySelector("[data-firma]").textContent = fn;
    capa.querySelectorAll("[data-ej]").forEach((c) => { c.textContent = llamada(fn, JSON.parse(c.dataset.ej)); });
    ta.value = plantilla(lenguaje);
    capa.querySelectorAll("[data-leng]").forEach((b) => b.classList.toggle("on", b.dataset.leng === lenguaje));
    capa.querySelector("[data-res]").innerHTML = "";
  };
  pintarLeng();
  ta.addEventListener("input", () => localStorage.setItem(`cc_kata_${k.clave}_${lenguaje}`, ta.value));
  const cerrar = () => { capa.hidden = true; document.body.style.overflow = ""; cargarRetos(); };
  capa.onclick = async (e) => {
    if (e.target.closest("[data-cerrar]")) return cerrar();
    const l = e.target.closest("[data-leng]");
    if (l) { lenguaje = l.dataset.leng; localStorage.setItem("cc_kata_leng", lenguaje); return pintarLeng(); }
    const b = e.target.closest("[data-probar], [data-enviar]");
    if (!b) return;
    const enviar = b.hasAttribute("data-enviar");
    capa.querySelectorAll(".pr-botones button").forEach((x) => { x.disabled = true; });
    capa.querySelector("[data-res]").innerHTML = `<p class="pr-sub">⏳ ${enviar ? "Probando con todas las pruebas…" : "Probando los ejemplos…"}</p>`;
    try {
      const r = await api(`/api/katas/${k.clave}/${enviar ? "enviar" : "probar"}`, { lenguaje, codigo: ta.value });
      capa.querySelector("[data-res]").innerHTML = resultados(r, k.funcion[lenguaje]);
      if (enviar && r.ok) { sonar("leccion"); vibrar([30, 50, 30]); if (!k.resuelta.includes(lenguaje)) k.resuelta.push(lenguaje); premiar(r.desafios_completados); }
      else sonar(r.ok ? "correcto" : "incorrecto");
    } catch (x) { capa.querySelector("[data-res]").innerHTML = `<p class="pr-res mal">${esc(x.message)}</p>`; }
    capa.querySelectorAll(".pr-botones button").forEach((x) => { x.disabled = false; });
  };
}

// ------------------------------------------------------------------------------------------------ rutas ----
async function cargarRutas() {
  const d = await api("/api/rutas-carrera/");
  $("pRutas").innerHTML = `<header class="pr-cab"><h1 class="titulo-pag">¿Qué quieres ser?</h1><p class="sub">Elige una meta y te decimos en qué orden aprender. Tu curso actual cambia al siguiente que te falte.</p></header>
    <div class="pr-rutas">${d.rutas.map((r) => `<article class="pr-ruta${r.elegida ? " elegida" : ""}"><header><span class="pr-emoji">${r.emoji}</span><div><h3>${esc(r.titulo)}</h3><small>${esc(r.descripcion)}</small></div><b class="pr-pct">${r.pct}%</b></header>
      <ol class="pr-camino">${r.pasos.map((s, i) => `<li class="${s.pct >= 100 ? "ok" : i === r.actual ? "ya" : ""}" style="--c:${esc(s.color || "#58cc02")}"><span>${s.pct >= 100 ? "✓" : i + 1}</span><b>${esc(s.nombre)}</b><small>${s.pct}%</small></li>`).join("")}</ol>
      <button type="button" class="bj ${r.elegida ? "sec" : ""}" data-ruta="${r.elegida ? "" : esc(r.clave)}">${r.elegida ? "✅ Es tu ruta · dejar de seguirla" : "Elegir esta ruta"}</button></article>`).join("")}</div>`;
}
$("pRutas").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-ruta]");
  if (!b) return;
  try {
    const r = await api("/api/rutas-carrera/elegir", { ruta: b.dataset.ruta });
    aviso(b.dataset.ruta ? `🧭 ¡Ruta elegida!${r.curso ? " Tu curso ahora es el siguiente de la ruta." : ""}` : "Dejaste de seguir la ruta.");
    cargarRutas();
  } catch (x) { aviso(x.message, true); }
});

// ----------------------------------------------------------------------------------------- certificados ----
async function cargarCertificados() {
  const d = await api("/api/certificados/");
  const fecha = (iso) => new Date(iso).toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" });
  $("pCertificados").innerHTML = `<header class="pr-cab"><h1 class="titulo-pag">Certificados</h1><p class="sub">Al completar todas las lecciones de una etapa (o de un curso entero) puedes pedir tu certificado en PDF, con un código para que cualquiera compruebe que es real.</p></header>
    ${d.disponibles.length ? `<h2 class="pr-h2">Listos para pedir</h2><div class="pr-certs">${d.disponibles.map((c) => `<article class="pr-cert nuevo"><b>${esc(c.titulo)}</b><small>${esc(c.curso)}</small><button type="button" class="bj" data-pedir='${esc(JSON.stringify({ curso_id: c.curso_id, etapa_id: c.etapa_id }))}'>Obtener certificado</button></article>`).join("")}</div>` : ""}
    <h2 class="pr-h2">Tus certificados</h2>${d.certificados.length ? `<div class="pr-certs">${d.certificados.map((c) => `<article class="pr-cert" style="--c:${esc(c.color)}"><span class="pr-sello">${c.tipo === "curso" ? "🏆" : "📜"}</span><b>${esc(c.titulo)}</b><small>${esc(c.curso)} · ${fecha(c.emitido)} · código ${esc(c.codigo)}</small>
      <div class="pr-botones"><a class="bj" href="${c.pdf}" target="_blank" rel="noopener">Ver PDF</a><a class="bj sec" href="${c.pdf}?descargar=1">⬇ Descargar</a><button type="button" class="bj sec" data-compartir="${esc(location.origin + c.verificar)}">Compartir</button></div></article>`).join("")}</div>`
      : '<p class="pr-vacio">Aún no tienes certificados. Completa una etapa entera de un curso para ganar el primero. 💪</p>'}`;
}
$("pCertificados").addEventListener("click", async (e) => {
  const p = e.target.closest("[data-pedir]"), c = e.target.closest("[data-compartir]");
  if (p) {
    try { const r = await api("/api/certificados/", JSON.parse(p.dataset.pedir)); sonar("leccion"); aviso("📜 ¡Certificado listo!"); premiar(r.desafios_completados); cargarCertificados(); window.open(r.certificado.pdf, "_blank"); }
    catch (x) { aviso(x.message, true); }
  }
  if (c) {
    const url = c.dataset.compartir;
    try { if (navigator.share) await navigator.share({ title: "Mi certificado de CódigoCamp", url }); else { await navigator.clipboard.writeText(url); aviso("🔗 Enlace copiado: cualquiera puede comprobar tu certificado."); } } catch { /* cancelado */ }
  }
});

mostrar(location.hash.slice(1) || "retos");
