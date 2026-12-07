// 🎤 La sala de la entrevista con Codi y el informe final.
//  · Conversación como en una videollamada: Codi pregunta (y puede leerlo en voz alta), tú respondes escribiendo o
//    dictando con el micrófono. Reloj total y por pregunta.
//  · Reto de código en vivo: probar ejemplos y entregar (corren también las pruebas ocultas).
//  · Informe: nota, veredicto, competencias, fortalezas, qué mejorar y, por pregunta, la respuesta modelo.
import { codiSVG as codiBase } from "/js/codi.js";
import { corredorSVG } from "/js/corredores.js";
import { aplicarCosmeticos } from "/js/cosmeticos.js";
import { api, getUser } from "/js/auth.js";

try { aplicarCosmeticos(JSON.parse(localStorage.getItem("cc_cosm") || "{}"), { fondo: false }); } catch { /* nada */ }
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const id = Number(new URLSearchParams(location.search).get("id"));
const user = await getUser();
if (!user) location.replace("/pages/login.html");
document.body.classList.remove("cargando");

let e = null, inicioPregunta = Date.now(), lenguaje = "python", voz = localStorage.getItem("cc_entrevista_voz") === "1", enviando = false;
const historial = [];   // [{quien: "codi"|"yo", texto, codigo}]
const TRAJE = "codi_traje";
const quien = () => e?.entrevistador?.nombre || "Codi";   // en la entrevista Codi va de traje
// 🤖 Cada entrevista la hace un personaje (Chip, Llaves, Debug…); Codi va de traje. Los demás se mueven a su manera.
const codiSVG = (animo, o = {}) => {
  const p = e?.entrevistador?.personaje;
  if (!p || p === "codi") return codiBase(animo, o);
  return `<span class="ev-pj ev-pj-${animo}">${corredorSVG(p, o.tam ?? 44, { animo, accesorio: TRAJE })}</span>`;
};
const avatar = (animo) => { $("codiAv").innerHTML = codiSVG(animo, { tam: 44, accesorio: TRAJE }); };
avatar("saludo");

// ---------------------------------------------------------------------------------------------- relojes ----
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
setInterval(() => {
  if (!e || e.estado !== "en_curso") return;
  $("reloj").textContent = mmss((Date.now() - new Date(e.inicio).getTime()) / 1000);
  const p = document.querySelector("[data-reloj-p]");
  if (p) p.textContent = `⏱ ${mmss((Date.now() - inicioPregunta) / 1000)}`;
}, 1000);

// ------------------------------------------------------------------------------------------------- voz ----
// En la app de Android la voz es la del teléfono (puente CodigoCampApp); en el navegador, la Web Speech API.
const app = window.CodigoCampApp;
const vozNativa = !!(app && typeof app.tieneVoz === "function" && (() => { try { return app.tieneVoz(); } catch { return false; } })());
const Reconocer = window.SpeechRecognition || window.webkitSpeechRecognition;
const puedeEscuchar = vozNativa ? (() => { try { return app.puedeEscuchar(); } catch { return false; } })() : !!Reconocer;
let modo = localStorage.getItem("cc_entrevista_modo") || "llamada";   // "llamada" (videollamada) | "chat"
let subtitulos = localStorage.getItem("cc_entrevista_cc") !== "0";
let turnoVoz = 0, mudo = false, autoMic = localStorage.getItem("cc_entrevista_automic") !== "0";

/** Codi dice el texto. Devuelve una promesa que se cumple cuando termina (o al callarlo). */
function hablar(texto, { forzar = false } = {}) {
  const enLlamada = modo === "llamada";
  if (!forzar && !voz && !enLlamada) return Promise.resolve();
  const t = ++turnoVoz;
  callarVoz(false);
  turnoVoz = t;
  subtitulo(texto);
  hablando(true);
  return new Promise((ok) => {
    let listo = false;
    const fin = () => { if (listo) return; listo = true; if (t === turnoVoz) hablando(false); ok(); };
    // por si el motor no avisa al terminar: un tope según lo largo del texto
    const tope = setTimeout(fin, 1500 + texto.length * 75);
    const terminar = () => { clearTimeout(tope); fin(); };
    if ((enLlamada && mudo) || !hayMotorVoz()) { clearTimeout(tope); setTimeout(terminar, 900 + texto.length * 45); return; }
    if (vozNativa) {
      window.ccVozInicio = () => hablando(true);
      window.ccVozFin = () => { if (t === turnoVoz) terminar(); };
      try { app.hablar(texto); } catch { terminar(); }
      return;
    }
    if (!("speechSynthesis" in window)) { clearTimeout(tope); setTimeout(terminar, 900 + texto.length * 45); return; }
    try {
      const u = new SpeechSynthesisUtterance(texto);
      u.lang = "es-CO";
      const vs = speechSynthesis.getVoices();
      const v = vs.find((x) => /^es(-|_)(CO|MX|US|419)/i.test(x.lang)) || vs.find((x) => /^es/i.test(x.lang));
      if (v) { u.voice = v; u.lang = v.lang; }
      u.rate = 1.03;
      u.onend = terminar;
      u.onerror = terminar;
      speechSynthesis.speak(u);
    } catch { terminar(); }
  });
}
const hayMotorVoz = () => vozNativa || "speechSynthesis" in window;
function callarVoz(pintar = true) {
  turnoVoz++;
  try { vozNativa ? app.callar() : speechSynthesis?.cancel(); } catch { /* nada */ }
  if (pintar) hablando(false);
}
function hablando(si) {
  document.body.classList.toggle("codi-habla", si);
  const g = $("codiGrande");
  if (g) g.classList.toggle("hablando", si);
  if (modo !== "llamada") avatar(si ? "saludo" : "pensando");
}
function subtitulo(texto) {
  const el = $("subt");
  if (!el) return;
  el.hidden = !subtitulos || !texto;
  el.textContent = texto || "";
}

