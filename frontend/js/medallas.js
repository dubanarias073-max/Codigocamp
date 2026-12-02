// Medallas del mes (como las de Duolingo): cada mes tiene su diseño, con la temporada de ese mes.
// svgMedalla(numeroDelMes, { tam, ganada }) devuelve el dibujo; las que no tienes se ven en gris con candado.

import { medallaSVG } from "/js/medalla-especial.js";
import { CSS_INSIGNIA, ESTILO_MESES, desdeDiseno, insigniaHTML } from "/js/insignia.js";

// Insignias estilo Duolingo con Codi disfrazado o logos de programación. Cada MES de cada AÑO tiene la suya:
// el diseño sale de (año, mes), así la medalla de noviembre 2026 no es igual a la de noviembre 2027.
const { PALETAS, CODIS, LOGOS_M, ADORNOS, FORMAS, TEMPORADA } = ESTILO_MESES;
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const hashDe = (t) => { let h = 2166136261; for (const ch of t) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };

/** El diseño único de un mes de un año. */
export function disenoMedalla(anio, mes) {
  const h = hashDe(`cc-medalla-${anio}-${mes}`);
  const t = TEMPORADA[mes];
  const k = anio % 3;
  const [c1, c2, borde] = PALETAS[t ? t.paletas[k] : h % PALETAS.length];
  const arte = t ? { codi: t.codis[k][0], acc: t.codis[k][1] }
    : (h >>> 4) % 3 === 0 ? { logo: LOGOS_M[(h >>> 6) % LOGOS_M.length] }
      : (() => { const [a, acc] = CODIS[(h >>> 6) % CODIS.length]; return { codi: a, acc }; })();
  return { c1, c2, borde, cinta: c2, arte, adorno: t ? t.adorno : ADORNOS[(h >>> 9) % ADORNOS.length], forma: FORMAS[(h >>> 12) % FORMAS.length] };
}

/** Insignia de la medalla (HTML): escudo con brillo, el arte de ese mes y año, y la cinta con el mes. */
export function svgMedalla(mes, { anio = new Date().getFullYear(), tam = 84, ganada = true, titulo = "", especial = null } = {}) {
  // Medalla del mes diseñada por el administrador en el panel («estilo Codi»: igual que las de fábrica, con candado si falta)
  if (especial?.diseno?.estilo === "codi") return insigniaHTML(desdeDiseno(especial.diseno), { tam, ganada, etiqueta: especial.diseno.etiqueta || "", nombre: especial.nombre || titulo });
  if (especial) return `<span class="cc-ins-esp${ganada ? "" : " bloqueada"}" style="--t:${tam}px" role="img" aria-label="${especial.nombre || titulo}${ganada ? "" : " (aún no la tienes)"}">${medallaSVG(especial, tam)}${ganada ? "" : '<span class="ins-candado">🔒</span>'}</span>`;
  const d = disenoMedalla(anio, mes);
  return insigniaHTML(d, { tam, ganada, etiqueta: `${MESES[mes - 1].slice(0, 3)} ${String(anio).slice(2)}`, nombre: titulo || `Medalla de ${MESES[mes - 1]} ${anio}` });
}

/** Fila de medallas para un perfil: las ganadas brillan; con `anio` muestra los 12 meses (los que faltan en gris). */
/** Las medallas empiezan en diciembre de 2026 (el servidor lo dice en «desde»): lo anterior no es de la temporada. */
const DESDE_DEFECTO = { anio: 2026, mes: 12 };
const valorMes = (anio, mes) => anio * 12 + mes;
/** Separa las del año que se muestra en la vitrina de las «de otros años» (incluidas las de antes del lanzamiento). */
export function separarMedallas(medallas, anio, desde = DESDE_DEFECTO) {
  const inicio = valorMes(desde.anio, desde.mes);
  const esDelAnio = (m) => m.anio === anio && valorMes(m.anio, m.numero) >= inicio;
  return { delAnio: medallas.filter(esDelAnio), otras: medallas.filter((m) => !esDelAnio(m)) };
}
export function vitrinaMedallas(medallas, { anio = null, tam = 64, desde = DESDE_DEFECTO } = {}) {
  if (anio) {
    // El año del lanzamiento empieza en el mes de inicio (2026: solo diciembre); los años anteriores no tienen vitrina
    const primero = anio === desde.anio ? desde.mes : anio < desde.anio ? 13 : 1;
    if (primero > 12) return `<p class="nota medallas-vacio">Las medallas del mes empiezan en ${MESES[desde.mes - 1]} de ${desde.anio}.</p>`;
    const del = new Map(separarMedallas(medallas, anio, desde).delAnio.map((m) => [m.numero, m]));
    return `<div class="medallas-vitrina">${Array.from({ length: 13 - primero }, (_, k) => primero - 1 + k).map((i) => {
      const m = del.get(i + 1);
      return `<figure class="md-fig${m ? " ganada" : ""}" title="${m ? `${m.nombre} · ${MESES[i]} ${anio}` : `${MESES[i]} ${anio}: todavía no`}">${svgMedalla(i + 1, { anio, tam, ganada: Boolean(m), especial: m?.especial })}<figcaption>${MESES[i].slice(0, 3)}</figcaption></figure>`;
    }).join("")}</div>`;
  }
  if (!medallas.length) return '<p class="nota medallas-vacio">Todavía no tiene medallas. Se ganan completando las experiencias del mes en Recompensas → Temporada.</p>';
  return `<div class="medallas-vitrina">${medallas.map((m) => `<figure class="md-fig ganada" title="${m.nombre} · ${m.mes} ${m.anio}">${svgMedalla(m.numero, { anio: m.anio, tam, especial: m.especial })}<figcaption>${m.mes.slice(0, 3)} ${String(m.anio).slice(2)}</figcaption></figure>`).join("")}</div>`;
}

export const CSS_MEDALLAS = `
${CSS_INSIGNIA}
.medallas-vitrina{display:flex;flex-wrap:wrap;gap:10px 8px}
.medallas-vitrina .md-fig{margin:0;display:grid;justify-items:center;gap:2px;width:72px}
.medallas-vitrina figcaption{font:700 11px system-ui,sans-serif;color:var(--sub);text-transform:capitalize}
.medallas-vitrina .md-fig.ganada .cc-ins{filter:drop-shadow(0 4px 8px rgba(0,0,0,.25));transition:transform .2s}
.medallas-vitrina .md-fig.ganada:hover .cc-ins{transform:translateY(-3px) rotate(-4deg)}
.medallas-vacio{margin:0}
.cc-ins-esp{position:relative;display:inline-grid;place-items:center;width:var(--t);flex:none}
.cc-ins-esp.bloqueada svg{filter:grayscale(1) brightness(1.1);opacity:.55}
@media (prefers-reduced-motion:no-preference){.medalla-nueva .cc-ins{animation:medallaBrilla 1.6s ease-in-out infinite}}
@keyframes medallaBrilla{50%{filter:drop-shadow(0 0 14px #facc15) brightness(1.15);transform:scale(1.05)}}`;
export function estilosMedallas() {
  if (typeof document === "undefined" || document.getElementById("cc-medallas-css")) return;
  const s = document.createElement("style"); s.id = "cc-medallas-css"; s.textContent = CSS_MEDALLAS; document.head.appendChild(s);
}
