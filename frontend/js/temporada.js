// Decoración de temporada automática (Navidad, Halloween, Amor y amistad, Día del programador, vacaciones…).
// No toca nada del usuario: sus cosméticos siguen puestos. Los colores de temporada solo se usan si no tiene un tema
// de color puesto, y Codi solo se pone el accesorio de temporada si no lleva otro. Se apaga en Configuración.
import { ponerAccesorioTemporada } from "/js/codi.js";

const md = (m, d) => m * 100 + d;
const mdDe = (f) => md(f.getMonth() + 1, f.getDate());
/** Domingo de Pascua (para el Carnaval, que cambia cada año). */
function pascua(a) {
  const b = a % 19, c = Math.floor(a / 100), d = a % 100, e = Math.floor(c / 4), f = c % 4, g = Math.floor((c + 8) / 25), h = Math.floor((c - g + 1) / 3);
  const i = (19 * b + c - e - h + 15) % 30, k = Math.floor(d / 4), l = d % 4, m = (32 + 2 * f + 2 * k - i - l) % 7, n = Math.floor((b + 11 * i + 22 * m) / 451);
  const mes = Math.floor((i + m - 7 * n + 114) / 31), dia = ((i + m - 7 * n + 114) % 31) + 1;
  return new Date(a, mes - 1, dia);
}
const mas = (f, dias) => new Date(f.getFullYear(), f.getMonth(), f.getDate() + dias);
/** El n-ésimo día de la semana (0 = domingo) de un mes; n = -1 es el último. */
function enesimo(a, mes, diaSemana, n) {
  if (n > 0) { const p = new Date(a, mes - 1, 1); return mas(p, ((diaSemana - p.getDay() + 7) % 7) + (n - 1) * 7); }
  const u = new Date(a, mes, 0); return mas(u, -((u.getDay() - diaSemana + 7) % 7));
}
/** Día 256 del año (Día del programador): 13 de septiembre, o 12 en los años bisiestos. */
const dia256 = (a) => mas(new Date(a, 0, 1), 255);

/** Temporadas por fecha (mes/día del dispositivo). La primera que coincida gana (las de un solo día van antes).
 *  rango(año) → [desde, hasta] para las fechas que cambian cada año. «cuenta»: la fecha que se cuenta en la tarjeta.
 *  Cada una trae su frase, un dato de programación, adornos que cuelgan de la guirnalda y el accesorio de Codi. */