/** Escuchar al candidato (dictado continuo). Reinicia solo si el motor corta por silencio. */
const Escucha = {
  activo: false, base: "", fin: "", parcial: "", rec: null, alCambiar: null, alEstado: null,
  empezar(base, alCambiar, alEstado) {
    if (!puedeEscuchar || this.activo) return;
    callarVoz();
    Object.assign(this, { activo: true, base: base ? `${base.trim()} ` : "", fin: "", parcial: "", alCambiar, alEstado });
    alEstado?.(true);
    this._arrancar();
  },
  texto() { return (this.base + this.fin + this.parcial).replace(/\s+/g, " ").trimStart(); },
  _poner(fin, parcial) {
    if (fin) this.fin += `${fin.trim()} `;
    this.parcial = parcial || "";
    this.alCambiar?.(this.texto());
  },
  _arrancar() {
    if (vozNativa) {
      window.ccEscuchaInicio = () => {};
      window.ccEscuchado = (t, esFinal) => (esFinal ? this._poner(t, "") : this._poner("", t));
      window.ccEscuchaFin = (err) => {
        if (!this.activo) return;
        if (err === "permiso" || err === "9") { alert("Permite el micrófono a la app para responder hablando."); return this.parar(); }
        if (err === "no-disponible") { alert("Tu teléfono no tiene reconocimiento de voz. Responde escribiendo."); return this.parar(); }
        setTimeout(() => this.activo && app.escuchar(), 250);   // silencio o fin de frase: seguimos escuchando
      };
      try { app.escuchar(); } catch { this.parar(); }
      return;
    }
    const r = new Reconocer();
    r.lang = "es-CO";
    r.continuous = true;
    r.interimResults = true;
    let finSesion = "";
    r.onresult = (ev) => {
      let fin = "", parcial = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) (ev.results[i].isFinal ? (fin += ev.results[i][0].transcript) : (parcial += ev.results[i][0].transcript));
      if (fin) finSesion += fin;
      this._poner(fin, parcial);
    };
    r.onerror = (ev) => {
      if (ev.error === "not-allowed" || ev.error === "service-not-allowed") { alert("Permite el micrófono para responder hablando."); this.parar(); }
    };
    r.onend = () => { this.parcial = ""; if (this.activo) { try { r.start(); } catch { this.parar(); } } };
    this.rec = r;
    try { r.start(); } catch { this.parar(); }
  },
  parar() {
    if (!this.activo) return;
    this.activo = false;
    if (this.parcial) { this.fin += `${this.parcial} `; this.parcial = ""; }
    try { vozNativa ? app.pararEscucha() : this.rec?.stop(); } catch { /* nada */ }
    this.rec = null;
    this.alCambiar?.(this.texto());
    this.alEstado?.(false);
  },
};

// ------------------------------------------------------------------------------------------ conversación ----
function pintarConversacion() {
  const ol = document.querySelector(".ev-chat");
  ol.innerHTML = historial.flatMap((m) => (m.transicion ? [{ quien: "codi", texto: m.transicion, animo: "feliz" }, { ...m, transicion: null }] : [m])).map((m) => m.quien === "codi"
    ? `<li class="ev-m codi"><span class="ev-m-av" aria-hidden="true">${codiSVG(m.animo || "feliz", { tam: 34, animado: false, accesorio: TRAJE })}</span><div class="ev-bur">${m.n ? `<small>${m.etiqueta || `Pregunta ${m.n}`}${m.repregunta ? " · repregunta" : ""}</small>` : ""}<p>${esc(m.texto)}</p></div></li>`
    : `<li class="ev-m yo"><div class="ev-bur">${m.codigo ? `<pre>${esc(m.codigo.slice(0, 600))}${m.codigo.length > 600 ? "\n…" : ""}</pre>` : `<p>${esc(m.texto) || "<i>(saltaste la pregunta)</i>"}</p>`}</div></li>`).join("");
  ol.lastElementChild?.scrollIntoView({ block: "end", behavior: "smooth" });
}

function pintarSala() {
  document.body.classList.toggle("modo-llamada", modo === "llamada");
  const chat = '<ol class="ev-chat" aria-live="polite"></ol><div class="ev-escribiendo" hidden><span></span><span></span><span></span></div>';
  if (modo !== "llamada") { $("cuerpo").innerHTML = chat; pintarConversacion(); return; }
  const ini = esc((user?.nombre || user?.username || "Tú").trim()[0] || "T").toUpperCase();
  $("cuerpo").innerHTML = `<section class="ev-llamada">
    <div class="ev-escena" id="escena">
      <div class="ev-oficina" aria-hidden="true"><i class="ev-ventana"></i><i class="ev-letrero">&lt;/&gt; ${esc(e.empresa || "CódigoCamp")}</i><i class="ev-repisa"></i><i class="ev-planta"></i><i class="ev-taza"></i></div>
      <div class="ev-codi" id="codiGrande"><i class="ev-onda"></i><i class="ev-onda"></i></div>
      <div class="ev-tag"><span class="ev-eq" aria-hidden="true"><i></i><i></i><i></i></span><b>${esc(e.entrevistador?.nombre || "Codi")}</b><small>${esc(e.entrevistador?.cargo || "Entrevistador")}</small></div>
      <p class="ev-subt" id="subt" aria-live="polite" hidden></p>
      <div class="ev-yo" id="yo"><span class="ev-yo-ini" aria-hidden="true">${ini}</span><small>Tú</small><i class="ev-yo-mic" aria-hidden="true">🎙️</i></div>
    </div>
    <div class="ev-loque" id="loque" hidden><div class="ev-loque-cab"><b>Tu respuesta</b><small id="loqueEst">Puedes corregir lo que el micrófono entendió</small></div>
      <textarea id="resp" rows="3" maxlength="6000" aria-label="Tu respuesta"></textarea></div>
  </section><details class="ev-trans"><summary>💬 Ver la conversación escrita</summary>${chat}</details>`;
  codiGrande("saludo");
  pintarConversacion();
}

