// 🏁 Personajes de las carreras de mecanografía: cada uno con su propio dibujo (SVG 100×100, estilo tecnológico como Codi).
// Puedes correr con el que quieras; algunos se desbloquean jugando. Los demás son tus rivales.
import { ACCESORIOS_CODI, accesorioActual, codiSVG, etapaActual, registrarRedibujo } from "/js/codi.js";

// Estilo «tech» (como Codi): cuerpos oscuros con borde de neón, ojos LED y detalles de hardware.
const OSC = "url(#__ID__c)", OSC2 = "#2b4170";
// Ojos felices de Codi: arcos de luz con brillo (y mejillas rosadas)
// Igual que Codi, los ojos cambian con el ánimo: felices (arcos), abiertos (parpadean), tristes (con cejas), dormidos o de alarma.
const led = (x, y, c, w = 9) => {
  const ceja = x < 50 ? [y - w * .75, y - w * 1.08] : [y - w * 1.08, y - w * .75];
  return `<g class="cr-ojo-g">
    <path class="o o-feliz cr-ojo" d="M${x - w * .65} ${y + 2}q${w * .65} -${w * .9} ${w * 1.3} 0" stroke="${c}" stroke-width="3.6" fill="none" stroke-linecap="round" filter="url(#__ID__g)"/>
    <rect class="o o-abierto cr-ojo" x="${x - w * .38}" y="${y - w * .6}" width="${w * .76}" height="${w * 1.15}" rx="${w * .38}" fill="${c}" filter="url(#__ID__g)"/>
    <path class="o o-dormido" d="M${x - w * .6} ${y - 1}q${w * .6} ${w * .65} ${w * 1.2} 0" stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
    <g class="o o-alarma"><circle cx="${x}" cy="${y}" r="${w * .62}" fill="${c}" filter="url(#__ID__g)"/><circle cx="${x}" cy="${y}" r="${w * .26}" fill="#1a0510"/></g>
    <g class="o o-triste"><rect class="cr-ojo" x="${x - w * .38}" y="${y - w * .45}" width="${w * .76}" height="${w}" rx="${w * .38}" fill="${c}" filter="url(#__ID__g)"/><path d="M${x - w * .6} ${ceja[0]}L${x + w * .6} ${ceja[1]}" stroke="${c}" stroke-width="2.2" stroke-linecap="round" opacity=".85"/></g>
  </g>`;
};
const leds = (y, c, sep = 11) => led(50 - sep, y, c) + led(50 + sep, y, c)
  + `<path class="o o-feliz" d="M${50 - 5} ${y + 8}q5 4.5 10 0" stroke="${c}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`
  + `<path class="o o-triste" d="M${50 - 4} ${y + 11}q4 -3.5 8 0" stroke="${c}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`
  + `<ellipse class="o o-alarma" cx="50" cy="${y + 10}" rx="3" ry="3.6" fill="#05080f" stroke="${c}" stroke-width="2"/>`
  + `<path class="o o-dormido o-abierto" d="M${50 - 3} ${y + 10}h6" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>`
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
  { id: "glitch", modo: "Misterioso", frase: "¿Me ves? ¿Y a-a-ahora?", nombre: "Glitch", desc: "Una falla de pantalla: aparece y desaparece.", requisito: { tipo: "ganadas", valor: 5, texto: "Gana 5 carreras" },
    dibujo: (c = "#3bc9db") => `${suelo()}<g opacity=".7"><rect x="13" y="14" width="74" height="66" rx="8" fill="none" stroke="#ff2e88" stroke-width="3"/></g><g opacity=".7"><rect x="17" y="16" width="74" height="66" rx="8" fill="none" stroke="#3bff9b" stroke-width="3"/></g>
      <rect x="15" y="15" width="74" height="66" rx="8" fill="${OSC}" stroke="url(#__ID__b)" stroke-width="3"/><rect x="15" y="38" width="40" height="6" fill="#ff2e88" opacity=".6"/><rect x="50" y="58" width="39" height="5" fill="#3bff9b" opacity=".5"/>${led(40, 46, c)}${led(64, 44, c)}<path d="M40 64l6-3 6 3 6-3" stroke="${c}" stroke-width="2.5" fill="none"/>` },
  { id: "dorado", modo: "Leyenda", frase: "Las leyendas no corren: vuelan.", nombre: "Codi dorado", desc: "La forma de leyenda, para los mejores.", requisito: { tipo: "nivel", valor: 30, texto: "Llega al nivel 30" }, dibujo: null, dorado: true },
];
let nSvg = 0;
// Dónde está la cabeza, los ojos y el «cuello» de cada uno (para ponerles los accesorios de la tienda y sus gestos)
const ANCLA = {
  bit: { top: 20, ojos: 52, cuello: 80, ancho: 62 }, byte: { top: 14, ojos: 38, cuello: 60, ancho: 66 }, pixel: { top: 14, ojos: 43, cuello: 58, ancho: 64 },
  chip: { top: 16, ojos: 41, cuello: 62, ancho: 68 }, debug: { top: 11, ojos: 42, cuello: 70, ancho: 64, cx: 44 }, nube: { top: 24, ojos: 54, cuello: 72, ancho: 58 },
  compi: { top: 16, ojos: 50, cuello: 72, ancho: 60 }, ram: { top: 24, ojos: 43, cuello: 60, ancho: 64 }, cache: { top: 11, ojos: 43, cuello: 62, ancho: 62 },
  llaves: { top: 24, ojos: 45, cuello: 64, ancho: 52 }, monitor: { top: 12, ojos: 40, cuello: 58, ancho: 68 }, terminal: { top: 13, ojos: 46, cuello: 66, ancho: 68 },
  glitch: { top: 15, ojos: 45, cuello: 64, ancho: 68 },
};
const ANIMOS_PET = ["feliz", "fuego", "preocupado", "alarma", "dormido", "saludo", "pensando", "triste", "celebra", "guino", "asombro", "ama", "baila", "tapa", "espia"];
// Lo que aparece alrededor según el ánimo (como Codi): lágrima, Zz, confeti, !, ?, corazones, notas, llama y la mano que saluda
function gestos(a, an, c) {
  const cx = an.cx || 50;
  switch (a) {
    case "triste": return `<path class="cr-lagrima" d="M${cx - 12} ${an.ojos + 6}c2 4 3 5.5 3 7a3 3 0 0 1-6 0c0-1.5 1-3 3-7z" fill="#7aa7ff"/>`;
    case "dormido": return `<g class="cr-zz" fill="#93c5fd" font-family="ui-monospace,monospace" font-weight="900"><text x="76" y="${an.top + 2}" font-size="10">z</text><text x="84" y="${an.top - 7}" font-size="13">Z</text></g>`;
    case "celebra": return `<g class="cr-confeti">${[[10, 30, "#ffd43b"], [88, 24, "#ff5ec4"], [16, 60, "#5ef2ff"], [90, 58, "#b8ff3c"], [50, 2, "#ffa94d"]].map(([x, y, f], i) => `<rect x="${x}" y="${y}" width="5" height="5" rx="1" fill="${f}" style="animation-delay:${i * .15}s"/>`).join("")}</g>`;
    case "alarma": return `<g class="cr-alerta"><circle cx="86" cy="${an.top}" r="8" fill="#ef4444"/><text x="86" y="${an.top + 4.5}" text-anchor="middle" font-size="12" font-weight="900" fill="#fff" font-family="system-ui">!</text></g>`;
    case "pensando": return `<g class="cr-piensa"><circle cx="78" cy="${an.top + 2}" r="2" fill="${c}"/><circle cx="84" cy="${an.top - 4}" r="3" fill="${c}"/><text x="90" y="${an.top - 6}" font-size="14" font-weight="900" fill="${c}" font-family="system-ui">?</text></g>`;
    case "ama": return `<g class="cr-corazones" fill="#ff5e8a"><path d="M14 30c-3-4 2-8 5-4 3-4 8 0 5 4l-5 5z"/><path d="M80 22c-3-4 2-8 5-4 3-4 8 0 5 4l-5 5z"/><path d="M84 52c-2-3 1.5-6 4-3 2.5-3 6 0 4 3l-4 4z"/></g>`;
    case "baila": return `<g class="cr-notas" fill="${c}" font-family="system-ui" font-weight="900"><text x="8" y="30" font-size="12">♪</text><text x="84" y="22" font-size="14">♫</text><text x="86" y="56" font-size="11">♪</text></g>`;
    case "fuego": return `<g class="cr-llama"><path d="M${cx} ${an.top - 16}c6 6 9 10 6 15a6 6 0 0 1-12 0c-2-5 2-8 6-15z" fill="#ff9d1c"/><path d="M${cx} ${an.top - 8}c3 3 4 5 3 8a3 3 0 0 1-6 0c-1-3 1-5 3-8z" fill="#ffe25a"/></g>`;
    case "saludo": return `<g class="cr-mano"><path d="M${cx + an.ancho / 2 - 2} ${an.ojos + 14}q10-4 12-18" stroke="url(#__ID__b)" stroke-width="6" stroke-linecap="round" fill="none"/><circle cx="${cx + an.ancho / 2 + 10}" cy="${an.ojos - 6}" r="5" fill="#2b4170" stroke="${c}" stroke-width="2"/></g>`;
    case "tapa": case "espia": return `<g fill="#2b4170" stroke="${c}" stroke-width="2"><circle cx="${cx - 11}" cy="${an.ojos + (a === "espia" ? 0 : 0)}" r="7"/><circle cx="${cx + 11}" cy="${an.ojos + (a === "espia" ? 9 : 0)}" r="7"/></g>`;
    default: return "";
  }
}
// 🥚→🏆 Evolución (como Codi): 0 Chispa · 1 Aprendiz (insignia) · 2 Programador (borde violeta y propulsores)
// · 3 Experto (armadura dorada, hombreras y estrella) · 4 Leyenda (halo holográfico, aura y chispas en órbita)
const BORDES_EVO = [null, null, ["#5ef2ff", "#a78bfa"], ["#ffd166", "#ff8a3d"], ["#5ef2ff", "#ff5ec4"]];
function evolucion(e, an, c) {
  if (!e) return { atras: "", frente: "" };
  const cx = an.cx || 50, w = Math.min(an.ancho, 72) / 2;
  let atras = "", frente = "";
  if (e >= 4) {
    atras += `<circle class="evo-aura" cx="${cx}" cy="${(an.top + an.cuello) / 2}" r="${w + 16}" fill="url(#__ID__aura)"/>`;
    atras += `<g class="evo-orbita"><circle cx="${cx - w - 10}" cy="${an.ojos}" r="2.2" fill="#fff"/><circle cx="${cx + w + 10}" cy="${an.ojos + 10}" r="1.8" fill="#fde68a"/><circle cx="${cx}" cy="${an.top - 14}" r="1.6" fill="#ff5ec4"/></g>`;
    frente += [[cx - w - 6, an.top + 2, 0], [cx + w + 8, an.top + 12, .8], [cx - w - 2, an.cuello + 8, 1.6]].map(([x, y, d]) => `<path class="evo-chispa" style="animation-delay:${d}s" d="M${x} ${y - 4}l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2z" fill="#fde68a"/>`).join("");
    frente += `<ellipse class="evo-halo" cx="${cx}" cy="${an.top - 9}" rx="${w * .62}" ry="4" fill="none" stroke="url(#__ID__holo)" stroke-width="3"/>`;
  }
  if (e >= 2) frente += `<g class="evo-propulsor"><path d="M${cx - 13} 93q3 9 6 0z" fill="#a78bfa"/><path d="M${cx + 7} 93q3 9 6 0z" fill="#a78bfa"/><path d="M${cx - 12} 93q2 5 4 0z" fill="#fde68a"/><path d="M${cx + 8} 93q2 5 4 0z" fill="#fde68a"/></g>`;
  if (e >= 3) frente += `<path d="M${cx - w - 2} ${an.cuello - 4}q6-10 14-8M${cx + w + 2} ${an.cuello - 4}q-6-10-14-8" stroke="#ffd166" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
  if (e >= 1) {
    const x = cx + w - 6, y = an.cuello - 2, oro = e >= 3;
    frente += `<g class="evo-insignia"><circle cx="${x}" cy="${y}" r="6" fill="${oro ? "#ffd166" : "#b8ff3c"}" stroke="#0d1530" stroke-width="1.6"/><path d="M${x} ${y - 3.4}l1 2.2 2.4.3-1.8 1.6.5 2.4-2.1-1.2-2.1 1.2.5-2.4-1.8-1.6 2.4-.3z" fill="#0d1530"/></g>`;
  }
  return { atras, frente };
}
// Los accesorios de la tienda están dibujados para Codi (200×200): aquí se ajustan a la cabeza, la cara o el cuello de cada uno.
function capaAccesorio(acc, clave, capa, a, an) {
  if (!acc || acc.capa !== capa) return "";
  const s = Math.min(an.ancho, 72) / 124, tx = (an.cx || 50) - 100 * s;
  const ty = { cabeza: an.top - 40 * s, cara: an.ojos - 91 * s, cuello: an.cuello - 140 * s }[capa];
  const tr = ty === undefined ? "scale(.5)" : `translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${s.toFixed(3)})`;
  return `<g class="cr-acc" data-acc="${clave}" transform="${tr}">${typeof acc.svg === "function" ? acc.svg(a) : acc.svg}</g>`;
}
export const POR_ID = Object.fromEntries(CORREDORES.map((c) => [c.id, c]));

