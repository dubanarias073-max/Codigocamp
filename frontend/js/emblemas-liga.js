// Emblemas propios de las ligas de CódigoCamp (en vez de medallas): cada liga tiene su objeto, su forma y su color,
// y mientras más alta, más adornos (laureles, alas, corona, brillo). Todo es SVG: nítido a cualquier tamaño.
//   0 Bronce   · hexágono con </>               5 Esmeralda · octágono con una rama de Git
//   1 Plata    · hexágono con la terminal >_     6 Amatista  · cristal con llaves { } y estrellas
//   2 Oro      · escudo con engranaje + laurel   7 Perla     · orbe con el símbolo infinito ∞ y alas
//   3 Zafiro   · escudo con rayo + laurel        8 Obsidiana · rombo con lava, alas y corona
//   4 Rubí     · octágono con cohete y alas      9 Diamante  · prisma con Codi-estrella, alas, corona y aura

const T = "#111827";
let n = 0;
const lin = (id, a, b) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

const LIGAS = [
  { c: ["#f3b37a", "#a0522d"], borde: "#6b3416", forma: "hex", centro: "codigo" },
  { c: ["#f1f5f9", "#94a3b8"], borde: "#475569", forma: "hex", centro: "terminal" },
  { c: ["#fef08a", "#d97706"], borde: "#92400e", forma: "escudo", centro: "engranaje", laurel: true },
  { c: ["#93c5fd", "#1d4ed8"], borde: "#1e3a8a", forma: "escudo", centro: "rayo", laurel: true },
  { c: ["#fda4af", "#be123c"], borde: "#7f1d1d", forma: "oct", centro: "cohete", laurel: true, alas: true },
  { c: ["#6ee7b7", "#047857"], borde: "#064e3b", forma: "oct", centro: "rama", laurel: true, alas: true },
  { c: ["#d8b4fe", "#7e22ce"], borde: "#4c1d95", forma: "cristal", centro: "llaves", laurel: true, alas: true },
  { c: ["#ffffff", "#e7e5e4"], borde: "#a8a29e", forma: "orbe", centro: "infinito", laurel: true, alas: true },
  { c: ["#475569", "#0f172a"], borde: "#020617", forma: "rombo", centro: "lava", laurel: true, alas: true, corona: true },
  { c: ["#a5f3fc", "#0891b2"], borde: "#164e63", forma: "rombo", centro: "estrella", laurel: true, alas: true, corona: true, aura: true },
];

const FORMAS = {
  hex: "M50 6 88 28v44L50 94 12 72V28z",
  escudo: "M50 6 86 18v30c0 24-16 40-36 48C30 88 14 72 14 48V18z",
  oct: "M34 6h32l22 22v32L66 94H34L12 60V28z",
  cristal: "M50 4 80 22 88 58 50 96 12 58 20 22z",
  orbe: "M50 8a42 42 0 1 1 0 84 42 42 0 1 1 0-84z",
  rombo: "M50 4 92 50 50 96 8 50z",
};

const CENTROS = {
  codigo: `<path d="m40 38-12 12 12 12M60 38l12 12-12 12" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="m55 33-10 34" stroke="#fde68a" stroke-width="6" stroke-linecap="round"/>`,
  terminal: `<rect x="26" y="32" width="48" height="36" rx="6" fill="#0f172a" stroke="${T}" stroke-width="2.5"/><path d="m34 44 8 6-8 6" stroke="#4ade80" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M48 58h14" stroke="#4ade80" stroke-width="5" stroke-linecap="round"/>`,
  engranaje: `<path d="M46 26h8l1 6 5 2 5-4 6 6-4 5 2 5 6 1v8l-6 1-2 5 4 5-6 6-5-4-5 2-1 6h-8l-1-6-5-2-5 4-6-6 4-5-2-5-6-1v-8l6-1 2-5-4-5 6-6 5 4 5-2z" fill="#fff7ed" stroke="${T}" stroke-width="2.3" stroke-linejoin="round"/><path d="m45 44-5 5 5 5M55 44l5 5-5 5" stroke="#b45309" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  rayo: `<path d="M56 22 34 54h14l-4 26 24-34H54z" fill="#fde047" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/>`,
  cohete: `<path d="M62 24c8 0 12 4 12 12L52 58 40 46z" fill="#f8fafc" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="60" cy="38" r="5" fill="#38bdf8" stroke="${T}" stroke-width="2"/><path d="M40 46 30 48l6-10 10-2zM52 58l-2 10 10-6 2-10z" fill="#fb7185" stroke="${T}" stroke-width="2" stroke-linejoin="round"/><path d="M38 60c-5 2-8 7-8 12 5-1 10-3 12-8z" fill="#fbbf24" stroke="${T}" stroke-width="2" stroke-linejoin="round"/>`,
  rama: `<circle cx="38" cy="30" r="7" fill="#fff" stroke="${T}" stroke-width="2.5"/><circle cx="38" cy="72" r="7" fill="#fff" stroke="${T}" stroke-width="2.5"/><circle cx="64" cy="42" r="7" fill="#fde047" stroke="${T}" stroke-width="2.5"/><path d="M38 37v28M64 49c0 12-26 8-26 16" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  llaves: `<path d="M42 30c-8 0-8 6-8 12s-4 8-6 8c2 0 6 2 6 8s0 12 8 12M58 30c8 0 8 6 8 12s4 8 6 8c-2 0-6 2-6 8s0 12-8 12" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="m50 42 2.4 5 5.6.8-4 4 1 5.6-5-2.6-5 2.6 1-5.6-4-4 5.6-.8z" fill="#fde047"/>`,
  infinito: `<path d="M50 50c-6-8-10-12-16-12a12 12 0 0 0 0 24c6 0 10-4 16-12s10-12 16-12a12 12 0 0 1 0 24c-6 0-10-4-16-12z" fill="none" stroke="#38bdf8" stroke-width="7" stroke-linecap="round"/><circle cx="40" cy="30" r="6" fill="#fff" opacity=".8"/>`,
  lava: `<path d="M30 36 44 48 38 62 52 70 48 84M70 40 58 50 64 64" stroke="#f97316" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M30 36 44 48 38 62 52 70 48 84M70 40 58 50 64 64" stroke="#fde047" stroke-width="1.6" fill="none" stroke-linecap="round"/><circle cx="50" cy="50" r="10" fill="#f97316" stroke="${T}" stroke-width="2"/><path d="m45 47 3 3-3 3M55 47l-3 3 3 3" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
  estrella: `<path d="m50 24 7 15 16 2-12 11 3 17-14-8-14 8 3-17-12-11 16-2z" fill="#fff" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="45" cy="45" r="2.6" fill="${T}"/><circle cx="55" cy="45" r="2.6" fill="${T}"/><path d="M45 52q5 4 10 0" stroke="${T}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
};