function codiGrande(animo) {
  const g = $("codiGrande");
  if (!g) return;
  g.querySelector("svg")?.remove();
  g.insertAdjacentHTML("beforeend", codiSVG(animo, { tam: 0, accesorio: TRAJE, titulo: "Codi, tu entrevistador" }));
}

addEventListener("pagehide", () => { Escucha.parar(); callarVoz(); });

function cabecera() {
  $("nombre").textContent = e.entrevistador?.nombre || "Codi";
  avatar("saludo");
  $("cargo").innerHTML = `<i class="ev-vivo"></i> ${esc(e.entrevistador?.cargo || "Entrevistador")} · ${esc(e.rol_nombre)}`;
  const n = e.pregunta?.n || e.total;
  $("cuenta").textContent = e.estado === "en_curso" ? `${n}/${e.total}` : `${e.total}/${e.total}`;
  $("barra").style.width = `${Math.round(((e.estado === "en_curso" ? n - 1 : e.total) / e.total) * 100)}%`;
}

async function escribiendo(ms = 900) {
  const el = document.querySelector(".ev-escribiendo");
  if (!el) return;
  el.hidden = false;
  avatar("pensando");
  await new Promise((ok) => setTimeout(ok, ms));
  el.hidden = true;
}

const ETIQ = { rompehielo: "Para romper el hielo", presentacion: "Sobre ti", conductual: "Recursos humanos", tecnica: "Pregunta técnica", situacional: "Caso real", codigo: "Prueba de código", condiciones: "Condiciones", cierre: "Para cerrar" };
async function mostrarPregunta(transicion) {
  cabecera();
  const q = e.pregunta;
  const animo = q.tipo === "codigo" ? "guino" : modo === "llamada" ? "saludo" : q.tipo === "rompehielo" ? "saludo" : "feliz";
  historial.push({ quien: "codi", texto: q.texto, n: q.n, etiqueta: q.cierre && q.tipo === "repregunta" ? "Tus preguntas" : q.tipo === "repregunta" ? "Repregunta" : `${q.n} de ${e.total} · ${q.kata?.depurar ? "Prueba de software" : ETIQ[q.tipo] || "Pregunta"}`, animo, transicion });
  if (modo === "llamada") {
    pintarConversacion();
    document.body.classList.toggle("con-codigo", q.tipo === "codigo");
    $("pie").hidden = true;
    codiGrande("pensando");
    await new Promise((ok) => setTimeout(ok, transicion ? 700 : 400));
    codiGrande(animo);
    inicioPregunta = Date.now();
    q.tipo === "codigo" ? pieCodigo(q) : pieLlamada(q);
    const dicho = q.tipo === "codigo" ? `${q.texto.split(".")[0]}. Tienes el enunciado en pantalla; puedes hablarme mientras programas.` : q.texto;
    const n = turnoVoz + 1;
    await hablar(transicion ? `${transicion} ${dicho}` : dicho);
    // como en una llamada: cuando Codi termina de hablar, te escucha
    if (n === turnoVoz && q.tipo !== "codigo" && autoMic && puedeEscuchar && e.pregunta === q && !enviando) $("mic")?.click();
    return;
  }
  if (transicion) historial.splice(historial.length - 1, 0, { quien: "codi", texto: transicion, animo: "feliz" });
  historial[historial.length - 1].transicion = null;
  const ultimo = historial.pop();
  pintarConversacion();
  await escribiendo(transicion ? 1100 : 600);
  historial.push(ultimo);
  pintarConversacion();
  avatar(q.tipo === "codigo" ? "guino" : "pensando");
  hablar(q.tipo === "codigo" ? `${q.texto.split(".")[0]}. Tienes el enunciado en pantalla.` : q.texto);
  inicioPregunta = Date.now();
  q.tipo === "codigo" ? pieCodigo(q) : pieTexto(q);
}

// ------------------------------------------------------------------------------------------ responder ----
function pieTexto(q) {
  const pie = $("pie");
  pie.hidden = false;
  pie.className = "ev-pie";
  const guardado = sessionStorage.getItem(`cc_ent_borrador_${id}_${q.n}_${q.tipo}`) || "";
  pie.innerHTML = `<div class="ev-comp">
    <textarea id="resp" rows="3" maxlength="6000" placeholder="${q.tipo === "cierre" ? "Haz tus preguntas a Codi…" : "Escribe tu respuesta como la dirías en la entrevista…"}" aria-label="Tu respuesta">${esc(guardado)}</textarea>
    <div class="ev-acc">
      ${Reconocer ? '<button type="button" class="ev-mic" id="mic" aria-pressed="false" title="Dictar con el micrófono">🎤 <span>Dictar</span></button>' : ""}
      <button type="button" class="ev-voz" id="vozB" aria-pressed="${voz}" title="Que el entrevistador lea las preguntas en voz alta">${voz ? "🔊" : "🔈"}</button>
      <span class="ev-reloj-p" data-reloj-p>⏱ 00:00</span>
      <button type="button" class="ev-saltar" id="saltar">Saltar</button>
      <button type="button" class="ev-enviar" id="enviar">Responder ➤</button>
    </div></div>`;
  const ta = $("resp");
  const crecer = () => { ta.style.height = "auto"; ta.style.height = `${Math.min(innerHeight * 0.4, ta.scrollHeight)}px`; };
  ta.addEventListener("input", () => { crecer(); sessionStorage.setItem(`cc_ent_borrador_${id}_${q.n}_${q.tipo}`, ta.value); });
  crecer();
  if (!matchMedia("(pointer: coarse)").matches) ta.focus();
  ta.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); responder({ texto: ta.value }); } });
  $("enviar").onclick = () => {
    if (ta.value.trim().split(/\s+/).filter(Boolean).length < 3 && !confirm("Tu respuesta es muy corta. ¿Enviarla así?")) return;
    responder({ texto: ta.value });
  };
  $("saltar").onclick = () => { if (confirm("¿Saltar esta pregunta? En una entrevista real es mejor intentarlo, aunque no estés seguro.")) responder({ saltar: true }); };
  conectarVoz();
  conectarMic(ta, crecer);
}

