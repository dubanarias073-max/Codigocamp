// Duelos 1 contra 1 y retos entre amigos (sección «Ligas»).
import { mascotaPrincipal } from "/js/mascotas.js";
import { iniciar, api, esc, aviso, fotoDe } from "/js/app.js";
import { codiSVG } from "/js/codi.js";
import { sonar, vibrar } from "/js/sonidos.js";

await iniciar("duelos");
import("/js/pestanas-ligas.js").then((m) => m.pestanasLigas("duelos"));
const $ = (id) => document.getElementById(id);
const pedido = Number(new URLSearchParams(location.search).get("d")) || null;
const restante = (iso) => { const s = Math.max(0, (new Date(iso) - Date.now()) / 1000); const h = Math.floor(s / 3600); return h >= 1 ? `${h} h` : `${Math.ceil(s / 60)} min`; };
const seg = (ms) => (ms == null ? "" : `${(ms / 1000).toFixed(1)} s`);

// --------------------------------------------------------------------------------------------- amigos ----
const [{ amigos }, { cursos = [] } = {}] = await Promise.all([api("/api/amigos/lista-simple"), api("/api/cursos/").catch(() => ({ cursos: [] }))]);
const opcionesAmigos = amigos.map((a) => `<option value="${a.id}">${esc(a.nombre)}${a.alias ? ` (@${esc(a.alias)})` : ""}</option>`).join("");
$("duAmigos").innerHTML = amigos.map((a) => `<label class="so-chip"><input type="checkbox" name="amigos" value="${a.id}">${fotoDe({ nombre: a.nombre, foto: a.foto }, { tam: 24, marco: null })}<span>${esc(a.nombre.split(" ")[0])}</span></label>`).join("");
$("reAmigo").insertAdjacentHTML("beforeend", opcionesAmigos);
$("duCurso").insertAdjacentHTML("beforeend", (Array.isArray(cursos) ? cursos : []).filter((c) => c.tiene_retos).map((c) => `<option value="${esc(c.slug)}">${esc(c.nombre)}</option>`).join(""));
if (!amigos.length) {
  for (const f of [$("formDuelo"), $("formReto")]) f.innerHTML = `<p class="so-vacio">Primero agrega amigos en <a href="/pages/chats.html">💬 Chats de amigos</a> para retarlos.</p>`;
}

// --------------------------------------------------------------------------------------------- duelos ----
const MEDALLA = { 1: "🥇", 2: "🥈", 3: "🥉" };
const nombre1 = (x) => esc((x.nombre || "").split(" ")[0]);

function tablaJugadores(d) {
  return `<ol class="so-tabla">${d.jugadores.map((x) => `<li class="${x.yo ? "yo" : ""}"><span>${x.puesto ? MEDALLA[x.puesto] || `#${x.puesto}` : x.estado === "terminado" ? "✅" : x.estado === "jugando" ? "⚡" : "⏳"}</span>
    ${fotoDe({ nombre: x.nombre, foto: x.foto }, { tam: 24, marco: null })}<b>${nombre1(x)}${x.yo ? " (tú)" : ""}${x.organiza ? " 👑" : ""}</b>
    <small>${x.aciertos != null ? `${x.aciertos}/${d.preguntas}${x.ms ? ` · ${seg(x.ms)}` : ""}` : x.estado === "jugando" ? `jugando ${x.avance}/${d.preguntas}` : x.estado === "terminado" ? "ya jugó" : "sin jugar"}</small></li>`).join("")}</ol>`;
}