export const TEMPORADAS = [
  { id: "anio_nuevo", nombre: "¡Feliz año nuevo!", icono: "🎆", desde: md(12, 31), hasta: md(1, 2),
    colores: { acc: "#facc15", acc2: "#7c3aed", cy: "#22d3ee" }, particulas: ["✦", "✧", "★", "✺"], tonos: ["#facc15", "#f472b6", "#22d3ee", "#a3e635"],
    guirnalda: "luces", accesorio: "codi_corona", colgantes: ["🎆", "🥂", "⭐", "🎉"], cuenta: (a, hoy) => (hoy.getMonth() === 11 ? new Date(a + 1, 0, 1) : null),
    frase: "Año nuevo, código nuevo. ¿Cuál es tu propósito de programación?", dato: "El 1 de enero de 1970 es el «día cero» de Unix: casi todos los relojes de los computadores cuentan desde ahí." },
  { id: "velitas", nombre: "Noche de velitas", icono: "🕯️", desde: md(12, 7), hasta: md(12, 8),
    colores: { acc: "#f59e0b", acc2: "#b45309", cy: "#fde68a" }, particulas: ["✦", "•", "✧"], tonos: ["#fde68a", "#fbbf24", "#fff7ed"], subir: true,
    guirnalda: "luces", accesorio: "codi_bufanda", colgantes: ["🕯️", "🏮", "🕯️", "🏮"],
    frase: "Prende una velita… y un proyecto nuevo en Trabajo. 🕯️", dato: "Los faroles se encendían a mano; hoy un programa con un temporizador lo hace solo. ¡Eso también es programar!" },
  { id: "navidad", nombre: "¡Feliz Navidad!", icono: "🎄", desde: md(12, 1), hasta: md(1, 6),
    colores: { acc: "#ef4444", acc2: "#15803d", cy: "#fde047" }, particulas: ["❄", "❅", "❆", "•"], tonos: ["#ffffff", "#bae6fd", "#93c5fd"],
    guirnalda: "luces", accesorio: "codi_navidad", colgantes: ["🎁", "🔔", "⭐", "🧦"], cuenta: (a, hoy) => (hoy.getMonth() === 11 && hoy.getDate() < 24 ? new Date(a, 11, 24) : null),
    frase: "En diciembre hay novena, buñuelos… y la medalla navideña del mes. 🎄", dato: "Un programador confunde Halloween con Navidad porque OCT 31 = DEC 25 (31 en octal es 25 en decimal)." },
  { id: "carnaval", nombre: "¡Carnaval!", icono: "🎭", rango: (a) => { const p = pascua(a); return [mas(p, -50), mas(p, -47)]; },
    colores: { acc: "#f43f5e", acc2: "#7c3aed", cy: "#facc15" }, particulas: ["✦", "●", "▲", "■"], tonos: ["#f43f5e", "#facc15", "#22c55e", "#3b82f6", "#a855f7"],
    guirnalda: "banderines", accesorio: "codi_corona", colgantes: ["🎭", "🥁", "🎉", "🎭"],
    frase: "¡Quien lo vive es quien lo goza! Y quien programa, también. 🎭", dato: "Los colores de una página web se mezclan como el Carnaval: rojo, verde y azul (RGB) arman todos los demás." },
  { id: "san_valentin", nombre: "Semana del amor", icono: "💘", desde: md(2, 10), hasta: md(2, 14),
    colores: { acc: "#f472b6", acc2: "#be185d", cy: "#fda4af" }, particulas: ["♥", "♡", "❤"], tonos: ["#f472b6", "#fb7185", "#fda4af"],
    guirnalda: "banderines", accesorio: "codi_flor", colgantes: ["💌", "💖", "🌹", "💘"], cuenta: (a) => new Date(a, 1, 14),
    frase: "if (tú && yo) { return «match perfecto» } 💘", dato: "El primer programa de la historia lo escribió Ada Lovelace en 1843, ¡antes de que existieran los computadores!" },
  { id: "pi", nombre: "¡Feliz día de π!", icono: "π", desde: md(3, 14), hasta: md(3, 14),
    colores: { acc: "#38bdf8", acc2: "#4338ca", cy: "#facc15" }, particulas: ["π", "3.14", "∑", "√", "∞"], tonos: ["#38bdf8", "#facc15", "#e2e8f0"],
    guirnalda: "banderines", accesorio: "codi_birrete", colgantes: ["π", "🥧", "📐", "π"],
    frase: "3.14159… hoy celebramos al número que nunca termina.", dato: "En Python: import math; print(math.pi) te da π con 15 decimales." },
  { id: "tierra", nombre: "Día de la Tierra", icono: "🌍", desde: md(4, 22), hasta: md(4, 22),
    colores: { acc: "#22c55e", acc2: "#0369a1", cy: "#86efac" }, particulas: ["🌱", "🍃", "•"], tonos: ["#86efac", "#22c55e", "#bae6fd"], subir: true,
    guirnalda: "banderines", accesorio: "codi_explorador", colgantes: ["🌍", "🌱", "♻️", "🌳"],
    frase: "Cuida el planeta: apaga lo que no uses (también los servidores 😉).", dato: "Un código más eficiente gasta menos energía. Optimizar también es cuidar la Tierra." },
  { id: "idioma", nombre: "Día del idioma", icono: "📚", desde: md(4, 23), hasta: md(4, 23),
    colores: { acc: "#f59e0b", acc2: "#92400e", cy: "#fde68a" }, particulas: ["A", "Ñ", "¿?", "✎", "¡!"], tonos: ["#fde68a", "#fbbf24", "#f8fafc"],
    guirnalda: "banderines", accesorio: "codi_birrete", colgantes: ["📚", "✒️", "Ñ", "📖"],
    frase: "La Ñ también se programa: en CódigoCamp todo es en español. 📚", dato: "Gracias a Unicode (UTF-8) puedes escribir ñ, tildes y emojis en tu código sin que se dañen." },
  { id: "nino", nombre: "¡Día del niño!", icono: "🪁", rango: (a) => { const d = enesimo(a, 4, 6, -1); return [d, d]; },
    colores: { acc: "#facc15", acc2: "#2563eb", cy: "#f472b6" }, particulas: ["●", "★", "▲"], tonos: ["#facc15", "#f472b6", "#22d3ee", "#a3e635"],
    guirnalda: "banderines", accesorio: "codi_gorra", colgantes: ["🎈", "🪀", "🎈", "🧸"],
    frase: "Jugar también es aprender. ¡Hoy un reto extra! 🎈", dato: "Scratch, Minecraft y Roblox enseñan lógica de programación a millones de niños." },
  { id: "madres", nombre: "Semana de las mamás", icono: "💐", rango: (a) => { const d = enesimo(a, 5, 0, 2); return [mas(d, -6), d]; },
    colores: { acc: "#f472b6", acc2: "#9d174d", cy: "#fbcfe8" }, particulas: ["✿", "❀", "♥"], tonos: ["#fbcfe8", "#f472b6", "#fde68a"],
    guirnalda: "banderines", accesorio: "codi_flor", colgantes: ["💐", "💗", "🌷", "💐"], cuenta: (a) => enesimo(a, 5, 0, 2),
    frase: "Feliz día a todas las mamás, ¡las primeras en creer en ti! 💐", dato: "Grace Hopper, «la abuela de COBOL», encontró el primer «bug» real: una polilla dentro de un computador." },
  { id: "padres", nombre: "Semana de los papás", icono: "👔", rango: (a) => { const d = enesimo(a, 6, 0, 3); return [mas(d, -6), d]; },
    colores: { acc: "#38bdf8", acc2: "#1e3a8a", cy: "#fbbf24" }, particulas: ["★", "✦", "•"], tonos: ["#38bdf8", "#fbbf24", "#e2e8f0"],
    guirnalda: "banderines", accesorio: "codi_corbatin", colgantes: ["👔", "🛠️", "⭐", "🏆"], cuenta: (a) => enesimo(a, 6, 0, 3),
    frase: "Feliz día a los papás: los mejores depuradores de la casa. 🛠️", dato: "«Depurar» viene de quitar impurezas: eso hacemos con los errores del código." },
  { id: "independencia", nombre: "¡Feliz 20 de julio!", icono: "🇨🇴", desde: md(7, 20), hasta: md(7, 20),
    colores: { acc: "#facc15", acc2: "#1d4ed8", cy: "#ef4444" }, particulas: ["★", "✦", "●"], tonos: ["#facc15", "#3b82f6", "#ef4444"],
    guirnalda: "banderines", accesorio: "codi_gorra", colgantes: ["🇨🇴", "⭐", "🇨🇴", "⭐"],
    frase: "Colombia también programa: ¡feliz día de la independencia! 🇨🇴", dato: "Amarillo #FCD116, azul #003893 y rojo #CE1126: así se escriben en CSS los colores de la bandera." },
  { id: "vacaciones", nombre: "¡Vacaciones de mitad de año!", icono: "🌴", desde: md(6, 15), hasta: md(7, 15),
    colores: { acc: "#fbbf24", acc2: "#0891b2", cy: "#5eead4" }, particulas: ["○", "◦", "·"], tonos: ["#bae6fd", "#ffffff", "#5eead4"], subir: true,
    guirnalda: "banderines", accesorio: "codi_gafas", colgantes: ["🌴", "☀️", "🏖️", "🍉"],
    frase: "Vacaciones = tiempo libre para ese proyecto que siempre quisiste hacer. ☀️", dato: "Python se llama así por el grupo de comedia Monty Python, no por la serpiente." },
  { id: "cometas", nombre: "Temporada de cometas", icono: "🪁", desde: md(8, 1), hasta: md(8, 31),
    colores: { acc: "#38bdf8", acc2: "#0f766e", cy: "#facc15" }, particulas: ["~", "≈", "•"], tonos: ["#e0f2fe", "#bae6fd", "#ffffff"],
    guirnalda: "banderines", accesorio: "codi_gafas", colgantes: ["🪁", "🌬️", "🪁", "☁️"],
    frase: "En agosto vuelan las cometas… ¡y tu racha también! 🪁", dato: "Así como una cometa necesita cuerda, un programa necesita un bucle bien hecho para no salirse de control." },
  { id: "programador", nombre: "¡Feliz día del programador!", icono: "💻", rango: (a) => { const d = dia256(a); return [d, d]; },
    colores: { acc: "#a3e635", acc2: "#166534", cy: "#22d3ee" }, particulas: ["</>", "{ }", "01", ";", "#"], tonos: ["#a3e635", "#22d3ee", "#facc15"],
    guirnalda: "banderines", accesorio: "codi_gafas", colgantes: ["💻", "☕", "🐛", "⌨️"],
    frase: "Hoy es el día 256 del año (2⁸): ¡tu día! 💻", dato: "Se celebra el día 256 porque es la cantidad de valores que caben en un byte (8 bits)." },
  { id: "amor_amistad", nombre: "Mes del amor y la amistad", icono: "💛", desde: md(9, 1), hasta: md(9, 21),
    colores: { acc: "#fb7185", acc2: "#9f1239", cy: "#fcd34d" }, particulas: ["♥", "♡", "✿"], tonos: ["#fb7185", "#fcd34d", "#f9a8d4"],
    guirnalda: "banderines", accesorio: "codi_flor", colgantes: ["💛", "🤝", "💌", "💛"], cuenta: (a) => enesimo(a, 9, 6, 3),
    frase: "¿Ya retaste a un amigo a un duelo? Amor y amistad también se programan. 💛", dato: "El código se escribe en equipo: Git sirve para que muchos trabajen en el mismo proyecto sin pisarse." },
  { id: "ada", nombre: "Día de Ada Lovelace", icono: "👩‍💻", rango: (a) => { const d = enesimo(a, 10, 2, 2); return [d, d]; },
    colores: { acc: "#c084fc", acc2: "#4c1d95", cy: "#22d3ee" }, particulas: ["∑", "</>", "✦"], tonos: ["#c084fc", "#22d3ee", "#f5d0fe"],
    guirnalda: "banderines", accesorio: "codi_birrete", colgantes: ["👩‍💻", "⚙️", "✨", "👩‍💻"],
    frase: "Hoy celebramos a las mujeres en la tecnología. 👩‍💻", dato: "Ada Lovelace escribió el primer algoritmo para una máquina, en 1843." },
  { id: "halloween", nombre: "¡Halloween!", icono: "🎃", desde: md(10, 15), hasta: md(10, 31),
    colores: { acc: "#f97316", acc2: "#581c87", cy: "#a3e635" }, particulas: ["🦇", "🕸", "✦"], tonos: ["#f97316", "#a855f7", "#e2e8f0"],
    guirnalda: "banderines", accesorio: "temp_bruja", colgantes: ["🎃", "🦇", "👻", "🕸️"], cuenta: (a) => new Date(a, 9, 31),
    frase: "¡Dulce o truco! El bug más terrorífico es el que solo pasa en producción. 👻", dato: "Un «bug fantasma» (heisenbug) desaparece justo cuando intentas buscarlo." },
];