function pieLlamada(q) {
  const pie = $("pie");
  pie.hidden = false;
  pie.className = "ev-pie ev-pie-llamada";
  const clave = `cc_ent_borrador_${id}_${q.n}_${q.tipo}`;
  const ta = $("resp"), caja = $("loque");
  ta.value = sessionStorage.getItem(clave) || "";
  ta.placeholder = q.tipo === "cierre" ? "Hazle tus preguntas a Codi…" : puedeEscuchar ? "Toca 🎙️ y responde hablando, o escribe aquí…" : "Escribe tu respuesta como la dirías en voz alta…";
  caja.hidden = !ta.value && puedeEscuchar;
  pie.innerHTML = `<div class="ev-ctrl" role="toolbar" aria-label="Controles de la llamada">
      ${puedeEscuchar ? '<button type="button" class="ev-bt ev-bt-mic" id="mic" aria-pressed="false"><b>🎙️</b><span>Responder</span></button>' : ""}
      <button type="button" class="ev-bt" id="teclado" aria-pressed="${!caja.hidden}"><b>⌨️</b><span>Escribir</span></button>
      <button type="button" class="ev-bt" id="repetir"><b>🔁</b><span>Repetir</span></button>
      <button type="button" class="ev-bt" id="cc" aria-pressed="${subtitulos}"><b>CC</b><span>Subtítulos</span></button>
      <button type="button" class="ev-bt" id="mudo" aria-pressed="${mudo}"><b>${mudo ? "🔇" : "🔊"}</b><span>${mudo ? "Sin voz" : "Voz"}</span></button>
      <button type="button" class="ev-bt ev-bt-rojo" id="colgar"><b>📞</b><span>Colgar</span></button>
    </div>
    <div class="ev-ctrl2"><span class="ev-reloj-p" data-reloj-p>⏱ 00:00</span><button type="button" class="ev-saltar" id="saltar">Saltar</button>
      <button type="button" class="ev-enviar" id="enviar" disabled>Listo, enviar ✓</button></div>`;
  const listo = () => { $("enviar").disabled = !ta.value.trim(); };
  const crecer = () => { ta.style.height = "auto"; ta.style.height = `${Math.min(innerHeight * 0.28, ta.scrollHeight)}px`; };
  ta.oninput = () => { crecer(); listo(); sessionStorage.setItem(clave, ta.value); };
  crecer(); listo();
  const mic = $("mic");
  const estadoMic = (si) => {
    if (!mic) return;
    mic.classList.toggle("on", si);
    mic.setAttribute("aria-pressed", String(si));
    mic.querySelector("span").textContent = si ? "Te escucho… (pausar)" : ta.value.trim() ? "Seguir hablando" : "Responder";
    $("yo")?.classList.toggle("hablas", si);
    $("loqueEst").textContent = si ? "Escuchando… habla con calma" : "Puedes corregir lo que el micrófono entendió";
    if (si) { caja.hidden = false; codiGrande("pensando"); }   // Codi escucha con atención
  };
  // Como una conversación de verdad: si terminas de hablar (silencio de unos segundos) y ya dijiste algo, Codi lo toma.
  // Sigue hablando y la cuenta se cancela; o toca «Listo» cuando quieras.
  let ultimoCambio = 0, vigia = 0;
  const palabras = () => ta.value.trim().split(/\s+/).filter(Boolean).length;
  const vigilar = () => {
    clearInterval(vigia);
    vigia = setInterval(() => {
      if (!Escucha.activo || !autoMic) return;
      if (!document.body.contains(ta)) { clearInterval(vigia); return; }
      const quieto = Date.now() - ultimoCambio;
      if (palabras() < 6 || quieto < 2500) { if (Escucha.activo) $("loqueEst").textContent = "Escuchando… habla con calma"; return; }
      const quedan = Math.ceil((5500 - quieto) / 1000);
      if (quedan > 0) { $("loqueEst").textContent = `¿Terminaste? Lo envío en ${quedan} s (sigue hablando para continuar)`; return; }
      clearInterval(vigia);
      Escucha.parar();
      if (palabras() >= 3) responder({ texto: ta.value });
    }, 400);
  };
  if (mic) mic.onclick = () => {
    if (Escucha.activo) { clearInterval(vigia); return Escucha.parar(); }
    ultimoCambio = Date.now();
    Escucha.empezar(ta.value, (t) => { ultimoCambio = Date.now(); ta.value = t; crecer(); listo(); sessionStorage.setItem(clave, t); }, estadoMic);
    vigilar();
  };
  ta.addEventListener("input", () => { ultimoCambio = Date.now(); });
  $("teclado").onclick = () => { Escucha.parar(); caja.hidden = false; $("teclado").setAttribute("aria-pressed", "true"); ta.focus(); };
  $("repetir").onclick = () => { Escucha.parar(); hablar(q.texto); };
  $("cc").onclick = (ev) => { subtitulos = !subtitulos; localStorage.setItem("cc_entrevista_cc", subtitulos ? "1" : "0"); ev.currentTarget.setAttribute("aria-pressed", String(subtitulos)); if (!subtitulos) subtitulo(""); else subtitulo(q.texto); };
  $("mudo").onclick = (ev) => { mudo = !mudo; if (mudo) callarVoz(); const b = ev.currentTarget; b.setAttribute("aria-pressed", String(mudo)); b.innerHTML = `<b>${mudo ? "🔇" : "🔊"}</b><span>${mudo ? "Sin voz" : "Voz"}</span>`; };
  $("colgar").onclick = () => $("terminar").click();
  $("enviar").onclick = () => {
    Escucha.parar();
    if (ta.value.trim().split(/\s+/).filter(Boolean).length < 3 && !confirm("Tu respuesta es muy corta. ¿Enviarla así?")) return;
    responder({ texto: ta.value });
  };
  $("saltar").onclick = () => { Escucha.parar(); if (confirm("¿Saltar esta pregunta? En una entrevista real es mejor intentarlo, aunque no estés seguro.")) responder({ saltar: true }); };
}