const laurel = (color) => {
  const hoja = (x, y, r, lado) => `<ellipse cx="${x}" cy="${y}" rx="3.6" ry="7.5" transform="rotate(${r * lado} ${x} ${y})" fill="${color}" stroke="${T}" stroke-width="1.4"/>`;
  let s = "";
  for (let k = 0; k < 5; k++) { const y = 82 - k * 12, x = 14 + k * 2.4 - (k > 2 ? (k - 2) * 2 : 0); s += hoja(x, y, -20 - k * 6, 1) + hoja(100 - x, y, -20 - k * 6, -1); }
  return `<path d="M22 88C8 72 6 48 14 30M78 88C92 72 94 48 86 30" stroke="${T}" stroke-width="2.4" fill="none"/>${s}`;
};
const alas = (color) => `<path d="M14 40C2 36-2 26 0 18c6 8 14 8 18 12zM14 52C0 52-6 44-6 36c8 6 16 4 22 8zM14 64C2 68-6 62-8 54c8 4 16 1 22 4z" fill="${color}" stroke="${T}" stroke-width="2" stroke-linejoin="round"/>
  <path d="M86 40C98 36 102 26 100 18c-6 8-14 8-18 12zM86 52c14 0 20-8 20-16-8 6-16 4-22 8zM86 64c12 4 20-2 22-10-8 4-16 1-22 4z" fill="${color}" stroke="${T}" stroke-width="2" stroke-linejoin="round"/>`;
const corona = `<path d="M34 6 38 -6 46 2 50 -10 54 2 62 -6 66 6z" fill="#facc15" stroke="${T}" stroke-width="2.2" stroke-linejoin="round"/><circle cx="50" cy="-2" r="2.4" fill="#ef4444"/>`;

/** HTML del emblema de la liga (índice 0..9). bloqueada: en gris con candado. */
export function emblemaLiga(indice, tam = 64, { bloqueada = false, titulo = "" } = {}) {
  const L = LIGAS[Math.max(0, Math.min(LIGAS.length - 1, indice | 0))];
  const i = `lg${++n}`;
  const forma = FORMAS[L.forma];
  const ancho = L.alas ? 120 : 100;
  const x0 = L.alas ? -10 : 0;
  const alto = L.corona ? 114 : 100;
  const y0 = L.corona ? -12 : 0;
  return `<svg class="lg-emblema${bloqueada ? " bloq" : ""}${L.aura && !bloqueada ? " aura" : ""}" viewBox="${x0} ${y0} ${ancho} ${alto}" width="${Math.round(tam * ancho / 100)}" height="${Math.round(tam * alto / 100)}" role="img" aria-label="${titulo || "Liga"}">
    <defs>${lin(`${i}a`, L.c[0], L.c[1])}<radialGradient id="${i}b" cx=".35" cy=".25" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
    ${L.alas ? alas(L.c[0]) : ""}${L.laurel ? laurel(L.forma === "rombo" ? "#fde047" : "#4ade80") : ""}
    <path d="${forma}" transform="translate(0 4)" fill="${L.borde}"/>
    <path d="${forma}" fill="url(#${i}a)" stroke="${T}" stroke-width="3" stroke-linejoin="round"/>
    <path d="${forma}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2" transform="translate(50 50) scale(.84) translate(-50 -50)"/>
    <path d="${forma}" fill="url(#${i}b)"/>
    ${CENTROS[L.centro]}
    ${L.corona ? corona : ""}
    ${bloqueada ? `<circle cx="50" cy="50" r="20" fill="#0f172a" opacity=".75"/><rect x="41" y="49" width="18" height="14" rx="3" fill="#e2e8f0"/><path d="M44 49v-5a6 6 0 0 1 12 0v5" stroke="#e2e8f0" stroke-width="3.5" fill="none"/>` : ""}
  </svg>`;
}

export const CSS_EMBLEMAS = `.lg-emblema{display:block;overflow:visible;filter:drop-shadow(0 6px 10px rgba(0,0,0,.3))}
.lg-emblema.bloq{filter:grayscale(1) brightness(.8);opacity:.6}
.lg-emblema.aura{animation:lgAura 2.8s ease-in-out infinite}
@keyframes lgAura{50%{filter:drop-shadow(0 0 14px #67e8f9) drop-shadow(0 6px 10px rgba(0,0,0,.3))}}
@media (prefers-reduced-motion:reduce){.lg-emblema.aura{animation:none}}`;