const enRango = (t, fecha) => {
  const hoy = mdDe(fecha);
  if (t.rango) {
    const [d, h] = t.rango(fecha.getFullYear()).map(mdDe);
    return hoy >= d && hoy <= h;
  }
  return t.desde <= t.hasta ? hoy >= t.desde && hoy <= t.hasta : hoy >= t.desde || hoy <= t.hasta;
};

/** La temporada de una fecha (o null). Para probar: ?temporada=navidad o localStorage cc_temporada_forzar. */
export function temporadaDe(fecha = new Date()) {
  let forzada = null;
  try { forzada = new URLSearchParams(location.search).get("temporada") || localStorage.getItem("cc_temporada_forzar"); } catch { /* sin navegador */ }
  if (forzada) return TEMPORADAS.find((t) => t.id === forzada) || null;
  return TEMPORADAS.find((t) => enRango(t, fecha)) || null;
}

/** Días que faltan para la fecha especial de la temporada (o null si no tiene / ya pasó). */
export function cuentaDe(t, hoy = new Date()) {
  const f = t?.cuenta?.(hoy.getFullYear(), hoy);
  if (!f) return null;
  const dias = Math.round((new Date(f.getFullYear(), f.getMonth(), f.getDate()) - new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())) / 86400000);
  return dias >= 0 ? dias : null;
}