function conectarVoz() {
  const b = $("vozB");
  if (!b) return;
  b.onclick = () => { voz = !voz; localStorage.setItem("cc_entrevista_voz", voz ? "1" : "0"); b.textContent = voz ? "🔊" : "🔈"; b.setAttribute("aria-pressed", String(voz)); if (!voz) callarVoz(); else if (e.pregunta) hablar(e.pregunta.texto); };
}

function conectarMic(ta, crecer) {
  const b = $("mic");
  if (!b) return;
  let rec = null, base = "";
  b.onclick = () => {
    if (rec) { rec.stop(); return; }
    callarVoz();
    rec = new Reconocer();
    rec.lang = "es-CO";
    rec.continuous = true;
    rec.interimResults = true;
    base = ta.value ? `${ta.value.trim()} ` : "";
    rec.onresult = (ev) => {
      let fin = "", parcial = "";
      for (let i = 0; i < ev.results.length; i++) (ev.results[i].isFinal ? (fin += ev.results[i][0].transcript) : (parcial += ev.results[i][0].transcript));
      ta.value = base + fin + parcial;
      crecer();
    };
    rec.onend = () => { rec = null; b.classList.remove("on"); b.setAttribute("aria-pressed", "false"); b.querySelector("span").textContent = "Dictar"; sessionStorage.setItem(`cc_ent_borrador_${id}_${e.pregunta?.n}_${e.pregunta?.tipo}`, ta.value); };
    rec.onerror = (ev) => { if (ev.error === "not-allowed") alert("Permite el micrófono para dictar tu respuesta."); };
    rec.start();
    b.classList.add("on"); b.setAttribute("aria-pressed", "true"); b.querySelector("span").textContent = "Escuchando… toca para parar";
  };
}

