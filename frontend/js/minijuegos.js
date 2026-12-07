// 🎮 Minijuegos: carrera de mecanografía (texto real) y carrera de código contra Bit, Byte y Pixel,
// «Ordena el código» y «¿Qué imprime?». Las primeras partidas del día dan XP; los récords se comparan con tus amigos.
import { mascotaPrincipal } from "/js/mascotas.js";
import { iniciar, api, esc, aviso, actualizarStats } from "/js/app.js";
import { codiSVG } from "/js/codi.js";
import { sonar, vibrar } from "/js/sonidos.js";
import { BUGS, CODIGOS, CODIGOS_DIFICIL, CODIGOS_FACIL, COMPLETA, IMPRIME, ORDENAR, PAREJAS, TEXTOS, TEXTOS_DIFICIL, TEXTOS_FACIL, VERDADERO } from "/js/minijuegos-banco.js";
import { conTecladoFisico, crearGuia, dedoDeCaracter } from "/js/teclado-guia.js";
import { CORREDORES, POR_ID, corredorSVG, libre } from "/js/corredores.js";

await iniciar("minijuegos");
const $ = (id) => document.getElementById(id);
const azar = (lista) => lista[Math.floor(Math.random() * lista.length)];
const revolver = (lista) => { const a = [...lista]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let info = null;

const JUEGOS = [
  { id: "carrera_texto", emoji: "🏁", nombre: "Carrera de mecanografía", texto: "Escribe un texto real lo más rápido que puedas, elige fácil, medio o difícil y gánales a los demás.", unidad: "PPM", c1: "#22c55e", c2: "#0ea5e9" },
  { id: "mecanografia", emoji: "⌨️", nombre: "Mecanografía libre", texto: "Como Mecanet: elige el tiempo (de 1 minuto a horas o sin límite), qué practicar y la dificultad. Al final, tu nota.", unidad: "PPM", c1: "#0ea5e9", c2: "#6366f1" },
  { id: "carrera_codigo", emoji: "💻", nombre: "Carrera de código", texto: "Lo mismo, pero con código de verdad: Python, JavaScript, HTML, CSS y SQL.", unidad: "PPM", c1: "#8b5cf6", c2: "#ec4899" },
  { id: "ordenar", emoji: "🧩", nombre: "Ordena el código", texto: "Las líneas están revueltas: ponlas en orden para que el programa funcione.", unidad: "pts", c1: "#14b8a6", c2: "#22c55e" },
  { id: "imprime", emoji: "🖨️", nombre: "¿Qué imprime?", texto: "Mira el código y elige lo que sale en pantalla.", unidad: "pts", c1: "#3b82f6", c2: "#06b6d4", tiempo: "60 s" },
  { id: "bug", emoji: "🐞", nombre: "Caza el bug", texto: "Toca la línea que tiene el error. ¡Rápido!", unidad: "pts", c1: "#ef4444", c2: "#f97316", tiempo: "60 s" },
  { id: "completa", emoji: "✍️", nombre: "Completa el código", texto: "Elige la palabra que falta en cada código.", unidad: "pts", c1: "#f59e0b", c2: "#eab308", tiempo: "60 s" },
  { id: "verdadero", emoji: "⚡", nombre: "Verdadero o falso", texto: "¿Es cierto o no? Las rachas dan puntos extra.", unidad: "pts", c1: "#a855f7", c2: "#6366f1", tiempo: "60 s" },
  { id: "parejas", emoji: "🃏", nombre: "Parejas", texto: "Voltea las cartas y une cada concepto con lo que significa.", unidad: "pts", c1: "#ec4899", c2: "#f43f5e" },
];

// 🎨 Íconos propios de cada juego (dibujos originales y animados, no emojis)
const ICONO_JUEGO = {
  ciudad: `<rect x="6" y="28" width="12" height="26" rx="2" fill="#0b1220" stroke="#fff" stroke-width="2"/><rect x="20" y="16" width="14" height="38" rx="2" fill="#0b1220" stroke="#fff" stroke-width="2"/><rect x="36" y="24" width="12" height="30" rx="2" fill="#0b1220" stroke="#fff" stroke-width="2"/>
    ${[[9, 33], [9, 41], [23, 22], [23, 30], [23, 38], [28, 26], [39, 30], [39, 38]].map(([x, y], k) => `<rect class="ij-tecla" style="animation-delay:${k * .2}s" x="${x}" y="${y}" width="4" height="4" fill="#fde68a"/>`).join("")}
    <g class="ij-pin"><path d="M52 6a8 8 0 0 1 8 8c0 6-8 14-8 14s-8-8-8-14a8 8 0 0 1 8-8z" fill="#ef4444" stroke="#fff" stroke-width="2"/><circle cx="52" cy="14" r="3" fill="#fff"/></g><path d="M2 56h60" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`,
  mecanografia: `<rect x="4" y="16" width="56" height="34" rx="7" fill="#0b1220" stroke="#fff" stroke-width="2.5"/>${[0, 1, 2].map((f) => Array.from({ length: 8 - f }, (_, k) => `<rect class="ij-tecla" style="animation-delay:${((k * 3 + f * 5) % 9) * .18}s" x="${9 + f * 3 + k * 6}" y="${21 + f * 8}" width="4.6" height="5.5" rx="1.2" fill="#e2e8f0"/>`).join("")).join("")}<rect x="18" y="44" width="28" height="3.5" rx="1.5" fill="#e2e8f0"/>`,
  ordenar: `${[0, 1, 2, 3].map((k) => `<g class="ij-linea" style="animation-delay:${k * .25}s"><rect x="10" y="${10 + k * 12}" width="44" height="9" rx="3" fill="#0b1220" stroke="#fff" stroke-width="2"/><rect x="14" y="${13 + k * 12}" width="${[22, 30, 16, 26][k]}" height="3" rx="1.5" fill="${["#5ef2ff", "#b8ff3c", "#ffd166", "#ff5ec4"][k]}"/></g>`).join("")}<path d="M58 14v34m-4-4 4 4 4-4" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/>`,
  imprime: `<rect x="6" y="8" width="52" height="40" rx="7" fill="#0b1220" stroke="#fff" stroke-width="2.5"/><path d="M13 20l6 5-6 5" stroke="#b8ff3c" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="23" y="27" width="18" height="3.5" rx="1.5" fill="#5ef2ff"/>
    <rect class="ij-cursor" x="44" y="27" width="7" height="3.5" fill="#b8ff3c"/><path d="M22 56h20M32 48v8" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
  bug: `<g class="ij-bicho"><ellipse cx="32" cy="36" rx="12" ry="15" fill="#0b1220" stroke="#fff" stroke-width="2.5"/><path d="M32 22v29" stroke="#fff" stroke-width="2"/><circle cx="32" cy="18" r="7" fill="#0b1220" stroke="#fff" stroke-width="2.5"/>
    <path d="M27 12l-4-6M37 12l4-6M20 30H10M20 40H9M22 49l-8 6M44 30h10M44 40h11M42 49l8 6" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/><circle cx="29" cy="17" r="1.8" fill="#ffd166"/><circle cx="35" cy="17" r="1.8" fill="#ffd166"/></g>
    <circle class="ij-mira" cx="32" cy="36" r="20" fill="none" stroke="#ff5a6e" stroke-width="2.5" stroke-dasharray="6 5"/>`,
  completa: `<rect x="6" y="10" width="52" height="44" rx="7" fill="#0b1220" stroke="#fff" stroke-width="2.5"/><rect x="12" y="18" width="14" height="4" rx="2" fill="#5ef2ff"/><rect class="ij-hueco" x="29" y="16" width="18" height="8" rx="2" fill="none" stroke="#ffd166" stroke-width="2" stroke-dasharray="3 2"/>
    <rect x="12" y="30" width="30" height="4" rx="2" fill="#b8ff3c"/><rect x="12" y="42" width="22" height="4" rx="2" fill="#ff5ec4"/><path class="ij-lapiz" d="M44 50l12-12 4 4-12 12h-4z" fill="#ffd166" stroke="#0b1220" stroke-width="1.5"/>`,
  verdadero: `<rect x="6" y="12" width="52" height="18" rx="9" fill="#0b1220" stroke="#b8ff3c" stroke-width="2.5"/><circle class="ij-switch" cx="49" cy="21" r="6" fill="#b8ff3c"/><path d="M13 21l3 3 6-6" stroke="#b8ff3c" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <rect x="6" y="36" width="52" height="18" rx="9" fill="#0b1220" stroke="#ff5a6e" stroke-width="2.5"/><circle cx="15" cy="45" r="6" fill="#ff5a6e"/><path d="M44 41l8 8m0-8l-8 8" stroke="#ff5a6e" stroke-width="2.5" stroke-linecap="round"/>`,
  parejas: `<g class="ij-carta1"><rect x="6" y="12" width="24" height="34" rx="5" fill="#0b1220" stroke="#fff" stroke-width="2.5"/><text x="18" y="34" font-size="13" font-weight="900" fill="#5ef2ff" text-anchor="middle" font-family="ui-monospace,monospace">if</text></g>
    <g class="ij-carta2"><rect x="34" y="18" width="24" height="34" rx="5" fill="#fff" stroke="#fff" stroke-width="2.5"/><path d="M40 35h12M46 29l6 6-6 6" stroke="#ec4899" stroke-width="2.5" fill="none" stroke-linecap="round"/></g><path class="ij-chispa" d="M32 6l1.6 4 4 1.6-4 1.6L32 17l-1.6-3.8-4-1.6 4-1.6z" fill="#ffd166"/>`,
};
const iconoJuego = (j, tam = 64) => (ICONO_JUEGO[j.id] ? `<svg class="ij" viewBox="0 0 64 64" width="${tam}" height="${tam}" aria-hidden="true">${ICONO_JUEGO[j.id]}</svg>` : j.emoji);

// --------------------------------------------------------------------------------------------- menú ----
async function menu() {
  info = await api("/api/minijuegos/");
  $("mjJuego").hidden = true; $("mjMenu").hidden = false; $("mjJuego").onclick = null;
  $("mjSub").textContent = "Aprende jugando: carreras, contrarreloj y juegos para pensar. Ganar da más XP y diamantes.";
  const dia = JUEGOS.find((j) => j.id === info.juego_del_dia);
  const quedan = Math.max(0, info.max_premiadas - info.premiadas);
  const tile = (j) => {
    const r = info.records[j.id];
    const rank = (info.ranking[j.id] || []).slice(0, 3);
    const delDia = info.juego_del_dia === j.id;
    const carrera = j.id.startsWith("carrera");
    const pd = r?.por_dificultad || {};
    const arte = carrera
      ? `<div class="mj-mini-pista">${["bit", "pixel", info.corredor || "codi"].map((id, k) => `<span class="mj-mini-car" style="animation-delay:-${k * 1.3}s;animation-duration:${3.4 + k * .7}s;top:${2 + k * 32}%">${corredorSVG(id, 34)}</span>`).join("")}<i class="mj-mini-meta"></i></div>`
      : `<span class="mj-tile-ic">${iconoJuego(j, 68)}</span>`;
    return `<article class="mj-tile${carrera ? " grande" : ""}${delDia ? " del-dia" : ""}" style="--c1:${j.c1};--c2:${j.c2}">
      <div class="mj-tile-arte">${arte}${delDia ? '<span class="mj-dia">Premio doble hoy</span>' : ""}${j.tiempo ? `<span class="mj-dur">⏱ ${j.tiempo}</span>` : ""}</div>
      <div class="mj-tile-cuerpo"><h3>${j.nombre}</h3><p>${j.texto}</p>
        ${carrera && Object.keys(pd).length ? `<div class="mj-difs">${[["facil", "🟢"], ["medio", "🟡"], ["dificil", "🔴"]].map(([k, e]) => `<span title="Récord en ${k}">${e} ${pd[k] ? `${pd[k]} PPM` : "—"}</span>`).join("")}</div>` : ""}
        ${rank.length > 1 ? `<ol class="mj-rank">${rank.map((x, n) => `<li class="${x.yo ? "yo" : ""}">${["🥇", "🥈", "🥉"][n]} ${esc(x.nombre)} · ${x.mejor}</li>`).join("")}</ol>` : ""}
        <div class="mj-tile-pie"><span class="mj-chip">${r ? `Récord: ${r.mejor} ${j.unidad}` : "Sin jugar"}</span><button class="bj" type="button" data-jugar="${j.id}">Jugar</button></div></div></article>`;
  };
  const grupo = (t, ids, clase = "") => `<h2 class="mj-grupo">${t}</h2><div class="mj-rejilla ${clase}">${JUEGOS.filter((j) => ids.includes(j.id)).map(tile).join("")}</div>`;
  $("mjMenu").innerHTML = `<section class="mj-hero">
      <div class="mj-hero-pet">${mascotaPrincipal(quedan ? "saludo" : "celebra", { tam: 92 })}</div>
      <div class="mj-hero-txt"><b>${quedan ? "Minijuegos de hoy" : "Ya tienes los premios de hoy"}</b>
        <p>${quedan ? `Te quedan <b>${quedan}</b> partida${quedan === 1 ? "" : "s"} con premio hoy.` : "Puedes seguir jugando para batir tus récords."}</p>
        <div class="mj-premios" aria-label="Partidas con premio: ${info.premiadas} de ${info.max_premiadas}">${Array.from({ length: info.max_premiadas }, (_, k) => `<i class="${k < info.premiadas ? "on" : ""}"></i>`).join("")}<span>🎁</span></div></div>
      ${dia ? `<button type="button" class="mj-destacado" data-jugar="${dia.id}" style="--c1:${dia.c1};--c2:${dia.c2}"><small>Juego del día · premio doble</small><span class="mj-dest-ic">${dia.id.startsWith("carrera") ? dia.emoji : iconoJuego(dia, 48)}</span><b>${dia.nombre}</b><em>Jugar →</em></button>` : ""}
    </section>
    ${grupo("Carreras y mecanografía", ["carrera_texto", "carrera_codigo", "mecanografia"], "tres")}
    ${grupo("Contrarreloj", ["imprime", "bug", "completa", "verdadero"])}
    ${grupo("Para pensar", ["ordenar", "parejas"])}`;
}
$("mjMenu").addEventListener("click", (e) => { const b = e.target.closest("[data-jugar]"); if (b) jugar(b.dataset.jugar); });

function jugar(id) {
  $("mjMenu").hidden = true; $("mjJuego").hidden = false;
  ({ mecanografia: elegirLibre, carrera_texto: () => elegirCorredor(false), carrera_codigo: () => elegirCorredor(true), ordenar, parejas, bug: cazaBug,
     verdadero: () => quiz("verdadero", VERDADERO, "¿Verdadero o falso?", "⚡"), imprime: () => quiz("imprime", IMPRIME, "¿Qué sale en pantalla?", "🖨️"), completa: () => quiz("completa", COMPLETA, "¿Qué va en el espacio ___?", "✍️") })[id]();
}

async function terminar(juego, resultado, titulo, detalle, extra = "", op = {}) {
  let r = null;
  try { r = await api("/api/minijuegos/resultado", { juego, ...resultado }); } catch (e) { aviso(e.message, true); }
  const premio = r && (r.xp || r.diamantes) ? `${r.del_dia ? "⭐ Juego del día: premio doble · " : ""}+${r.xp} XP${r.diamantes ? ` · +${r.diamantes} 💎` : ""}` : "Sin premio (ya jugaste las partidas con premio de hoy)";
  $("mjJuego").innerHTML = `<div class="mj-fin"><div class="mj-fin-codi">${mascotaPrincipal(resultado.posicion === 1 || resultado.puntos >= 60 ? "celebra" : "feliz", { tam: 120 })}</div>
    <h2>${titulo}</h2><p class="mj-sub">${detalle}</p>${extra}${r?.record ? '<p class="mj-record">🏆 ¡Nuevo récord!</p>' : ""}<p class="mj-premio">${premio}</p>
    <div class="mj-fin-btn"><button class="bj" type="button" data-otra>${op.otraTexto || "Jugar otra vez"}</button>${op.cambiar ? '<button class="btn" type="button" data-cambiar>Cambiar dificultad</button>' : ""}<button class="btn ghost" type="button" data-menu>Volver</button></div></div>`;
  if (r?.record) import("/js/celebracion.js").then((m) => m.confeti(70)).catch(() => {});
  $("mjJuego").querySelector("[data-otra]").onclick = () => (op.revancha ? op.revancha() : jugar(juego));
  const cb = $("mjJuego").querySelector("[data-cambiar]"); if (cb) cb.onclick = () => op.cambiar();
  $("mjJuego").querySelector("[data-menu]").onclick = () => menu();
  if (r?.desafios_completados?.length) import("/js/cofres.js").then((m) => m.abrirPremiosNuevos(r.desafios_completados)).catch(() => {});
  api("/api/progreso/").then(actualizarStats).catch(() => {});
}

// ------------------------------------------------------------------------------------------- carreras ----
const FACTORES = [0.72, 0.95, 1.15];   // rival lento, parejo y rápido
// 🟢🟡🔴 Dificultad de las carreras (la eliges tú): textos, velocidad de los rivales y ayudas
const DIFICULTADES = {
  facil: { nombre: "Fácil", emoji: "🟢", desc: "Frases cortas sin tildes ni mayúsculas, rivales tranquilos y el teclado te guía con el dedo que va.", rivales: 0.62, minimo: 10, objetivo: 100 },
  medio: { nombre: "Medio", emoji: "🟡", desc: "Textos normales; las tildes son opcionales. Rivales a tu nivel.", rivales: 1, minimo: 18, objetivo: 160 },
  dificil: { nombre: "Difícil", emoji: "🔴", desc: "Textos largos con signos, números y mayúsculas; las tildes cuentan. Rivales rápidos y sin guía.", rivales: 1.28, minimo: 30, objetivo: 220 },
};
// ⌨️ Mecanografía libre (como Mecanet): eliges cuánto tiempo (de 1 minuto a horas, o sin límite) y qué practicar
const DURACIONES = [[60, "1 min"], [120, "2 min"], [300, "5 min"], [600, "10 min"], [900, "15 min"], [1800, "30 min"], [3600, "1 hora"], [7200, "2 horas"], [0, "∞ Sin límite"]];
const palabrasDe = (letras, n = 12, min = 2, max = 5) => Array.from({ length: n }, () => Array.from({ length: min + Math.floor(Math.random() * (max - min + 1)) }, () => letras[Math.floor(Math.random() * letras.length)]).join("")).join(" ");
const COMUNES = "casa perro agua mesa libro cielo tarde noche dia sol luna mano pie ojo boca papel lapiz teclado pantalla codigo dato valor lista texto clase objeto red web pagina boton menu juego tiempo mundo ciudad calle amigo familia escuela trabajo idea forma color verde azul rojo grande rapido lento nuevo viejo bueno feliz ahora siempre nunca mucho poco aqui alla".split(" ");
const CONTENIDOS = {
  textos: { nombre: "Textos", emoji: "📖", desc: "Frases y párrafos reales, uno tras otro." },
  palabras: { nombre: "Palabras", emoji: "🔤", desc: "Palabras comunes sueltas, para soltar los dedos.", generar: (d) => Array.from({ length: 14 }, () => azar(COMUNES)).map((w, k) => (d === "dificil" && k % 4 === 0 ? w[0].toUpperCase() + w.slice(1) : w)).join(" ") },
  guia: { nombre: "Fila guía", emoji: "🏠", desc: "a s d f · j k l ñ: la fila donde descansan tus dedos.", generar: (d) => palabrasDe(d === "facil" ? "asdfjklñ" : "asdfghjklñ") },
  superior: { nombre: "Fila de arriba", emoji: "⬆️", desc: "q w e r t y u i o p con la fila guía.", generar: (d) => palabrasDe(d === "facil" ? "qwertyuiop" : "qwertyuiopasdfjkl") },
  inferior: { nombre: "Fila de abajo", emoji: "⬇️", desc: "z x c v b n m , . con la fila guía.", generar: (d) => palabrasDe(d === "facil" ? "zxcvbnm" : "zxcvbnmasdfjkl,.") },
  numeros: { nombre: "Números y signos", emoji: "🔢", desc: "Números, operaciones y signos de código.", generar: (d) => Array.from({ length: 10 }, () => { const a = 1 + Math.floor(Math.random() * 99), b = 1 + Math.floor(Math.random() * 99);
    return azar(d === "facil" ? [`${a}`, `${a} ${b}`, `${a}0`] : [`${a} + ${b} = ${a + b}`, `x = ${a};`, `(${a}, ${b})`, `${a}%`, `$${a}.${b}`, `[${a}, ${b}]`, `#${a}`, `a[${a}] != ${b}`]); }).join(" ") },
  codigo: { nombre: "Código", emoji: "💻", desc: "Python, JavaScript, HTML, CSS y SQL de verdad." },
};
const difGuardada = () => { try { return DIFICULTADES[localStorage.getItem("cc_mj_dif")] ? localStorage.getItem("cc_mj_dif") : "medio"; } catch { return "medio"; } };

/** Antes de la carrera: elige tu personaje (algunos se desbloquean jugando). */
function elegirCorredor(codigo) {
  const stats = { mejorPpm: info?.mejor_ppm || 0, ganadas: info?.ganadas || 0, nivel: info?.nivel || 1 };
  let elegido = POR_ID[info?.corredor] && libre(POR_ID[info.corredor], stats) ? info.corredor : "codi";
  let dif = difGuardada();
  const pintar = () => {
    $("mjJuego").innerHTML = `<div class="mj-elegir"><div class="mj-top"><button class="btn sm ghost" type="button" data-menu>Salir</button><b>Elige la dificultad y tu personaje</b></div>
      <div class="mj-dif" role="radiogroup" aria-label="Dificultad">${Object.entries(DIFICULTADES).map(([k, d]) => `<button type="button" role="radio" aria-checked="${k === dif}" class="mj-dif-b d-${k}${k === dif ? " on" : ""}" data-dif="${k}"><b>${d.emoji} ${d.nombre}</b><small>${esc(d.desc)}</small></button>`).join("")}</div>
      <div class="mj-personajes">${CORREDORES.map((c) => { const ok = libre(c, stats); return `<button type="button" class="mj-pj${c.id === elegido ? " on" : ""}" data-pj="${c.id}" ${ok ? "" : "disabled"}>
        <span class="mj-pj-img">${corredorSVG(c.id, 64)}</span><b>${esc(c.nombre)}</b><span class="mj-modo">${esc(c.modo || "")}</span><small>${ok ? esc(c.desc) : `🔒 ${esc(c.requisito.texto)}`}</small></button>`; }).join("")}</div>
      <div class="mj-dice"><span>${corredorSVG(elegido, 54)}</span><p>“${esc(POR_ID[elegido].frase || "")}”</p></div>
      <button class="bj mj-correr" type="button" data-correr>Correr con ${esc(POR_ID[elegido].nombre)}</button></div>`;
    $("mjJuego").querySelector("[data-menu]").onclick = () => menu();
  };
  pintar();
  $("mjJuego").onclick = (e) => {
    const b = e.target.closest("[data-pj]");
    if (b && !b.disabled) { elegido = b.dataset.pj; sonar("toque"); pintar(); }
    const d = e.target.closest("[data-dif]");
    if (d) { dif = d.dataset.dif; try { localStorage.setItem("cc_mj_dif", dif); } catch { /* nada */ } sonar("toque"); pintar(); }
    if (e.target.closest("[data-correr]")) {
      $("mjJuego").onclick = null;
      if (elegido !== info?.corredor) {
        api("/api/minijuegos/corredor", { id: elegido }).then(() => { try { new BroadcastChannel("codigocamp").postMessage({ tipo: "corredor", id: elegido }); } catch { /* navegador viejo */ } }).catch(() => {});
        if (info) info.corredor = elegido;
      }
      carrera(codigo, elegido, dif);
    }
  };
}
const sinTilde = (c) => c.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const AUTO = new Set(["¿", "¡"]);   // se saltan solos (no todos los teclados los tienen a mano)

function elegirLibre() {
  const g = (k, def) => { try { return localStorage.getItem(k) ?? def; } catch { return def; } };
  let seg = Number(g("cc_mj_libre_t", "120")), cont = CONTENIDOS[g("cc_mj_libre_c", "textos")] ? g("cc_mj_libre_c", "textos") : "textos", dif = difGuardada();
  const pintar = () => {
    $("mjJuego").innerHTML = `<div class="mj-elegir mj-libre-elegir"><div class="mj-top"><button class="btn sm ghost" type="button" data-menu>Salir</button><b>Mecanografía libre</b></div>
      <h3 class="mj-paso"><span>1</span> Tiempo</h3><div class="mj-tiempos">${DURACIONES.map(([s, t]) => `<button type="button" class="mj-t${s === seg ? " on" : ""}" data-seg="${s}">${t}</button>`).join("")}</div>
      <h3 class="mj-paso"><span>2</span> Qué practicar</h3><div class="mj-conts">${Object.entries(CONTENIDOS).map(([k, c]) => `<button type="button" class="mj-cont${k === cont ? " on" : ""}" data-cont="${k}"><span>${c.emoji}</span><b>${c.nombre}</b><small>${c.desc}</small></button>`).join("")}</div>
      <h3 class="mj-paso"><span>3</span> Dificultad</h3><div class="mj-dif">${Object.entries(DIFICULTADES).map(([k, d]) => `<button type="button" class="mj-dif-b d-${k}${k === dif ? " on" : ""}" data-dif="${k}"><b>${d.emoji} ${d.nombre}</b><small>${esc(d.desc)}</small></button>`).join("")}</div>
      <button class="bj mj-correr" type="button" data-empezar>Empezar · ${DURACIONES.find(([s]) => s === seg)?.[1] || "2 min"}</button>
      <p class="mj-ayuda" style="text-align:center">Puedes pausar cuando quieras. Al final verás tu nota, tus pulsaciones por minuto y las teclas que más fallaste.</p></div>`;
  };
  pintar();
  $("mjJuego").onclick = (e) => {
    const t = e.target.closest("[data-seg]"), c = e.target.closest("[data-cont]"), d = e.target.closest("[data-dif]");
    try {
      if (t) { seg = Number(t.dataset.seg); localStorage.setItem("cc_mj_libre_t", String(seg)); }
      if (c) { cont = c.dataset.cont; localStorage.setItem("cc_mj_libre_c", cont); }
      if (d) { dif = d.dataset.dif; localStorage.setItem("cc_mj_dif", dif); }
    } catch { /* nada */ }
    if (t || c || d) { sonar("toque"); pintar(); return; }
    if (e.target.closest("[data-menu]")) { $("mjJuego").onclick = null; menu(); return; }
    if (e.target.closest("[data-empezar]")) { $("mjJuego").onclick = null; carrera(cont === "codigo", info?.corredor || "codi", dif, { segundos: seg, contenido: cont }); }
  };
}

// libre = { segundos (0 = sin límite), contenido }: mecanografía libre como en Mecanet (sin rivales, el texto no se acaba)
function carrera(codigo, yo = "codi", dif = "medio", libre = null) {
  const juego = libre ? "mecanografia" : codigo ? "carrera_codigo" : "carrera_texto";
  const D = DIFICULTADES[dif] || DIFICULTADES.medio;
  if (libre) codigo = libre.contenido === "codigo";
  const banco = codigo ? { facil: CODIGOS_FACIL, medio: CODIGOS, dificil: CODIGOS_DIFICIL }[dif] : { facil: TEXTOS_FACIL, medio: TEXTOS, dificil: TEXTOS_DIFICIL }[dif];
  const trozo = () => (libre && CONTENIDOS[libre.contenido]?.generar ? CONTENIDOS[libre.contenido].generar(dif) : codigo ? azar(banco).codigo : azar(banco));
  const pieza = libre ? { lang: CONTENIDOS[libre.contenido]?.nombre || "Texto", codigo: trozo() } : codigo ? azar(banco) : { lang: "Texto", codigo: azar(banco) };
  let texto = pieza.codigo;
  let pausado = 0, pausaDesde = 0, trozos = 1;
  const ahora = () => (pausaDesde || fin || Date.now());
  const transcurrido = () => (inicio ? Math.max(0, ahora() - inicio - pausado) : 0);
  const estricto = dif === "dificil";   // en difícil las tildes y mayúsculas cuentan
  const record = info?.records?.[juego]?.mejor || 0;
  const base = Math.max(D.minimo, Math.min(115, (record ? record * 0.98 : (codigo ? 18 : 24) + (info?.nivel || 1) * 0.5) * D.rivales));
  const otros = revolver(CORREDORES.filter((c) => !["codi", "dorado", yo].includes(c.id))).slice(0, 3);
  const rivales = libre ? [] : otros.map((c, k) => ({ id: c.id, nombre: c.nombre, tono: k * 97, ppm: base * FACTORES[k] * (codigo ? 0.85 : 1), pos: 0, fin: null }));
  const conGuia = conTecladoFisico();
  let guia = null, ultimoCode = null;
  let i = 0, errores = 0, correctos = 0, inicio = 0, fin = null, timer = null, errorAhora = false, racha = 0, mejorRacha = 0;
  const llegadas = [], muestras = [], errPorTecla = {}, errPos = new Set();

  $("mjJuego").innerHTML = `<div class="mj-carrera${libre ? " libre" : ""}"><div class="mj-top"><button class="btn sm ghost" type="button" data-menu>Salir</button>
      <span class="mj-lang">${esc(pieza.lang)} · ${D.emoji} ${D.nombre}</span><div class="mj-stats" aria-live="off"><span title="Tiempo">⏱ <b id="mjT">0:00</b></span><span class="mj-ppm" title="Palabras por minuto"><b id="mjPpm">0</b> PPM</span><span title="Precisión">🎯 <b id="mjPrec">100</b> %</span><span class="mj-racha" id="mjRachaBox" title="Letras seguidas sin error">🔥 <b id="mjRacha">0</b></span></div></div>
    ${libre ? `<div class="mj-libre-panel"><div class="mj-reloj" id="mjReloj" style="--p:0"><div><b id="mjRelojN">${libre.segundos ? `${Math.floor(libre.segundos / 60)}:${String(libre.segundos % 60).padStart(2, "0")}` : "∞"}</b><small>${libre.segundos ? "quedan" : "sin límite"}</small></div></div>
      <div class="mj-libre-info"><b>${esc(pieza.lang)}</b><span id="mjTrozos">${libre.contenido === "textos" ? "Texto" : "Ronda"} 1</span><span class="mj-pet-libre">${corredorSVG(yo, 54, { animo: "feliz" })}</span></div>
      <div class="mj-libre-btns"><button class="btn sm" type="button" id="mjPausa">⏸ Pausa</button><button class="btn sm" type="button" id="mjTerminar">Terminar</button></div></div>` : `<div class="mj-pista">${[{ nombre: "Tú", yo: true, id: yo }, ...rivales].map((r, k) => `<div class="mj-carril${r.yo ? " yo" : ""}"><span class="mj-nom"><em class="mj-lugar" id="mjL${k}">${k + 1}</em>${esc(r.nombre)}<small id="mjP${k}">0 %</small></span>
      <div class="mj-via"><span class="mj-salida"></span><div class="mj-estela" id="mjE${k}"></div><div class="mj-corredor" id="mjC${k}"><span class="mj-nitro" aria-hidden="true"></span>${corredorSVG(r.id, 46)}</div><span class="mj-meta"></span></div></div>`).join("")}</div>`}
    <div class="mj-aviso-carrera" id="mjAvisoC" aria-live="polite"></div>
    <pre class="mj-texto${codigo ? " codigo" : ""}" id="mjTexto"></pre>
    <div class="mj-progreso" aria-hidden="true"><i id="mjBarra"></i></div>
    ${libre && conGuia ? `<div id="mjGuia"${dif === "dificil" ? " hidden" : ""}></div>` : ""}
    <div class="mj-caja-w"><input class="mj-entrada" id="mjEntrada" placeholder="Escribe aquí: si fallas, la letra no entra hasta que pulses la correcta" type="text" inputmode="text" enterkeyhint="enter" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Escribe aquí"><span class="mj-borra" id="mjBorra" hidden>⌫ Borra lo que está en rojo para seguir</span></div>
    <p class="mj-ayuda" id="mjAyuda">Como en Mecanet: si fallas, la letra no se escribe y no hay que borrar nada; pulsa la correcta y sigue (el error sí cuenta). ${conGuia ? "La tecla que sigue se ilumina con el color del dedo que debe pulsarla." : "Toca el texto y escribe con el teclado de tu celular."} ${codigo ? "Enter = nueva línea (los espacios del inicio se ponen solos)." : estricto ? "Aquí las tildes y las mayúsculas cuentan." : "Las tildes son opcionales."}</p>
    ${conGuia ? `<div class="mj-guia-cab"><button type="button" class="btn sm ghost" id="mjVerGuia">${dif === "dificil" ? "⌨️ Mostrar teclado guía" : "⌨️ Ocultar teclado guía"}</button></div>${libre ? "" : `<div id="mjGuia"${dif === "dificil" ? " hidden" : ""}></div>`}` : ""}
    <div class="mj-cuenta" id="mjCuenta"><div class="mj-semaforo"><i class="r on"></i><i class="a"></i><i class="v"></i></div><b id="mjCuentaN">3</b></div></div>`;
  $("mjJuego").querySelector("[data-menu]").onclick = () => { clearInterval(timer); menu(); };
  const entrada = $("mjEntrada");
  const pintarTexto = () => {
    // la palabra actual subrayada, la letra que toca resaltada (roja si te equivocaste)
    const finPal = (() => { let k = i; while (k < texto.length && !/[\s]/.test(texto[k])) k++; return k; })();
    // en mecanografía libre el texto crece sin fin: solo se muestra un trozo alrededor de donde vas
    const desde = libre ? Math.max(0, texto.lastIndexOf(codigo ? "\n" : " ", Math.max(0, iniPal - (codigo ? 90 : 140))) + 1) : 0;
    const hasta = libre ? Math.min(texto.length, finPal + 420) : texto.length;
    guia?.siguiente(texto[i]);
    // como en TypeRacer: lo correcto en verde, la palabra actual resaltada y, si te equivocas, en rojo hasta que lo borres
    const nMal = Math.min(malos.length, Math.max(1, texto.length - i));
    const verde = `${desde ? '<span class="resto">… </span>' : ""}<span class="ok">${esc(texto.slice(desde, iniPal))}</span><span class="ok pal-ok">${esc(texto.slice(iniPal, i))}</span>`;
    $("mjTexto").innerHTML = malos
      ? `${verde}<span class="malo">${esc(texto.slice(i, i + nMal).replace(/\n/g, "↵\n"))}</span><span class="palabra">${esc(texto.slice(i + nMal, Math.max(i + nMal, finPal)))}</span><span class="resto">${esc(texto.slice(Math.max(i + nMal, finPal), hasta))}</span>`
      : `${verde}<span class="cursor${errorAhora ? " fallo" : ""}">${esc(texto[i] === "\n" ? "↵\n" : texto[i] || "")}</span><span class="palabra">${esc(texto.slice(i + 1, finPal))}</span><span class="resto">${esc(texto.slice(Math.max(i + 1, finPal), hasta))}</span>`;
    entrada.classList.toggle("error", Boolean(malos));
    const avisoMal = $("mjBorra"); if (avisoMal) avisoMal.hidden = !malos;
  };
  const saltar = () => {
    while (i < texto.length && (AUTO.has(texto[i]) || (codigo && texto[i] === " " && (i === 0 || /^\s*$/.test(texto.slice(texto.lastIndexOf("\n", i - 1) + 1, i)))))) i++;
  };
  const ppm = () => (inicio ? (correctos / 5) / Math.max(1 / 60, transcurrido() / 60000) : 0);
  const precision = () => Math.round((100 * correctos) / Math.max(1, correctos + errores));
  const mover = () => {
    const pista = $("mjC0")?.parentElement; if (!pista) return;
    const ancho = pista.clientWidth - 56;
    const poner = (k, pos, corriendo) => {
      const pct = Math.min(1, pos / texto.length);
      $(`mjC${k}`).style.transform = `translateX(${ancho * pct}px)`;
      $(`mjC${k}`).classList.toggle("corre", corriendo && pct < 1);
      $(`mjE${k}`).style.width = `${ancho * pct + 20}px`;
      const lugar = llegadas.indexOf(k);
      $(`mjP${k}`).textContent = lugar >= 0 ? ["🥇", "🥈", "🥉", "4.º"][lugar] : `${Math.round(pct * 100)} %`;
    };
    poner(0, i, inicio && !fin && Date.now() - ultimaTecla < 600);
    rivales.forEach((r, k) => poner(k + 1, Math.min(r.pos, texto.length), inicio && !r.fin));
    // puesto en vivo de cada uno (los que ya llegaron, primero)
    const avance = [i, ...rivales.map((r) => Math.min(r.pos, texto.length))];
    const orden = avance.map((v, k) => k).sort((a, b) => { const la = llegadas.indexOf(a), lb = llegadas.indexOf(b); if (la >= 0 || lb >= 0) return (la < 0 ? 99 : la) - (lb < 0 ? 99 : lb); return avance[b] - avance[a]; });
    orden.forEach((k, n) => { const el = $(`mjL${k}`); if (el) { el.textContent = n + 1; el.className = `mj-lugar p${n + 1}`; } });
    $("mjC0")?.classList.toggle("nitro", racha >= 20 && !fin);
    const barra = $("mjBarra"); if (barra) barra.style.width = `${(100 * i) / texto.length}%`;
  };
  let ultimaTecla = 0;
  const avisar = (txt) => { const a = $("mjAvisoC"); if (!a) return; a.textContent = txt; a.classList.remove("ve"); void a.offsetWidth; a.classList.add("ve"); };
  const terminarCarrera = () => {
    fin = Date.now(); clearInterval(timer); entrada.blur();
    const antes = rivales.filter((r) => r.fin && r.fin <= fin).length;
    const posicion = antes + 1;
    llegadas.push(0); mover();
    // podio: tú y los rivales (los que no llegaron, según lo que avanzaron)
    const orden = [...rivales.map((r, k) => ({ k: k + 1, id: r.id, nombre: r.nombre, t: r.fin || Infinity, pos: r.pos })), { k: 0, id: yo, nombre: "Tú", t: fin, pos: texto.length }]
      .sort((a, b) => (a.t - b.t) || (b.pos - a.pos));
    const dice = posicion === 1 ? POR_ID[yo]?.frase : "¡La próxima te gano!";
    const seg = Math.max(1, Math.round(transcurrido() / 1000));
    const linea = (() => {   // tu velocidad durante la carrera
      const xs = muestras.length > 1 ? muestras : [0, Math.round(ppm())];
      const max = Math.max(10, ...xs);
      const pts = xs.map((v, k) => `${(k * 300) / (xs.length - 1)},${60 - (v / max) * 54}`).join(" ");
      return `<div class="mj-grafica"><small>Tu velocidad durante la ${libre ? "sesión" : "carrera"}</small><svg viewBox="0 0 300 64" preserveAspectRatio="none"><polygon points="0,64 ${pts} 300,64" fill="url(#mjGrad)" opacity=".35"/><polyline points="${pts}" fill="none" stroke="#22c55e" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
        <defs><linearGradient id="mjGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22c55e"/><stop offset="1" stop-color="#22c55e" stop-opacity="0"/></linearGradient></defs></svg></div>`;
    })();
    // 📋 Informe como en Mecanet: pulsaciones por minuto, nota de 0 a 10, objetivo de la dificultad y teclas que más fallaste
    const pulsaciones = Math.round((correctos + errores) / Math.max(1 / 60, seg / 60));
    const netas = Math.round(correctos / Math.max(1 / 60, seg / 60));
    const objetivo = Math.round(D.objetivo * (codigo ? 0.75 : 1));
    const pr0 = precision();
    const nota = Math.max(0, Math.min(10, Math.round((Math.min(1.15, netas / objetivo) * 6.5 + Math.max(0, (pr0 - 80) / 20) * 3.5) * 10) / 10));
    const calif = nota >= 9 ? ["Excelente", "#16a34a"] : nota >= 7.5 ? ["Muy bien", "#22c55e"] : nota >= 6 ? ["Bien", "#eab308"] : nota >= 4 ? ["Regular", "#f97316"] : ["Sigue practicando", "#ef4444"];
    const peores = Object.entries(errPorTecla).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const dedos = {};
    peores.forEach(([c, nE]) => { const d = dedoDeCaracter(c); if (d) dedos[d.nombre] = (dedos[d.nombre] || 0) + nE; });
    const peorDedo = Object.entries(dedos).sort((a, b) => b[1] - a[1])[0];
    const verTecla = (c) => (c === " " ? "espacio" : c === "\n" ? "Enter" : c);
    const consejo = pr0 < 90 ? "Baja un poco la velocidad: primero precisión, luego rapidez."
      : netas < objetivo ? `Vas bien. Practica para llegar a ${objetivo} pulsaciones por minuto${dif !== "dificil" ? " y prueba la siguiente dificultad" : ""}.`
        : dif === "dificil" ? "Nivel experto. Ahora intenta superar tu récord." : "Superaste el objetivo. Ya puedes subir de dificultad.";
    const revision = `<pre class="mj-revision${codigo ? " codigo" : ""}">${[...texto].map((ch, k) => errPos.has(k) ? `<mark title="Aquí te equivocaste">${esc(ch === " " ? "·" : ch === "\n" ? "↵\n" : ch)}</mark>` : esc(ch)).join("")}</pre>`;
    const datos = `<div class="mj-informe">
      <div class="mj-nota" style="--n:${nota * 10};--cn:${calif[1]}"><div><b>${nota.toFixed(1)}</b><small>de 10</small></div></div>
      <div class="mj-nota-txt"><h3 style="color:${calif[1]}">${calif[0]}</h3><p>${consejo}</p>
        <div class="mj-objetivo ${netas >= objetivo ? "ok" : ""}"><span>Objetivo ${D.nombre.toLowerCase()}: ${objetivo} pulsaciones/min</span><i style="width:${Math.min(100, (100 * netas) / objetivo)}%"></i><b>${netas >= objetivo ? "Superado" : `${netas} / ${objetivo}`}</b></div></div></div>
      <div class="mj-res">${[["⌨️", pulsaciones, "pulsaciones/min"], ["⚡", Math.round(ppm()), "palabras/min"], ["🎯", `${pr0} %`, "precisión"], ["⏱", `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, "0")}`, "tiempo"], ["🔥", mejorRacha, "mejor racha"], ["❌", errores, errores === 1 ? "error" : "errores"]]
      .map(([e, v, t]) => `<div><span>${e}</span><b>${v}</b><small>${t}</small></div>`).join("")}</div>
      ${peores.length ? `<div class="mj-fallos"><h4>Teclas que más fallaste</h4><div>${peores.map(([c, nE]) => { const d = dedoDeCaracter(c); return `<span class="mj-fallo" style="--dc:${d?.color || "#94a3b8"}"><kbd>${esc(verTecla(c))}</kbd><small>×${nE}</small></span>`; }).join("")}</div>${peorDedo ? `<p>Revisa tu <b>${peorDedo[0]}</b>: es el dedo con más errores.</p>` : ""}</div>` : '<p class="mj-perfecto">Cero errores. Escritura perfecta.</p>'}
      ${linea}${errores ? `<details class="mj-rev"><summary>Ver dónde te equivocaste</summary>${revision}</details>` : ""}`;
    const podio = libre ? `${datos}<p class="mj-sub">Escribiste ${trozos} texto${trozos === 1 ? "" : "s"} · ${Math.round(correctos / 5)} palabras en total</p>` : `${datos}<div class="mj-dice"><span>${corredorSVG(yo, 54)}</span><p>“${esc(dice || "")}”</p></div><div class="mj-podio">${orden.slice(0, 3).map((x, n) => `<div class="mj-podio-${n + 1}${x.k === 0 ? " yo" : ""}">${corredorSVG(x.id, n === 0 ? 76 : 60)}<b>${esc(x.nombre)}</b><span>${["🥇", "🥈", "🥉"][n]}</span></div>`).join("")}</div>`;
    sonar(posicion === 1 ? "legendario" : "leccion"); vibrar(posicion === 1 ? [40, 60, 120] : [30]);
    const p = Math.round(ppm()), pr = precision();
    if (libre) {
      setTimeout(() => terminar(juego, { puntos: p, precision: pr, posicion: 1, dificultad: dif }, "Sesión terminada", `${pieza.lang} · ${D.emoji} ${D.nombre} · ${libre.segundos ? `${Math.round(libre.segundos / 60)} min` : "sin límite"}`,
        podio, { revancha: () => carrera(codigo, yo, dif, libre), otraTexto: "Repetir sesión", cambiar: () => elegirLibre() }), 700);
      return;
    }
    setTimeout(() => terminar(juego, { puntos: p, precision: pr, posicion, dificultad: dif }, posicion === 1 ? "Ganaste la carrera" : `Llegaste de ${posicion}.º lugar`,
      `${pieza.lang} · ${D.emoji} ${D.nombre}`, podio, { revancha: () => carrera(codigo, yo, dif), otraTexto: "Revancha", cambiar: () => elegirCorredor(codigo) }), 900);
  };
  // Si te equivocas, lo que sigas escribiendo queda en rojo y tienes que borrarlo (⌫) para seguir, como en TypeRacer
  let malos = "", iniPal = 0;
  const borrar = (n = 1) => {
    n = 0;   // como Mecanet: lo escrito no se borra (y lo malo nunca entra), así que no hay nada que borrar
    while (n-- > 0) {
      if (malos) malos = malos.slice(0, -1);
      else if (i > iniPal) { i--; correctos = Math.max(0, correctos - 1); }
    }
    errorAhora = Boolean(malos);
    pintarTexto();
  };
  const tecla = (c) => {
    if (fin || !inicio || pausaDesde) return;
    if (libre && texto.length - i < 120) { texto += (codigo ? "\n\n" : " ") + trozo(); trozos++; const t = $("mjTrozos"); if (t) t.textContent = `${libre.contenido === "textos" ? "Texto" : "Ronda"} ${trozos}`; }
    const esperado = texto[i];
    if (esperado === undefined) return;
    if (malos) { malos += c; errores++; ultimaTecla = Date.now(); vibrar(10); pintarTexto(); return; }
    // fácil: da igual mayúscula o minúscula; medio: tildes opcionales; difícil y código: exacto
    const bien = c === esperado || (!codigo && !estricto && sinTilde(c) === sinTilde(esperado)) || (c === "\n" && esperado === "\n")
      || (codigo && c === " " && esperado === "\t");
    ultimaTecla = Date.now();
    if (!bien) { errPorTecla[esperado] = (errPorTecla[esperado] || 0) + 1; errPos.add(i); }
    if (!bien) {   // como Mecanet: el error cuenta, pero la letra no se escribe; sigues con la correcta
      errores++; racha = 0; errorAhora = true; vibrar(15); sonar("incorrecto");
      if (ultimoCode) guia?.pulsar(ultimoCode, false);
      const t2 = $("mjTexto"); t2.classList.remove("mal"); void t2.offsetWidth; t2.classList.add("mal");
      pintarTexto(); return;
    }
    if (bien) { i++; correctos++; racha++; mejorRacha = Math.max(mejorRacha, racha); errorAhora = false; saltar(); sonar("teclear"); if (racha === 20) avisar("Nitro: 20 letras seguidas sin error"); if (/\s/.test(esperado)) iniPal = i; } else { malos = c; errores++; racha = 0; errorAhora = true; vibrar(15); if (ultimoCode) guia?.pulsar(ultimoCode, false); $("mjTexto").classList.remove("mal"); void $("mjTexto").offsetWidth; $("mjTexto").classList.add("mal"); }
    pintarTexto();
  };
  entrada.addEventListener("keydown", (e) => {
    ultimoCode = e.code; guia?.pulsar(e.code, true);
    if (e.key === "Backspace" || e.key === "Delete") { e.preventDefault(); return; }
    if (e.key === "Enter") { e.preventDefault(); tecla("\n"); sincronizar(); if (!libre && i >= texto.length && !malos && !fin) terminarCarrera(); }
    else if (e.key === "Tab") { e.preventDefault(); }
  });
  // Lee lo que escribes sin perder letras: sirve con teclado físico, con tildes (´ + a) y con los teclados del celular
  // (Gboard, Samsung, iPhone), que escriben la palabra «en composición» y a veces la autocorrigen.
  // La caja muestra la palabra que vas escribiendo (y se vacía al terminarla). Se comparan los cambios con lo anterior:
  // letras nuevas se teclean, letras borradas se borran (también si el teclado del celular corrige la palabra).
  let hecho = "";
  const sincronizar = () => { const vista = texto.slice(iniPal, i) + malos; if (entrada.value !== vista) entrada.value = vista; hecho = vista; };
  const procesar = (componiendo) => {
    const v = entrada.value;
    let k = 0;
    while (k < hecho.length && k < v.length && hecho[k] === v[k]) k++;
    if (hecho.length > k) borrar(hecho.length - k);
    let nuevo = v.slice(k);
    if (componiendo) nuevo = nuevo.replace(/[´`¨^~]$/, "");   // tilde a medio escribir: espera la vocal
    for (const c of nuevo) tecla(c);
    if (componiendo) hecho = v.slice(0, k) + nuevo; else sincronizar();
    if (!libre && i >= texto.length && !malos && !fin) terminarCarrera();
  };
  // el cursor siempre al final (si se mueve, lo nuevo se escribiría en otra parte y no se leería bien)
  const alFinal = () => { try { const L = entrada.value.length; if (entrada.selectionStart !== L || entrada.selectionEnd !== L) entrada.setSelectionRange(L, L); } catch { /* nada */ } };
  entrada.addEventListener("beforeinput", alFinal);
  entrada.addEventListener("keydown", alFinal, true);
  entrada.addEventListener("input", (e) => { procesar(e.isComposing); alFinal(); });
  entrada.addEventListener("compositionend", () => procesar(false));
  // si tocas fuera, al escribir el foco vuelve solo
  const refoco = (e) => { if (!document.body.contains(entrada)) { removeEventListener("keydown", refoco); return; } if (inicio && !fin && document.activeElement !== entrada && e.key.length === 1 && !e.ctrlKey && !e.metaKey) entrada.focus(); };
  addEventListener("keydown", refoco);
  $("mjTexto").onclick = () => entrada.focus();
  if (conGuia) {
    crearGuia($("mjGuia"), { dedos: dif !== "dificil" }).then((g) => { guia = g; guia.siguiente(texto[i]); }).catch(() => {});
    $("mjVerGuia").onclick = () => { const g = $("mjGuia"); g.hidden = !g.hidden; $("mjVerGuia").textContent = g.hidden ? "⌨️ Mostrar teclado guía" : "⌨️ Ocultar teclado guía"; entrada.focus(); };
  }
  saltar(); pintarTexto(); mover();
  // cuenta regresiva
  let n = 3;
  sonar("clic");
  const cuenta = setInterval(() => {
    n--;
    const luces = $("mjCuenta")?.querySelectorAll(".mj-semaforo i") || [];
    if (n > 0) { $("mjCuentaN").textContent = n; luces[3 - n]?.classList.add("on"); sonar("clic"); return; }
    clearInterval(cuenta);
    luces.forEach((l) => l.classList.remove("on")); luces[2]?.classList.add("on");
    $("mjCuentaN").textContent = "¡Ya!"; sonar("arranque");
    setTimeout(() => $("mjCuenta")?.remove(), 600);
    inicio = Date.now(); entrada.focus();
    if (libre) $("mjJuego").scrollIntoView({ behavior: "smooth", block: "start" });
    if (libre) {
      $("mjPausa").onclick = () => {
        if (fin) return;
        if (pausaDesde) { pausado += Date.now() - pausaDesde; pausaDesde = 0; $("mjPausa").textContent = "⏸ Pausa"; $("mjJuego").querySelector(".mj-carrera").classList.remove("pausa"); entrada.focus(); }
        else { pausaDesde = Date.now(); $("mjPausa").textContent = "▶️ Seguir"; $("mjJuego").querySelector(".mj-carrera").classList.add("pausa"); }
      };
      $("mjTerminar").onclick = () => { if (pausaDesde) { pausado += Date.now() - pausaDesde; pausaDesde = 0; } if (!fin) terminarCarrera(); };
    }
    timer = setInterval(() => {
      if (pausaDesde) return;
      const t = transcurrido() / 1000;
      if (libre) {
        const r = $("mjReloj"), n = $("mjRelojN");
        const hms = (x) => (x >= 3600 ? `${Math.floor(x / 3600)}:${String(Math.floor((x % 3600) / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}` : `${Math.floor(x / 60)}:${String(x % 60).padStart(2, "0")}`);
        if (libre.segundos) {
          const q = Math.max(0, Math.ceil(libre.segundos - t));
          if (n) n.textContent = hms(q);
          if (r) { r.style.setProperty("--p", Math.min(100, (100 * t) / libre.segundos)); r.classList.toggle("poco", q <= 10); }
          const barra = $("mjBarra"); if (barra) barra.style.width = `${Math.min(100, (100 * t) / libre.segundos)}%`;
          if (q <= 0 && !fin) { terminarCarrera(); return; }
        } else if (n) n.textContent = hms(Math.floor(t));
      }
      rivales.forEach((r) => {
        if (r.fin) return;
        const cps = (r.ppm * 5) / 60;
        r.pos = cps * t * (1 + Math.sin(t * 1.3 + r.tono) * 0.06);
        if (r.pos >= texto.length) { r.fin = Date.now(); r.pos = texto.length; llegadas.push(rivales.indexOf(r) + 1); avisar(`🏁 ¡${r.nombre} llegó ${llegadas.length}.º!`); sonar("boop"); }
      });
      const s = Math.floor(t);
      if ($("mjT")) { $("mjT").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; $("mjPpm").textContent = Math.round(ppm()); $("mjPrec").textContent = precision(); $("mjRacha").textContent = racha; $("mjRachaBox").classList.toggle("on", racha >= 20); }
      if (s > muestras.length - 1 && s % 2 === 0) muestras.push(Math.round(ppm()));
      mover();
    }, 100);
  }, 800);
}

// -------------------------------------------------------------------------------------- ordena el código ----
function ordenar() {
  const rondas = revolver(ORDENAR).slice(0, 5);
  let ronda = 0, aciertos = 0, intentos = 0;
  const pintar = () => {
    const r = rondas[ronda];
    let orden = revolver(r.lineas.map((t, k) => ({ t, k })));
    while (orden.every((x, k) => x.k === k)) orden = revolver(orden);
    const dibujar = () => {
      $("mjJuego").innerHTML = `<div class="mj-ord"><div class="mj-top"><button class="btn sm ghost" type="button" data-menu>Salir</button>
          <span class="mj-lang">${esc(r.lang)}</span><span class="mj-vivo">Código ${ronda + 1} de ${rondas.length} · ${aciertos} bien</span></div>
        <p class="mj-ayuda">Usa las flechas (o arrastra) para poner las líneas en orden.</p>
        <ol class="mj-lineas">${orden.map((x, k) => `<li draggable="true" data-k="${k}"><code>${esc(x.t)}</code><span class="mj-flechas"><button type="button" data-sube="${k}" aria-label="Subir">▲</button><button type="button" data-baja="${k}" aria-label="Bajar">▼</button></span></li>`).join("")}</ol>
        <button class="bj" type="button" data-revisar>Revisar</button></div>`;
      $("mjJuego").querySelector("[data-menu]").onclick = () => menu();
    };
    dibujar();
    let arrastrado = null;
    $("mjJuego").ondragstart = (e) => { arrastrado = Number(e.target.closest("[data-k]")?.dataset.k); };
    $("mjJuego").ondragover = (e) => e.preventDefault();
    $("mjJuego").ondrop = (e) => {
      e.preventDefault(); const destino = Number(e.target.closest("[data-k]")?.dataset.k);
      if (Number.isInteger(arrastrado) && Number.isInteger(destino) && arrastrado !== destino) { const [x] = orden.splice(arrastrado, 1); orden.splice(destino, 0, x); dibujar(); sonar("toque"); }
    };
    $("mjJuego").onclick = (e) => {
      const s = e.target.closest("[data-sube]"), b = e.target.closest("[data-baja]");
      if (s && Number(s.dataset.sube) > 0) { const k = Number(s.dataset.sube); [orden[k - 1], orden[k]] = [orden[k], orden[k - 1]]; sonar("toque"); dibujar(); }
      if (b && Number(b.dataset.baja) < orden.length - 1) { const k = Number(b.dataset.baja); [orden[k + 1], orden[k]] = [orden[k], orden[k + 1]]; sonar("toque"); dibujar(); }
      if (e.target.closest("[data-revisar]")) {
        intentos++;
        const bien = orden.every((x, k) => x.t === r.lineas[k]);
        if (bien) { aciertos++; sonar("correcto"); vibrar(25); }
        else { sonar("incorrecto"); vibrar([20, 40, 20]); }
        const lis = $("mjJuego").querySelectorAll(".mj-lineas li");
        lis.forEach((li, k) => li.classList.add(orden[k].t === r.lineas[k] ? "bien" : "mal"));
        setTimeout(() => { ronda++; if (ronda < rondas.length) pintar(); else terminar("ordenar", { puntos: aciertos * 20, precision: Math.round((100 * aciertos) / rondas.length) }, aciertos === rondas.length ? "🧩 ¡Todo en orden!" : `Ordenaste ${aciertos} de ${rondas.length}`, `${aciertos * 20} puntos`); }, bien ? 700 : 1500);
      }
    };
  };
  pintar();
}

// ---------------------------------------------------------------------- ¿qué imprime? / completa el código ----
function quiz(juego, banco, ayuda, emoji) {
  const preguntas = revolver(banco);
  let k = 0, puntos = 0, buenas = 0, malas = 0, combo = 0;
  const fin = Date.now() + 60000;
  let reloj = null, acabado = false;
  const acabar = () => { if (acabado) return; acabado = true; clearInterval(reloj); terminar(juego, { puntos: Math.min(100, puntos), precision: Math.round((100 * buenas) / Math.max(1, buenas + malas)) }, `${emoji} ${buenas} respuesta${buenas === 1 ? "" : "s"} correcta${buenas === 1 ? "" : "s"}`, `${Math.min(100, puntos)} puntos · ${malas} error${malas === 1 ? "" : "es"}`); };
  const pintar = () => {
    if (k >= preguntas.length || Date.now() >= fin) return acabar();
    const q = preguntas[k];
    const ops = q.fijas ? ["Verdadero", "Falso"] : revolver(q.opciones);
    const codigo = esc(q.codigo).replace(/___/g, '<span class="mj-hueco">___</span>');
    $("mjJuego").innerHTML = `<div class="mj-imp"><div class="mj-top"><button class="btn sm ghost" type="button" data-menu>Salir</button><span class="mj-lang">${esc(q.lang)}</span>
        <span class="mj-vivo">${combo >= 3 ? `🔥 x${combo} · ` : ""}⏱️ <b id="mjReloj">${Math.ceil((fin - Date.now()) / 1000)}</b> s · ${puntos} pts</span></div>
      <div class="mj-tiempo"><i id="mjTiempo" style="width:${(100 * (fin - Date.now())) / 60000}%"></i></div>
      <pre class="mj-codigo${q.fijas ? " mj-afirma" : ""}"><code>${codigo}</code></pre><p class="mj-ayuda">${ayuda}</p><p class="mj-por" hidden></p>
      <div class="mj-ops${q.fijas ? " mj-vf" : ""}">${ops.map((o) => `<button type="button" class="mj-op" data-op="${esc(o)}">${esc(o)}</button>`).join("")}</div></div>`;
    $("mjJuego").querySelector("[data-menu]").onclick = () => { acabado = true; clearInterval(reloj); menu(); };
    $("mjJuego").querySelectorAll("[data-op]").forEach((b) => b.onclick = () => {
      const bien = b.dataset.op === q.opciones[0];
      b.classList.add(bien ? "bien" : "mal");
      if (!bien) $("mjJuego").querySelector(`[data-op="${CSS.escape(q.opciones[0])}"]`)?.classList.add("bien");
      if (bien) { buenas++; combo++; puntos += (q.fijas ? 6 : 10) + (combo >= 3 ? 2 : 0) + (combo >= 6 ? 2 : 0); sonar("correcto"); } else { malas++; combo = 0; sonar("incorrecto"); vibrar([20, 40, 20]); }
      $("mjJuego").querySelectorAll("[data-op]").forEach((x) => { x.disabled = true; });
      const por = $("mjJuego").querySelector(".mj-por");
      if (!bien && q.por && por) { por.hidden = false; por.textContent = `💡 ${q.por}`; }
      k++; setTimeout(pintar, bien ? 450 : q.por ? 1900 : 1100);
    });
  };
  reloj = setInterval(() => {
    const ms = Math.max(0, fin - Date.now());
    const el = $("mjReloj"); if (el) el.textContent = Math.ceil(ms / 1000);
    const t = $("mjTiempo"); if (t) { t.style.width = `${(100 * ms) / 60000}%`; t.classList.toggle("poco", ms < 10000); }
    if (ms <= 0) acabar();
  }, 200);
  pintar();
}

// ----------------------------------------------------------------------------------------------- caza el bug ----
function cazaBug() {
  const rondas = revolver(BUGS);
  let k = 0, puntos = 0, buenas = 0, malas = 0, acabado = false, reloj = null;
  const fin = Date.now() + 60000;
  const acabar = () => { if (acabado) return; acabado = true; clearInterval(reloj); terminar("bug", { puntos: Math.min(100, puntos), precision: Math.round((100 * buenas) / Math.max(1, buenas + malas)) }, `🐞 Cazaste ${buenas} bug${buenas === 1 ? "" : "s"}`, `${Math.min(100, puntos)} puntos · ${malas} error${malas === 1 ? "" : "es"}`); };
  const pintar = () => {
    if (k >= rondas.length || Date.now() >= fin) return acabar();
    const q = rondas[k];
    $("mjJuego").innerHTML = `<div class="mj-imp"><div class="mj-top"><button class="btn sm ghost" type="button" data-menu>Salir</button><span class="mj-lang">${esc(q.lang)}</span>
        <span class="mj-vivo">⏱️ <b id="mjReloj">${Math.ceil((fin - Date.now()) / 1000)}</b> s · ${puntos} pts</span></div>
      <div class="mj-tiempo"><i id="mjTiempo" style="width:${(100 * (fin - Date.now())) / 60000}%"></i></div>
      <p class="mj-ayuda">Toca la línea que tiene el error 🐞</p>
      <ol class="mj-bug">${q.lineas.map((l, n) => `<li><button type="button" data-linea="${n}"><code>${esc(l)}</code></button></li>`).join("")}</ol><p class="mj-porque" id="mjPorque"></p></div>`;
    $("mjJuego").querySelector("[data-menu]").onclick = () => { acabado = true; clearInterval(reloj); menu(); };
    $("mjJuego").querySelectorAll("[data-linea]").forEach((b) => b.onclick = () => {
      const bien = Number(b.dataset.linea) === q.malo;
      $("mjJuego").querySelectorAll("[data-linea]").forEach((x) => { x.disabled = true; });
      $("mjJuego").querySelector(`[data-linea="${q.malo}"]`).classList.add("bien");
      if (!bien) b.classList.add("mal");
      $("mjPorque").textContent = (bien ? "✅ " : "❌ ") + q.porque;
      if (bien) { buenas++; puntos += 12; sonar("correcto"); } else { malas++; sonar("incorrecto"); vibrar([20, 40, 20]); }
      k++; setTimeout(pintar, bien ? 1100 : 2000);
    });
  };
  reloj = setInterval(() => {
    const ms = Math.max(0, fin - Date.now());
    const el = $("mjReloj"); if (el) el.textContent = Math.ceil(ms / 1000);
    const t = $("mjTiempo"); if (t) { t.style.width = `${(100 * ms) / 60000}%`; t.classList.toggle("poco", ms < 10000); }
    if (ms <= 0) acabar();
  }, 200);
  pintar();
}

// --------------------------------------------------------------------------------------------------- parejas ----
function parejas() {
  const elegidas = revolver(PAREJAS).slice(0, 6);
  const cartas = revolver(elegidas.flatMap(([a, b], n) => [{ n, t: a, codigo: true }, { n, t: b }]));
  let abiertas = [], hechas = 0, movimientos = 0, bloqueado = false;
  const inicio = Date.now();
  $("mjJuego").innerHTML = `<div class="mj-par"><div class="mj-top"><button class="btn sm ghost" type="button" data-menu>Salir</button><span class="mj-lang">Parejas</span>
      <span class="mj-vivo" id="mjMov">0 movimientos</span></div>
    <p class="mj-ayuda">Une cada concepto con lo que significa. Menos movimientos = más puntos.</p>
    <div class="mj-tablero">${cartas.map((c, k) => `<button type="button" class="mj-carta" data-k="${k}"><span class="mj-dorso">⟨/⟩</span><span class="mj-cara${c.codigo ? " codigo" : ""}">${esc(c.t)}</span></button>`).join("")}</div></div>`;
  $("mjJuego").querySelector("[data-menu]").onclick = () => menu();
  $("mjJuego").querySelectorAll("[data-k]").forEach((b) => b.onclick = () => {
    if (bloqueado || b.classList.contains("abierta") || b.classList.contains("hecha")) return;
    b.classList.add("abierta"); sonar("toque"); abiertas.push(b);
    if (abiertas.length < 2) return;
    movimientos++; $("mjMov").textContent = `${movimientos} movimiento${movimientos === 1 ? "" : "s"}`;
    const [x, y] = abiertas; abiertas = [];
    if (cartas[x.dataset.k].n === cartas[y.dataset.k].n) {
      setTimeout(() => { x.classList.add("hecha"); y.classList.add("hecha"); sonar("correcto"); vibrar(20); }, 250);
      hechas++;
      if (hechas === elegidas.length) {
        const seg = Math.round((Date.now() - inicio) / 1000);
        const puntos = Math.max(10, Math.min(100, 100 - Math.max(0, movimientos - 6) * 5 - Math.floor(seg / 4)));
        setTimeout(() => terminar("parejas", { puntos, precision: Math.round((100 * 6) / movimientos) }, "🃏 ¡Todas las parejas!", `${movimientos} movimientos · ${seg} segundos · ${puntos} puntos`), 700);
      }
    } else {
      bloqueado = true; sonar("incorrecto");
      setTimeout(() => { x.classList.remove("abierta"); y.classList.remove("abierta"); bloqueado = false; }, 900);
    }
  });
}

menu().catch((e) => { $("mjMenu").innerHTML = `<p class="mj-sub">${esc(e.message)}</p>`; });