export const temporadaActiva = () => { try { return localStorage.getItem("cc_temporada") !== "off"; } catch { return true; } };
export function activarTemporada(si) { try { localStorage.setItem("cc_temporada", si ? "on" : "off"); } catch { /* nada */ } aplicarTemporada(); }

function quitar() {
  document.getElementById("cc-temporada")?.remove();
  document.getElementById("cc-temp-estilo")?.remove();
  document.getElementById("cc-temp-chip")?.remove();
  document.getElementById("cc-temp-tarjeta")?.remove();
  delete document.documentElement.dataset.temporada;
  ponerAccesorioTemporada(null);
}

/** Pone (o quita) la decoración de la temporada actual. Se puede llamar las veces que sea. */
export function aplicarTemporada() {
  if (typeof document === "undefined") return null;
  quitar();
  const t = temporadaActiva() ? temporadaDe() : null;
  if (!t) return null;
  const html = document.documentElement;
  html.dataset.temporada = t.id;
  let cosm = {};
  try { cosm = JSON.parse(localStorage.getItem("cc_cosm") || "{}"); } catch { /* nada */ }
  const reducido = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const c = t.colores;
  const bombillas = t.guirnalda === "luces"
    ? `repeating-linear-gradient(90deg,transparent 0 14px,${c.acc} 14px 22px,transparent 22px 44px,${c.cy} 44px 52px,transparent 52px 74px,${c.acc2} 74px 82px,transparent 82px 96px)`
    : `repeating-linear-gradient(90deg,${c.acc} 0 22px,${c.cy} 22px 44px,${c.acc2} 44px 66px)`;
  const estilo = document.createElement("style");
  estilo.id = "cc-temp-estilo";
  estilo.textContent = `
${cosm.tema ? "" : `:root,:root body,:root[data-tema] body{--acc:${c.acc}!important;--acc2:${c.acc2}!important;--cy:${c.cy}!important}`}
${cosm.fondo ? "" : `html:not(.cc-con-fondo) body{background-image:radial-gradient(circle at 1px 1px,color-mix(in srgb,${c.acc} 30%,transparent) 1px,transparent 0),linear-gradient(180deg,color-mix(in srgb,${c.acc} 9%,transparent),transparent 360px)!important;background-size:22px 22px,100% 100%!important;background-attachment:fixed}`}
.logo-app+.cc-temp-chip{margin:-4px 0 12px 10px;align-self:flex-start}
#cc-temporada{position:fixed;inset:0;z-index:9990;pointer-events:none;overflow:hidden}
#cc-temporada .cc-guirnalda{position:absolute;left:0;right:0;top:0;height:12px;background:${bombillas};
  ${t.guirnalda === "luces" ? `-webkit-mask:radial-gradient(circle at 50% 45%,#000 4px,transparent 4.5px) 0 0/30px 12px;mask:radial-gradient(circle at 50% 45%,#000 4px,transparent 4.5px) 0 0/30px 12px;filter:drop-shadow(0 0 4px ${c.acc})${reducido ? "" : ";animation:cc-titila 1.6s steps(2) infinite"}`
    : `-webkit-mask:conic-gradient(from 135deg at 50% 0,#000 90deg,transparent 0) 0 0/22px 12px;mask:conic-gradient(from 135deg at 50% 0,#000 90deg,transparent 0) 0 0/22px 12px;opacity:.9`}}