function tarjetaDuelo(d) {
  const grupo = d.cuantos > 2;
  const titulo = grupo ? `Duelo de ${d.cuantos} · organiza ${nombre1(d.organiza)}` : d.rival.nombre;
  let estado = "", botones = "";
  if (d.estado === "terminado") {
    const t = d.resultado === "gane" ? "🏆 ¡Ganaste!" : d.resultado === "empate" ? "🤝 Empate en el primer puesto" : d.mi_puesto ? `Quedaste #${d.mi_puesto}` : "Terminó";
    estado = `<b class="so-res ${d.resultado || ""}">${t}</b>`;
  } else if (d.estado === "vencido") {
    estado = "<small>Nadie lo jugó a tiempo.</small>";
  } else if (d.mi_estado === "terminado") {
    estado = `<small>Hiciste ${d.mis_aciertos}/${d.preguntas}. Esperando a los demás · vence en ${restante(d.vence_en)}</small>`;
  } else {
    estado = `<small>${d.soy === "rival" ? "¡Te retaron!" : "Duelo organizado."} Vence en ${restante(d.vence_en)}.</small>`;
    botones = `<button class="bj" type="button" data-jugar="${d.id}">${d.mi_estado === "jugando" ? "Seguir" : "▶ Jugar"}</button>${d.soy === "rival" && d.mi_estado === "sin_jugar" ? `<button class="bj sec" type="button" data-rechazar="${d.id}">Rechazar</button>` : ""}`;
  }
  const dif = { facil: "🟢", media: "🟡", dificil: "🔴", progresiva: "📈" }[d.dificultad] || "";
  return `<article class="so-duelo${d.id === pedido ? " pedido" : ""} ${d.resultado || ""}" id="duelo-${d.id}">
    <div class="so-duelo-fila">${grupo ? '<span class="so-grupo">⚔️</span>' : fotoDe({ nombre: d.rival.nombre, foto: d.rival.foto }, { tam: 44, marco: null })}
      <div class="so-duelo-txt"><b>${grupo ? "" : "⚔️ "}${esc(titulo)}</b><span class="so-tags">${d.curso ? `<span class="so-curso" style="--c:${esc(d.curso.color || "#58cc02")}">${esc(d.curso.nombre)}</span>` : ""}<span class="so-dif">${dif} ${esc(d.dificultad_txt || "")} · ${d.preguntas} preguntas</span></span>${estado}</div>
      <div class="so-botones">${botones}</div></div>
    ${grupo || d.estado === "terminado" ? tablaJugadores(d) : ""}</article>`;
}

async function cargarDuelos() {
  const d = await api("/api/duelos/");
  $("duStats").innerHTML = `<span>🏆 <b>${d.ganados}</b> ganados</span><span>⚔️ <b>${d.jugados}</b> jugados</span>`;
  $("duLista").innerHTML = d.duelos.map(tarjetaDuelo).join("") || '<p class="so-vacio">Aún no tienes duelos. ¡Reta a un amigo!</p>';
  const p = pedido && document.getElementById(`duelo-${pedido}`);
  if (p) p.scrollIntoView({ block: "center" });
  return d;
}

$("formDuelo")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const elegidos = f.getAll("amigos").map(Number);
  if (!elegidos.length) { aviso("Marca al menos a un amigo.", true); return; }
  try {
    const r = await api("/api/duelos/", { amigos: elegidos, curso: f.get("curso") || "", dificultad: f.get("dificultad"), preguntas: Number(f.get("preguntas")) });
    aviso(elegidos.length > 1 ? `⚔️ ¡Duelo de ${elegidos.length + 1} organizado!` : "⚔️ ¡Reto enviado! Juega tu parte cuando quieras.");
    e.target.querySelectorAll("input[name=amigos]").forEach((x) => { x.checked = false; });
    await cargarDuelos();
    jugar(r.duelo.id);
  } catch (x) { aviso(x.message, true); }
});

$("duLista").addEventListener("click", async (e) => {
  const j = e.target.closest("[data-jugar]"), r = e.target.closest("[data-rechazar]");
  if (j) jugar(Number(j.dataset.jugar));
  if (r) { try { await api(`/api/duelos/${r.dataset.rechazar}/rechazar`, {}); cargarDuelos(); } catch (x) { aviso(x.message, true); } }
});

// ----- el juego: 5 preguntas, cronómetro y el avance del rival en vivo
let vigilar = null;
async function jugar(id) {
  let datos;
  try { datos = await api(`/api/duelos/${id}/empezar`, {}); } catch (x) { aviso(x.message, true); return; }
  const capa = $("juego");
  capa.hidden = false;
  document.body.style.overflow = "hidden";
  let k = datos.hechas, aciertos = 0, inicio = performance.now();
  const n = datos.preguntas.length;
  const rivales = () => (ultimo.jugadores || []).filter((x) => !x.yo);
  let ultimo = datos.duelo;
  const cerrar = () => { capa.hidden = true; document.body.style.overflow = ""; clearInterval(vigilar); clearInterval(reloj); cargarDuelos(); };
  const reloj = setInterval(() => { const t = capa.querySelector("[data-reloj]"); if (t) t.textContent = `${((performance.now() - inicio) / 1000).toFixed(1)} s`; }, 100);
  const carreras = () => rivales().slice(0, 7).map((x) => `<div data-uid="${x.id}"><small>${nombre1(x)} · <span>${x.estado === "terminado" ? "terminó" : x.estado === "jugando" ? `${x.avance}/${n}` : "aún no juega"}</span></small><i class="rival"><i style="width:${(x.avance / n) * 100}%"></i></i></div>`).join("");
  const pintarRival = (d) => {
    ultimo = d;
    for (const x of rivales()) {
      const fila = capa.querySelector(`[data-uid="${x.id}"]`);
      if (!fila) continue;
      fila.querySelector("i i").style.width = `${(x.avance / n) * 100}%`;
      fila.querySelector("small span").textContent = x.estado === "terminado" ? "terminó" : x.estado === "jugando" ? `${x.avance}/${n}` : "aún no juega";
    }
  };
  clearInterval(vigilar);
  vigilar = setInterval(async () => { try { pintarRival((await api(`/api/duelos/${id}`)).duelo); } catch { /* sin red */ } }, 2500);

  function pregunta() {
    const q = datos.preguntas[k];
    capa.innerHTML = `<div class="so-juego-caja"><header><button type="button" class="so-x" data-salir aria-label="Salir">✕</button><span class="so-reloj" data-reloj>0.0 s</span><span>${k + 1}/${n}</span></header>
      <div class="so-carrera"><div><small>Tú</small><i><i style="width:${(k / n) * 100}%"></i></i></div>${carreras()}</div>
      <div class="so-preg"><span class="so-codi">${codiSVG("pensando", { tam: 64 })}</span><h2>${esc(q.enunciado)}</h2></div>
      ${q.codigo ? `<pre class="cod">${esc(q.codigo)}</pre>` : ""}
      <div class="so-ops">${q.tipo === "opcion" ? q.opciones.map((o) => `<button type="button" class="opc" data-op="${esc(o)}">${esc(o)}</button>`).join("")
        : '<form data-completar><input class="r-in" name="r" autocomplete="off" spellcheck="false" placeholder="Escribe tu respuesta" required><button class="bj" type="submit">Responder</button></form>'}</div>
      <div class="so-feedback" data-fb></div></div>`;
    capa.querySelector("input.r-in")?.focus();
  }

  async function responder(valor) {
    capa.querySelectorAll("button.opc, form button, input").forEach((b) => { b.disabled = true; });
    try {
      const r = await api(`/api/duelos/${id}/responder`, { respuesta: valor });
      if (r.correcto) aciertos++;
      sonar(r.correcto ? "correcto" : "incorrecto"); vibrar(r.correcto ? 12 : [20, 30, 20]);
      capa.querySelectorAll("button.opc").forEach((b) => { if (b.dataset.op === r.correcta) b.classList.add("bien"); else if (b.dataset.op === valor) b.classList.add("mal"); });
      capa.querySelector("[data-fb]").innerHTML = `<b class="${r.correcto ? "ok" : "no"}">${r.correcto ? "✅ ¡Bien!" : `❌ Era: ${esc(r.correcta)}`}</b>`;
      pintarRival(r.duelo);
      k++;
      setTimeout(() => { if (k < n) pregunta(); else final(r); }, r.correcto ? 650 : 1400);
    } catch (x) { aviso(x.message, true); cerrar(); }
  }

  function final(r) {
    clearInterval(reloj);
    const d = r.duelo;
    const t = d.resultado === "gane" ? "🏆 ¡Ganaste el duelo!" : d.resultado === "empate" ? "🤝 ¡Empate en el primer puesto!" : d.mi_puesto ? `Quedaste #${d.mi_puesto}` : "¡Listo! Ahora le toca a los demás";
    capa.innerHTML = `<div class="so-juego-caja so-final">${mascotaPrincipal(d.resultado === "perdi" ? "triste" : "celebra", { tam: 120 })}<h2>${t}</h2>
      <p>Hiciste <b>${d.mis_aciertos}/${n}</b> en ${seg(d.mi_tiempo)}.</p>${tablaJugadores(d)}
      ${d.estado === "terminado" ? "" : "<p class='sub'>Te avisaremos cuando terminen todos.</p>"}<button class="bj" type="button" data-salir>Continuar</button></div>`;
    if (d.resultado === "gane") { sonar("leccion"); vibrar([30, 60, 30]); }
    if (r.desafios_completados?.length) import("/js/cofres.js").then((m) => m.abrirPremiosNuevos(r.desafios_completados)).catch(() => {});
  }

  capa.onclick = (e) => {
    if (e.target.closest("[data-salir]")) return cerrar();
    const b = e.target.closest("button.opc");
    if (b && !b.disabled) responder(b.dataset.op);
  };
  capa.onsubmit = (e) => { e.preventDefault(); const v = e.target.r?.value.trim(); if (v) responder(v); };
  pregunta();
}

