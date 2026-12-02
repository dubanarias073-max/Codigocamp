// Insignia «estilo medalla del mes» (como Duolingo): escudo de color con brillo, Codi disfrazado (o un logo) en el centro,
// adornos a los lados y una cinta con el texto. La usan las medallas de fábrica de cada mes y las que diseña el
// administrador en el panel con «Estilo Codi», así se ven exactamente iguales.
import { ACCESORIOS_CODI, ANIMOS, codiSVG } from "/js/codi.js";
import { logo } from "/js/logos.js";

export const ESTILO_MESES = {
  PALETAS: [
    ["#fde047", "#7c3aed", "#4c1d95"], ["#fda4af", "#e11d48", "#881337"], ["#bae6fd", "#0369a1", "#0c4a6e"], ["#fef08a", "#ca8a04", "#713f12"],
    ["#fed7aa", "#ea580c", "#7c2d12"], ["#a5f3fc", "#7c3aed", "#3b0764"], ["#fecaca", "#dc2626", "#7f1d1d"], ["#d9f99d", "#16a34a", "#14532d"],
    ["#cbd5e1", "#0f172a", "#020617"], ["#99f6e4", "#0d9488", "#134e4a"], ["#f5d0fe", "#c026d3", "#701a75"], ["#c7d2fe", "#4f46e5", "#312e81"],
    ["#fbcfe8", "#db2777", "#831843"], ["#e9d5ff", "#9333ea", "#3b0764"], ["#fde68a", "#2563eb", "#1e3a8a"], ["#bbf7d0", "#059669", "#064e3b"],
  ],
  CODIS: [
    ["celebra", "codi_corona"], ["feliz", "codi_gafas"], ["pensando", "codi_birrete"], ["celebra", "codi_jetpack"], ["guino", "codi_pirata"],
    ["feliz", "codi_astronauta"], ["fuego", "codi_vikingo"], ["celebra", "codi_mago"], ["feliz", "codi_audifonos"], ["guino", "codi_banda_ninja"],
    ["feliz", "codi_caballero"], ["celebra", "codi_capa"], ["feliz", "codi_vr"], ["guino", "codi_carreras"], ["feliz", "codi_minero"],
    ["celebra", "codi_alas"], ["feliz", "codi_control"], ["pensando", "codi_explorador"], ["fuego", "codi_jefe_final"], ["fuego", "codi_samurai"],
    ["ama", "codi_halo"], ["feliz", "codi_gorra"], ["guino", "codi_bigote"], ["feliz", "codi_escudo"],
  ],
  LOGOS_M: ["python", "javascript", "typescript", "java", "c", "cpp", "csharp", "go", "rust", "swift", "kotlin", "php", "lua", "r", "ruby",
    "html", "css", "sql", "react", "docker", "git", "github", "node", "terminal", "nosql", "reactnative"],
  ADORNOS: ["✦", "{ }", "</>", ">_", "★", "01", "⚡", "#", "λ", "∞", "♦", "✧", "❄", "♥", "🦇"],
  FORMAS: ["escudo", "hexagono", "octagono", "gota"],
  // Meses con temporada: siempre su tema (Codi disfrazado), con disfraz y colores distintos cada año
  TEMPORADA: {
    2: { codis: [["ama", "codi_flor"], ["ama", "codi_halo"], ["guino", "codi_corbatin"]], paletas: [1, 12, 10], adorno: "♥" },
    9: { codis: [["celebra", "codi_birrete"], ["celebra", "codi_gafas"], ["feliz", "codi_audifonos"]], paletas: [7, 3, 9], adorno: "</>" },
    10: { codis: [["guino", "temp_calabaza"], ["espia", "temp_bruja"], ["guino", "codi_capa"]], paletas: [4, 13, 5], adorno: "🦇" },
    12: { codis: [["feliz", "codi_navidad"], ["celebra", "codi_bufanda"], ["feliz", "codi_gorro_lana"]], paletas: [6, 15, 7], adorno: "❄" },
    1: { codis: [["celebra", "codi_corona"], ["celebra", "codi_jetpack"], ["fuego", "codi_corona"]], paletas: [0, 11, 14], adorno: "✦" },
  },
};
/** Para el editor del panel: caras de Codi y accesorios disponibles. */
export const CARAS_CODI = ANIMOS;
export const ACCESORIOS_LISTA = Object.keys(ACCESORIOS_CODI);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "\'": "&#39;" }[c]));
const hexOk = (c, d) => (/^#[0-9a-fA-F]{6}$/.test(c || "") ? c : d);

export const CSS_INSIGNIA = `
.cc-ins{position:relative;display:inline-grid;place-items:center;width:var(--t);height:calc(var(--t)*1.12);flex:none}
.ins-escudo{position:relative;display:grid;place-items:center;width:100%;height:calc(var(--t)*1.02);overflow:hidden;
  clip-path:polygon(50% 0,93% 18%,93% 70%,50% 100%,7% 70%,7% 18%);background:linear-gradient(160deg,var(--c1),var(--c2));
  box-shadow:inset 0 0 0 calc(var(--t)*.06) var(--bd)}
.ins-escudo::after{content:"";position:absolute;inset:calc(var(--t)*.06);clip-path:inherit;border:0;
  background:radial-gradient(circle at 50% 35%,rgba(255,255,255,.35),transparent 60%);pointer-events:none}
.ins-brillo{position:absolute;inset:-40%;background:linear-gradient(115deg,transparent 40%,rgba(255,255,255,.55) 50%,transparent 60%);transform:translateX(-60%)}
.cc-ins:not(.bloqueada):hover .ins-brillo,.medalla-nueva .ins-brillo{animation:insBrillo 1.4s ease-in-out}
@keyframes insBrillo{to{transform:translateX(60%)}}
.ins-arte{position:relative;z-index:1;display:grid;place-items:center;margin-top:calc(var(--t)*-.04);filter:drop-shadow(0 3px 2px rgba(0,0,0,.25))}
.ins-arte svg{display:block}
.ins-arte.es-logo{width:calc(var(--t)*.62);height:calc(var(--t)*.62);border-radius:50%;background:rgba(255,255,255,.9);box-shadow:0 0 0 calc(var(--t)*.03) var(--bd)}
.ins-adorno{position:absolute;z-index:1;font:900 calc(var(--t)*.14) system-ui,sans-serif;color:#fff;opacity:.85;text-shadow:0 1px 2px rgba(0,0,0,.3)}
.ins-adorno.a1{top:18%;left:16%}.ins-adorno.a2{top:24%;right:14%;transform:scale(.8)}
.ins-cinta{position:absolute;z-index:2;bottom:calc(var(--t)*.02);left:50%;transform:translateX(-50%);padding:calc(var(--t)*.03) calc(var(--t)*.12);
  border-radius:calc(var(--t)*.06);background:var(--cinta);color:#fff;font:900 calc(var(--t)*.13) system-ui,sans-serif;text-transform:uppercase;letter-spacing:.04em;
  box-shadow:0 2px 0 var(--bd),0 3px 6px rgba(0,0,0,.25);white-space:nowrap}
.cc-ins.f-hexagono .ins-escudo{clip-path:polygon(50% 0,95% 25%,95% 75%,50% 100%,5% 75%,5% 25%)}
.cc-ins.f-octagono .ins-escudo{clip-path:polygon(30% 0,70% 0,100% 30%,100% 70%,70% 100%,30% 100%,0 70%,0 30%)}
.cc-ins.f-gota .ins-escudo{clip-path:none;border-radius:50% 50% 46% 46%/42% 42% 58% 58%}
.cc-ins.bloqueada .ins-escudo,.cc-ins.bloqueada .ins-cinta{filter:grayscale(1) brightness(1.1);opacity:.55}
.ins-candado{position:absolute;z-index:3;font-size:calc(var(--t)*.26);top:38%}`;

export function estilosInsignia() {
  if (typeof document === "undefined" || document.getElementById("cc-insignia-css")) return;
  const s = document.createElement("style"); s.id = "cc-insignia-css"; s.textContent = CSS_INSIGNIA; document.head.appendChild(s);
}

/** HTML de la insignia. d = { forma, c1, c2, borde, cinta, adorno, arte: { codi, acc } | { logo } } */
export function insigniaHTML(d, { tam = 84, ganada = true, etiqueta = "", nombre = "Medalla" } = {}) {
  estilosInsignia();
  const forma = ESTILO_MESES.FORMAS.includes(d.forma) ? d.forma : "escudo";
  const c1 = hexOk(d.c1, "#fde047"), c2 = hexOk(d.c2, "#7c3aed"), borde = hexOk(d.borde, "#4c1d95"), cinta = hexOk(d.cinta, c2);
  const arte = d.arte?.logo ? logo(d.arte.logo, Math.round(tam * 0.5))
    : codiSVG(CARAS_CODI.includes(d.arte?.codi) ? d.arte.codi : "feliz", { tam: Math.round(tam * 0.78), animado: false, titulo: "", accesorio: ACCESORIOS_CODI[d.arte?.acc] ? d.arte.acc : undefined });
  const adorno = esc(d.adorno || "");
  return `<span class="cc-ins f-${forma}${ganada ? "" : " bloqueada"}" style="--t:${tam}px;--c1:${c1};--c2:${c2};--bd:${borde};--cinta:${cinta}" role="img" aria-label="${esc(nombre)}${ganada ? "" : " (aún no la tienes)"}">
    <span class="ins-escudo"><span class="ins-brillo"></span>${adorno ? `<span class="ins-adorno a1">${adorno}</span><span class="ins-adorno a2">${adorno}</span>` : ""}<span class="ins-arte${d.arte?.logo ? " es-logo" : ""}">${arte}</span></span>
    ${etiqueta ? `<span class="ins-cinta">${esc(etiqueta)}</span>` : ""}${ganada ? "" : '<span class="ins-candado">🔒</span>'}</span>`;
}

/** Convierte el diseño guardado del panel ({ estilo: "codi", ... }) al formato de la insignia. */
export const desdeDiseno = (g) => ({ forma: g.forma, c1: g.c1, c2: g.c2, borde: g.borde, cinta: g.cinta, adorno: g.adorno,
  arte: g.logo ? { logo: g.logo } : { codi: g.cara || "feliz", acc: g.acc || undefined } });