#cc-temporada .cc-guirnalda::before{content:"";position:absolute;left:0;right:0;top:0;height:2px;background:color-mix(in srgb,${c.acc2} 70%,#000)}
#cc-temporada i{position:absolute;top:-30px;font-style:normal;font-weight:800;opacity:.8;text-shadow:0 0 6px currentColor,0 0 2px rgba(15,23,42,.45);animation:cc-cae linear infinite}
#cc-temporada i.sube{top:auto;bottom:-30px;animation-name:cc-sube}
@keyframes cc-cae{to{transform:translate(var(--dx),110vh) rotate(var(--giro))}}
@keyframes cc-sube{to{transform:translate(var(--dx),-110vh)}}
@keyframes cc-titila{50%{filter:drop-shadow(0 0 7px ${c.cy}) brightness(1.4)}}
.cc-temp-chip{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:800;color:var(--txt);
  background:color-mix(in srgb,${c.acc} 22%,transparent);border:1px solid color-mix(in srgb,${c.acc} 55%,transparent);white-space:nowrap}
@media (max-width:700px){.cc-temp-chip span{display:none}}
#cc-temporada .cc-colgante{position:absolute;top:10px;display:flex;flex-direction:column;align-items:center;font-size:15px;line-height:1;transform-origin:50% 0;opacity:.92;
  animation:cc-mece 3.6s ease-in-out infinite;filter:drop-shadow(0 2px 3px rgba(0,0,0,.25))}
