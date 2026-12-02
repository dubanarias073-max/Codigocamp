// Fondos legendarios de las etapas del año: ilustraciones planas por capas (como un libro ilustrado), dibujadas con
// SVG y CSS: montañas, árboles, casas y cielos hechos a mano con formas, sin emojis ni brillos genéricos.
// Se ganan en los eventos de temporada (Recompensas → Eventos). Livianas y nítidas en cualquier pantalla.
// escenaTemporada(id) → { css, html }: «css» es el cielo de fondo y «html» las capas (algunas se mueven despacio).
// Con «reducir movimiento» del sistema, todo queda quieto.

export const rnd = (semilla) => { let s = semilla >>> 0; return () => ((s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0) / 4294967296); };
/** n elementos con posiciones «al azar» pero siempre iguales (no saltan al recargar). */
export const regar = (n, semilla, fn) => { const r = rnd(semilla); return Array.from({ length: n }, (_, i) => fn(i, r)).join(""); };
export const f1 = (n) => n.toFixed(1);

// ----------------------------------------------------------------------------------------- estilos comunes ----
export const BASE = `
.et{position:absolute;inset:0;overflow:hidden}
.et i{position:absolute;font-style:normal;display:block}
.et svg{position:absolute;display:block;overflow:visible}
.et .capa{left:0;bottom:0;width:100%}
.et-est{width:var(--t);height:var(--t);border-radius:50%;background:#fff;animation:etTitila 4s ease-in-out infinite}
@keyframes etTitila{0%,100%{opacity:.25}50%{opacity:.95}}
.et-dot{top:-12px;border-radius:50%;animation:etCae linear infinite;will-change:transform}
.et-dot.sube{top:auto;bottom:-12px;animation-name:etSube}
@keyframes etCae{to{transform:translate(var(--dx),calc(100vh + 30px))}}
@keyframes etSube{to{transform:translate(var(--dx),calc(-100vh - 30px))}}
.et-conf{top:-14px;width:7px;height:12px;border-radius:1px;animation:etConf linear infinite}
@keyframes etConf{to{transform:translate(var(--dx),calc(100vh + 30px)) rotate(var(--g)) rotateY(720deg)}}
@keyframes etDeriva{from{transform:translateX(-25vw)}to{transform:translateX(125vw)}}
@keyframes etFlota{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
@keyframes etMece{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
@keyframes etBrilla{0%,100%{opacity:.7}50%{opacity:1}}
/* textura de papel: quita el aspecto de degradado «de computador» */
/* grano y viñeta en su propia capa (se dibujan UNA vez; antes se mezclaban en cada cuadro y trababan el celular) */
.et-grano{inset:0;opacity:.05;pointer-events:none;will-change:transform}
.et-vineta{inset:0;background:radial-gradient(ellipse at 50% 40%,transparent 55%,rgba(0,0,0,.28));pointer-events:none;will-change:transform}
@media (max-width:700px){.et .solo-pc{display:none}}
/* En celulares: menos cosas a la vez y sin animar las capas con desenfoque (son las que más gastan) */
@media (pointer:coarse){.et .solo-pc{display:none}.et .es-nube,.et .ef-cortina,.et .et-hal .niebla{animation:none!important}.et .ef-aur{mix-blend-mode:normal}}
@media (prefers-reduced-motion:reduce){.et,.et *{animation:none!important}}`;

export const grano = `<svg class="et-grano" width="100%" height="100%"><filter id="etGrano"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 1 0"/></filter><rect width="100%" height="100%" filter="url(#etGrano)"/></svg><i class="et-vineta"></i>`;

/** Capa de paisaje pegada abajo (viewBox 1440×320, se recorta sin deformarse). */
export const capa = (contenido, alto = "40%", extra = "") => `<svg class="capa${extra ? ` ${extra}` : ""}" viewBox="0 0 1440 320" preserveAspectRatio="xMidYMax slice" style="height:${alto}">${contenido}</svg>`;

