// 🏁 Personajes de las carreras de mecanografía: cada uno con su propio dibujo (SVG 100×100, estilo tecnológico como Codi).
// Puedes correr con el que quieras; algunos se desbloquean jugando. Los demás son tus rivales.
import { codiSVG } from "/js/codi.js";

// Estilo «tech» (como Codi): cuerpos oscuros con borde de neón, ojos LED y detalles de hardware.
const OSC = "url(#__ID__c)", OSC2 = "#2b4170";
// Ojos felices de Codi: arcos de luz con brillo (y mejillas rosadas)
const led = (x, y, c, w = 9) => `<path d="M${x - w * .65} ${y + 2}q${w * .65} -${w * .9} ${w * 1.3} 0" stroke="${c}" stroke-width="3.6" fill="none" stroke-linecap="round" filter="url(#__ID__g)" class="cr-ojo"/>`;
const leds = (y, c, sep = 11) => led(50 - sep, y, c) + led(50 + sep, y, c)
  + `<path d="M${50 - 5} ${y + 8}q5 4.5 10 0" stroke="${c}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`
  + `<ellipse cx="${50 - sep - 5}" cy="${y + 8}" rx="4.5" ry="2.4" fill="#ff7aa8" opacity=".38"/><ellipse cx="${50 + sep + 5}" cy="${y + 8}" rx="4.5" ry="2.4" fill="#ff7aa8" opacity=".38"/>`;
const boca = () => "";
const visor = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(10, h / 2)}" fill="#05080f" stroke="${c}" stroke-opacity=".45" stroke-width="1.5"/>`;
const suelo = (rx = 26) => `<ellipse cx="50" cy="95" rx="${rx}" ry="3.5" fill="#000" opacity=".22"/>`;
const pies = (c) => `<rect x="30" y="84" width="14" height="8" rx="4" fill="${OSC}" stroke="${c}" stroke-width="2"/><rect x="56" y="84" width="14" height="8" rx="4" fill="${OSC}" stroke="${c}" stroke-width="2"/>`;
const reflejo = (x, y, w = 22) => `<path d="M${x} ${y}h${w}" stroke="#fff" stroke-opacity=".18" stroke-width="4" stroke-linecap="round"/>`;