#cc-temporada .cc-colgante::before{content:"";width:1.5px;height:var(--h);background:color-mix(in srgb,${c.acc2} 60%,#64748b);margin-bottom:-2px}
@keyframes cc-mece{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg)}}
@media (max-width:899px){#cc-temporada .cc-colgante{display:none}}
button.cc-temp-chip{font:inherit;font-size:12px;font-weight:800;cursor:pointer}
button.cc-temp-chip:hover{background:color-mix(in srgb,${c.acc} 32%,transparent)}
button.cc-temp-chip:focus-visible{outline:2px solid ${c.acc};outline-offset:2px}
.cc-temp-tarjeta{position:fixed;z-index:9995;width:min(320px,calc(100vw - 24px));padding:16px;border-radius:18px;color:var(--txt,#e5eaff);
  background:var(--panel,#0e1324);border:1.5px solid color-mix(in srgb,${c.acc} 50%,transparent);box-shadow:0 18px 50px rgba(0,0,0,.35);font:14px/1.45 system-ui,sans-serif;animation:cc-sale .18s ease}
@keyframes cc-sale{from{opacity:0;transform:translateY(-6px)}}
.cc-temp-tarjeta header{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.cc-temp-tarjeta header span{font-size:30px;line-height:1}
.cc-temp-tarjeta header b{font-size:16px;flex:1}
.cc-temp-tarjeta header button{border:0;background:none;color:inherit;font-size:18px;cursor:pointer;opacity:.6}
.cc-temp-tarjeta p{margin:0 0 10px}
.cc-temp-cuenta{display:inline-block;margin-bottom:10px;padding:4px 10px;border-radius:99px;font-weight:800;font-size:12.5px;background:color-mix(in srgb,${c.acc} 20%,transparent)}
.cc-temp-dato{padding:10px 12px;border-radius:12px;background:color-mix(in srgb,${c.cy} 12%,transparent);font-size:13px}
.cc-temp-dato b{display:block;font-size:11px;letter-spacing:.06em;text-transform:uppercase;opacity:.75;margin-bottom:2px}
.cc-temp-tarjeta footer{display:flex;gap:8px;margin-top:12px;font-size:12.5px}
.cc-temp-tarjeta footer a{color:inherit;font-weight:700}
${reducido ? "#cc-temporada i{display:none}#cc-temporada .cc-colgante{animation:none}" : ""}`;
  document.head.appendChild(estilo);
  const capa = document.createElement("div");
  capa.id = "cc-temporada";
  capa.setAttribute("aria-hidden", "true");
  const n = innerWidth < 700 ? 12 : 22;
  let piezas = "";
  for (let i = 0; i < n; i++) {
    const ch = t.particulas[i % t.particulas.length], col = t.tonos[i % t.tonos.length];
    const tam = 10 + Math.random() * 14, dur = 9 + Math.random() * 12, ret = -Math.random() * dur;
    piezas += `<i class="${t.subir ? "sube" : ""}" style="left:${Math.random() * 100}%;color:${col};font-size:${tam}px;animation-duration:${dur}s;animation-delay:${ret}s;--dx:${(Math.random() - .5) * 120}px;--giro:${Math.round((Math.random() - .5) * 360)}deg">${ch}</i>`;
  }
  // adornos que cuelgan de la guirnalda (solo en pantallas anchas, para no tapar nada en el celular)
  const colgantes = (t.colgantes || []).map((x, i) => `<b class="cc-colgante" style="left:${[9, 34, 66, 91][i % 4]}%;--h:${[8, 16, 12, 6][i % 4]}px;animation-delay:-${i * .7}s">${x}</b>`).join("");
  capa.innerHTML = `<div class="cc-guirnalda"></div>${colgantes}${piezas}`;
  document.body.appendChild(capa);
  if (!cosm.codi && t.accesorio) ponerAccesorioTemporada(t.accesorio);
  const ponerChip = () => {
    if (document.getElementById("cc-temp-chip")) return true;
    // En el computador va debajo del logo; en el celular (donde se ve la barra de arriba), en la barra
    const tope = document.querySelector(".tope");
    const visible = tope && getComputedStyle(tope).display !== "none";
    const logo = document.querySelector(".logo-app");
    const chip = `<button type="button" class="cc-temp-chip" id="cc-temp-chip" aria-expanded="false" title="${t.nombre}: toca para ver más">${t.icono}<span>${t.nombre}</span></button>`;
    if (visible) tope.insertAdjacentHTML("beforeend", chip);
    else if (logo && logo.offsetWidth > 120) logo.insertAdjacentHTML("afterend", chip);
    else return false;
    return true;
  };
  if (!ponerChip()) setTimeout(ponerChip, 1500);
  if (!document.documentElement.dataset.ccTempClic) {
    document.documentElement.dataset.ccTempClic = "1";
    document.addEventListener("click", (e) => {
      const chip = e.target.closest?.("#cc-temp-chip");
      const abierta = document.getElementById("cc-temp-tarjeta");
      if (abierta && !e.target.closest("#cc-temp-tarjeta") && !chip) { abierta.remove(); document.getElementById("cc-temp-chip")?.setAttribute("aria-expanded", "false"); return; }
      if (e.target.closest("[data-cc-temp-cerrar]")) { abierta?.remove(); document.getElementById("cc-temp-chip")?.setAttribute("aria-expanded", "false"); return; }
      if (!chip) return;
      if (abierta) { abierta.remove(); chip.setAttribute("aria-expanded", "false"); return; }
      tarjeta(chip);
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") document.getElementById("cc-temp-tarjeta")?.remove(); });
  }
  return t;
}

const escT = (x) => String(x ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
/** Tarjeta de la temporada: frase, cuenta regresiva y un dato curioso de programación. */
function tarjeta(chip) {
  const t = temporadaDe();
  if (!t) return;
  const dias = cuentaDe(t);
  const caja = document.createElement("div");
  caja.id = "cc-temp-tarjeta";
  caja.className = "cc-temp-tarjeta";
  caja.setAttribute("role", "dialog");
  caja.setAttribute("aria-label", t.nombre);
  caja.innerHTML = `<header><span>${t.icono}</span><b>${escT(t.nombre)}</b><button type="button" data-cc-temp-cerrar aria-label="Cerrar">✕</button></header>
    ${dias != null ? `<span class="cc-temp-cuenta">${dias === 0 ? "🎉 ¡Es hoy!" : `⏳ Faltan ${dias} día${dias === 1 ? "" : "s"}`}</span>` : ""}
    <p>${escT(t.frase || "")}</p>
    ${t.dato ? `<div class="cc-temp-dato"><b>💡 ¿Sabías que…?</b>${escT(t.dato)}</div>` : ""}
    <footer><a href="/pages/recompensas.html#eventos">🎁 Eventos de temporada</a><span style="flex:1"></span><a href="/pages/configuracion.html#apariencia">Quitar decoración</a></footer>`;
  document.body.appendChild(caja);
  const r = chip.getBoundingClientRect();
  const ancho = caja.offsetWidth;
  caja.style.left = `${Math.max(12, Math.min(innerWidth - ancho - 12, r.left))}px`;
  caja.style.top = `${Math.min(innerHeight - caja.offsetHeight - 12, r.bottom + 8)}px`;
  chip.setAttribute("aria-expanded", "true");
}