/** Línea de montañas o colinas: picos al azar (siempre los mismos) unidos con curvas suaves. */
export function sierra(semilla, { base = 200, amp = 60, puntos = 9, color = "#000", suave = true } = {}) {
  const r = rnd(semilla);
  const pts = Array.from({ length: puntos + 1 }, (_, i) => [i * (1440 / puntos), base - r() * amp]);
  let d = `M0 320 L0 ${f1(pts[0][1])}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    d += suave ? ` C${f1(x0 + (x1 - x0) / 2)} ${f1(y0)} ${f1(x0 + (x1 - x0) / 2)} ${f1(y1)} ${f1(x1)} ${f1(y1)}` : ` L${f1((x0 + x1) / 2)} ${f1(Math.min(y0, y1) - amp * .35 * r())} L${f1(x1)} ${f1(y1)}`;
  }
  return `<path fill="${color}" d="${d} L1440 320Z"/>`;
}

export const estrellas = (n, semilla, alto = 60) => regar(n, semilla, (i, r) =>
  `<i class="et-est" style="left:${f1(r() * 100)}%;top:${f1(r() * alto)}%;--t:${f1(1 + r() * 2)}px;animation-delay:-${f1(r() * 4)}s;animation-duration:${f1(3 + r() * 4)}s"></i>`);

/** Puntos que caen (nieve, pétalos, polen) o suben (burbujas, chispas). */
export const puntos = (n, semilla, colores, { min = 2, max = 6, dur = [10, 22], sube = false, forma = "50%" } = {}) => regar(n, semilla, (i, r) => {
  const t = min + r() * (max - min);
  return `<i class="et-dot${sube ? " sube" : ""}${i % 3 === 2 ? " solo-pc" : ""}" style="left:${f1(r() * 100)}%;width:${f1(t)}px;height:${f1(forma === "petalo" ? t * .6 : t)}px;border-radius:${forma === "petalo" ? "70% 0 70% 0" : "50%"};background:${colores[i % colores.length]};opacity:${f1(.5 + r() * .5)};animation-duration:${f1(dur[0] + r() * (dur[1] - dur[0]))}s;animation-delay:-${f1(r() * 25)}s;--dx:${f1((r() - .5) * 140)}px"></i>`;
});

/** Pino de tres pisos (en coordenadas del viewBox). */
export const pino = (x, y, h, color, nieve = null) => {
  const w = h * .42;
  const piso = (t, a) => `<path fill="${color}" d="M${f1(x)} ${f1(y - h + t * h * .3)} L${f1(x + w * a)} ${f1(y - h * .45 + t * h * .28)} L${f1(x - w * a)} ${f1(y - h * .45 + t * h * .28)}Z"/>`;
  const capaNieve = nieve ? `<path fill="${nieve}" d="M${f1(x)} ${f1(y - h)} L${f1(x + w * .22)} ${f1(y - h * .82)} L${f1(x)} ${f1(y - h * .86)} L${f1(x - w * .22)} ${f1(y - h * .82)}Z"/>` : "";
  return `<rect x="${f1(x - h * .03)}" y="${f1(y - h * .16)}" width="${f1(h * .06)}" height="${f1(h * .16)}" fill="${color}"/>${piso(0, .55)}${piso(1, .75)}${piso(2, 1)}${capaNieve}`;
};

/** Árbol sin hojas (ramas que se dividen): para Halloween. */
function arbolSeco(x, y, largo, color, semilla = 3) {
  const r = rnd(semilla);
  let d = "";
  const rama = (x0, y0, ang, l, g) => {
    if (g === 0 || l < 6) return;
    const x1 = x0 + Math.cos(ang) * l, y1 = y0 - Math.sin(ang) * l;
    d += `<path d="M${f1(x0)} ${f1(y0)} L${f1(x1)} ${f1(y1)}" stroke="${color}" stroke-width="${f1(g * 1.7)}" stroke-linecap="round"/>`;
    rama(x1, y1, ang + .3 + r() * .35, l * (.62 + r() * .14), g - 1);
    rama(x1, y1, ang - .3 - r() * .35, l * (.62 + r() * .14), g - 1);
    if (r() < .3) rama(x1, y1, ang + (r() - .5) * .3, l * .5, g - 2);
  };
  rama(x, y, Math.PI / 2 + .05, largo, 7);
  return d;
}

/** Palmera: tronco curvo y hojas largas que caen hacia los lados. */
function palmera(x, y, h, color, inclina = 1) {
  const tx = x + 40 * inclina, ty = y - h;
  let s = `<path d="M${x} ${y} Q${x + 10 * inclina} ${y - h * .55} ${tx} ${ty}" stroke="${color}" stroke-width="${f1(h * .055)}" fill="none" stroke-linecap="round"/>`;
  for (const g of [205, 170, 140, 40, 10, -25]) {
    const a = g * Math.PI / 180, l = h * .5;
    const ex = tx + Math.cos(a) * l, ey = ty - Math.sin(a) * l * .45 + l * .32;
    const cx = tx + Math.cos(a) * l * .55, cy = ty - Math.sin(a) * l * .55 - l * .2;
    s += `<path d="M${f1(tx)} ${f1(ty)} Q${f1(cx)} ${f1(cy - 8)} ${f1(ex)} ${f1(ey)} Q${f1(cx)} ${f1(cy + 10)} ${f1(tx)} ${f1(ty + 5)}Z" fill="${color}"/>`;
  }
  return s;
}

/** Nube plana de dibujo animado. */
export const nube = (w, color, sombra) => `<svg viewBox="0 0 200 70" style="position:static;width:${w}px;height:${f1(w * .35)}px"><path fill="${sombra}" d="M20 62h160a20 20 0 0 0 0-40 30 30 0 0 0-52-14 38 38 0 0 0-66 10A24 24 0 0 0 20 62z" transform="translate(0 4)"/><path fill="${color}" d="M20 60h160a20 20 0 0 0 0-40 30 30 0 0 0-52-14 38 38 0 0 0-66 10A24 24 0 0 0 20 60z"/></svg>`;
export const nubes = (n, semilla, color, sombra, { arriba = 4, rango = 30, min = 110, max = 230, dur = [70, 130] } = {}) => regar(n, semilla, (i, r) =>
  `<i class="${i > 2 ? "solo-pc" : ""}" style="top:${f1(arriba + r() * rango)}%;left:0;opacity:${f1(.85 + r() * .15)};animation:etDeriva ${f1(dur[0] + r() * (dur[1] - dur[0]))}s linear infinite;animation-delay:-${f1(r() * 120)}s">${nube(Math.round(min + r() * (max - min)), color, sombra)}</i>`);

/** Luna en cuarto creciente (o llena) con cráteres suaves. */
export const luna = (tam, c1, c2, creciente) => { const id = `etL${tam}${c1.slice(1, 4)}`;
  return `<svg viewBox="0 0 100 100" style="position:static;display:block;width:100%;height:auto">${creciente ? `<defs><mask id="${id}"><rect width="100" height="100" fill="#fff"/><circle cx="72" cy="38" r="44" fill="#000"/></mask></defs>` : ""}
  <g ${creciente ? `mask="url(#${id})"` : ""}><circle cx="50" cy="50" r="46" fill="${c1}"/><circle cx="36" cy="38" r="7" fill="${c2}" opacity=".5"/><circle cx="60" cy="62" r="10" fill="${c2}" opacity=".4"/><circle cx="64" cy="30" r="4" fill="${c2}" opacity=".5"/></g></svg>`; };

// ------------------------------------------------------------------------------------------------ escenas ----
const ESCENAS = {
  // 🎄 Navidad: noche de diciembre en la montaña, pinos nevados, una cabaña con la luz encendida y nieve que cae
  navidad: () => ({
    css: "background:linear-gradient(180deg,#0b1830 0%,#15294d 40%,#2b4a78 72%,#4f6f9e 100%)",
    html: `<div class="et et-nav">
      <style>
      .et-nav .luna{right:10%;top:9%;filter:drop-shadow(0 0 22px rgba(254,243,199,.35))}
      .et-nav .humo{transform-box:fill-box;transform-origin:center;opacity:0;animation:etNavHumo 6s ease-out infinite}
      @keyframes etNavHumo{0%{transform:translate(0,0) scale(.5);opacity:.6}100%{transform:translate(26px,-70px) scale(2.6);opacity:0}}
      .et-nav .ven{animation:etBrilla 4s ease-in-out infinite}
      </style>
      ${estrellas(60, 11, 55)}<i class="luna" style="width:min(86px,11%)">${luna(86, "#fef3c7", "#fde68a", true, "#15294d")}</i>
      ${capa(sierra(4, { base: 150, amp: 90, puntos: 7, color: "#3b5683", suave: false }) + sierra(5, { base: 165, amp: 50, puntos: 9, color: "#cbd8ea", suave: false }).replace("<path", '<path opacity=".18"'), "58%")}
      ${capa(sierra(7, { base: 200, amp: 55, puntos: 6, color: "#5d7aa6" }) + regar(16, 21, (i, r) => pino(40 + i * 92 + r() * 40, 215 + r() * 20, 50 + r() * 30, "#2f4a70", "#dbe7f5")), "48%")}
      ${capa(`${sierra(9, { base: 250, amp: 30, puntos: 5, color: "#e8eff8" })}
        <g transform="translate(860 205)"><rect width="120" height="62" fill="#5b3a29"/><path d="M-14 4 L60 -46 L134 4Z" fill="#f8fafc"/><path d="M-14 4 L60 -46 L134 4" fill="none" stroke="#cbd5e1" stroke-width="3"/>
          <circle class="humo" cx="96" cy="-52" r="6" fill="#cbd5e1"/><circle class="humo" cx="96" cy="-52" r="6" fill="#cbd5e1" style="animation-delay:-3s"/><rect x="88" y="-42" width="16" height="30" fill="#4a2f21"/><rect x="86" y="-46" width="20" height="6" fill="#f8fafc"/>
          <rect class="ven" x="18" y="20" width="24" height="22" fill="#fbbf24"/><rect class="ven" x="78" y="20" width="24" height="22" fill="#fbbf24" style="animation-delay:-2s"/>
          <path d="M30 20v22M18 31h24M90 20v22M78 31h24" stroke="#5b3a29" stroke-width="2.5"/><rect x="50" y="30" width="20" height="32" fill="#3d2519"/></g>
        ${regar(9, 31, (i, r) => pino([60, 170, 290, 420, 560, 700, 1080, 1220, 1360][i], 270 + r() * 18, 90 + r() * 50, "#1e3a3a", "#f1f5f9"))}
        ${sierra(12, { base: 295, amp: 14, puntos: 4, color: "#f8fafc" })}`, "40%")}
      ${puntos(70, 5, ["#ffffff", "#e0f2fe"], { min: 2, max: 6, dur: [12, 26] })}
      ${grano}</div>`,
  }),

  // 🎃 Halloween: atardecer morado, luna enorme, árbol seco, murciélagos, calabazas en la colina y niebla
  halloween: () => ({
    css: "background:linear-gradient(180deg,#1e1033 0%,#3b1a4f 38%,#7c2d4a 70%,#c2410c 100%)",
    html: `<div class="et et-hal">
      <style>
      .et-hal .luna{right:14%;top:10%;filter:drop-shadow(0 0 40px rgba(253,186,116,.45))}
      .et-hal .mur{animation:etHalVuela linear infinite}
      .et-hal .mur svg{position:static;animation:etHalAla .3s ease-in-out infinite alternate;transform-origin:50% 55%}
      @keyframes etHalAla{to{transform:scaleY(.4)}}
      @keyframes etHalVuela{0%{transform:translate(-12vw,0)}30%{transform:translate(30vw,-5vh)}60%{transform:translate(65vw,3vh)}100%{transform:translate(115vw,-2vh)}}
      .et-hal .cara{animation:etHalCara 3s ease-in-out infinite}
      @keyframes etHalCara{0%,100%{opacity:.75}45%{opacity:1}50%{opacity:.4}55%{opacity:1}}
      .et-hal .niebla{left:-10%;right:-10%;bottom:0;height:16%;background:linear-gradient(0deg,rgba(203,213,225,.22),transparent);filter:blur(8px);animation:etFlota 9s ease-in-out infinite}
      </style>
      ${estrellas(35, 21, 40)}<i class="luna" style="width:min(220px,29%)">${luna(220, "#fed7aa", "#fdba74", false)}</i>
      ${regar(5, 8, (i, r) => `<i class="mur${i > 2 ? " solo-pc" : ""}" style="top:${f1(10 + r() * 30)}%;left:0;animation-duration:${f1(16 + r() * 14)}s;animation-delay:-${f1(r() * 30)}s"><svg viewBox="0 0 60 26" width="${Math.round(30 + r() * 22)}" height="16"><path fill="#140a1f" d="M30 8c2-4 5-4 6 0 5-6 14-8 24-4-6 2-8 7-7 12-5-4-10-3-14 2-2-4-5-5-9-5s-7 1-9 5c-4-5-9-6-14-2 1-5-1-10-7-12C10 0 19 2 24 8c1-4 4-4 6 0z"/></svg></i>`)}
      ${capa(sierra(14, { base: 210, amp: 70, puntos: 6, color: "#3a1633" }), "50%")}
      ${capa(`${sierra(15, { base: 245, amp: 45, puntos: 5, color: "#24102a" })}${arbolSeco(330, 250, 70, "#150a19", 9)}`, "46%")}
      ${capa(`${sierra(16, { base: 285, amp: 20, puntos: 4, color: "#120814" })}
        ${regar(5, 41, (i, r) => { const x = [180, 520, 760, 1010, 1260][i], y = 288 + r() * 6, s = .8 + r() * .5;
          return `<g transform="translate(${x} ${f1(y)}) scale(${f1(s)})" class="${i > 2 ? "solo-pc" : ""}"><path d="M-2-30q4-8 10-10" stroke="#3f6212" stroke-width="4" fill="none"/><ellipse rx="34" ry="26" cy="-6" fill="#c2410c"/><ellipse rx="20" ry="26" cy="-6" fill="#ea580c"/><ellipse rx="7" ry="25" cy="-6" fill="#f97316"/>
            <g class="cara" fill="#fde047" style="animation-delay:-${f1(r() * 3)}s"><path d="M-18-14l8-8 6 8zM18-14l-8-8-6 8z"/><path d="M-20 2q20 18 40 0l-6 2-4-4-5 5-5-5-5 5-5-5-4 4z"/></g></g>`; })}`, "26%")}
      <i class="niebla"></i>${puntos(16, 6, ["#fdba74", "#fde68a"], { min: 2, max: 3, dur: [14, 24], sube: true })}
      ${grano}</div>`,
  }),

  // 🌴 Verano: atardecer en la playa, sol a rayas que se esconde en el mar, palmeras y gaviotas
  verano: () => ({
    css: "background:linear-gradient(180deg,#3b2a6b 0%,#a14b82 30%,#f2766b 55%,#fbbf72 70%,#fde3a7 72%)",
    html: `<div class="et et-ver">
      <style>
      .et-ver .sol{left:50%;top:38%;transform:translateX(-50%)}
      .et-ver .brillo{animation:etVerBrillo 3s ease-in-out infinite}
      @keyframes etVerBrillo{0%,100%{opacity:.25;transform:scaleX(.7)}50%{opacity:.9;transform:scaleX(1)}}
      .et-ver .ola{animation:etVerOla 7s ease-in-out infinite}
      @keyframes etVerOla{0%,100%{transform:translateX(0)}50%{transform:translateX(-24px)}}
      .et-ver .ave{animation:etDeriva linear infinite}
      .et-ver .palma{transform-origin:50% 100%;animation:etMece 6s ease-in-out infinite}
      </style>
      ${nubes(4, 12, "#f9a8c9", "#e879a6", { arriba: 6, rango: 20, min: 140, max: 260 })}
      <svg class="sol" viewBox="0 0 200 200" width="min(42vw,300px)" height="min(42vw,300px)"><defs><linearGradient id="etSol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fde68a"/><stop offset="1" stop-color="#fb7185"/></linearGradient>
        <mask id="etSolM"><rect width="200" height="200" fill="#fff"/>${[120, 138, 154, 168, 180].map((y, k) => `<rect y="${y}" width="200" height="${3 + k * 2}" fill="#000"/>`).join("")}</mask></defs>
        <circle cx="100" cy="100" r="96" fill="url(#etSol)" mask="url(#etSolM)"/></svg>
      ${regar(3, 4, (i, r) => `<i class="ave" style="top:${f1(14 + r() * 18)}%;left:0;animation-duration:${f1(40 + r() * 30)}s;animation-delay:-${f1(r() * 50)}s"><svg viewBox="0 0 40 12" width="${Math.round(22 + r() * 12)}" height="8" style="position:static"><path d="M0 8q10-10 20 0q10-10 20 0" stroke="#3b2a6b" stroke-width="2.5" fill="none"/></svg></i>`)}
      ${capa(`<rect y="160" width="1440" height="160" fill="#2f6f9f"/><rect y="160" width="1440" height="6" fill="#fcd9a6" opacity=".6"/>
        ${regar(14, 7, (i, r) => `<rect class="brillo" x="${f1(560 + r() * 320)}" y="${f1(172 + i * 9)}" width="${f1(40 + r() * 80)}" height="3" rx="1.5" fill="#fde68a" style="transform-box:fill-box;transform-origin:center;animation-delay:-${f1(r() * 3)}s"/>`)}
        <g class="ola"><path fill="#24597f" d="M-40 250q60-14 120 0t120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0V320H-40z"/></g>
        <path fill="#e9c38f" d="M0 292q300-26 720-6t720-8V320H0z"/><path fill="#d6a86f" d="M0 306q400-12 900 0t540-4V320H0z"/>`, "42%")}
      <svg class="palma" viewBox="0 0 300 340" preserveAspectRatio="xMinYMax meet" style="left:-2%;bottom:0;height:72%;width:auto">${palmera(70, 345, 250, "#2a1b3d", 1)}</svg>
      <svg class="palma solo-pc" viewBox="0 0 300 340" preserveAspectRatio="xMaxYMax meet" style="right:-1%;bottom:0;height:62%;width:auto;animation-delay:-3s">${palmera(230, 345, 220, "#2a1b3d", -1)}</svg>
      ${grano}</div>`,
  }),

  // 💛 Amor y amistad: atardecer rosado sobre el parque, globos con forma de corazón que suben y una banca para dos
  amor_amistad: () => ({
    css: "background:linear-gradient(180deg,#4c1d6e 0%,#9d3c8a 38%,#f28aa8 72%,#ffd6b8 100%)",
    html: `<div class="et et-amor">
      <style>
      .et-amor .globo{bottom:-120px;animation:etAmorSube linear infinite}
      .et-amor .globo svg{position:static;transform-origin:50% 100%;animation:etMece 4s ease-in-out infinite}
      @keyframes etAmorSube{to{transform:translateY(calc(-100vh - 160px))}}
      .et-amor .farol{animation:etBrilla 3s ease-in-out infinite}
      </style>
      ${estrellas(25, 31, 30)}
      ${nubes(3, 9, "#f9c4d8", "#e89ab9", { arriba: 10, rango: 18 })}
      ${regar(9, 15, (i, r) => { const c = ["#f43f5e", "#fb7185", "#fbbf24", "#f472b6", "#e11d48"][i % 5], t = 34 + r() * 30;
        return `<i class="globo${i > 5 ? " solo-pc" : ""}" style="left:${f1(4 + r() * 90)}%;animation-duration:${f1(26 + r() * 22)}s;animation-delay:-${f1(r() * 45)}s"><svg viewBox="0 0 40 90" width="${f1(t)}" height="${f1(t * 2.25)}"><path d="M20 36c-6 10 4 20-2 34" stroke="#fff" stroke-opacity=".7" stroke-width="1" fill="none"/>
          <path fill="${c}" d="M20 38C8 28 0 21 0 12A10 10 0 0 1 20 7a10 10 0 0 1 20 5c0 9-8 16-20 26z"/><path d="M8 9q3-4 7-3" stroke="#fff" stroke-opacity=".55" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg></i>`; })}
      ${capa(sierra(22, { base: 230, amp: 40, puntos: 6, color: "#b5547e" }), "40%")}
      ${capa(`${sierra(23, { base: 270, amp: 26, puntos: 5, color: "#7a2f5c" })}
        <g transform="translate(1040 214)"><circle cx="0" cy="-20" r="56" fill="#5b2149"/><circle cx="-40" cy="10" r="40" fill="#5b2149"/><circle cx="42" cy="6" r="44" fill="#5b2149"/><rect x="-6" y="30" width="12" height="40" fill="#4a1a3b"/></g>
        <g transform="translate(650 262)" fill="#4a1a3b"><rect x="0" y="0" width="110" height="7" rx="2"/><rect x="0" y="-22" width="110" height="5" rx="2"/><rect x="0" y="-12" width="110" height="5" rx="2"/><rect x="6" y="7" width="6" height="16"/><rect x="98" y="7" width="6" height="16"/></g>
        <g transform="translate(400 300)"><rect x="-3" y="-110" width="6" height="110" fill="#3a1430"/><circle class="farol" cx="0" cy="-116" r="10" fill="#fde68a"/><circle cx="0" cy="-116" r="22" fill="#fde68a" opacity=".18"/></g>
        ${sierra(24, { base: 305, amp: 12, puntos: 4, color: "#55203f" })}`, "36%")}
      ${grano}</div>`,
  }),

  // 🎭 Carnaval (Barranquilla): casas coloniales de colores, banderines que se mecen y confeti
  carnaval: () => ({
    css: "background:linear-gradient(180deg,#1d4ed8 0%,#38bdf8 55%,#fde68a 100%)",
    html: `<div class="et et-car">
      <style>
      .et-car .ban{transform-origin:50% 0;animation:etCarBan 3s ease-in-out infinite}
      @keyframes etCarBan{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}
      .et-car .sol{right:8%;top:8%}
      </style>
      <i class="sol"><svg viewBox="0 0 120 120" width="120" height="120" style="position:static"><g fill="#fde047">${Array.from({ length: 12 }, (_, k) => `<path d="M60 2l5 18h-10z" transform="rotate(${k * 30} 60 60)"/>`).join("")}</g><circle cx="60" cy="60" r="34" fill="#facc15"/></svg></i>
      ${nubes(3, 6, "#ffffff", "#dbeafe", { arriba: 6, rango: 16 })}
      ${[14, 24, 34].map((top, fila) => `<svg style="left:0;top:${top}%;width:100%;height:60px" viewBox="0 0 1440 60" preserveAspectRatio="none"><path d="M0 4 Q720 ${40 + fila * 6} 1440 4" stroke="#7c2d12" stroke-width="2" fill="none"/></svg>
        ${regar(16, 50 + fila, (i) => { const x = (i + .5) / 16, y = Math.sin(Math.PI * x) * (34 + fila * 5) * .62 + 6;
          return `<i class="ban${i % 2 ? " solo-pc" : ""}" style="left:${f1(x * 100)}%;top:calc(${top}% + ${f1(y)}px);animation-delay:-${f1(i * .3)}s"><svg viewBox="0 0 30 34" width="26" height="30" style="position:static"><path d="M0 0h30L15 34z" fill="${["#ef4444", "#facc15", "#16a34a", "#2563eb", "#db2777", "#f97316"][(i + fila * 2) % 6]}"/></svg></i>`; })}`).join("")}
      ${capa(`${regar(13, 61, (i, r) => { const w = 90 + r() * 30, h = 110 + r() * 70, x = i * 115 - 20, y = 320 - h, c = ["#f97316", "#facc15", "#22c55e", "#ec4899", "#38bdf8", "#a855f7", "#ef4444"][i % 7];
          return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="${c}"/><rect x="${f1(x - 4)}" y="${f1(y - 8)}" width="${f1(w + 8)}" height="10" fill="#fff7ed"/>
            ${[0, 1].map((k) => `<rect x="${f1(x + 14 + k * (w - 46))}" y="${f1(y + 22)}" width="18" height="30" rx="9" fill="#1e293b" opacity=".8"/><rect x="${f1(x + 10 + k * (w - 46))}" y="${f1(y + 52)}" width="26" height="4" fill="#fff7ed"/>`).join("")}
            <rect x="${f1(x + w / 2 - 12)}" y="${f1(320 - 46)}" width="24" height="46" rx="12" fill="#7c2d12"/>`; })}
        <rect y="312" width="1440" height="8" fill="#a16207"/>`, "34%")}
      ${regar(40, 9, (i, r) => `<i class="et-conf${i % 3 === 2 ? " solo-pc" : ""}" style="left:${f1(r() * 100)}%;background:${["#ef4444", "#facc15", "#22c55e", "#3b82f6", "#ec4899", "#f97316"][i % 6]};animation-duration:${f1(8 + r() * 10)}s;animation-delay:-${f1(r() * 18)}s;--dx:${f1((r() - .5) * 160)}px;--g:${Math.round(r() * 720)}deg"></i>`)}
      ${grano}</div>`,
  }),

  // 🎆 Año nuevo: la ciudad de noche con fuegos artificiales que se abren y se apagan
  anio_nuevo: () => ({
    css: "background:linear-gradient(180deg,#05051a 0%,#13123a 50%,#2a1f5c 85%,#3b2a6b 100%)",
    html: `<div class="et et-an">
      <style>
      .et-an .fuego{transform-box:fill-box;transform-origin:center;animation:etAnFuego 3.6s ease-out infinite;opacity:0}
      @keyframes etAnFuego{0%{transform:scale(.1);opacity:0}8%{opacity:1}55%{transform:scale(1);opacity:.95}100%{transform:scale(1.12);opacity:0}}
      .et-an .ven{animation:etBrilla 5s ease-in-out infinite}
      </style>
      ${estrellas(70, 41, 50)}
      <svg style="left:0;top:0;width:100%;height:70%" viewBox="0 0 1440 600" preserveAspectRatio="xMidYMid slice">
        ${regar(7, 13, (i, r) => { const cx = 120 + r() * 1200, cy = 90 + r() * 260, rad = 50 + r() * 70, c = ["#facc15", "#f472b6", "#38bdf8", "#a3e635", "#fb923c", "#c084fc"][i % 6], n = 16;
          return `<g class="fuego${i > 4 ? " solo-pc" : ""}" style="animation-delay:-${f1(r() * 3.6)}s;animation-duration:${f1(3.2 + r() * 1.6)}s">${Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2;
            return `<path d="M${f1(cx + Math.cos(a) * rad * .25)} ${f1(cy + Math.sin(a) * rad * .25)} L${f1(cx + Math.cos(a) * rad)} ${f1(cy + Math.sin(a) * rad)}" stroke="${c}" stroke-width="3" stroke-linecap="round"/><circle cx="${f1(cx + Math.cos(a) * rad * 1.08)}" cy="${f1(cy + Math.sin(a) * rad * 1.08)}" r="2.5" fill="${c}"/>`; }).join("")}</g>`; })}
      </svg>
      ${capa(regar(26, 77, (i, r) => { const w = 44 + r() * 50, h = 60 + r() * 190, x = i * 56 - 10;
          let s = `<rect x="${f1(x)}" y="${f1(320 - h)}" width="${f1(w)}" height="${f1(h)}" fill="${i % 2 ? "#0b0a24" : "#121033"}"/>`;
          if (r() < .25) s += `<rect x="${f1(x + w / 2 - 1)}" y="${f1(320 - h - 24)}" width="2" height="24" fill="#0b0a24"/><circle cx="${f1(x + w / 2)}" cy="${f1(320 - h - 25)}" r="2.5" fill="#ef4444" class="ven"/>`;
          for (let yy = 320 - h + 12; yy < 306; yy += 16) for (let xx = x + 7; xx < x + w - 10; xx += 13) if (r() < .3) s += `<rect class="ven" x="${f1(xx)}" y="${f1(yy)}" width="6" height="8" fill="#fcd34d" style="animation-delay:-${f1(r() * 5)}s"/>`;
          return s; }), "44%")}
      ${grano}</div>`,
  }),

  // 🌸 Primavera: mañana de colinas verdes, flores dibujadas, pétalos que vuelan y mariposas
  primavera: () => ({
    css: "background:linear-gradient(180deg,#a5d8f3 0%,#d7eef8 55%,#fdf2d0 100%)",
    html: `<div class="et et-pri">
      <style>
      .et-pri .mari{animation:etPriVuela ease-in-out infinite}
      .et-pri .mari .ala{transform-box:fill-box;transform-origin:100% 50%;animation:etPriAla .35s ease-in-out infinite alternate}
      .et-pri .mari .ala.d{transform-origin:0 50%}
      @keyframes etPriAla{to{transform:scaleX(.3)}}
      @keyframes etPriVuela{0%,100%{transform:translate(0,0)}25%{transform:translate(60px,-40px)}50%{transform:translate(120px,10px)}75%{transform:translate(50px,30px)}}
      .et-pri .sol{left:10%;top:9%}
      </style>
      <i class="sol"><svg viewBox="0 0 100 100" width="110" height="110" style="position:static"><circle cx="50" cy="50" r="46" fill="#fef08a" opacity=".45"/><circle cx="50" cy="50" r="32" fill="#fde047"/></svg></i>
      ${nubes(4, 3, "#ffffff", "#dbeafe", { arriba: 6, rango: 22 })}
      ${capa(sierra(31, { base: 190, amp: 60, puntos: 5, color: "#9fd8a4" }), "52%")}
      ${capa(`${sierra(32, { base: 225, amp: 50, puntos: 5, color: "#6cc17a" })}${regar(6, 5, (i, r) => { const x = 140 + i * 230 + r() * 60, y = 210 + r() * 20;
          return `<rect x="${f1(x - 4)}" y="${f1(y)}" width="8" height="40" fill="#7a5230"/><circle cx="${f1(x)}" cy="${f1(y - 10)}" r="30" fill="#f9c4d8"/><circle cx="${f1(x - 18)}" cy="${f1(y + 4)}" r="20" fill="#f5a8c6"/><circle cx="${f1(x + 18)}" cy="${f1(y + 2)}" r="22" fill="#fbd5e3"/>`; })}`, "42%")}
      ${capa(`${sierra(33, { base: 270, amp: 30, puntos: 4, color: "#3f9d55" })}
        ${regar(60, 8, (i, r) => { const x = r() * 1440, y = 282 + r() * 34, c = ["#fde047", "#f472b6", "#ffffff", "#c084fc", "#fb923c"][i % 5], t = 4 + r() * 4;
          return `<g class="${i % 2 ? "solo-pc" : ""}">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${f1(x + Math.cos(a * Math.PI / 180) * t)}" cy="${f1(y + Math.sin(a * Math.PI / 180) * t)}" r="${f1(t * .8)}" fill="${c}"/>`).join("")}<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(t * .6)}" fill="#a16207"/></g>`; })}`, "30%")}
      ${regar(4, 12, (i, r) => `<i class="mari${i > 1 ? " solo-pc" : ""}" style="left:${f1(10 + r() * 75)}%;top:${f1(40 + r() * 25)}%;animation-duration:${f1(9 + r() * 6)}s"><svg viewBox="0 0 40 30" width="30" height="22" style="position:static"><path class="ala" d="M20 15C14 2 2 2 4 12c1 6 8 8 16 3z" fill="${["#f97316", "#a855f7", "#0ea5e9", "#facc15"][i]}"/><path class="ala d" d="M20 15C26 2 38 2 36 12c-1 6-8 8-16 3z" fill="${["#f97316", "#a855f7", "#0ea5e9", "#facc15"][i]}"/><rect x="19" y="8" width="2" height="16" rx="1" fill="#1f2937"/></svg></i>`)}
      ${puntos(26, 14, ["#f9a8d4", "#fbcfe8", "#ffffff"], { min: 5, max: 9, dur: [14, 26], forma: "petalo" })}
      ${grano}</div>`,
  }),

  // 🪁 Cometas (agosto): cielo azul con viento, cometas de colores con su cola, montañas verdes
  cometas: () => ({
    css: "background:linear-gradient(180deg,#1e88d6 0%,#5cb3ea 50%,#bfe6fa 100%)",
    html: `<div class="et et-com">
      <style>
      .et-com .cometa{transform-origin:50% 100%;animation:etComVuela ease-in-out infinite}
      @keyframes etComVuela{0%,100%{transform:translate(0,0) rotate(-5deg)}50%{transform:translate(20px,-16px) rotate(6deg)}}
      .et-com .cola{animation:etComCola 1.6s ease-in-out infinite alternate}
      @keyframes etComCola{to{transform:skewX(10deg)}}
      .et-com .viento{height:2px;border-radius:2px;background:rgba(255,255,255,.7);animation:etDeriva linear infinite}
      </style>
      ${nubes(5, 17, "#ffffff", "#d6ecfa", { arriba: 4, rango: 30, dur: [45, 80] })}
      ${regar(5, 3, (i, r) => `<i class="viento solo-pc" style="top:${f1(20 + r() * 40)}%;width:${f1(60 + r() * 80)}px;animation-duration:${f1(6 + r() * 5)}s;animation-delay:-${f1(r() * 10)}s"></i>`)}
      ${regar(5, 23, (i, r) => { const c = [["#ef4444", "#facc15"], ["#2563eb", "#22c55e"], ["#a855f7", "#f472b6"], ["#f97316", "#0ea5e9"], ["#16a34a", "#fde047"]][i], t = 60 + r() * 40;
        return `<i class="cometa${i > 2 ? " solo-pc" : ""}" style="left:${f1(6 + i * 19 + r() * 6)}%;top:${f1(8 + r() * 26)}%;animation-duration:${f1(5 + r() * 4)}s;animation-delay:-${f1(r() * 5)}s">
          <svg viewBox="0 0 100 230" width="${f1(t)}" height="${f1(t * 2.3)}" style="position:static"><path d="M50 0L95 45L50 110L5 45Z" fill="${c[0]}"/><path d="M50 0L95 45L50 45Z" fill="${c[1]}"/><path d="M50 45L5 45L50 110Z" fill="${c[1]}"/>
            <path d="M50 0V110M5 45H95" stroke="#7c2d12" stroke-width="1.5"/>
            <g class="cola"><path d="M50 110q-14 22 0 44t0 44 0 30" stroke="#334155" stroke-width="1.5" fill="none"/>${[132, 162, 192].map((y, k) => `<path d="M${k % 2 ? 54 : 46} ${y}l-10-6v12zM${k % 2 ? 54 : 46} ${y}l10-6v12z" fill="${k % 2 ? c[0] : c[1]}"/>`).join("")}</g></svg></i>`; })}
      ${capa(sierra(41, { base: 175, amp: 70, puntos: 5, color: "#6aa8c9" }), "56%")}
      ${capa(sierra(42, { base: 225, amp: 50, puntos: 5, color: "#4fa865" }), "44%")}
      ${capa(`${sierra(43, { base: 270, amp: 26, puntos: 4, color: "#2f8a4c" })}${regar(10, 4, (i, r) => `<g transform="translate(${f1(80 + i * 140 + r() * 40)} ${f1(280 + r() * 10)})"><circle r="${f1(14 + r() * 10)}" fill="#256f3d"/><rect x="-2" y="8" width="4" height="14" fill="#5b3a29"/></g>`)}`, "30%")}
      ${grano}</div>`,
  }),

  // 🦉 Noches de estudio (noviembre): cielo nocturno, búho en una rama, ciudad lejana y luciérnagas de código
  noches: () => ({
    css: "background:linear-gradient(180deg,#050b1f 0%,#0c1838 55%,#1c2d57 100%)",
    html: `<div class="et et-noc">
      <style>
      .et-noc .luna{right:12%;top:10%;filter:drop-shadow(0 0 24px rgba(226,232,240,.3))}
      .et-noc .ojo{animation:etNocParpadea 6s steps(1) infinite}
      @keyframes etNocParpadea{0%,94%{transform:scaleY(1)}95%,98%{transform:scaleY(.1)}}
      .et-noc .luz{width:5px;height:5px;border-radius:50%;background:#bef264;box-shadow:0 0 10px 3px rgba(190,242,100,.6);animation:etNocLuz ease-in-out infinite}
      @keyframes etNocLuz{0%,100%{transform:translate(0,0);opacity:.2}50%{transform:translate(30px,-26px);opacity:1}}
      .et-noc .cod{color:#7dd3fc;opacity:.0;font:700 13px ui-monospace,Consolas,monospace;animation:etNocCod ease-in-out infinite}
      @keyframes etNocCod{0%,100%{opacity:0;transform:translateY(0)}50%{opacity:.6;transform:translateY(-30px)}}
      .et-noc .ven{animation:etBrilla 6s ease-in-out infinite}
      </style>
      ${estrellas(90, 61, 65)}<i class="luna" style="width:min(90px,12%)">${luna(90, "#e2e8f0", "#cbd5e1", true, "#08122b")}</i>
      ${capa(regar(30, 81, (i, r) => { const w = 30 + r() * 40, h = 30 + r() * 90, x = i * 49;
          let s = `<rect x="${f1(x)}" y="${f1(320 - h)}" width="${f1(w)}" height="${f1(h)}" fill="#14234a"/>`;
          for (let yy = 320 - h + 8; yy < 312; yy += 12) for (let xx = x + 5; xx < x + w - 6; xx += 10) if (r() < .18) s += `<rect class="ven" x="${f1(xx)}" y="${f1(yy)}" width="4" height="5" fill="#fde68a" style="animation-delay:-${f1(r() * 6)}s"/>`;
          return s; }), "22%")}
      ${capa(sierra(51, { base: 270, amp: 40, puntos: 5, color: "#0a142f" }), "30%")}
      <svg style="left:0;top:22%;width:min(70vw,640px);height:auto" viewBox="0 0 640 220">
        <path d="M-20 120 Q200 96 420 112 T640 100" stroke="#1b1208" stroke-width="16" fill="none" stroke-linecap="round"/>
        <path d="M300 108 q30-30 70-34M430 112q20 30 60 36" stroke="#1b1208" stroke-width="7" fill="none" stroke-linecap="round"/>
        <g transform="translate(330 30)"><path d="M0 70C-6 40 6 18 30 18s36 22 30 52c-4 18-16 28-30 28S4 88 0 70z" fill="#5b4636"/><path d="M8 26L4 6 20 20zM52 26l4-20-16 14z" fill="#5b4636"/>
          <path d="M14 70c4 14 28 14 32 0-6 8-26 8-32 0z" fill="#c8a98a"/><circle cx="18" cy="42" r="11" fill="#f1e4d2"/><circle cx="42" cy="42" r="11" fill="#f1e4d2"/>
          <g class="ojo" style="transform-box:fill-box;transform-origin:center"><circle cx="18" cy="42" r="5" fill="#111"/><circle cx="42" cy="42" r="5" fill="#111"/><circle cx="19.5" cy="40.5" r="1.6" fill="#fff"/><circle cx="43.5" cy="40.5" r="1.6" fill="#fff"/></g>
          <path d="M27 50l3 7 3-7z" fill="#f59e0b"/><path d="M18 96l-4 6M24 97l-1 6M38 97l1 6M44 96l4 6" stroke="#f59e0b" stroke-width="3" stroke-linecap="round"/></g></svg>
      ${regar(14, 5, (i, r) => `<i class="luz${i > 8 ? " solo-pc" : ""}" style="left:${f1(r() * 96)}%;top:${f1(50 + r() * 40)}%;animation-duration:${f1(5 + r() * 6)}s;animation-delay:-${f1(r() * 8)}s"></i>`)}
      ${regar(8, 9, (i, r) => `<i class="cod${i > 4 ? " solo-pc" : ""}" style="left:${f1(30 + r() * 65)}%;top:${f1(45 + r() * 30)}%;animation-duration:${f1(8 + r() * 8)}s;animation-delay:-${f1(r() * 14)}s">${["</>", "{ }", "=>", "fn()", "01", ";"][i % 6]}</i>`)}
      ${grano}</div>`,
  }),
};

/** Escena animada de una etapa del año (o null). */
export function escenaTemporada(id) {
  const e = ESCENAS[id];
  if (!e) return null;
  const { css, html } = e();
  return { css, html: `<style>${BASE}</style>${html}` };
}

export const ESCENAS_TEMPORADA = Object.keys(ESCENAS);
