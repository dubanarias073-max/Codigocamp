// Fondos de la tienda dibujados como paisajes (mismo estilo que los de las etapas del año): capas planas, siluetas,
// textura de papel y movimiento suave. Reemplazan a los que eran solo manchas de degradado.
// paisaje(id) → { css, capas } listo para FONDOS (js/cosmeticos.js). Se ven igual de bien en la tarjeta de la tienda
// y detrás de toda la página.
import { BASE, capa, estrellas, f1, grano, luna, nubes, pino, puntos, regar, rnd, sierra } from "/js/escenas-temporada.js";

const envolver = (clase, estilo, html) => `<style>${BASE}${estilo}</style><div class="et ${clase}">${html}${grano}</div>`;

/** Cortina de aurora: bandas de luz que ondulan despacio. */
const aurora = (semilla, colores, alto = 46) => {
  const r = rnd(semilla);
  return `<svg class="ef-aur" style="left:-10%;top:0;width:120%;height:${alto}%" viewBox="0 0 1600 400" preserveAspectRatio="none"><defs>${colores.map((c, k) => `<linearGradient id="efAur${semilla}${k}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${c}" stop-opacity=".7"/><stop offset=".45" stop-color="${c}" stop-opacity=".22"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>`).join("")}<filter id="efAurB${semilla}"><feGaussianBlur stdDeviation="10"/></filter></defs>
    ${colores.map((c, k) => { const y = 230 + k * 40, a = 50 + r() * 40;
      return `<path class="ef-cortina" style="animation-delay:-${f1(r() * 12)}s" filter="url(#efAurB${semilla})" fill="url(#efAur${semilla}${k})" d="M0 ${y} C300 ${f1(y - a)} 500 ${f1(y + a)} 800 ${y} S1300 ${f1(y - a)} 1600 ${y} L1600 ${f1(y - 220 - r() * 60)} C1300 ${f1(y - 260)} 1000 ${f1(y - 180)} 800 ${f1(y - 240)} S300 ${f1(y - 170)} 0 ${f1(y - 230)}Z"/>`; }).join("")}</svg>`;
};
const CSS_AURORA = `.ef-aur{mix-blend-mode:screen}.ef-cortina{transform-box:fill-box;transform-origin:50% 100%;animation:efOndula 14s ease-in-out infinite alternate}
@keyframes efOndula{0%{transform:skewX(-6deg) scaleY(.92)}100%{transform:skewX(7deg) scaleY(1.08)}}`;