// ------------------------------------------------------------------------------------------ reto de código ----
function pieCodigo(q) {
  const k = q.kata;
  const pie = $("pie");
  pie.hidden = false;
  pie.className = "ev-pie ev-pie-codigo";
  const guardado = sessionStorage.getItem(`cc_ent_codigo_${id}_${k.clave}_${lenguaje}`);
  pie.innerHTML = `<div class="ev-reto">
    <div class="ev-reto-cab"><b>${k.depurar ? "🐞 Corrige el código" : "⌨️"} ${esc(k.titulo)}</b><div class="ev-leng" role="group" aria-label="Lenguaje">
      <button type="button" data-l="python" class="${lenguaje === "python" ? "on" : ""}">🐍 Python</button><button type="button" data-l="javascript" class="${lenguaje === "javascript" ? "on" : ""}">🟨 JavaScript</button></div>
      <span class="ev-reloj-p" data-reloj-p>⏱ 00:00</span></div>
    ${k.depurar ? '<p class="ev-bug">🐞 <b>Prueba de software:</b> este código de un compañero no pasó la revisión. Reprodúcelo con «Correr pruebas», encuentra los errores y corrígelos cambiando lo mínimo.</p>' : ""}
    <p class="ev-enun">${esc(k.enunciado)} <span class="ev-fn">Tu función: <code>${esc(k.funcion[lenguaje])}</code></span></p>
    <ul class="ev-ej">${k.ejemplos.map((x) => `<li><code>${esc(k.funcion[lenguaje])}(${x.args.map((a) => esc(JSON.stringify(a))).join(", ")})</code> → <code>${esc(JSON.stringify(x.esperado))}</code></li>`).join("")}</ul>
    <textarea id="codigo" class="ev-editor" wrap="off" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Tu código">${esc(guardado ?? k.plantilla[lenguaje])}</textarea>
    <div class="ev-res" id="res" hidden></div>
    <div class="ev-acc"><button type="button" class="ev-saltar" id="saltar">${k.depurar ? "No encuentro el error" : "No lo sé"}</button>
      <button type="button" class="ev-probar" id="probar">${k.depurar ? "▶ Correr pruebas" : "▶ Probar ejemplos"}</button>
      <button type="button" class="ev-enviar" id="entregar">${k.depurar ? "Entregar corrección ✓" : "Entregar código ✓"}</button></div>
    <p class="ev-nota">${k.depurar ? "Estas son todas las pruebas del proyecto: tu corrección debe pasarlas todas, sin romper las que ya funcionaban." : `Al entregar se corren también ${k.ocultas} pruebas ocultas, como en una prueba técnica real.`}</p></div>`;
  const ta = $("codigo");
  ta.addEventListener("keydown", (ev) => {
    if (ev.key === "Tab") { ev.preventDefault(); ta.setRangeText("    ", ta.selectionStart, ta.selectionEnd, "end"); }
    else if (ev.key === "Enter") {
      const a = ta.selectionStart, v = ta.value;
      const linea = v.slice(v.lastIndexOf("\n", a - 1) + 1, a);
      let sang = linea.match(/^\s*/)[0];
      if (/[:{(\[]\s*$/.test(linea)) sang += "    ";
      ev.preventDefault();
      ta.setRangeText(`\n${sang}`, a, ta.selectionEnd, "end");
    }
  });
  ta.addEventListener("input", () => sessionStorage.setItem(`cc_ent_codigo_${id}_${k.clave}_${lenguaje}`, ta.value));
  pie.querySelectorAll("[data-l]").forEach((b) => b.onclick = () => { lenguaje = b.dataset.l; pieCodigo(q); });
  $("probar").onclick = async () => {
    const res = $("res");
    res.hidden = false;
    res.innerHTML = "Probando…";
    try {
      const r = await api(`/api/entrevistas/${id}/probar`, { lenguaje, codigo: ta.value });
      res.className = `ev-res ${r.pasan === r.total ? "ok" : "mal"}`;
      res.innerHTML = (r.ejemplos.length ? `<ul>${r.ejemplos.map((x) => `<li>${x.ok ? "✅" : "❌"} <code>${esc(x.llamada)}</code> → esperado <code>${esc(JSON.stringify(x.esperado))}</code>${x.ok ? "" : `, obtuviste <code>${esc(JSON.stringify(x.obtenido))}</code>`}</li>`).join("")}</ul>` : "")
        + (r.salida ? `<pre>${esc(r.salida.slice(-1200))}</pre>` : "");
    } catch (x) { res.className = "ev-res mal"; res.textContent = x.message; }
  };
  $("entregar").onclick = () => { if (confirm("¿Entregar tu código? Ya no podrás cambiarlo.")) responder({ codigo: ta.value, lenguaje }); };
  $("saltar").onclick = () => { if (confirm("¿Pasar sin entregar? En una prueba real es mejor entregar algo aunque no esté completo.")) responder({ saltar: true, lenguaje }); };
}

async function responder(datos) {
  if (enviando) return;
  enviando = true;
  const q = e.pregunta;
  const segundos = Math.round((Date.now() - inicioPregunta) / 1000);
  historial.push(datos.codigo ? { quien: "yo", codigo: datos.codigo } : { quien: "yo", texto: datos.saltar ? "" : datos.texto });
  pintarConversacion();
  $("pie").querySelectorAll("button,textarea").forEach((x) => { x.disabled = true; });
  Escucha.parar();
  callarVoz();
  if (modo === "llamada" && $("codiGrande")) { subtitulo(""); codiGrande("pensando"); $("loque").hidden = true; }
  const ultima = e.respondidas + 1 >= e.total && q.tipo !== "codigo" && q.tipo !== "repregunta" && !(q.cierre && /[?¿]/.test(datos.texto || ""));
  if (ultima) $("pie").innerHTML = `<p class="ev-cargando">📝 ${esc(quien())} está escribiendo tu informe…</p>`;
  else if (modo === "llamada" && $("pie").querySelector(".ev-ctrl2")) $("pie").querySelector(".ev-ctrl2").innerHTML = `<p class="ev-cargando">${esc(quien())} está ${q.cierre ? "pensando su respuesta" : "tomando nota"}…</p>`;
  try {
    const r = await api(`/api/entrevistas/${id}/responder`, { ...datos, segundos });
    sessionStorage.removeItem(`cc_ent_borrador_${id}_${q.n}_${q.tipo}`);
    e = r.entrevista;
    if (e.estado === "terminada") return terminarVista(e.transicion);
    await mostrarPregunta(e.transicion);
  } catch (x) {
    historial.pop();
    pintarConversacion();
    alert(x.message);
    q.tipo === "codigo" ? pieCodigo(q) : modo === "llamada" ? pieLlamada(q) : pieTexto(q);
  } finally { enviando = false; }
}

$("terminar").onclick = async () => {
  if (!e || e.estado !== "en_curso") { location.href = "/pages/practica.html#entrevistas"; return; }
  if (!confirm("¿Terminar la entrevista ahora? Las preguntas que faltan cuentan como no respondidas.")) return;
  $("pie").innerHTML = `<p class="ev-cargando">📝 ${esc(quien())} está escribiendo tu informe…</p>`;
  try { e = (await api(`/api/entrevistas/${id}/terminar`, {})).entrevista; terminarVista(e.transicion); } catch (x) { alert(x.message); }
};

// ------------------------------------------------------------------------------------------------ informe ----
const color = (p) => (p >= 80 ? "#22c55e" : p >= 60 ? "#eab308" : p >= 40 ? "#f97316" : "#ef4444");
const TIPOS = { rompehielo: "Rompehielo", condiciones: "Condiciones", presentacion: "Presentación", conductual: "Recursos humanos", tecnica: "Técnica", situacional: "Caso real", codigo: "Código en vivo", cierre: "Cierre", repregunta: "Repregunta" };
const COMP = { comunicacion: "🗣️ Comunicación", tecnica: "🧠 Conocimiento técnico", problemas: "🧩 Resolución de problemas", codigo: "⌨️ Código", actitud: "🤝 Actitud y cultura" };

async function terminarVista(despedida) {
  if (despedida) historial.push({ quien: "codi", texto: despedida, animo: "celebra" });
  $("pie").hidden = true;
  if (modo === "llamada" && despedida && $("codiGrande")) {
    codiGrande("saludo");
    await Promise.race([hablar(despedida), new Promise((ok) => setTimeout(ok, 25000))]);
  } else if (despedida) { pintarConversacion(); hablar(despedida); await new Promise((ok) => setTimeout(ok, 900)); }
  document.body.classList.remove("modo-llamada", "con-codigo", "codi-habla");
  pintarInforme();
}

function pintarInforme() {
  const inf = e.informe;
  if (!inf) { $("cuerpo").innerHTML = '<p class="ev-cargando">Esta entrevista no se terminó. <a href="/pages/practica.html#entrevistas">Hacer otra</a></p>'; return; }
  document.body.classList.add("ev-con-informe");
  $("cuenta").textContent = `${e.total}/${e.total}`;
  $("barra").style.width = "100%";
  $("reloj").textContent = "✓";
  $("terminar").textContent = "Salir";
  const p = inf.puntaje, c = color(p);
  const R = 52, L = 2 * Math.PI * R;
  avatar(p >= 80 ? "celebra" : p >= 60 ? "feliz" : p >= 40 ? "guino" : "triste");
  $("cuerpo").innerHTML = `<article class="ev-inf">
    <header class="ev-inf-cab">
      <div class="ev-anillo" style="--c:${c}"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="${R}" class="f"/><circle cx="60" cy="60" r="${R}" class="v" style="stroke-dasharray:${L};stroke-dashoffset:${L * (1 - p / 100)}"/></svg><b>${p}</b><small>/ 100</small></div>
      <div><p class="ev-inf-eti">${esc(e.emoji)} ${esc(e.rol_nombre)} · ${esc(e.nivel)} · ${esc(e.tipo)}</p><h1>${esc(inf.titulo)}</h1><p>${esc(inf.resumen)}</p>
        <p class="ev-inf-meta">${inf.ia ? `✨ Informe escrito por ${esc(e.entrevistador?.nombre || "Codi")} con IA` : "📋 Evaluado con la guía de respuestas de CódigoCamp"} · ${new Date(e.fecha).toLocaleDateString("es-CO", { day: "numeric", month: "long" })}</p></div>
    </header>
    <section class="ev-comp-g">${Object.entries(inf.competencias || {}).filter(([, v]) => v != null).map(([k, v]) => `<div class="ev-bt"><span>${COMP[k] || k}</span><div class="ev-c-b"><i style="width:${v}%;background:${color(v)}"></i></div><b>${v}</b></div>`).join("")}</section>
    ${inf.comunicacion ? comunicacionHTML(inf.comunicacion) : ""}
    <section class="ev-dos"><div class="ev-caja ok"><h2>Lo que hiciste bien</h2><ul>${(inf.fortalezas || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
      <div class="ev-caja mej"><h2>Qué mejorar</h2><ul>${(inf.mejoras || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div></section>
    <section><h2 class="ev-h2">Pregunta por pregunta</h2>
      ${inf.preguntas.map((x, i) => `<details class="ev-pq" ${i === 0 ? "open" : ""}><summary><span class="ev-pq-n" style="--c:${color(x.puntaje)}">${x.puntaje}</span><span><small>${x.depurar ? "Prueba de software" : TIPOS[x.tipo] || x.tipo}</small>${esc(x.pregunta)}</span></summary>
        <div class="ev-pq-c"><h3>Tu respuesta</h3>${x.tipo === "codigo" ? `<pre>${esc(x.respuesta || "(no entregaste código)")}</pre>` : `<p class="ev-tuya" style="white-space:pre-line">${esc(x.respuesta) || "<i>(sin respuesta)</i>"}</p>`}${x.respuesta_empresa ? `<h3>Lo que te respondió ${esc(e.entrevistador?.nombre || "la empresa")}</h3><p class="ev-tuya" style="white-space:pre-line">${esc(x.respuesta_empresa)}</p>` : ""}
          <h3>Comentario de ${esc(e.entrevistador?.nombre || "Codi")}</h3><p>${esc(x.comentario)}</p>
          ${x.faltan?.length ? `<p class="ev-faltan">Te faltó mencionar: ${x.faltan.map((f) => `<span>${esc(f)}</span>`).join("")}</p>` : ""}
          ${x.modelo ? `<h3>Así la respondería un gran candidato</h3><p class="ev-modelo">${esc(x.modelo)}</p>` : ""}
          ${x.consejo ? `<p class="ev-consejo">💡 ${esc(x.consejo)}</p>` : ""}</div></details>`).join("")}
    </section>
    <div class="ev-fin"><a class="bj" href="/pages/practica.html#entrevistas">🎤 Hacer otra entrevista</a>
      <a class="bj sec" href="/pages/practica.html#retos">🧩 Practicar retos de código</a>
      <button type="button" class="bj sec" id="imprimir">🖨️ Guardar en PDF</button>
      <button type="button" class="bj sec ev-borrar" id="borrarEnt">🗑 Borrar esta entrevista</button></div>
  </article>`;
  $("imprimir").onclick = () => { document.querySelectorAll(".ev-pq").forEach((d) => { d.open = true; }); print(); };
  $("borrarEnt").onclick = async () => {
    if (!confirm("¿Borrar esta entrevista y su informe? No se puede deshacer.")) return;
    try { await api(`/api/entrevistas/${id}`, undefined, "DELETE"); location.replace("/pages/practica.html#entrevistas"); }
    catch (x) { alert(x.message); }
  };
  scrollTo({ top: 0 });
}

function comunicacionHTML(c) {
  const mul = Object.entries(c.muletillas || {});
  const tarjeta = (ic, titulo, valor, nota, bien) => `<div class="ev-cm ${bien ? "bien" : "ojo"}"><span>${ic}</span><b>${valor}</b><small>${titulo}</small><p>${nota}</p></div>`;
  return `<section><h2 class="ev-h2">Cómo te comunicaste</h2><div class="ev-cms">
    ${tarjeta("📝", "palabras por respuesta", c.palabras_promedio, c.palabras_promedio < 30 ? "Respuestas cortas: desarrolla más con ejemplos." : c.palabras_promedio > 220 ? "Muy largas: ve más al grano." : "Buen largo: ni muy cortas ni muy largas.", c.palabras_promedio >= 30 && c.palabras_promedio <= 220)}
    ${tarjeta("⏱", "por respuesta", c.segundos_promedio ? mmss(c.segundos_promedio) : "—", c.segundos_promedio > 240 ? "Te tomaste bastante: en voz alta apunta a 1–2 minutos." : "Buen ritmo.", !(c.segundos_promedio > 240))}
    ${tarjeta("📖", "respuestas con ejemplo real", `${c.ejemplos}/${c.preguntas_con_ejemplo || 0}`, c.ejemplos >= Math.max(1, Math.ceil((c.preguntas_con_ejemplo || 0) / 2)) ? "Usaste ejemplos concretos: eso convence." : "Cuenta situaciones reales (método STAR).", c.ejemplos >= Math.max(1, Math.ceil((c.preguntas_con_ejemplo || 0) / 2)))}
    ${tarjeta("💬", "muletillas", mul.length ? mul.reduce((s, [, n]) => s + n, 0) : 0, mul.length ? `Más usadas: ${mul.map(([m, n]) => `«${esc(m)}» ×${n}`).join(", ")}` : "¡Sin muletillas! Hablaste claro.", mul.reduce((s, [, n]) => s + n, 0) < 4)}
    ${tarjeta("❓", "preguntas que hiciste al final", c.preguntas_al_final, c.preguntas_al_final >= 2 ? "Mostraste interés por la empresa." : "Lleva 2 o 3 preguntas preparadas para el final.", c.preguntas_al_final >= 2)}
  </div></section>`;
}

// --------------------------------------------------------------------------------------------- arranque ----
try { e = (await api(`/api/entrevistas/${id}`)).entrevista; }
catch (x) { $("cuerpo").innerHTML = `<p class="ev-cargando">${esc(x.message)} <a href="/pages/practica.html#entrevistas">Volver</a></p>`; throw x; }
cabecera();
if (e.estado === "terminada") pintarInforme();
else if (e.estado !== "en_curso") pintarInforme();
else {
  const saludo = sessionStorage.getItem(`cc_entrevista_saludo_${id}`) || (e.respondidas ? "Hola de nuevo. Sigamos donde íbamos." : "");
  sessionStorage.removeItem(`cc_entrevista_saludo_${id}`);
  conectarModo();
  if (modo === "llamada") await salaDeEspera();
  pintarSala();
  if (saludo) {
    historial.push({ quien: "codi", texto: saludo, animo: "saludo" });
    pintarConversacion();
    if (modo === "llamada") { codiGrande("saludo"); await hablar(saludo); }
    else { hablar(saludo); await new Promise((ok) => setTimeout(ok, 1200)); }
  }
  await mostrarPregunta(null);
}

/** Antes de entrar: vista previa como en una videollamada (y el toque que permite la voz en el navegador). */
function salaDeEspera() {
  return new Promise((ok) => {
    $("pie").hidden = true;
    $("cuerpo").innerHTML = `<section class="ev-espera">
      <div class="ev-espera-codi">${codiSVG("saludo", { tam: 0, accesorio: TRAJE })}</div>
      <h1>${esc(e.entrevistador?.nombre || "Codi")} te está esperando</h1>
      <p>${esc(e.entrevistador?.cargo || "Entrevistador")} · ${esc(e.empresa || "")}${e.empresa === "CódigoCamp Labs" ? ' <span class="ev-ficticia">empresa de práctica</span>' : ""}<br>Entrevista para <b>${esc(e.rol_nombre)}</b> · ${e.total} preguntas</p>
      <ul class="ev-tips"><li>🎙️ Responde <b>hablando</b>, como en una entrevista de verdad${puedeEscuchar ? "" : " (en este navegador tendrás que escribir)"}.</li>
        <li>🧑‍💼 Cuenta ejemplos reales: situación, lo que hiciste y el resultado.</li>
        <li>🤫 Busca un lugar tranquilo. Solo se usa tu voz: no necesitas cámara.</li></ul>
      <div class="ev-espera-acc">
        ${puedeEscuchar ? `<label class="ev-auto"><input type="checkbox" id="autoMic" ${autoMic ? "checked" : ""}> Conversación automática: me escucha cuando termina de hablar y toma mi respuesta cuando hago silencio</label>` : ""}
      </div>
      <button type="button" class="ev-unirse" id="unirse">📹 Unirme a la llamada</button>
      <button type="button" class="ev-link" id="aChat">Prefiero hacerla por chat</button>
    </section>`;
    if ($("autoMic")) $("autoMic").onchange = (ev) => { autoMic = ev.target.checked; localStorage.setItem("cc_entrevista_automic", autoMic ? "1" : "0"); };
    $("unirse").onclick = () => {
      // desbloquea la voz del navegador con este toque
      try { if (!vozNativa && "speechSynthesis" in window) { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); } } catch { /* nada */ }
      ok();
    };
    $("aChat").onclick = () => { modo = "chat"; localStorage.setItem("cc_entrevista_modo", "chat"); conectarModo(); ok(); };
  });
}

function conectarModo() {
  let b = $("modoB");
  if (!b) {
    $("terminar").insertAdjacentHTML("beforebegin", '<button type="button" class="ev-modo" id="modoB"></button>');
    b = $("modoB");
  }
  b.innerHTML = modo === "llamada" ? "💬 <span>Chat</span>" : "📹 <span>Llamada</span>";
  b.title = modo === "llamada" ? "Cambiar a entrevista por chat" : "Cambiar a videollamada";
  b.onclick = () => {
    if (enviando || !e || e.estado !== "en_curso") return;
    Escucha.parar(); callarVoz();
    modo = modo === "llamada" ? "chat" : "llamada";
    localStorage.setItem("cc_entrevista_modo", modo);
    conectarModo();
    pintarSala();
    const q = e.pregunta;
    document.body.classList.toggle("con-codigo", modo === "llamada" && q.tipo === "codigo");
    if (q.tipo === "codigo") pieCodigo(q); else if (modo === "llamada") { codiGrande("feliz"); pieLlamada(q); subtitulo(q.texto); } else { avatar("pensando"); pieTexto(q); }
  };
}
addEventListener("beforeunload", (ev) => { if (e?.estado === "en_curso" && e.respondidas) { ev.preventDefault(); ev.returnValue = ""; } });