export const CORREDORES = [
  { id: "codi", modo: "Animado", frase: "¡Vamos, tú puedes!", nombre: "Codi", desc: "Tu Codi, con lo que lleva puesto.", dibujo: null },
  { id: "bit", modo: "Constante", frase: "¡0 o 1, pero siempre al 100!", nombre: "Bit", desc: "La unidad más pequeña: 0 o 1. Ligero y constante.",
    dibujo: (c = "#4dabf7") => `${suelo(22)}${pies(c)}<path d="M50 20V8" stroke="url(#__ID__b)" stroke-width="3"/><rect x="43" y="0" width="14" height="10" rx="3" fill="${OSC}" stroke="${c}" stroke-width="2"/><text class="cr-uno" x="50" y="8" text-anchor="middle" font-size="8" font-weight="900" fill="${c}" font-family="ui-monospace,monospace">1</text><text class="cr-cero" x="50" y="8" text-anchor="middle" font-size="8" font-weight="900" fill="${c}" font-family="ui-monospace,monospace">0</text>
      <circle cx="50" cy="52" r="32" fill="${OSC}" stroke="url(#__ID__b)" stroke-width="3"/><circle cx="50" cy="52" r="25" fill="none" stroke="${c}" stroke-opacity=".25" stroke-width="2" stroke-dasharray="4 5"/>${visor(26, 40, 48, 24, c)}${leds(52, c)}${reflejo(32, 30, 14)}` },
  { id: "byte", modo: "Fuerte", frase: "Ocho veces más fuerte que un bit 💪", nombre: "Byte", desc: "Ocho bits en bloque: sólido y parejo.",
    dibujo: (c = "#69db7c") => `${suelo()}${pies(c)}<rect x="16" y="14" width="68" height="70" rx="12" fill="${OSC}" stroke="url(#__ID__b)" stroke-width="3"/>${visor(24, 24, 52, 28, c)}${leds(38, c)}
      <g class="cr-bits">${[0, 1, 1, 0, 1, 0, 1, 1].map((b, k) => `<rect style="animation-delay:${k * .12}s" x="${23 + k * 7}" y="62" width="5" height="12" rx="1.5" fill="${b ? c : OSC2}"/>`).join("")}</g>${reflejo(24, 18, 18)}` },
  { id: "pixel", modo: "Hiperactivo", frase: "¡Zas! ¿Me viste? Soy rapidísimo.", nombre: "Pixel", desc: "Hecho de puntos de pantalla. Muy rápido.",
    dibujo: (c = "#da77f2") => `${suelo()}${pies(c)}<g class="cr-pix">${[0, 1, 2, 3].flatMap((f) => [0, 1, 2, 3].map((k) => `<rect style="animation-delay:${((f * 7 + k * 3) % 10) * .23}s" x="${18 + k * 16.5}" y="${14 + f * 17}" width="15" height="15.5" rx="2" fill="${(f + k) % 3 === 0 ? OSC2 : OSC}" stroke="${c}" stroke-opacity="${f === 1 ? 0 : .35}" stroke-width="1"/>`)).join("")}</g>
      <rect x="18" y="14" width="64" height="68" rx="6" fill="none" stroke="url(#__ID__b)" stroke-width="3"/>${visor(24, 32, 52, 22, c)}${leds(43, c)}<rect x="27" y="62" width="10" height="10" rx="1" fill="${c}" opacity=".8"/><rect x="63" y="62" width="10" height="10" rx="1" fill="${c}" opacity=".5"/>` },
  { id: "chip", modo: "Calculador", frase: "Calculando la ruta más rápida…", nombre: "Chip", desc: "El procesador: calcula millones de cosas por segundo.",
    dibujo: (c = "#38d9a9") => `${suelo()}<g fill="#adb5bd">${[0, 1, 2, 3].map((k) => `<rect x="${27 + k * 13}" y="6" width="5" height="12" rx="1.5"/><rect x="${27 + k * 13}" y="82" width="5" height="12" rx="1.5"/><rect x="4" y="${28 + k * 13}" width="12" height="5" rx="1.5"/><rect x="84" y="${28 + k * 13}" width="12" height="5" rx="1.5"/>`).join("")}</g>
      <rect x="15" y="16" width="70" height="68" rx="10" fill="#0b2a22" stroke="url(#__ID__b)" stroke-width="3"/><path class="cr-circ" d="M22 70h10l6-6M78 70H66l-6-6M22 26h8M78 26h-8" stroke="${c}" stroke-opacity=".5" stroke-width="2" fill="none"/>
      ${visor(26, 28, 48, 26, c)}${leds(41, c)}<text x="50" y="74" text-anchor="middle" font-size="9" font-weight="900" fill="${c}" font-family="ui-monospace,monospace">CPU</text>` },
  { id: "debug", modo: "Detective", frase: "Mmm… aquí huele a bug 🔎", nombre: "Debug", desc: "Lupa escáner que encuentra cualquier error.",
    dibujo: (c = "#ffd43b") => `${suelo(22)}<rect x="62" y="64" width="12" height="32" rx="5" fill="${OSC}" stroke="${c}" stroke-width="2.5" transform="rotate(-40 68 80)"/>
      <circle cx="44" cy="44" r="33" fill="${OSC}" stroke="url(#__ID__b)" stroke-width="4"/><circle cx="44" cy="44" r="25" fill="#05080f"/><path class="dbg-scan" d="M22 46h44" stroke="${c}" stroke-opacity=".35" stroke-width="3"/>${led(35, 42, c)}${led(53, 42, c)}${boca(55, c)}${reflejo(30, 26, 12)}` },
  { id: "nube", modo: "Relajado", frase: "Tranqui, todo está en la nube ☁️", nombre: "Nube", desc: "Servidor en la nube: siempre conectado.",
    dibujo: (c = "#74c0fc") => `${suelo(24)}<path d="M24 80a17 17 0 0 1-2-34 24 24 0 0 1 46-8 17 17 0 0 1 12 42z" fill="${OSC}" stroke="url(#__ID__b)" stroke-width="3"/>${visor(30, 44, 40, 20, c)}${leds(54, c, 9)}
      <g class="cr-lluvia" stroke="${c}" stroke-width="2" stroke-linecap="round"><path d="M38 86v8"/><path d="M50 86v8"/><path d="M62 86v8"/></g><circle cx="38" cy="72" r="2" fill="#69db7c"/><circle cx="46" cy="72" r="2" fill="${c}"/>` },
  { id: "compi", modo: "Trabajador", frase: "Traduciendo tu código… ¡listo!", nombre: "Compi", desc: "Engranaje compilador: traduce tu código a lenguaje de máquina.",
    dibujo: (c = "#ffa94d") => `${suelo()}${pies(c)}<g class="cr-dientes" fill="${OSC}" stroke="${c}" stroke-width="2.5">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<rect x="43" y="6" width="14" height="16" rx="3" transform="rotate(${a} 50 50)"/>`).join("")}</g>
      <circle cx="50" cy="50" r="31" fill="${OSC}" stroke="url(#__ID__b)" stroke-width="3"/>${visor(28, 38, 44, 24, c)}${leds(50, c)}${reflejo(36, 26, 14)}` },
  { id: "ram", modo: "Despistado", frase: "¿Qué estaba haciendo? Ah, sí: ¡correr!", nombre: "RAM", desc: "Memoria: guarda lo que estás usando ahora mismo.",
    dibujo: (c = "#63e6be") => `${suelo(30)}<rect x="6" y="24" width="88" height="54" rx="6" fill="#0b2a22" stroke="url(#__ID__b)" stroke-width="3"/><path d="M46 78v-6h8v6" fill="#141b2d" stroke="${c}" stroke-width="2"/>
      <g fill="#ffd43b">${Array.from({ length: 10 }, (_, k) => `<rect x="${11 + k * 8.2}" y="78" width="4.5" height="10" rx="1"/>`).join("")}</g>
      <rect class="cr-led" x="12" y="56" width="16" height="14" rx="2" fill="${OSC}" stroke="${c}" stroke-opacity=".6"/><rect class="cr-led cr-led2" x="72" y="56" width="16" height="14" rx="2" fill="${OSC}" stroke="${c}" stroke-opacity=".6"/>${visor(30, 32, 40, 22, c)}${leds(43, c, 9)}` },
  { id: "cache", modo: "Sabelotodo", frase: "Esto ya lo había visto. ¡Me lo sé!", nombre: "Caché", desc: "Base de datos rápida: lo recuerda todo.",
    dibujo: (c = "#ff8787") => `${suelo()}${pies(c)}<path d="M18 20v58a32 10 0 0 0 64 0V20" fill="${OSC}" stroke="url(#__ID__b)" stroke-width="3"/><ellipse cx="50" cy="20" rx="32" ry="10" fill="${OSC2}" stroke="url(#__ID__b)" stroke-width="3"/>
      <path d="M18 60a32 10 0 0 0 64 0" stroke="${c}" stroke-opacity=".6" stroke-width="2.5" fill="none"/>${visor(28, 32, 44, 22, c)}${leds(43, c)}<circle class="cr-led" cx="28" cy="74" r="2.4" fill="#69db7c"/><circle class="cr-led cr-led2" cx="36" cy="76" r="2.4" fill="${c}"/>` },
  { id: "llaves", modo: "Cariñoso", frase: "{ Abrazo todo lo que escribes }", nombre: "Llaves", desc: "{ } El bloque que guarda tu código.",
    dibujo: (c = "#9775fa") => `${suelo()}${pies(c)}<path class="cr-llave-i" d="M20 12q-10 0-10 12v14q0 8-7 10 7 2 7 10v14q0 12 10 12" stroke="${c}" stroke-width="7" fill="none" stroke-linecap="round"/><path class="cr-llave-d" d="M80 12q10 0 10 12v14q0 8 7 10-7 2-7 10v14q0 12-10 12" stroke="${c}" stroke-width="7" fill="none" stroke-linecap="round"/>
      <rect x="24" y="24" width="52" height="56" rx="14" fill="${OSC}" stroke="url(#__ID__b)" stroke-width="3"/>${visor(30, 34, 40, 22, c)}${leds(45, c, 9)}${boca(68, c)}` },
  { id: "monitor", modo: "Presumido", frase: "¡Mírame brillar! ✨", nombre: "Monitor", desc: "La pantalla donde todo cobra vida.",
    dibujo: (c = "#4dabf7") => `${suelo()}<path d="M40 76h20l4 12H36z" fill="${OSC2}" stroke="${c}" stroke-width="2"/><rect x="30" y="86" width="40" height="6" rx="3" fill="${OSC}" stroke="${c}" stroke-width="2"/>
      <rect x="8" y="12" width="84" height="64" rx="8" fill="${OSC}" stroke="url(#__ID__b)" stroke-width="3"/><rect x="15" y="19" width="70" height="48" rx="4" fill="#05080f"/><rect class="cr-barrido" x="15" y="19" width="70" height="4" fill="${c}" opacity=".18"/>${leds(40, c, 13)}${boca(56, c)}<circle cx="84" cy="71" r="2" fill="#69db7c"/>` },
  { id: "terminal", modo: "Hacker serio", frase: "> correr --rapido", nombre: "Terminal", desc: ">_ Escribe órdenes más rápido que nadie.",
    dibujo: (c = "#69db7c") => `${suelo()}${pies(c)}<rect x="10" y="12" width="80" height="72" rx="8" fill="#05080f" stroke="url(#__ID__b)" stroke-width="3"/><rect x="10" y="12" width="80" height="14" rx="8" fill="${OSC2}"/>
      <circle cx="20" cy="19" r="3" fill="#ff6b6b"/><circle cx="30" cy="19" r="3" fill="#ffd43b"/><circle cx="40" cy="19" r="3" fill="#69db7c"/>
      <path d="M22 44l9 7-9 7" stroke="${c}" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect class="term-cursor" x="36" y="55" width="12" height="4" fill="${c}"/>${led(64, 46, c, 8, 10)}${led(78, 46, c, 8, 10)}<path d="M22 72h40" stroke="${c}" stroke-opacity=".35" stroke-width="3"/>` },
  { id: "mouse", modo: "Inquieto", frase: "Clic, clic… ¡a correr!", nombre: "Mouse", desc: "Clic, doble clic y a correr.",
    dibujo: (c = "#f783ac") => `${suelo(20)}<path d="M50 4q-6 0-6-10" stroke="url(#__ID__b)" stroke-width="3" fill="none"/><path d="M50 6c-18 0-26 12-26 30v26c0 18 10 30 26 30s26-12 26-30V36c0-18-8-30-26-30z" fill="${OSC}" stroke="url(#__ID__b)" stroke-width="3"/>
      <path d="M50 6v28M24 34h52" stroke="${c}" stroke-opacity=".55" stroke-width="2"/><rect class="cr-rueda" x="46.5" y="14" width="7" height="12" rx="3.5" fill="${c}"/>${visor(30, 44, 40, 22, c)}${leds(55, c, 9)}` },
  { id: "glitch", modo: "Misterioso", frase: "¿Me ves? ¿Y a-a-ahora?", nombre: "Glitch", desc: "Una falla de pantalla: aparece y desaparece.", requisito: { tipo: "ganadas", valor: 5, texto: "Gana 5 carreras" },
    dibujo: (c = "#3bc9db") => `${suelo()}<g opacity=".7"><rect x="13" y="14" width="74" height="66" rx="8" fill="none" stroke="#ff2e88" stroke-width="3"/></g><g opacity=".7"><rect x="17" y="16" width="74" height="66" rx="8" fill="none" stroke="#3bff9b" stroke-width="3"/></g>
      <rect x="15" y="15" width="74" height="66" rx="8" fill="${OSC}" stroke="url(#__ID__b)" stroke-width="3"/><rect x="15" y="38" width="40" height="6" fill="#ff2e88" opacity=".6"/><rect x="50" y="58" width="39" height="5" fill="#3bff9b" opacity=".5"/>${led(40, 46, c)}${led(64, 44, c)}<path d="M40 64l6-3 6 3 6-3" stroke="${c}" stroke-width="2.5" fill="none"/>` },
  { id: "dorado", modo: "Leyenda", frase: "Las leyendas no corren: vuelan.", nombre: "Codi dorado", desc: "La forma de leyenda, para los mejores.", requisito: { tipo: "nivel", valor: 30, texto: "Llega al nivel 30" }, dibujo: null, dorado: true },
];
let nSvg = 0;
export const POR_ID = Object.fromEntries(CORREDORES.map((c) => [c.id, c]));

// Cada personaje se mueve a su manera (y todos parpadean)
const CSS = `
.cr .cr-todo{transform-box:view-box;transform-origin:50px 92px}
.cr .cr-ojo{transform-box:fill-box;transform-origin:center;animation:crParpadeo 4.2s infinite}
@keyframes crParpadeo{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
.cr-bit .cr-todo{animation:crSaltito 1.6s ease-in-out infinite}
.cr-bit .cr-uno{animation:crUno 1.6s steps(1) infinite}.cr-bit .cr-cero{animation:crUno 1.6s steps(1) infinite reverse;opacity:0}
@keyframes crUno{0%,49%{opacity:1}50%,100%{opacity:0}}
.cr-byte .cr-todo{animation:crPisa 1.2s ease-in-out infinite}
.cr-byte .cr-bits rect{animation:crBit 1s ease-in-out infinite}
@keyframes crBit{50%{opacity:.25}}
.cr-pixel .cr-todo{animation:crInquieto .5s steps(2) infinite}
.cr-pixel .cr-pix rect{animation:crBit 1.2s steps(2) infinite}
.cr-chip .cr-circ{animation:crPulso 1.4s ease-in-out infinite}
@keyframes crPulso{50%{stroke-opacity:1}}
.cr-debug .cr-todo{animation:crBusca 2.4s ease-in-out infinite;transform-origin:44px 44px}
.cr-debug .dbg-scan{animation:crScan 1.6s ease-in-out infinite}
@keyframes crBusca{25%{transform:rotate(-8deg)}75%{transform:rotate(8deg)}}
@keyframes crScan{50%{transform:translateY(-14px)}}
.cr-nube .cr-todo{animation:crFlota 3s ease-in-out infinite}
.cr-nube .cr-lluvia path{animation:crGota 1s linear infinite}.cr-nube .cr-lluvia path:nth-child(2){animation-delay:.33s}.cr-nube .cr-lluvia path:nth-child(3){animation-delay:.66s}
@keyframes crGota{from{transform:translateY(-4px);opacity:1}to{transform:translateY(5px);opacity:0}}
.cr-compi .cr-dientes{transform-box:view-box;transform-origin:50px 50px;animation:crGira 6s linear infinite}
@keyframes crGira{to{transform:rotate(360deg)}}
.cr-ram .cr-todo{animation:crDuda 3s ease-in-out infinite}
@keyframes crDuda{0%,60%,100%{transform:rotate(0)}70%,90%{transform:rotate(-7deg)}}
.cr-ram .cr-led,.cr-cache .cr-led{animation:crBit .7s steps(2) infinite}.cr-led2{animation-delay:.35s!important}
.cr-cache .cr-todo{animation:crAsiente 2s ease-in-out infinite}
@keyframes crAsiente{0%,100%{transform:translateY(0)}50%{transform:translateY(2px) scaleY(.97)}}
.cr-llaves .cr-llave-i{animation:crAbraza 1.8s ease-in-out infinite}.cr-llaves .cr-llave-d{animation:crAbraza2 1.8s ease-in-out infinite}
@keyframes crAbraza{50%{transform:translateX(5px)}}@keyframes crAbraza2{50%{transform:translateX(-5px)}}
.cr-monitor .cr-barrido{animation:crBarrido 2.2s linear infinite}
@keyframes crBarrido{to{transform:translateY(44px)}}
.cr-monitor .cr-todo{animation:crPresume 3s ease-in-out infinite}
@keyframes crPresume{50%{transform:scale(1.04)}}
.cr-terminal .term-cursor{animation:crUno 1s steps(1) infinite}
.cr-mouse .cr-todo{animation:crMenea .9s ease-in-out infinite}
.cr-mouse .cr-rueda{animation:crRueda .6s steps(2) infinite}
@keyframes crMenea{25%{transform:rotate(-5deg)}75%{transform:rotate(5deg)}}
@keyframes crRueda{50%{transform:translateY(2px)}}
@keyframes crTiembla{25%{transform:translateX(-.8px)}75%{transform:translateX(.8px)}}
@keyframes crFuego{to{transform:scaleY(1.35)}}
.cr-glitch .cr-todo{animation:crGlitch 2.4s steps(1) infinite}
@keyframes crGlitch{0%,86%,100%{transform:none;opacity:1}88%{transform:translateX(-3px) skewX(8deg);opacity:.6}90%{transform:translateX(3px)}92%{opacity:.3}94%{transform:translateX(-2px) skewX(-6deg);opacity:1}}
@keyframes crSaltito{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@keyframes crPisa{0%,100%{transform:scale(1)}50%{transform:scale(1.04,.95)}}
@keyframes crInquieto{50%{transform:translateX(1.5px)}}
@keyframes crFlota{50%{transform:translateY(-5px)}}
@media (prefers-reduced-motion:reduce){.cr *{animation:none!important}}`;
let estilosPuestos = false;
function estilos() {
  if (estilosPuestos || typeof document === "undefined") return;
  estilosPuestos = true;
  const st = document.createElement("style"); st.textContent = CSS; document.head.append(st);
}

export function corredorSVG(id, tam = 44) {
  estilos();
  const c = POR_ID[id] || POR_ID.codi;
  if (c.id === "codi") return codiSVG("feliz", { tam });
  if (c.dorado) return `<span style="display:inline-block;filter:sepia(1) saturate(4) hue-rotate(-10deg) brightness(1.1)">${codiSVG("feliz", { tam, etapa: 3, accesorio: "codi_corona" })}</span>`;
  const uid = `cr${++nSvg}`;
  const color = (c.dibujo.toString().match(/c = "(#[0-9a-f]{6})"/i) || [])[1] || "#5ef2ff";
  const defs = `<defs><linearGradient id="${uid}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f4677"/><stop offset=".55" stop-color="#1b2b52"/><stop offset="1" stop-color="#111b36"/></linearGradient>
    <linearGradient id="${uid}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="#b8ff3c"/></linearGradient>
    <filter id="${uid}g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.4" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
  return `<svg class="cr cr-${c.id}" viewBox="0 0 100 100" ${tam ? `width="${tam}" height="${tam}"` : ""} aria-hidden="true">${defs}<g class="cr-todo">${c.dibujo().replaceAll("__ID__", uid)}</g></svg>`;
}

/** ¿Lo tienes desbloqueado? (según tus récords y tu nivel) */
export function libre(c, { mejorPpm = 0, ganadas = 0, nivel = 1 } = {}) {
  const r = c.requisito;
  if (!r) return true;
  return r.tipo === "ppm" ? mejorPpm >= r.valor : r.tipo === "ganadas" ? ganadas >= r.valor : nivel >= r.valor;
}