const ESCENAS_ESPACIO = {};
const ESCENAS = {
  // 🌌 Aurora boreal: noche ártica, cortinas verdes y azules, montañas nevadas y un lago que la refleja
  aurora: () => ({
    css: "background:linear-gradient(180deg,#041222 0%,#08243a 55%,#0f3a4f 100%)",
    capas: envolver("ef-aurora", CSS_AURORA, `${estrellas(70, 3, 55)}${aurora(1, ["#34d399", "#22d3ee", "#a78bfa"])}
      ${capa(`${sierra(2, { base: 150, amp: 100, puntos: 6, color: "#1c3d56", suave: false })}${sierra(3, { base: 150, amp: 100, puntos: 6, color: "#e2f1f8", suave: false }).replace("<path", '<path opacity=".14"')}`, "56%")}
      ${capa(`${sierra(4, { base: 205, amp: 50, puntos: 7, color: "#14304a" })}${regar(14, 5, (i, r) => pino(30 + i * 104 + r() * 40, 222 + r() * 10, 40 + r() * 26, "#0b2235"))}
        <rect y="236" width="1440" height="84" fill="#0c2a40"/><rect y="236" width="1440" height="84" fill="#34d399" opacity=".07"/>
        ${regar(10, 6, (i, r) => `<rect x="${f1(r() * 1400)}" y="${f1(246 + r() * 66)}" width="${f1(30 + r() * 90)}" height="2" rx="1" fill="#a7f3d0" opacity=".35"/>`)}`, "42%")}`),
    oscuro: true,
  }),
  // Aurora polar (exclusiva): violeta y rosa sobre un fiordo
  aurora_polar: () => ({
    css: "background:linear-gradient(180deg,#0a0620 0%,#1b1040 55%,#2a1a55 100%)",
    capas: envolver("ef-polar", CSS_AURORA, `${estrellas(80, 9, 60)}${aurora(7, ["#c084fc", "#f472b6", "#34d399"], 52)}
      ${capa(sierra(8, { base: 140, amp: 120, puntos: 5, color: "#241645", suave: false }), "60%")}
      ${capa(`${sierra(10, { base: 220, amp: 40, puntos: 4, color: "#170e30" })}<rect y="250" width="1440" height="70" fill="#1d1340"/>${regar(8, 3, (i, r) => `<rect x="${f1(r() * 1400)}" y="${f1(258 + r() * 56)}" width="${f1(40 + r() * 100)}" height="2" fill="#f0abfc" opacity=".3"/>`)}`, "38%")}`),
    oscuro: true,
  }),
  // 🌄 Atardecer: capas de montañas que se van aclarando hacia el sol
  atardecer: () => ({
    css: "background:linear-gradient(180deg,#ffd8a8 0%,#ffb38a 40%,#f78f7d 75%,#e8737e 100%)",
    capas: envolver("ef-atar", ".ef-atar .sol{left:58%;top:30%}", `<i class="sol" style="width:min(150px,18%)"><svg viewBox="0 0 100 100" style="position:static;width:100%;height:auto"><circle cx="50" cy="50" r="48" fill="#fff1c9"/></svg></i>
      ${nubes(3, 4, "#ffe4cc", "#ffc9a8", { arriba: 10, rango: 18 })}
      ${capa(sierra(11, { base: 170, amp: 90, puntos: 7, color: "#f08a7a" }), "62%")}
      ${capa(sierra(12, { base: 200, amp: 70, puntos: 6, color: "#d1647a" }), "50%")}
      ${capa(sierra(13, { base: 230, amp: 60, puntos: 6, color: "#a4466f" }), "40%")}
      ${capa(`${sierra(14, { base: 265, amp: 40, puntos: 5, color: "#6f2c5e" })}${regar(9, 7, (i, r) => pino(60 + i * 165 + r() * 40, 292, 50 + r() * 40, "#4a1d47"))}`, "30%")}`),
  }),
  // 🌲 Bosque: mañana con niebla entre pinos, en verdes tranquilos
  bosque: () => ({
    css: "background:linear-gradient(180deg,#dff3e4 0%,#c3e6cb 50%,#a7d7b4 100%)",
    capas: envolver("ef-bosq", ".ef-bosq .niebla{left:-10%;right:-10%;height:14%;background:linear-gradient(0deg,transparent,rgba(255,255,255,.32),transparent);filter:blur(6px);animation:etFlota 12s ease-in-out infinite}",
      `${nubes(3, 2, "#ffffff", "#e6f4ea", { arriba: 6, rango: 18, dur: [100, 160] })}
      ${capa(`${sierra(21, { base: 175, amp: 70, puntos: 6, color: "#9ccfaa" })}${regar(22, 3, (i, r) => pino(i * 68 + r() * 30, 190 + r() * 30, 40 + r() * 30, "#89c19a"))}`, "60%")}
      <i class="niebla" style="bottom:36%"></i>
      ${capa(`${sierra(23, { base: 225, amp: 40, puntos: 5, color: "#5fa877" })}${regar(16, 4, (i, r) => pino(i * 95 + r() * 40, 245 + r() * 20, 70 + r() * 40, "#4b9466"))}`, "46%")}
      <i class="niebla" style="bottom:20%;animation-delay:-6s"></i>
      ${capa(`${regar(9, 6, (i, r) => pino(i * 170 + r() * 60, 330, 150 + r() * 60, "#2f6e48"))}<rect y="300" width="1440" height="20" fill="#2f6e48"/>`, "34%")}
      ${puntos(14, 3, ["#ffffff"], { min: 2, max: 3, dur: [18, 30], sube: true })}`),
  }),
  // 🏜️ Desierto: dunas a capas, mesetas lejanas, un sol enorme y cactus
  desierto: () => ({
    css: "background:linear-gradient(180deg,#8fd3f4 0%,#cfe9f2 55%,#f6e2b3 100%)",
    capas: envolver("ef-des", ".ef-des .sol{right:14%;top:12%}", `<i class="sol" style="width:min(130px,16%)"><svg viewBox="0 0 100 100" style="position:static;width:100%;height:auto"><circle cx="50" cy="50" r="48" fill="#fff6d5"/><circle cx="50" cy="50" r="34" fill="#ffe49a"/></svg></i>
      ${capa(`<path fill="#d9a36a" d="M120 320V196h40l14-26h120l14 26h40v124zM980 320V210h30l10-22h150l10 22h30v110z"/>`, "48%")}
      ${capa(`<path fill="#ecc184" d="M0 230Q240 170 520 225T1060 210 1440 235V320H0z"/>`, "40%")}
      ${capa(`<path fill="#e0a85f" d="M0 270Q300 210 640 262T1200 250 1440 268V320H0z"/>
        ${[[250, 262, 1], [1150, 258, .8], [720, 280, .6]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#4d7c3a"><rect x="-9" y="-80" width="18" height="84" rx="9"/><path d="M-9-40h-16a8 8 0 0 1-8-8v-20a7 7 0 0 1 14 0v14h10zM9-50h16a8 8 0 0 0 8-8v-16a7 7 0 0 0-14 0v10H9z"/></g>`).join("")}`, "32%")}
      ${capa(`<path fill="#c98a45" d="M0 300Q360 270 760 296T1440 290V320H0z"/>`, "20%")}`),
  }),
  // 🔴 Marte: suelo rojo con rocas y cráteres, dos lunas y la Tierra a lo lejos
  marte: () => ({
    css: "background:linear-gradient(180deg,#1a0f1e 0%,#4a1d24 45%,#b4532f 85%,#d9784a 100%)",
    capas: envolver("ef-marte", ".ef-marte .lu1{right:16%;top:12%}.ef-marte .lu2{right:30%;top:22%}.ef-marte .tierra{left:12%;top:16%}", `${estrellas(60, 5, 45)}
      <i class="lu1" style="width:min(56px,8%)">${luna(56, "#e7d3c1", "#c7a88f", false)}</i><i class="lu2" style="width:min(26px,4%)">${luna(26, "#d6c0ad", "#b89a82", false)}</i>
      <i class="tierra" style="width:min(18px,3%)"><svg viewBox="0 0 20 20" style="position:static;width:100%;height:auto"><circle cx="10" cy="10" r="9" fill="#3b82f6"/><path d="M5 7q3-2 5 1t5 0M6 13q3 2 6 0" stroke="#22c55e" stroke-width="2" fill="none"/></svg></i>
      ${capa(sierra(31, { base: 190, amp: 80, puntos: 5, color: "#8a3a2a" }), "50%")}
      ${capa(`${sierra(32, { base: 240, amp: 40, puntos: 6, color: "#a94a30" })}${regar(6, 4, (i, r) => `<ellipse cx="${f1(100 + i * 240 + r() * 80)}" cy="${f1(262 + r() * 10)}" rx="${f1(40 + r() * 40)}" ry="${f1(6 + r() * 4)}" fill="#8a3a26"/>`)}`, "38%")}
      ${capa(`<path fill="#c25a35" d="M0 280Q320 250 720 276T1440 268V320H0z"/>${regar(12, 8, (i, r) => { const x = r() * 1440, y = 290 + r() * 24, w = 14 + r() * 30;
          return `<path d="M${f1(x)} ${f1(y)}q${f1(w * .2)}-${f1(w * .5)} ${f1(w * .5)}-${f1(w * .55)}t${f1(w * .5)} ${f1(w * .55)}z" fill="#7a2f1f"/>`; })}`, "26%")}
      ${puntos(14, 9, ["#f4a582"], { min: 1, max: 3, dur: [20, 34] }).replace(/etCae/g, "etCae")}`),
    oscuro: true,
  }),
  // 🐠 Arrecife: bajo el agua, rayos de luz, corales y algas que se mecen, peces y burbujas
  arrecife: () => ({
    css: "background:linear-gradient(180deg,#38bdd8 0%,#1689a6 45%,#0b4f6c 100%)",
    capas: envolver("ef-arr", `.ef-arr .rayo{top:-10%;width:9%;height:85%;background:linear-gradient(180deg,rgba(255,255,255,.35),transparent);transform:skewX(-14deg);animation:etBrilla 6s ease-in-out infinite}
      .ef-arr .alga{transform-box:fill-box;transform-origin:50% 100%;animation:etMece 5s ease-in-out infinite}
      .ef-arr .pez{animation:etDeriva linear infinite}.ef-arr .pez svg{animation:efNada 1.6s ease-in-out infinite}.ef-arr .pez .cola{transform-box:fill-box;transform-origin:100% 50%;animation:efCola .35s ease-in-out infinite alternate}
      @keyframes efNada{50%{transform:translateY(-6px)}}@keyframes efCola{from{transform:scaleY(1) rotate(-8deg)}to{transform:scaleY(.7) rotate(8deg)}}`,
      `${regar(5, 3, (i, r) => `<i class="rayo${i > 2 ? " solo-pc" : ""}" style="left:${f1(8 + i * 20 + r() * 6)}%;animation-delay:-${f1(r() * 6)}s"></i>`)}
      ${regar(5, 7, (i, r) => `<i class="pez${i > 2 ? " solo-pc" : ""}" style="top:${f1(22 + r() * 40)}%;left:0;animation-duration:${f1(30 + r() * 30)}s;animation-delay:-${f1(r() * 40)}s"><svg viewBox="0 0 40 20" width="${Math.round(26 + r() * 20)}" height="14" style="position:static"><path d="M36 10q-10-9-24 0 14 9 24 0z" fill="${["#fbbf24", "#f97316", "#f472b6", "#a3e635", "#fde047"][i]}"/><path class="cola" d="M12 10L2 3v14z" fill="${["#f59e0b", "#ea580c", "#ec4899", "#65a30d", "#eab308"][i]}"/><path d="M22 5q3 5 0 10" stroke="#0f172a" stroke-opacity=".25" stroke-width="1.4" fill="none"/><circle cx="30" cy="9" r="1.7" fill="#0f172a"/><circle cx="30.6" cy="8.4" r=".6" fill="#fff"/></svg></i>`)}
      ${capa(`<path fill="#0c5f7d" d="M0 240Q360 210 720 236T1440 228V320H0z"/>
        ${regar(10, 5, (i, r) => { const x = 70 + i * 145 + r() * 40; return `<path class="alga" style="animation-delay:-${f1(r() * 5)}s" d="M${f1(x)} 300q-14-40 4-80t-6-80" stroke="#2f9e6e" stroke-width="7" fill="none" stroke-linecap="round"/>`; })}
        ${regar(7, 9, (i, r) => { const x = 40 + i * 210 + r() * 60, c = ["#fb7185", "#f97316", "#c084fc", "#f472b6"][i % 4];
          return `<g fill="${c}"><path d="M${f1(x)} 300v-40m0 18l-16-20m16 10l14-24" stroke="${c}" stroke-width="9" stroke-linecap="round"/><circle cx="${f1(x - 16)}" cy="258" r="6"/><circle cx="${f1(x + 14)}" cy="244" r="6"/><circle cx="${f1(x)}" cy="258" r="6"/></g>`; })}
        <path fill="#e9d6a7" d="M0 300Q400 284 800 298T1440 292V320H0z"/>`, "40%")}
      ${puntos(22, 4, ["rgba(255,255,255,.55)"], { min: 3, max: 8, dur: [10, 20], sube: true })}`),
    oscuro: true,
  }),
  // 🌊 Océano: horizonte con olas en capas, un velero y gaviotas
  oceano: () => ({
    css: "background:linear-gradient(180deg,#0d2f52 0%,#1d5684 55%,#3f88b3 100%)",
    capas: envolver("ef-oce", `.ef-oce .ola{animation:efOla 9s ease-in-out infinite alternate}.ef-oce .ola.o2{animation-duration:7s}.ef-oce .ola.o3{animation-duration:5.5s}
      @keyframes efOla{from{transform:translateX(0)}to{transform:translateX(-60px)}}.ef-oce .velero{animation:etFlota 4s ease-in-out infinite;transform-box:fill-box}.ef-oce .ave{animation:etDeriva linear infinite}`,
      `${estrellas(30, 2, 30)}<i style="left:16%;top:12%;width:min(70px,10%)">${luna(70, "#f1f5f9", "#cbd5e1", false)}</i>
      ${regar(3, 4, (i, r) => `<i class="ave" style="top:${f1(18 + r() * 16)}%;left:0;animation-duration:${f1(40 + r() * 30)}s;animation-delay:-${f1(r() * 50)}s"><svg viewBox="0 0 40 12" width="24" height="8" style="position:static"><path d="M0 8q10-10 20 0q10-10 20 0" stroke="#e2e8f0" stroke-width="2.2" fill="none"/></svg></i>`)}
      ${capa(`<rect y="150" width="1600" height="170" fill="#1e4f7a"/><g class="velero"><path d="M980 150h70l-8 12h-56z" fill="#0f2742"/><path d="M1010 148V90l34 54zM1006 146V100l-26 44z" fill="#e2e8f0"/></g>
        <g class="ola"><path fill="#1a466e" d="M-60 190q40-10 80 0t80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0V320H-60z"/></g>
        <g class="ola o2"><path fill="#153c60" d="M-60 230q50-14 100 0t100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0V320H-60z"/></g>
        <g class="ola o3"><path fill="#0f3051" d="M-60 272q60-16 120 0t120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0V320H-60z"/>
          ${regar(10, 3, (i, r) => `<path d="M${f1(r() * 1440)} ${f1(270 + r() * 4)}q12-8 24 0" stroke="#bfdbfe" stroke-opacity=".5" stroke-width="2" fill="none"/>`)}</g>`, "48%")}`),
    oscuro: true,
  }),
  // 🌙 Noche de campo: colinas bajo la luna, un árbol grande y luciérnagas que flotan
  noche_campo: () => ({
    css: "background:linear-gradient(180deg,#071226 0%,#10264a 60%,#1d3b5e 100%)",
    capas: envolver("ef-campo", `.ef-campo .luz{width:5px;height:5px;border-radius:50%;background:#fde68a;box-shadow:0 0 10px 3px rgba(253,230,138,.6);animation:efLuz ease-in-out infinite}
      @keyframes efLuz{0%,100%{transform:translate(0,0);opacity:.15}50%{transform:translate(24px,-22px);opacity:1}}`,
      `${estrellas(80, 4, 55)}<i style="right:14%;top:10%;width:min(80px,11%)">${luna(80, "#fef9c3", "#fde68a", true)}</i>
      ${capa(sierra(41, { base: 200, amp: 60, puntos: 5, color: "#173253" }), "48%")}
      ${capa(`${sierra(42, { base: 250, amp: 40, puntos: 5, color: "#0f2440" })}
        <g transform="translate(1040 252)"><path d="M-8 0q4-50 0-90h16q-4 40 0 90z" fill="#0a1a30"/><circle cy="-120" r="66" fill="#0b1d36"/><circle cx="-56" cy="-92" r="46" fill="#0b1d36"/><circle cx="56" cy="-96" r="50" fill="#0b1d36"/></g>`, "40%")}
      ${capa(sierra(43, { base: 290, amp: 18, puntos: 4, color: "#09182c" }), "22%")}
      ${regar(22, 7, (i, r) => `<i class="luz${i > 12 ? " solo-pc" : ""}" style="left:${f1(r() * 97)}%;top:${f1(55 + r() * 38)}%;animation-duration:${f1(5 + r() * 6)}s;animation-delay:-${f1(r() * 8)}s"></i>`)}`),
    oscuro: true,
  }),
};

// ------------------------------------------------------------------------------------------- espacio ----
/** Mancha orgánica (nube de nebulosa): puntos alrededor de un centro con radio irregular, unidos con curvas. */
function mancha(semilla, cx, cy, radio, irregular = .35, n = 10) {
  const r = rnd(semilla);
  const pts = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, rr = radio * (1 - irregular / 2 + r() * irregular); return [cx + Math.cos(a) * rr * 1.5, cy + Math.sin(a) * rr]; });
  let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    d += ` C${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return d + "Z";
}
/** Estrella de 4 puntas que late (las brillantes). */
const destello = (x, y, t, color, retraso) => `<path class="es-dest" style="animation-delay:-${f1(retraso)}s" fill="${color}" d="M${f1(x)} ${f1(y - t)}Q${f1(x + t * .12)} ${f1(y - t * .12)} ${f1(x + t)} ${f1(y)}Q${f1(x + t * .12)} ${f1(y + t * .12)} ${f1(x)} ${f1(y + t)}Q${f1(x - t * .12)} ${f1(y + t * .12)} ${f1(x - t)} ${f1(y)}Q${f1(x - t * .12)} ${f1(y - t * .12)} ${f1(x)} ${f1(y - t)}Z"/>`;
const CSS_ESPACIO = `.es-dest{transform-box:fill-box;transform-origin:center;animation:esDest 3.5s ease-in-out infinite}
@keyframes esDest{0%,100%{transform:scale(.55);opacity:.6}50%{transform:scale(1.1);opacity:1}}
.es-nube{transform-box:fill-box;transform-origin:center;animation:esRespira 16s ease-in-out infinite alternate}
@keyframes esRespira{from{transform:translate(-14px,6px) scale(.97)}to{transform:translate(14px,-8px) scale(1.04)}}
.es-cometa{animation:esCometa 14s linear infinite}
@keyframes esCometa{0%,70%{transform:translate(-20vw,-10vh);opacity:0}72%{opacity:1}88%{transform:translate(120vw,40vh);opacity:1}89%,100%{opacity:0;transform:translate(120vw,40vh)}}`;

/** Nebulosa ilustrada: una banda diagonal de nubes en capas (borde oscuro, cuerpo de color y centro claro, como un
 *  dibujo plano), polvo oscuro encima, estrellas que laten y un cometa de vez en cuando. Las nubes respiran despacio. */
function nebulosa(semilla, fondo, colores, { planeta = null, densas = 9 } = {}) {
  const r = rnd(semilla);
  const nubesN = Array.from({ length: densas }, (_, i) => {
    const t = (i + r() * .6) / densas, cx = 80 + t * 1280, cy = 470 - t * 330 + (r() - .5) * 120, rad = 60 + r() * 90, c = colores[i % colores.length];
    const capas3 = [[1, .16], [.68, .28], [.36, .5]].map(([k, o], j) => `<path d="${mancha(semilla * 31 + i * 7 + j, cx + j * 6, cy - j * 4, rad * k, .4, 9)}" fill="${j === 2 ? "#fff" : c}" opacity="${j === 2 ? .12 : o}"/>`).join("");
    return `<g class="es-nube" style="animation-delay:-${f1(r() * 16)}s;animation-duration:${f1(14 + r() * 10)}s">${capas3}</g>`;
  }).join("");
  const polvo = regar(5, semilla + 9, (i, r2) => { const t = r2(); return `<path d="${mancha(semilla + 90 + i, 120 + t * 1200, 430 - t * 300 + (r2() - .5) * 60, 30 + r2() * 40, .5, 8)}" fill="#000" opacity=".28"/>`; });
  const brillantes = regar(18, semilla + 5, (i, r2) => destello(r2() * 1440, r2() * 600, 4 + r2() * 9, ["#ffffff", "#fde68a", "#bae6fd", "#fbcfe8"][i % 4], r2() * 3.5));
  return {
    css: `background:${fondo}`,
    capas: envolver(`es-neb${semilla}`, CSS_ESPACIO, `${estrellas(130, semilla, 100)}
      <svg style="inset:0;width:100%;height:100%" viewBox="0 0 1440 600" preserveAspectRatio="xMidYMid slice"><defs><filter id="esSuave${semilla}"><feGaussianBlur stdDeviation="5"/></filter></defs>
        <g filter="url(#esSuave${semilla})">${nubesN}${polvo}</g>${brillantes}${planeta || ""}</svg>
      <i class="es-cometa solo-pc" style="left:0;top:8%"><svg viewBox="0 0 160 40" width="160" height="40" style="position:static"><defs><linearGradient id="esCola${semilla}" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".9"/></linearGradient></defs><path d="M0 10 L150 30" stroke="url(#esCola${semilla})" stroke-width="3" stroke-linecap="round"/><circle cx="152" cy="30" r="4" fill="#fff"/></svg></i>`),
    oscuro: true,
  };
}

/** Planeta con anillo, en colores planos (la mitad de atrás del anillo va detrás del planeta). */
const planetaAnillo = (x, y, rad, c1, c2, anillo) => {
  const rx = rad * 1.9, ry = rad * .42, w = f1(rad * .12);
  return `<g transform="translate(${x} ${y}) rotate(-18)"><path d="M${-rx} 0A${rx} ${ry} 0 0 1 ${rx} 0" fill="none" stroke="${anillo}" stroke-width="${w}" opacity=".8"/>
  <circle r="${rad}" fill="${c1}"/><path d="M${-rad} ${f1(-rad * .2)}Q0 ${f1(-rad * .35)} ${rad} ${f1(-rad * .2)}V${f1(rad * .05)}Q0 ${f1(-rad * .1)} ${-rad} ${f1(rad * .05)}Z" fill="${c2}" opacity=".7"/>
  <path d="M${f1(-rad * .95)} ${f1(rad * .35)}Q0 ${f1(rad * .2)} ${f1(rad * .95)} ${f1(rad * .35)}V${f1(rad * .5)}Q0 ${f1(rad * .35)} ${f1(-rad * .95)} ${f1(rad * .5)}Z" fill="${c2}" opacity=".55"/>
  <path d="M${-rx} 0A${rx} ${ry} 0 0 0 ${rx} 0" fill="none" stroke="${anillo}" stroke-width="${w}"/></g>`;
};

Object.assign(ESCENAS_ESPACIO, {
  // 🌌 Galaxia: una espiral que gira despacio, estrellas que laten y un planeta con anillos
  galaxia: () => {
    const r = rnd(5);
    const brazos = [0, Math.PI].map((fase, b) => Array.from({ length: 100 }, (_, i) => {
      const t = i / 100, a = fase + t * Math.PI * 3.2, rad = 18 + t * 300, jit = (r() - .5) * (14 + t * 40);
      const x = Math.cos(a) * rad + jit, y = (Math.sin(a) * rad + jit) * .42;
      return `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(1 + r() * 2.6 * (1 - t * .5))}" fill="${["#e0e7ff", "#c4b5fd", "#93c5fd", "#fbcfe8"][(i + b) % 4]}" opacity="${f1(.5 + r() * .5)}"/>`;
    }).join("")).join("");
    return {
      css: "background:linear-gradient(180deg,#05061a 0%,#0b0b2e 60%,#151244 100%)",
      capas: envolver("es-gal", `${CSS_ESPACIO}.es-gal .giro{transform-box:fill-box;transform-origin:center;animation:esGira 140s linear infinite}@keyframes esGira{to{transform:rotate(360deg)}}`,
        `${estrellas(110, 7, 100)}
        <svg style="inset:0;width:100%;height:100%" viewBox="0 0 1440 600" preserveAspectRatio="xMidYMid slice">
          <g transform="translate(820 260) rotate(-20)"><g class="giro"><ellipse rx="330" ry="140" fill="#312e81" opacity=".35"/><ellipse rx="190" ry="80" fill="#4c1d95" opacity=".4"/>${brazos}
            <ellipse rx="70" ry="30" fill="#fde68a" opacity=".35"/><ellipse rx="34" ry="15" fill="#fef3c7"/></g></g>
          ${regar(10, 9, (i, r2) => destello(r2() * 1440, r2() * 600, 5 + r2() * 7, ["#ffffff", "#bae6fd", "#fde68a"][i % 3], r2() * 3.5))}
          ${planetaAnillo(230, 470, 70, "#f59e0b", "#b45309", "#fcd34d")}<circle cx="380" cy="390" r="12" fill="#cbd5e1"/></svg>`),
      oscuro: true,
    };
  },
  // Nebulosa viva (legendaria): nubes que respiran en violeta y turquesa
  nebulosa: () => nebulosa(11, "linear-gradient(180deg,#05031a,#0d0a2c 55%,#120c33)", ["#7c3aed", "#22d3ee", "#db2777", "#4f46e5", "#14b8a6"], { densas: 12 }),
  // Nebulosa rosa (épica): nubes rosadas y naranjas con un planeta lejano
  nebulosa_rosa: () => nebulosa(23, "linear-gradient(180deg,#14051c,#2a0a2e 55%,#3a0d33)", ["#f472b6", "#fb923c", "#c026d3", "#fda4af"], { densas: 8, planeta: `<circle cx="1180" cy="470" r="90" fill="#2a0a2e"/><path d="M1090 470a90 90 0 0 1 180 0" fill="none" stroke="#fda4af" stroke-width="3" opacity=".7"/>` }),
  // Salto al hiperespacio (legendario): desde la cabina de la nave, las estrellas se estiran en rayos
  salto_luz: () => {
    const rayos = regar(70, 31, (i, r) => { const a = r() * Math.PI * 2, d0 = 20 + r() * 60, d1 = 380 + r() * 420, c = ["#e0f2fe", "#bfdbfe", "#f5d0fe", "#ffffff"][i % 4];
      return `<path class="es-rayo${i % 3 === 2 ? " solo-pc" : ""}" style="animation-delay:-${f1(r() * 1.8)}s;animation-duration:${f1(1.2 + r() * 1.2)}s" d="M${f1(720 + Math.cos(a) * d0)} ${f1(300 + Math.sin(a) * d0 * .6)} L${f1(720 + Math.cos(a) * d1)} ${f1(300 + Math.sin(a) * d1 * .6)}" stroke="${c}" stroke-width="${f1(1 + r() * 2.5)}" stroke-linecap="round"/>`; });
    return {
      css: "background:radial-gradient(circle at 50% 50%,#1e1b4b 0%,#0b0b24 45%,#030312 100%)",
      capas: envolver("es-salto", `.es-salto .es-rayo{stroke-dasharray:60 900;animation:esRayo linear infinite}
        @keyframes esRayo{from{stroke-dashoffset:60;opacity:0}20%{opacity:1}to{stroke-dashoffset:-900;opacity:.2}}
        .es-salto .tablero{animation:etBrilla 2s steps(2) infinite}.es-salto .nave{animation:esTiembla .12s linear infinite alternate}
        @keyframes esTiembla{to{transform:translate(1px,-1px)}}`,
        `<svg style="inset:0;width:100%;height:100%" viewBox="0 0 1440 600" preserveAspectRatio="xMidYMid slice">${rayos}<circle cx="720" cy="300" r="26" fill="#e0e7ff" opacity=".85"/><circle cx="720" cy="300" r="60" fill="#a5b4fc" opacity=".18"/></svg>
        <svg class="nave" style="inset:0;width:100%;height:100%" viewBox="0 0 1440 600" preserveAspectRatio="none">
          <path fill="#0b0d17" d="M0 0H1440V600H0ZM170 40 L1270 40 L1390 300 L1300 520 L140 520 L50 300Z" fill-rule="evenodd"/>
          <path d="M170 40 L1270 40 L1390 300 L1300 520 L140 520 L50 300Z" fill="none" stroke="#1f2440" stroke-width="10"/>
          <path d="M720 40V70M50 300h40M1350 300h40" stroke="#1f2440" stroke-width="8"/>
          ${[[300, 46], [720, 46], [1140, 46], [300, 514], [1140, 514]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#2b3156"/>`).join("")}
          <path fill="#12152a" d="M0 600V540Q360 500 720 500T1440 540V600Z"/>
          ${regar(14, 4, (i, r) => `<rect class="tablero" x="${f1(300 + i * 60)}" y="${f1(548 + r() * 20)}" width="${f1(14 + r() * 16)}" height="6" rx="2" fill="${["#22d3ee", "#a3e635", "#f472b6", "#facc15"][i % 4]}" style="animation-delay:-${f1(r() * 2)}s"/>`)}</svg>`),
      oscuro: true,
    };
  },
});

// --------------------------------------------- movimiento para los fondos épicos y legendarios que eran quietos ----
// Capas transparentes que van ENCIMA del dibujo que ya tenían (no lo cambian): así se mueven como un GIF.
const sobre = (clase, estilo, html) => `<style>${BASE}${estilo}</style><div class="et ${clase}">${html}</div>`;
const MOVIMIENTO = {
  // Ciudad neón: ventanas que se prenden y apagan, nubes violeta y un dirigible con luces
  fondo_ciudad: () => sobre("em-ciudad", `.em-ciudad .v{width:4px;height:5px;background:#fde68a;box-shadow:0 0 6px #fbbf24;animation:emVen steps(1) infinite}
    @keyframes emVen{0%,60%{opacity:1}61%,100%{opacity:0}}.em-ciudad .dir{animation:etDeriva 60s linear infinite}.em-ciudad .dir .l{animation:etBrilla 1s steps(2) infinite}`,
    `${estrellas(40, 3, 35)}${nubes(3, 5, "rgba(76,29,149,.55)", "rgba(46,16,101,.5)", { arriba: 8, rango: 20, dur: [80, 140] })}
    ${regar(40, 8, (i, r) => `<i class="v${i % 2 ? " solo-pc" : ""}" style="left:${f1(r() * 98)}%;bottom:${f1(4 + r() * 34)}%;animation-duration:${f1(3 + r() * 7)}s;animation-delay:-${f1(r() * 9)}s"></i>`)}
    <i class="dir" style="top:14%;left:0"><svg viewBox="0 0 90 30" width="90" height="30" style="position:static"><ellipse cx="45" cy="13" rx="40" ry="11" fill="#1e1b4b"/><rect x="35" y="22" width="20" height="6" rx="2" fill="#312e81"/><circle class="l" cx="10" cy="13" r="2" fill="#f43f5e"/><circle class="l" cx="80" cy="13" r="2" fill="#22d3ee" style="animation-delay:-.5s"/></svg></i>`),
  // Mazmorra: antorchas que titilan y polvo que flota en la luz
  fondo_mazmorra: () => sobre("em-maz", `.em-maz .ant{width:180px;height:180px;margin:-90px 0 0 -90px;border-radius:50%;background:radial-gradient(circle,rgba(251,146,60,.45),rgba(234,88,12,.12) 45%,transparent 70%);animation:emAnt 1.3s ease-in-out infinite alternate}
    @keyframes emAnt{0%{opacity:.65;transform:scale(.94)}100%{opacity:1;transform:scale(1.06)}}.em-maz .fuego{width:10px;height:16px;margin:-8px 0 0 -5px;border-radius:50% 50% 40% 40%;background:linear-gradient(#fde047,#f97316);animation:emAnt .25s ease-in-out infinite alternate}`,
    `${[[12, 30], [50, 24], [88, 30]].map(([x, y], k) => `<i class="ant${k === 1 ? " solo-pc" : ""}" style="left:${x}%;top:${y}%;animation-delay:-${k * .4}s"></i><i class="fuego${k === 1 ? " solo-pc" : ""}" style="left:${x}%;top:${y}%"></i>`).join("")}
    ${puntos(26, 2, ["rgba(254,215,170,.7)"], { min: 1, max: 3, dur: [16, 30], sube: true })}`),
  // Sala arcade: una franja de luz que baja por la pantalla, estrellas pixel que parpadean y un marciano que cruza
  fondo_arcade: () => sobre("em-arc", `.em-arc .barra{left:0;right:0;height:18%;background:linear-gradient(180deg,transparent,rgba(255,255,255,.07),transparent);animation:emBarra 5s linear infinite}
    @keyframes emBarra{from{top:-20%}to{top:110%}}.em-arc .px{width:4px;height:4px;background:#fff;animation:etTitila 1.2s steps(2) infinite}
    .em-arc .ovni{animation:etDeriva 18s linear infinite}.em-arc .ovni svg{animation:etFlota 1s steps(2) infinite}`,
    `<i class="barra"></i>${regar(30, 4, (i, r) => `<i class="px" style="left:${f1(r() * 100)}%;top:${f1(r() * 55)}%;background:${["#fff", "#f472b6", "#22d3ee", "#facc15"][i % 4]};animation-delay:-${f1(r() * 2)}s"></i>`)}
    <i class="ovni" style="top:20%;left:0"><svg viewBox="0 0 11 8" width="44" height="32" style="position:static" shape-rendering="crispEdges"><path fill="#a3e635" d="M2 0h1v1H2zM8 0h1v1H8zM3 1h5v1H3zM2 2h7v1H2zM1 3h2v1H1zM4 3h3v1H4zM8 3h2v1H8zM0 4h11v1H0zM0 5h1v2H0zM2 5h7v1H2zM10 5h1v2h-1zM2 6h1v1H2zM8 6h1v1H8zM3 7h2v1H3zM6 7h2v1H6z"/></svg></i>`),
  // Cueva de cristales: los cristales laten, caen gotas y brillan chispas
  fondo_cueva: () => sobre("em-cue", `.em-cue .luz{width:140px;height:140px;margin:-70px 0 0 -70px;border-radius:50%;background:radial-gradient(circle,rgba(34,211,238,.35),transparent 65%);animation:emLuz 3s ease-in-out infinite}
    @keyframes emLuz{50%{opacity:.35;transform:scale(.85)}}.em-cue .gota{width:3px;height:9px;border-radius:2px;background:rgba(165,243,252,.8);top:-12px;animation:etCae linear infinite}
    .em-cue .chispa{width:4px;height:4px;background:#ecfeff;animation:etTitila 1.6s steps(2) infinite}`,
    `${regar(7, 3, (i, r) => `<i class="luz${i > 3 ? " solo-pc" : ""}" style="left:${f1(8 + r() * 84)}%;top:${f1(45 + r() * 45)}%;animation-delay:-${f1(r() * 3)}s;background:radial-gradient(circle,${["rgba(34,211,238,.35)", "rgba(192,132,252,.35)", "rgba(244,114,182,.3)"][i % 3]},transparent 65%)"></i>`)}
    ${regar(10, 5, (i, r) => `<i class="gota" style="left:${f1(r() * 100)}%;animation-duration:${f1(2.5 + r() * 3)}s;animation-delay:-${f1(r() * 5)}s;--dx:0px"></i>`)}
    ${regar(18, 7, (i, r) => `<i class="chispa" style="left:${f1(r() * 100)}%;top:${f1(r() * 100)}%;animation-delay:-${f1(r() * 2)}s"></i>`)}`),
  // Jungla pixel: rayos de sol que se mecen, hojas que caen y luciérnagas
  fondo_jungla: () => sobre("em-jun", `.em-jun .rayo{top:-10%;width:12%;height:110%;background:linear-gradient(180deg,rgba(254,249,195,.3),transparent 80%);transform-origin:50% 0;animation:emRayo 7s ease-in-out infinite alternate}
    @keyframes emRayo{from{transform:skewX(-12deg);opacity:.5}to{transform:skewX(6deg);opacity:1}}
    .em-jun .hoja{top:-16px;width:10px;height:6px;background:#4ade80;animation:emHoja linear infinite}
    @keyframes emHoja{0%{transform:translate(0,0) rotate(0)}25%{transform:translate(30px,25vh) rotate(90deg)}50%{transform:translate(-20px,50vh) rotate(180deg)}75%{transform:translate(25px,75vh) rotate(270deg)}100%{transform:translate(0,105vh) rotate(360deg)}}
    .em-jun .luz{width:5px;height:5px;background:#fef08a;box-shadow:0 0 8px #facc15;animation:efLuz ease-in-out infinite}@keyframes efLuz{0%,100%{transform:translate(0,0);opacity:.2}50%{transform:translate(20px,-18px);opacity:1}}`,
    `${regar(4, 2, (i, r) => `<i class="rayo${i > 1 ? " solo-pc" : ""}" style="left:${f1(10 + i * 24)}%;animation-delay:-${f1(r() * 7)}s"></i>`)}
    ${regar(16, 4, (i, r) => `<i class="hoja${i % 2 ? " solo-pc" : ""}" style="left:${f1(r() * 100)}%;background:${["#4ade80", "#22c55e", "#86efac", "#facc15"][i % 4]};animation-duration:${f1(9 + r() * 9)}s;animation-delay:-${f1(r() * 18)}s"></i>`)}
    ${regar(14, 6, (i, r) => `<i class="luz" style="left:${f1(r() * 96)}%;top:${f1(40 + r() * 55)}%;animation-duration:${f1(4 + r() * 5)}s;animation-delay:-${f1(r() * 6)}s"></i>`)}`),
  // Castillo del último nivel: la luna late, murciélagos que cruzan, ventanas que titilan y relámpagos a lo lejos
  fondo_castillo: () => sobre("em-cas", `.em-cas .halo{right:12%;top:6%;width:220px;height:220px;border-radius:50%;background:radial-gradient(circle,rgba(253,224,71,.25),transparent 65%);animation:etBrilla 4s ease-in-out infinite}
    .em-cas .mur{animation:emVuela linear infinite}.em-cas .mur svg{animation:emAla .25s steps(2) infinite}
    @keyframes emAla{50%{transform:scaleY(.4)}}@keyframes emVuela{0%{transform:translate(-10vw,0)}50%{transform:translate(50vw,-6vh)}100%{transform:translate(115vw,2vh)}}
    .em-cas .rayo{inset:0;background:rgba(224,231,255,.18);opacity:0;animation:emRelampago 9s steps(1) infinite}
    @keyframes emRelampago{0%,90%,94%,100%{opacity:0}91%,95%{opacity:1}}`,
    `<i class="rayo"></i><i class="halo"></i>${estrellas(30, 9, 45)}
    ${regar(4, 3, (i, r) => `<i class="mur${i > 1 ? " solo-pc" : ""}" style="top:${f1(12 + r() * 30)}%;left:0;animation-duration:${f1(14 + r() * 12)}s;animation-delay:-${f1(r() * 24)}s"><svg viewBox="0 0 12 6" width="36" height="18" style="position:static" shape-rendering="crispEdges"><path fill="#0b0618" d="M0 1h2v1h1v1h2V2h2v1h2V2h1V1h2v2h-1v1H8v1H4V4H1V3H0z"/></svg></i>`)}`),
};
/** Capas con movimiento para un fondo que antes era quieto (o null). */
export const movimientoFondo = (clave) => (MOVIMIENTO[clave] ? MOVIMIENTO[clave]() : null);
export const FONDOS_CON_MOVIMIENTO = Object.keys(MOVIMIENTO);

/** Paisaje para un fondo de la tienda (o null si no hay). */
export function paisaje(id) {
  const e = ESCENAS[id] || ESCENAS_ESPACIO[id];
  return e ? e() : null;
}
export const PAISAJES = [...Object.keys(ESCENAS), ...Object.keys(ESCENAS_ESPACIO)];