// -------------------------------------------------------------------------------------- retos amigos ----
const META_DEF = { xp: 300, niveles: 5, dias: 5 };
$("reTipo")?.addEventListener("change", (e) => { $("reMeta").value = META_DEF[e.target.value]; });

async function cargarRetos() {
  const d = await api("/api/retos-amigos/");
  $("reLista").innerHTML = d.retos.map((r) => {
    const pct = (x) => Math.min(100, Math.round(x / r.meta * 100));
    const acciones = r.estado === "pendiente" ? (r.soy === "amigo" ? `<button class="bj" type="button" data-reto="${r.id}" data-accion="aceptar">Aceptar</button><button class="bj sec" type="button" data-reto="${r.id}" data-accion="rechazar">No, gracias</button>` : "<small>Esperando que acepte…</small>") : "";
    return `<article class="so-reto${r.vencido ? " vencido" : ""}"><header><b>🤝 ${esc(r.titulo)}</b><small>con ${esc(r.amigo.nombre)} · ${r.vencido ? "terminó" : r.dias_restantes === 0 ? "termina hoy" : `quedan ${r.dias_restantes} días`}</small></header>
      <div class="so-barras"><span>Tú ${r.lo_logre ? "✅" : ""}<i><i style="width:${pct(r.mio)}%"></i></i><small>${r.mio}/${r.meta}</small></span>
      <span>${esc(r.amigo.nombre.split(" ")[0])} ${r.lo_logro ? "✅" : ""}<i class="rival"><i style="width:${pct(r.suyo)}%"></i></i><small>${r.suyo}/${r.meta}</small></span></div>
      <div class="so-botones">${acciones}</div></article>`;
  }).join("") || '<p class="so-vacio">Sin retos todavía. ¡Propón uno!</p>';
  if (d.premios?.length) import("/js/cofres.js").then((m) => m.abrirPremiosNuevos(d.premios)).catch(() => {});
}
$("formReto")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  try {
    await api("/api/retos-amigos/", { amigo_id: Number(f.get("amigo_id")), tipo: f.get("tipo"), meta: Number(f.get("meta")), dias: Number(f.get("dias")) });
    aviso("🤝 Reto enviado."); cargarRetos();
  } catch (x) { aviso(x.message, true); }
});
$("reLista").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-reto]");
  if (!b) return;
  try { await api(`/api/retos-amigos/${b.dataset.reto}/${b.dataset.accion}`, {}); cargarRetos(); } catch (x) { aviso(x.message, true); }
});

await Promise.all([cargarDuelos().catch((x) => { $("duLista").innerHTML = `<p class="so-vacio">${esc(x.message)}</p>`; }), cargarRetos().catch(() => {})]);
if (location.hash === "#retos") $("retos").scrollIntoView({ behavior: "smooth" });
setInterval(() => { if (document.visibilityState === "visible" && $("juego").hidden) cargarDuelos().catch(() => {}); }, 15000);