// Cada personaje se mueve a su manera (y todos parpadean). Con un ánimo (triste, celebra, alarma…) se mueven como Codi.
const CSS = `
.cr .o{display:none}.cr .o-feliz{display:inline}
.cr[class*="cr-a-"] .o-feliz{display:none}
.cr-a-feliz .o-feliz,.cr-a-celebra .o-feliz,.cr-a-saludo .o-feliz,.cr-a-ama .o-feliz,.cr-a-baila .o-feliz,.cr-a-guino .o-feliz{display:inline!important}
.cr-a-fuego .o-abierto,.cr-a-pensando .o-abierto,.cr-a-espia .o-abierto,.cr-a-tapa .o-abierto{display:inline}
.cr-a-triste .o-triste,.cr-a-preocupado .o-triste{display:inline}
.cr-a-dormido .o-dormido{display:inline}
.cr-a-alarma .o-alarma,.cr-a-asombro .o-alarma{display:inline}
.cr-animado{overflow:visible;animation:crEntra .6s cubic-bezier(.3,1.7,.55,1) both}
@keyframes crEntra{from{transform:scale(.4);opacity:0}}
.cr.cr-a-celebra .cr-todo,.cr.cr-a-fuego .cr-todo{animation:crSalto .95s cubic-bezier(.3,.7,.4,1) infinite}
.cr.cr-a-alarma .cr-todo{animation:crPanico .9s ease-in-out infinite}
.cr.cr-a-triste .cr-todo{animation:crTriste 3.4s ease-in-out infinite}
.cr.cr-a-preocupado .cr-todo{animation:crFlota 3.2s ease-in-out infinite}
.cr.cr-a-pensando .cr-todo,.cr.cr-a-espia .cr-todo{animation:crPiensa 3.2s ease-in-out infinite}
.cr.cr-a-dormido .cr-todo{animation:crRespira 4s ease-in-out infinite}
.cr.cr-a-baila .cr-todo{animation:crBaila .8s ease-in-out infinite}
.cr.cr-a-asombro .cr-todo{animation:crSalto 1.1s cubic-bezier(.3,.7,.4,1) 1}
.cr.cr-a-tapa .cr-todo{animation:crRisita .5s ease-in-out infinite}
.cr-animado:hover .cr-todo,.cr.cr-salta .cr-todo{animation:crSalto .7s cubic-bezier(.3,.7,.4,1)}
@keyframes crSalto{0%,100%{transform:translateY(0) scale(1)}30%{transform:translateY(-12px) scale(.96,1.05)}55%{transform:translateY(0) scale(1.06,.94)}75%{transform:translateY(-3px)}}
@keyframes crPanico{0%,100%{transform:translateX(0) rotate(0)}20%{transform:translateX(-3px) rotate(-4deg)}40%{transform:translateX(3px) rotate(4deg)}60%{transform:translateX(-2px)}80%{transform:translateX(2px)}}
@keyframes crTriste{0%,100%{transform:translateY(2px) rotate(-3deg)}50%{transform:translateY(4px) rotate(-5deg) scaleY(.97)}}
@keyframes crPiensa{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg) translateY(-2px)}}
@keyframes crRespira{50%{transform:scale(1.03,.96)}}
@keyframes crBaila{0%,100%{transform:translateY(0) rotate(0)}25%{transform:translateY(-6px) rotate(-10deg)}50%{transform:scale(1.05,.95)}75%{transform:translateY(-6px) rotate(10deg)}}
@keyframes crRisita{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(2deg) translateY(1px)}}
.cr .cr-lagrima{animation:crLagrima 1.8s ease-in infinite}@keyframes crLagrima{0%{opacity:0;transform:translateY(-3px)}20%{opacity:1}100%{opacity:0;transform:translateY(10px)}}
.cr .cr-zz text,.cr .cr-corazones path,.cr .cr-notas text,.cr .cr-confeti rect{transform-box:fill-box;transform-origin:center;animation:crSube 1.8s ease-out infinite}
.cr .cr-zz text:nth-child(2),.cr .cr-corazones path:nth-child(2),.cr .cr-notas text:nth-child(2){animation-delay:.6s}.cr .cr-corazones path:nth-child(3),.cr .cr-notas text:nth-child(3){animation-delay:1.2s}
@keyframes crSube{0%{opacity:0;transform:translateY(6px) scale(.6)}25%{opacity:1}100%{opacity:0;transform:translateY(-14px) scale(1.1) rotate(20deg)}}
.cr .cr-alerta{transform-box:fill-box;transform-origin:center;animation:crLate .6s ease-in-out infinite}@keyframes crLate{50%{transform:scale(1.2)}}
.cr .cr-piensa{animation:crFlota 2s ease-in-out infinite}
.cr .cr-llama{transform-box:fill-box;transform-origin:50% 100%;animation:crFuego .5s ease-in-out infinite alternate}
.cr .cr-mano{transform-box:fill-box;transform-origin:0 100%;animation:crSaluda .6s ease-in-out infinite alternate}@keyframes crSaluda{from{transform:rotate(-14deg)}to{transform:rotate(14deg)}}
.cr .cr-acc{pointer-events:none}
.cr .evo-aura{animation:evoAura 3s ease-in-out infinite}.cr .evo-chispa{transform-box:fill-box;transform-origin:center;animation:evoChispa 2.4s ease-in-out infinite}@keyframes evoChispa{0%,100%{opacity:0;transform:scale(.4)}50%{opacity:1;transform:scale(1.1) rotate(45deg)}}@keyframes evoAura{50%{opacity:.55}}
.cr .evo-orbita{transform-box:view-box;transform-origin:50px 50px;animation:crGira 7s linear infinite}
.cr .evo-halo{transform-box:fill-box;transform-origin:center;animation:evoHalo 2.6s ease-in-out infinite}@keyframes evoHalo{50%{transform:translateY(-2px) scaleX(1.06)}}
.cr .evo-propulsor{transform-box:fill-box;transform-origin:50% 0;animation:evoFuego .25s ease-in-out infinite alternate}@keyframes evoFuego{to{transform:scaleY(1.35)}}
.cr .evo-insignia{transform-box:fill-box;transform-origin:center;animation:evoBrilla 3.4s ease-in-out infinite}@keyframes evoBrilla{0%,85%,100%{filter:none}92%{filter:brightness(1.6) drop-shadow(0 0 3px #fde68a)}}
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

/** Dibujo de un personaje. animo: como los de Codi (feliz, triste, celebra, alarma, dormido, pensando, saludo…).
    accesorio: clave de la tienda (true = el que tienes puesto). mio: se redibuja solo al cambiar de accesorio. */
export function corredorSVG(id, tam = 44, { animo = null, accesorio = null, mio = false, etapa } = {}) {
  estilos();
  const c = POR_ID[id] || POR_ID.codi;
  const a = ANIMOS_PET.includes(animo) ? animo : null;
  const claveAcc = accesorio === true ? accesorioActual() : accesorio;
  if (c.id === "codi") return codiSVG(a || "feliz", { tam, ...(typeof accesorio === "string" ? { accesorio } : {}) });
  if (c.dorado) return `<span style="display:inline-block;filter:sepia(1) saturate(4) hue-rotate(-10deg) brightness(1.1)">${codiSVG(a || "feliz", { tam, etapa: 3, accesorio: "codi_corona" })}</span>`;
  const uid = `cr${++nSvg}`;
  const color = (c.dibujo.toString().match(/c = "(#[0-9a-f]{6})"/i) || [])[1] || "#5ef2ff";
  const et = Math.max(0, Math.min(4, etapa === undefined ? (mio ? etapaActual() : 0) : Number(etapa) || 0));
  const borde = BORDES_EVO[et] || [color, "#b8ff3c"];
  const defs = `<defs><linearGradient id="${uid}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f4677"/><stop offset=".55" stop-color="#1b2b52"/><stop offset="1" stop-color="#111b36"/></linearGradient>
    <linearGradient id="${uid}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${borde[0]}"/><stop offset="1" stop-color="${borde[1]}"/></linearGradient>
    <linearGradient id="${uid}holo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5ef2ff"/><stop offset=".5" stop-color="#ff5ec4"/><stop offset="1" stop-color="#ffd166"/></linearGradient>
    <radialGradient id="${uid}aura" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff5ec4" stop-opacity=".45"/><stop offset="1" stop-color="#5ef2ff" stop-opacity="0"/></radialGradient>
    <filter id="${uid}g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.4" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
  const an = ANCLA[c.id] || { top: 14, ojos: 45, cuello: 66, ancho: 64 };
  const acc = ACCESORIOS_CODI[claveAcc] || null;
  const capa = (k) => capaAccesorio(acc, claveAcc, k, a || "feliz", an);
  const cuerpo = c.dibujo().replaceAll("__ID__", uid);
  const evo = evolucion(et, an, color);
  return `<svg class="cr cr-${c.id}${a ? ` cr-a-${a} cr-animado` : ""}" viewBox="0 0 100 100" ${tam ? `width="${tam}" height="${tam}"` : ""} aria-hidden="true"${mio ? ` data-pet="${c.id}" data-animo="${a || ""}"` : ""} style="overflow:visible">${defs}<g class="cr-todo">${evo.atras.replaceAll("__ID__", uid)}${capa("atras")}${cuerpo}${evo.frente.replaceAll("__ID__", uid)}${capa("cuello")}${capa("cara")}${capa("cabeza")}${capa("frente")}${a ? gestos(a, an, color).replaceAll("__ID__", uid) : ""}</g></svg>`;
}

// Cuando compras o te pones un accesorio, tu mascota se lo pone al instante en toda la página
registrarRedibujo(() => {
  for (const svg of document.querySelectorAll("svg.cr[data-pet]")) {
    const tam = Number(svg.getAttribute("width")) || null;
    if (svg.dataset.fija) continue;
    svg.outerHTML = corredorSVG(svg.dataset.pet, tam, { animo: svg.dataset.animo || "feliz", accesorio: true, mio: true });
  }
});
/** ¿Lo tienes desbloqueado? (según tus récords y tu nivel) */
export function libre(c, { mejorPpm = 0, ganadas = 0, nivel = 1 } = {}) {
  const r = c.requisito;
  if (!r) return true;
  return r.tipo === "ppm" ? mejorPpm >= r.valor : r.tipo === "ganadas" ? ganadas >= r.valor : nivel >= r.valor;
}
