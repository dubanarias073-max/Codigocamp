// 🏝️ Ciudad del Código: un GTA para programar. Hay una isla por cada curso de Aprende; empiezas en la Isla HTML
// y cuando haces suficientes trabajos se abre el puente a la siguiente. Los trabajos cambian (arreglo, urgente,
// entrega, doble problema), ganas dinero ($) para vehículos, pintura, mejoras, propiedades y kiosco, y diamantes.
// También puedes ir por el mal camino (hackear cajeros, carros, bancos…), pero la policía te busca.
import { iniciar, api, esc, aviso, actualizarStats } from "/js/app.js";
import { corredorSVG, POR_ID } from "/js/corredores.js";
import { eventoSVG } from "/js/eventos-locos.js";
import { sonar, vibrar, sonidoActivo } from "/js/sonidos.js";
import { SPRITE_CIUDAD, TIENDA_CON_ICONO, MUEBLE_CON_ICONO, ARTE_SALA, ARTE_ANCHO } from "/js/ciudad-sprites.js";

await iniciar("ciudad");
// Peticiones que aguantan una red mala: tiempo límite y reintento si la conexión se cae antes de responder.
async function pedir(url, cuerpo, { intentos = 2, espera = 12000 } = {}) {
  for (let k = 0; ; k++) {
    try {
      return await Promise.race([api(url, cuerpo), new Promise((_, no) => setTimeout(() => no(Object.assign(new Error("La conexión está lenta. Intenta otra vez."), { lento: true })), espera))]);
    } catch (e) {
      const deRed = !e.estado || e.estado >= 502;          // sin respuesta o servidor caído un momento
      if (!deRed || (e.lento && cuerpo !== undefined) || k >= intentos) throw e;
      await new Promise((r) => setTimeout(r, 700 * (k + 1)));
    }
  }
}
import("/js/pestanas-ligas.js").then((m) => m.pestanasLigas("ciudad")).catch(() => {});
const $ = (id) => document.getElementById(id);
const T = 56;                                   // tamaño de cada casilla (px)
const IW = 24, IH = 16, MAR = 2, GAP = 6, POR_FILA = 7;
const VEL = 220;                                // a pie, px por segundo
const hash = (a, b) => ((a * 73856093) ^ (b * 19349663)) >>> 0;
const hashTxt = (s) => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
let COLS = 0, FILAS = 0, ANCHO = 0, ALTO = 0;
let ORDEN = [], ORIGEN = {}, COLORES = {}, PUENTES = [], mapa = [], islaMapa = [], puenteEn = {};
let ZONAS = [], TUNELES = [], tunelEn = {}, BARCOS = [], TRENES = [];
let bocaPisada = "";   // la boca de teletransporte que estás pisando

function mezclar(hex, con, t) {
  const a = parseInt(hex.slice(1), 16), b = parseInt(con.slice(1), 16);
  const c = [16, 8, 0].map((s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t));
  return `#${c.map((x) => x.toString(16).padStart(2, "0")).join("")}`;
}

// ------------------------------------------------------------------------------------------ el mapa ----
// w agua · b playa · c calle · a andén · e edificio · p parque · r árbol · z plaza · u puente
// g césped · x pista de aterrizaje · o edificio grande · y torre · k muelle · q contenedor · n grúa · s gradería
// j cancha · t boca de túnel
// Cuatro islas grandes; cada curso es un barrio (un bloque). Los barrios de una misma isla se tocan y los separa
// una avenida; entre islas hay agua y puentes (varios, para que todo quede entrelazado).
const SLOTS = {
  web: [[0, 0], [0, 1], [0, 2], [0, 3], [1, 0], [1, 1], [1, 2], [1, 3]],
  lenguajes: [[0, 5], [0, 6], [0, 7], [0, 8], [0, 9], [1, 5], [1, 6], [1, 7], [1, 8], [1, 9], [2, 5], [2, 6], [2, 7], [2, 8], [2, 9]],
  datos: [[3, 0], [4, 0], [4, 1], [3, 1]],
  sistema: [[4, 3], [4, 4], [4, 5], [5, 3], [5, 4], [5, 5]],
};

// ---------------------------------------------------------------- lugares grandes (como en GTA 3) ----
// En los huecos junto a las islas hay lugares especiales: el aeropuerto, el puerto, el estadio y el parque
// central. Son parte de la isla de al lado (se abren con ella). Las bocas del túnel bajo el mar teletransportan entre ciudades.
const ZONAS_DEF = [
  { id: "parque", nombre: "Parque Central Null", grupo: "web", slot: [1, 3], ws: 1 },
  { id: "puerto", nombre: "Puerto Pila", grupo: "lenguajes", slot: [2, 8], ws: 2 },
  { id: "aeropuerto", nombre: "Aeropuerto Byte", grupo: "datos", slot: [5, 0], ws: 2 },
  { id: "estadio", nombre: "Estadio Recursión", grupo: "sistema", slot: [5, 5], ws: 1 },
];
// Cada lugar se pinta en una cuadrícula local; devuelve la boca del túnel (si tiene) y hacia dónde se sale.
function pintarZona(z, arriba, izq) {
  const h = IH, w = IW * z.ws, L = Array.from({ length: h }, () => Array(w).fill("g"));
  const set = (r, c, t) => { if (r >= 0 && c >= 0 && r < h && c < w) L[r][c] = t; };
  const rect = (r1, c1, r2, c2, t) => { for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) set(r, c, t); };
  const elipse = (cr, cc, ry, rx) => (r, c) => ((r - cr) / ry) ** 2 + ((c - cc) / rx) ** 2;
  let boca = null;
  if (z.id === "aeropuerto") {
    rect(0, 0, h - 1, w - 1, "g");
    rect(1, 13, 5, 15, "a"); rect(1, 33, 5, 35, "a"); rect(1, 17, 4, 31, "o"); rect(5, 16, 5, 32, "z");
    rect(1, 41, 4, 45, "e"); set(2, 39, "y");
    rect(8, 6, 8, 42, "x"); rect(8, 6, 11, 6, "x"); rect(8, 42, 11, 42, "x"); rect(10, 3, 12, 44, "x");
    rect(0, 12, 7, 12, "c"); rect(0, 36, 6, 36, "c"); rect(6, 12, 6, 36, "c"); rect(7, 2, 7, 12, "c");
    boca = { r: 7, c: 1, sr: 0, sc: 1 };
  } else if (z.id === "puerto") {
    rect(0, 0, h - 1, w - 1, "k");
    rect(1, 1, 5, 9, "o");
    for (const [c1, c2] of [[15, 20], [26, 31], [39, 44]]) { rect(2, c1, 6, c2, "q"); rect(10, c1, 12, c2, "q"); }
    for (const c of [8, 18, 32, 44]) set(13, c, "n");
    rect(0, 12, 13, 12, "c"); rect(0, 36, 13, 36, "c"); rect(8, 0, 8, w - 1, "c"); rect(9, 24, 12, 24, "c");
    for (let c = 0; c < w; c++) { set(14, c, "k"); set(15, c, c % 8 < 3 ? "k" : "w"); }
    boca = { r: 13, c: 24, sr: -1, sc: 0 };
  } else if (z.id === "estadio") {
    rect(0, 0, h - 1, w - 1, "z");
    const d = elipse(8, 12, 6.6, 9.6);
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const v = d(r, c); if (v < .5) set(r, c, "j"); else if (v < 1) set(r, c, "s"); }
    for (let c = 0; c <= 12; c++) if (L[8][c] === "s") set(8, c, "z");
    for (let r = 0; r <= 8; r++) if (L[r][12] === "s") set(r, 12, "z");
    rect(0, 12, 0, 12, "c"); rect(8, 0, 8, 1, "c"); rect(9, 2, 13, 2, "c");
    boca = { r: 14, c: 2, sr: -1, sc: 0 };
  } else if (z.id === "parque") {
    rect(0, 0, h - 1, w - 1, "p");
    const lago = elipse(8, 14, 3.4, 5.2);
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
      if (lago(r, c) < 1) set(r, c, "w");
      else if (hash(r * 3 + 11, c * 7 + 5) % 5 === 0) set(r, c, "r");
    }
    rect(3, 6, 3, 21, "z"); rect(13, 6, 13, 21, "z"); rect(3, 6, 13, 6, "z"); rect(3, 21, 13, 21, "z");
    rect(8, 0, 8, 6, "z"); rect(0, 12, 3, 12, "z"); set(8, 3, "y");
    boca = { r: 14, c: 6, sr: -1, sc: 0 };
  }
  // costa en los bordes que dan al mar (no donde hay un barrio pegado)
  const mar = { N: !arriba.length, O: !izq };
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    const borde = r === h - 1 || c === w - 1 || (mar.N && r === 0) || (mar.O && c === 0);
    if (borde && !["c", "x", "t", "w", "k"].includes(L[r][c])) L[r][c] = "b";
  }
  arriba.forEach((k) => { for (let r = 0; r < 2; r++) if (!["o", "q", "n", "s"].includes(L[r][12 + IW * k])) L[r][12 + IW * k] = L[r][12 + IW * k] === "z" ? "z" : "c"; });
  if (izq) for (let c = 0; c < 2; c++) if (!["o", "q", "n", "s", "w"].includes(L[8][c])) L[8][c] = L[8][c] === "z" ? "z" : "c";
  if (boca) L[boca.r][boca.c] = "t";
  return { L, boca };
}
// ruido suave (para que la costa tenga formas naturales y no de cuadrícula)
function ruido(f, c, esc = 6) {
  const fx = f / esc, cx = c / esc, f0 = Math.floor(fx), c0 = Math.floor(cx), tf = fx - f0, tc = cx - c0;
  const v = (a, b2) => (hash(a + 91, b2 + 37) % 1000) / 1000;
  const s = (t) => t * t * (3 - 2 * t);
  const a = v(f0, c0) + (v(f0, c0 + 1) - v(f0, c0)) * s(tc), b2 = v(f0 + 1, c0) + (v(f0 + 1, c0 + 1) - v(f0 + 1, c0)) * s(tc);
  return a + (b2 - a) * s(tf);
}
// Las islas no son cuadrados: la orilla se come en bahías y puntas (ruido de escala media).
// Las celdas comidas quedan en ERO para que la arena de costaNatural() no las vuelva a cubrir.
let ERO = new Set();
function erosionarOrillas() {
  ERO = new Set();
  const dist = Array.from({ length: FILAS }, () => Array(COLS).fill(99)), vec4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let f = 0; f < FILAS; f++) for (let c = 0; c < COLS; c++) if (mapa[f][c] === "w" && !islaMapa[f][c]) dist[f][c] = 0;
  for (let k = 1; k <= 5; k++) for (let f = 0; f < FILAS; f++) for (let c = 0; c < COLS; c++) {
    if (dist[f][c] !== 99 || !islaMapa[f][c]) continue;
    if (vec4.some(([a, b2]) => dist[f + a]?.[c + b2] === k - 1)) dist[f][c] = k;
  }
  for (let f = 0; f < FILAS; f++) for (let c = 0; c < COLS; c++) {
    const d = dist[f][c];
    if (d > 5 || !["b", "e"].includes(mapa[f][c])) continue;   // las calles, puentes, túneles y lugares quedan igual
    const n = ruido(f, c, 6) * .6 + ruido(f + 17, c + 5, 3) * .4;
    const umbral = [0, .45, .5, .58, .66, .75][d];
    if (n > umbral) { mapa[f][c] = "w"; islaMapa[f][c] = null; ERO.add(f * COLS + c); }
  }
}
function costaNatural() {
  const cerca = (f, c, r, fn) => { for (let a = -r; a <= r; a++) for (let b2 = -r; b2 <= r; b2++) if (fn(mapa[f + a]?.[c + b2], f + a, c + b2)) return true; return false; };
  for (let paso = 1; paso <= 5; paso++) {
    const nuevos = [];
    for (let f = 2; f < FILAS - 2; f++) for (let c = 2; c < COLS - 2; c++) {
      if (mapa[f][c] !== "w" || islaMapa[f][c] || ERO.has(f * COLS + c)) continue;
      if (cerca(f, c, 2, (t) => t === "u" || t === "t")) continue;   // los puentes y túneles quedan libres
      if (cerca(f, c, 4, (_t, a, b2) => a < 2 || b2 < 2 || a >= FILAS - 2 || b2 >= COLS - 2)) continue;
      const vec = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b2]) => [f + a, c + b2]).find(([a, b2]) => mapa[a]?.[b2] !== "w" && islaMapa[a]?.[b2]);
      if (!vec) continue;
      const n = ruido(f, c, 7) * .7 + ruido(f + 40, c + 40, 3) * .3;
      if (n > [0, .3, .42, .52, .62, .72][paso]) nuevos.push([f, c, islaMapa[vec[0]][vec[1]]]);
    }
    nuevos.forEach(([f, c, isla]) => { mapa[f][c] = paso === 1 && ruido(c, f, 4) > .7 ? "p" : "b"; islaMapa[f][c] = isla; });
  }
}
let SLOT = {}, GRUPO_DE = {};
function construirMundo() {
  PAL = esDeNoche() ? PALETAS.oscuro : PALETAS.claro;
  document.body.classList.toggle("ci-tactil", TOQUE);   // muestra el joystick aunque el navegador no diga «táctil»
  ORDEN = datos.islas.map((i) => i.id);
  SLOT = {}; GRUPO_DE = {};
  const ocupado = {};
  const usados = { web: 0, lenguajes: 0, datos: 0, sistema: 0 };
  datos.islas.forEach((i) => {
    const s = SLOTS[i.isla]?.[usados[i.isla]++];
    if (!s) return;
    SLOT[i.id] = s; GRUPO_DE[i.id] = i.isla; ocupado[`${s[0]},${s[1]}`] = i.id;
  });
  ORDEN = ORDEN.filter((id) => SLOT[id]);
  // qué lugares grandes caben (el hueco libre y un barrio de su isla pegado arriba o a la izquierda)
  ZONAS = [];
  ZONAS_DEF.forEach((z) => {
    const [r, c] = z.slot, slots = Array.from({ length: z.ws }, (_, k) => [r, c + k]);
    if (slots.some(([a, b2]) => ocupado[`${a},${b2}`])) return;
    const arriba = slots.map(([a, b2], k) => [k, ocupado[`${a - 1},${b2}`]]).filter(([, o]) => o && GRUPO_DE[o] === z.grupo);
    const izq = ocupado[`${r},${c - 1}`] && GRUPO_DE[ocupado[`${r},${c - 1}`]] === z.grupo ? ocupado[`${r},${c - 1}`] : null;
    const ancla = arriba[0]?.[1] || izq;
    if (!ancla) return;
    ZONAS.push({ ...z, ancla, arriba: arriba.map(([k]) => k), izq: !!izq });
  });
  const todos = [...Object.values(SLOT), ...ZONAS.flatMap((z) => Array.from({ length: z.ws }, (_, k) => [z.slot[0], z.slot[1] + k]))];
  const filasS = Math.max(...todos.map((s) => s[0])) + 1, colsS = Math.max(...todos.map((s) => s[1])) + 1;
  COLS = MAR * 2 + colsS * IW; FILAS = MAR * 2 + filasS * IH;
  ANCHO = COLS * T; ALTO = FILAS * T;
  ORDEN.forEach((id) => {
    const [f, c] = SLOT[id];
    ORIGEN[id] = [MAR + c * IW, MAR + f * IH];
    const base = infoIsla(id).color || "#4ade80";
    COLORES[id] = [base, mezclar(base, "#0f172a", .45), mezclar(base, "#ffffff", .55)];
  });
  const vecino = (id, df, dc) => { const [f, c] = SLOT[id], o = ocupado[`${f + df},${c + dc}`]; return o && GRUPO_DE[o] === GRUPO_DE[id]; };
  mapa = Array.from({ length: FILAS }, () => Array(COLS).fill("w"));
  islaMapa = Array.from({ length: FILAS }, () => Array(COLS).fill(null));
  ORDEN.forEach((isla, idx) => {
    const [ox, oy] = ORIGEN[isla];
    const N = vecino(isla, -1, 0), S = vecino(isla, 1, 0), O = vecino(isla, 0, -1), E = vecino(isla, 0, 1);
    const loc = Array.from({ length: IH }, () => Array(IW).fill("e"));
    for (let r = 0; r < IH; r++) for (let c = 0; c < IW; c++) {
      const aN = r === 0 && !N, aS = r === IH - 1 && !S, aO = c === 0 && !O, aE = c === IW - 1 && !E;
      const costa = aN || aS || aO || aE;
      const avenida = (r === 0 && N) || (r === IH - 1 && S) || (c === 0 && O) || (c === IW - 1 && E);
      const esquina = ((r === 0 && !N) || (r === IH - 1 && !S)) && ((c <= 1 && !O) || (c >= IW - 2 && !E)) ||
        ((c === 0 && !O) || (c === IW - 1 && !E)) && ((r <= 1 && !N) || (r >= IH - 2 && !S));
      const calle = r === 8 || c === 12 || avenida || (!costa && ([3, 12].includes(r) || [5, 19].includes(c)));
      loc[r][c] = esquina ? "w" : calle ? "c" : costa ? "b" : "e";
    }
    for (let r = 0; r < IH; r++) for (let c = 0; c < IW; c++) {   // costa irregular
      if (loc[r][c] !== "b") continue;
      const lado = r === 0 || r === IH - 1 ? [c - 1, c + 1].every((k) => loc[r][k] !== "c") : [r - 1, r + 1].every((k) => loc[k]?.[c] !== "c");
      if (hash(r * 7 + oy, c * 13 + ox) % 9 < 2 && lado) loc[r][c] = "w";
    }
    for (let r = 0; r < IH; r++) for (let c = 0; c < IW; c++) {
      if (loc[r][c] !== "e") continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b2]) => loc[r + a]?.[c + b2] === "c")) loc[r][c] = "a";
      if (r >= 6 && r <= 10 && c >= 10 && c <= 14) loc[r][c] = "z";
    }
    const parques = [[1, 14, 2, 17], [13, 1, 14, 3], [1, 1, 2, 3], [13, 20, 14, 22], [1, 7, 2, 10], [13, 14, 14, 17]];
    [parques[idx % 6], parques[(idx + 3) % 6]].forEach(([f1, c1, f2, c2]) => {
      for (let r = f1; r <= f2; r++) for (let c = c1; c <= c2; c++) if (loc[r][c] === "e") loc[r][c] = hash(r + oy, c + ox) % 3 === 0 ? "r" : "p";
    });
    for (let r = 0; r < IH; r++) for (let c = 0; c < IW; c++) { mapa[oy + r][ox + c] = loc[r][c]; if (loc[r][c] !== "w") islaMapa[oy + r][ox + c] = isla; }
  });
  // los lugares grandes
  const bocas = {};
  const zonaSlot = new Set(ZONAS.flatMap((z) => Array.from({ length: z.ws }, (_, k) => `${z.slot[0]},${z.slot[1] + k}`)));
  ZONAS.forEach((z) => {
    const oy = MAR + z.slot[0] * IH, ox = MAR + z.slot[1] * IW;
    const { L, boca } = pintarZona(z, z.arriba, z.izq);
    Object.assign(z, { ox, oy, w: IW * z.ws, h: IH });
    L.forEach((fila, r) => fila.forEach((t, c) => { mapa[oy + r][ox + c] = t; islaMapa[oy + r][ox + c] = t === "w" && (r === IH - 1 || c === z.w - 1) ? null : z.ancla; }));
    if (boca) bocas[z.id] = { f: oy + boca.r, c: ox + boca.c, sf: oy + boca.r + boca.sr, sc: ox + boca.c + boca.sc, isla: z.ancla, zona: z, nombre: z.nombre };
  });
  // puentes: entre barrios de islas distintas separados por un solo bloque de agua
  PUENTES = [];
  for (const a of ORDEN) for (const [df, dc] of [[0, 2], [2, 0]]) {
    const [f, c] = SLOT[a], b2 = ocupado[`${f + df},${c + dc}`];
    if (!b2 || GRUPO_DE[b2] === GRUPO_DE[a] || ocupado[`${f + df / 2},${c + dc / 2}`] || zonaSlot.has(`${f + df / 2},${c + dc / 2}`)) continue;
    const [ox, oy] = ORIGEN[a], tiles = [];
    if (dc) for (let k = ox + IW; k < ox + IW * 2; k++) tiles.push([oy + 8, k]);
    else for (let k = oy + IH; k < oy + IH * 2; k++) tiles.push([k, ox + 12]);
    PUENTES.push({ id: `${a}-${b2}`, a, b: b2, abre: GRUPO_DE[abierta(a) ? b2 : a], tiles, h: !!dc });
  }
  puenteEn = {};
  PUENTES.forEach((p) => p.tiles.forEach(([f, c]) => { mapa[f][c] = "u"; puenteEn[`${f},${c}`] = p; }));
  erosionarOrillas();   // después de zonas, túneles y puentes: ellos mandan sobre la orilla
  costaNatural();
  construirRedTunel(Object.values(bocas));
  // tren elevado: sobre la avenida principal de las filas con más barrios seguidos de una misma isla
  TRENES = [];
  const filas = {};
  ORDEN.forEach((id) => { const [r, c] = SLOT[id], k = `${GRUPO_DE[id]}-${r}`; (filas[k] ||= []).push(c); });
  Object.entries(filas).map(([k, cs]) => [k, cs.sort((a, b2) => a - b2)]).filter(([, cs]) => cs.length >= 3 && cs[cs.length - 1] - cs[0] === cs.length - 1)
    .sort((a, b2) => b2[1].length - a[1].length).slice(0, 2).forEach(([k, cs]) => {
      const r = +k.split("-").pop(), f = MAR + r * IH + 8, c1 = MAR + cs[0] * IW + 1, c2 = MAR + cs[cs.length - 1] * IW + IW - 2;
      TRENES.push({ f, c1, c2, k: Math.random(), dir: 1, espera: 0 });
    });
  // los barcos navegan de ida y vuelta por canales de agua libre (sin pasar por debajo de puentes)
  BARCOS = [];
  const libre = (f, c1, c2) => { for (let c = c1; c <= c2; c++) for (const d of [-1, 0, 1]) if (mapa[f + d]?.[c] !== "w") return false; return true; };
  for (let f = 4; f < FILAS - 4 && BARCOS.length < 4; f += 3) {
    let c = 2;
    while (c < COLS - 30 && BARCOS.length < 4) {
      let fin = c; while (fin < COLS - 3 && libre(f, c, fin + 1)) fin++;
      if (fin - c >= 30 && !BARCOS.some((x) => Math.abs(x.f - f) < 10 && Math.abs(x.c1 - c) < 40)) { BARCOS.push({ f, c1: c + 2, c2: fin - 2, k: Math.random(), dir: 1, tipo: BARCOS.length % 2 ? "carga" : "ferry" }); c = fin + 10; }
      else c = fin + 2;
    }
  }
}
const tunelAbierto = (b) => abierta(b.isla);
const puenteAbierto = (p) => abierta(p.a) && abierta(p.b);
const grupo = (id) => datos.grupos.find((g) => g.id === id) || { nombre: id };
const islaDe = (x, y) => islaMapa[Math.floor(y / T)]?.[Math.floor(x / T)] || null;
const abierta = (isla) => !!datos?.islas_abiertas.includes(isla);
const infoIsla = (id) => datos.islas.find((i) => i.id === id) || { nombre: id, curso: id };
// Cuánto sube el techo de un edificio hacia la casilla de arriba (0 si no hay techo que sobresalga).
const alturaTecho = (f, c) => (mapa[f]?.[c] === "e" ? alturaEdif(f, c) : 0);
// ¿El punto (px, py) cae dentro del techo de un edificio que está justo debajo de su casilla?
const tapadoPorTecho = (px, py) => {
  const f = Math.floor(py / T) + 1, c = Math.floor(px / T), H = alturaTecho(f, c);
  return H > 0 && py >= f * T - H;
};
function solido(f, c) {
  if (f < 0 || c < 0 || f >= FILAS || c >= COLS) return true;
  const t = mapa[f][c];
  if (t === "w" || t === "e" || t === "r" || t === "o" || t === "y" || t === "q" || t === "n" || t === "s") return true;
  if (t === "u") return !puenteAbierto(puenteEn[`${f},${c}`]);
  if (t === "t") return !tunelEn[`${f},${c}`] || !tunelAbierto(tunelEn[`${f},${c}`]);
  return !abierta(islaMapa[f][c]);
}
const centro = (f, c) => ({ x: c * T + T / 2, y: f * T + T / 2 });
const abs = (isla, r, c) => [ORIGEN[isla][1] + r, ORIGEN[isla][0] + c];

// De día o de noche según la hora real de tu computador o celular (no el tema claro u oscuro de la app).
// De noche el mapa se pinta oscuro con las ventanas prendidas (agua profunda, calles oscuras, faroles).
const esDeNoche = () => { const h = new Date().getHours(); return h < 6 || h >= 18; };
// Clima de la ciudad: cambia cada 15 minutos reales y es el mismo para todos (sale de la hora, no de tu cuenta).
const CLIMA_CADA = 15 * 60000;
const PESOS_CLIMA = {
  dia: [["soleado", 5], ["nublado", 3], ["lluvia", 2], ["niebla", 1], ["tormenta", 1]],
  noche: [["despejado", 4], ["nublado", 3], ["lluvia", 2], ["niebla", 2], ["tormenta", 1]],
};
function climaAhora(ahora = Date.now()) {
  const tabla = PESOS_CLIMA[esDeNoche() ? "noche" : "dia"], bloque = Math.floor(ahora / CLIMA_CADA);
  const total = tabla.reduce((s, [, p]) => s + p, 0);
  let n = hashTxt(`clima-${bloque}`) % total;
  for (const [nombre, peso] of tabla) { if (n < peso) return nombre; n -= peso; }
  return tabla[0][0];
}
const PALETAS = {
  claro: { agua: ["#0ea5e9", "#0b9bd8"], ola: "rgba(255,255,255,.35)", calle: ["#33373f", "#30343b"], raya: "#fde68a", cebra: "#e5e7eb", playa: ["#fde68a", "#fcd975"], anden: ["#d9d0bf", "#cdc3af"],
    parque: ["#4ade80", "#43c875"], arbol: ["#166534", "#22c55e"], plaza: ["#e9d5b0", "#dfc79c"], puente: "#64748b", baranda: "#e2e8f0", cesped: ["#86efac", "#7ee2a1"], muelle: ["#9ca3af", "#8f96a3"],
    sombra: "rgba(0,0,0,.22)", luz: false },
  oscuro: { agua: ["#0b3b5c", "#093452"], ola: "rgba(148,197,255,.18)", calle: ["#1d2027", "#1b1e24"], raya: "#c9a94e", cebra: "#9ca3af", playa: ["#8a7442", "#806b3d"], anden: ["#4b5260", "#434957"],
    parque: ["#166534", "#14532d"], arbol: ["#0b2e1a", "#15803d"], plaza: ["#5b4f3a", "#544834"], puente: "#334155", baranda: "#94a3b8", cesped: ["#1f5f3a", "#1c5534"], muelle: ["#4b5563", "#454c59"],
    sombra: "rgba(0,0,0,.35)", luz: true },
};
let PAL = PALETAS.claro;
// edificio en perspectiva: el techo sube H píxeles y su cara del sur baja hasta la calle (con ventanas)
const ALTO_MAX = 52;   // lo más alto que puede subir un techo (margen superior de cada trozo del mapa)
// Cada bloque de edificios tiene su altura fija. El techo sube esa altura por encima de su casilla, así que esa
// parte también bloquea el paso (ver tapadoPorTecho): nadie puede meterse por debajo del techo.
const bloqueEdif = (f, c) => hash(Math.floor(f / 2) + 3, Math.floor(c / 2) + 7);
const alturaEdif = (f, c) => 22 + (bloqueEdif(f, c) % 4) * 9;
function dibujarEdificio(g, f, c, x, y0) {
  const P = PAL, bloque = bloqueEdif(f, c), [cl, os] = COLORES[islaMapa[f][c]];
  const H = alturaEdif(f, c), y = y0 - H;   // el techo queda H px arriba de la calle
  const techos = [cl, mezclar(cl, "#ffffff", .3), mezclar(cl, "#0f172a", .3), mezclar(cl, "#0f172a", .5), mezclar(cl, "#ffffff", .5)];   // mismo color de la isla, en distintas claridades
  let techo = techos[bloque % techos.length];
  if (P.luz) techo = mezclar(techo, "#020617", .55);
  const mismo = (a, b2) => mapa[f + a]?.[c + b2] === "e" && hash(Math.floor((f + a) / 2) + 3, Math.floor((c + b2) / 2) + 7) === bloque;
  const otro = (a, b2) => !mismo(a, b2);
  if (otro(1, 0)) {   // cara frontal: de la base del techo hasta la calle, con ventanas
    g.fillStyle = mezclar(techo, "#0f172a", .35); g.fillRect(x, y + T, T, H);
    g.fillStyle = "rgba(2,6,23,.32)"; g.fillRect(x, y + T, T, 5);   // sombra del alero bajo el techo
    for (let r = 0; r * 14 + 6 < H; r++) for (let k = 0; k < 3; k++) {
      g.fillStyle = P.luz && hash(f + k, c + r) % 2 ? "#fde68a" : "#334155";
      g.fillRect(x + 6 + k * 16, y + T + 5 + r * 14, 8, 7);
      g.fillStyle = "rgba(255,255,255,.28)"; g.fillRect(x + 7 + k * 16, y + T + 6 + r * 14, 3, 2);
    }
  }
  // muro del lado este: si ahí hay calle u otro bloque, el techo queda un poco más angosto y el muro se ve a la derecha (caja en 3/4)
  const D = otro(0, 1) ? 9 : 0, RW = T - D;
  if (D) {
    g.fillStyle = mezclar(techo, "#0f172a", .5); g.fillRect(x + RW, y, D, T + H);
    g.fillStyle = "rgba(0,0,0,.18)"; for (let r = 0; r * 14 + 6 < H + T / 2; r++) g.fillRect(x + RW + 2, y + 6 + r * 14, D - 4, 6);
  }
  g.fillStyle = techo; g.fillRect(x, y, RW, T);
  // azotea: el centro del techo es un poco más claro y el borde de cada bloque queda como pretil oscuro
  const px0 = x + (otro(0, -1) ? 7 : 0), px1 = x + RW - (otro(0, 1) ? 7 : 0), py0 = y + (otro(-1, 0) ? 7 : 0), py1 = y + T - (otro(1, 0) ? 7 : 0);
  g.fillStyle = mezclar(techo, "#ffffff", P.luz ? .07 : .13); g.fillRect(px0, py0, px1 - px0, py1 - py0);
  g.fillStyle = P.luz ? "rgba(255,255,255,.08)" : "rgba(255,255,255,.22)"; if (otro(-1, 0)) g.fillRect(x, y, T, 4); if (otro(0, -1)) g.fillRect(x, y, 4, T);
  g.fillStyle = "rgba(0,0,0,.28)"; if (otro(0, 1)) g.fillRect(x + RW - 5, y, 5, T);
  const h = hash(f, c) % 9;   // cosas en el techo
  if (h === 0) { g.fillStyle = P.luz ? "#475569" : "#cbd5e1"; g.fillRect(x + 12, y + 12, 16, 12); g.fillStyle = "#94a3b8"; g.fillRect(x + 14, y + 14, 12, 3); }
  else if (h === 1) { g.fillStyle = "rgba(15,23,42,.35)"; g.beginPath(); g.arc(x + 30, y + 28, 9, 0, 7); g.fill(); }
  else if (h === 2) { g.fillStyle = os; g.fillRect(x + 8, y + 30, 22, 14); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(x + 10, y + 32, 18, 3); }
  else if (h === 3 && bloque % 7 === 0) { g.strokeStyle = "#facc15"; g.lineWidth = 3; g.beginPath(); g.arc(x + T / 2, y + T / 2, 16, 0, 7); g.stroke(); g.fillStyle = "#facc15"; g.font = "900 16px system-ui"; g.textAlign = "center"; g.fillText("H", x + T / 2, y + T / 2 + 6); }
  if (P.luz && hash(c + 3, f) % 4 === 0) { g.fillStyle = "rgba(253,224,71,.7)"; for (let k = 0; k < 3; k++) if (hash(f * 3 + k, c) % 2) g.fillRect(x + 8 + k * 14, y + 8 + (k % 2) * 22, 7, 5); }
  // tinta negra: contorno del techo, de la cara frontal y del borde con otros bloques
  g.strokeStyle = "#0b1020"; g.lineWidth = 3; g.beginPath();
  if (otro(-1, 0)) { g.moveTo(x, y + 1.5); g.lineTo(x + T, y + 1.5); }
  if (otro(0, -1)) { g.moveTo(x + 1.5, y); g.lineTo(x + 1.5, y + T); }
  if (otro(0, 1)) { g.moveTo(x + RW - 1.5, y); g.lineTo(x + RW - 1.5, y + T); g.moveTo(x + T - 1.5, y); g.lineTo(x + T - 1.5, y + T + H); }
  if (otro(1, 0)) { g.moveTo(x, y + T + .5); g.lineTo(x + T, y + T + .5); g.moveTo(x, y + T + H - 1.5); g.lineTo(x + T, y + T + H - 1.5); g.moveTo(x + 1.5, y + T); g.lineTo(x + 1.5, y + T + H); g.moveTo(x + T - 1.5, y + T); g.lineTo(x + T - 1.5, y + T + H); }
  g.stroke();
}
function dibujarCasilla(g, f, c, x, y) {
  const t = mapa[f][c], isla = islaMapa[f][c], P = PAL;
  const dos = (par) => (f + c) % 2 ? par[0] : par[1];
  if (t === "w") {
    g.fillStyle = (hash(f, c) % 5) ? P.agua[0] : P.agua[1]; g.fillRect(x, y, T, T);
    if (hash(c, f) % 7 === 0) { g.strokeStyle = P.ola; g.lineWidth = 2; g.beginPath(); g.arc(x + 22, y + 30, 8, Math.PI, 0); g.arc(x + 38, y + 30, 8, Math.PI, 0); g.stroke(); }
    // espuma donde el agua toca la tierra
    g.fillStyle = P.luz ? "rgba(255,255,255,.12)" : "rgba(255,255,255,.4)";
    if (mapa[f - 1]?.[c] && mapa[f - 1][c] !== "w") g.fillRect(x, y, T, 4);
    if (mapa[f + 1]?.[c] && mapa[f + 1][c] !== "w") g.fillRect(x, y + T - 4, T, 4);
    if (mapa[f]?.[c - 1] && mapa[f][c - 1] !== "w") g.fillRect(x, y, 4, T);
    if (mapa[f]?.[c + 1] && mapa[f][c + 1] !== "w") g.fillRect(x + T - 4, y, 4, T);
    return;
  }
  if (t === "c" || t === "u") {
    const p = t === "u" ? puenteEn[`${f},${c}`] : null;
    if (p) { g.fillStyle = P.agua[0]; g.fillRect(x, y, T, T); g.fillStyle = P.puente; g.fillRect(x + (p.h ? 0 : 2), y + (p.h ? 2 : 0), p.h ? T : T - 4, p.h ? T - 4 : T); }
    g.fillStyle = (hash(f, c) % 3) ? P.calle[0] : P.calle[1]; g.fillRect(x + (p && !p.h ? 6 : 0), y + (p && p.h ? 6 : 0), p && !p.h ? T - 12 : T, p && p.h ? T - 12 : T);
    const via = (a, b2) => ["c", "u", "t"].includes(mapa[f + a]?.[c + b2]);
    const izq = via(0, -1), der = via(0, 1), arr = via(-1, 0), aba = via(1, 0);
    const h = p ? p.h : izq && der && !(arr && aba), v = p ? !p.h : arr && aba && !(izq && der);
    g.strokeStyle = P.raya; g.lineWidth = 3; g.setLineDash([14, 12]); g.beginPath();
    if (h) { g.moveTo(x, y + T / 2); g.lineTo(x + T, y + T / 2); }
    if (v) { g.moveTo(x + T / 2, y); g.lineTo(x + T / 2, y + T); }
    g.stroke(); g.setLineDash([]);
    if (izq && der && arr && aba && !p && hash(f, c) % 2 === 0) { g.fillStyle = P.cebra; for (let k = 0; k < 5; k++) { g.fillRect(x + 6 + k * 10, y + 2, 6, 8); g.fillRect(x + 6 + k * 10, y + T - 10, 6, 8); } }
    // bordillo en tinta: la calle termina en línea negra donde empieza la acera, el parque o la playa
    const sinBordillo = ["c", "u", "t", "x", "e", "o", "y", "w"];
    const bordillo = (ff, cc) => { const v = mapa[ff]?.[cc]; return !!v && !sinBordillo.includes(v); };
    if (!p) { g.fillStyle = "rgba(11,16,32,.9)"; if (bordillo(f - 1, c)) g.fillRect(x, y, T, 3); if (bordillo(f + 1, c)) g.fillRect(x, y + T - 3, T, 3); if (bordillo(f, c - 1)) g.fillRect(x, y, 3, T); if (bordillo(f, c + 1)) g.fillRect(x + T - 3, y, 3, T); }
    if (p) { g.fillStyle = P.baranda; if (p.h) { g.fillRect(x, y + 3, T, 4); g.fillRect(x, y + T - 7, T, 4); } else { g.fillRect(x + 3, y, 4, T); g.fillRect(x + T - 7, y, 4, T); } if (P.luz && hash(f, c) % 3 === 0) { g.fillStyle = "rgba(253,224,71,.55)"; g.beginPath(); g.arc(x + T / 2, y + T / 2, 5, 0, 7); g.fill(); } }
  } else if (t === "b") { g.fillStyle = dos(P.playa); g.fillRect(x, y, T, T); if (hash(f, c) % 6 === 0) { g.fillStyle = "#f59e0b55"; g.beginPath(); g.arc(x + 18, y + 20, 3, 0, 7); g.fill(); } if (hash(c, f) % 23 === 0) { g.fillStyle = "#ef4444"; g.beginPath(); g.arc(x + 34, y + 30, 9, Math.PI, 0); g.fill(); g.fillStyle = "#fff"; g.fillRect(x + 33, y + 30, 2, 12); } }
  else if (t === "a") {
    g.fillStyle = P.anden[0]; g.fillRect(x, y, T, T); g.strokeStyle = P.anden[1]; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x + T / 2, y); g.lineTo(x + T / 2, y + T); g.moveTo(x, y + T / 2); g.lineTo(x + T, y + T / 2); g.stroke();
    if (hash(f, c) % 11 === 0) { g.fillStyle = P.arbol[0]; g.beginPath(); g.arc(x + 14, y + 14, 9, 0, 7); g.fill(); }
    if (hash(c, f) % 17 === 0) { g.fillStyle = "#475569"; g.fillRect(x + 36, y + 8, 6, 6); }
    if (P.luz && hash(f + 5, c) % 7 === 0) { const gr = g.createRadialGradient(x + 40, y + 40, 2, x + 40, y + 40, 30); gr.addColorStop(0, "rgba(253,224,71,.55)"); gr.addColorStop(1, "rgba(253,224,71,0)"); g.fillStyle = gr; g.fillRect(x, y, T, T); g.fillStyle = "#fef08a"; g.beginPath(); g.arc(x + 40, y + 40, 3, 0, 7); g.fill(); }
  }
  else if (t === "p" || t === "r") { g.fillStyle = dos(P.parque); g.fillRect(x, y, T, T); if (t === "r") { g.fillStyle = P.arbol[0]; g.beginPath(); g.arc(x + T / 2, y + T / 2, 20, 0, 7); g.fill(); g.fillStyle = P.arbol[1]; g.beginPath(); g.arc(x + T / 2 - 5, y + T / 2 - 5, 12, 0, 7); g.fill(); g.strokeStyle = "#0b1020"; g.lineWidth = 2.5; g.beginPath(); g.arc(x + T / 2, y + T / 2, 20, 0, 7); g.stroke(); } }
  else if (t === "z") { g.fillStyle = dos(P.plaza); g.fillRect(x, y, T, T); }
  else if (t === "g") { g.fillStyle = dos(P.cesped); g.fillRect(x, y, T, T); if (hash(f, c) % 9 === 0) { g.fillStyle = "rgba(0,0,0,.08)"; g.fillRect(x + 10, y + 20, 30, 3); } }
  else if (t === "x") {   // pista de aterrizaje
    g.fillStyle = P.luz ? "#16181d" : "#2a2d33"; g.fillRect(x, y, T, T);
    const fila = mapa[f - 1]?.[c] === "x" && mapa[f + 1]?.[c] === "x";
    if (fila && c % 2 === 0) { g.fillStyle = "#f8fafc"; g.fillRect(x + 6, y + T / 2 - 3, T - 12, 6); }
    if (mapa[f - 1]?.[c] !== "x" || mapa[f + 1]?.[c] !== "x") { g.fillStyle = "#e2e8f0"; g.fillRect(x, mapa[f - 1]?.[c] !== "x" ? y + 2 : y + T - 5, T, 3); }
    if (c % 3 === 0 && (mapa[f - 1]?.[c] !== "x" || mapa[f + 1]?.[c] !== "x")) { g.fillStyle = P.luz ? "#fde047" : "#facc15"; g.beginPath(); g.arc(x + T / 2, mapa[f - 1]?.[c] !== "x" ? y + 8 : y + T - 8, P.luz ? 4 : 3, 0, 7); g.fill(); }
  }
  else if (t === "k") { g.fillStyle = dos(P.muelle); g.fillRect(x, y, T, T); g.strokeStyle = "rgba(0,0,0,.15)"; g.strokeRect(x + .5, y + .5, T - 1, T - 1); if (hash(f, c) % 13 === 0) { g.fillStyle = "#facc15"; g.fillRect(x, y + T - 8, T, 4); } }
  else if (t === "q") {   // contenedores apilados
    g.fillStyle = dos(P.muelle); g.fillRect(x, y, T, T);
    const col = ["#dc2626", "#2563eb", "#16a34a", "#f97316", "#0891b2", "#9333ea"][hash(Math.floor(f / 2), Math.floor(c / 3)) % 6];
    g.fillStyle = col; g.fillRect(x + 2, y + 3, T - 4, T - 6); g.strokeStyle = "rgba(0,0,0,.3)"; g.lineWidth = 1;
    for (let k = 1; k < 5; k++) { g.beginPath(); g.moveTo(x + 2 + k * 10, y + 3); g.lineTo(x + 2 + k * 10, y + T - 3); g.stroke(); }
  }
  else if (t === "n") {   // grúa del puerto
    g.fillStyle = dos(P.muelle); g.fillRect(x, y, T, T);
    g.fillStyle = "#f59e0b"; g.fillRect(x + 8, y + 8, 40, 40); g.fillStyle = "#b45309"; g.fillRect(x + 16, y + 16, 24, 24);
    g.strokeStyle = "#f59e0b"; g.lineWidth = 6; g.beginPath(); g.moveTo(x + T / 2, y + T / 2); g.lineTo(x + T / 2, y + T - 1); g.stroke();
  }
  else if (t === "s") {   // gradería del estadio
    const col = ["#dc2626", "#f8fafc", "#2563eb"][hash(f, c) % 3];
    g.fillStyle = P.luz ? "#1e293b" : "#94a3b8"; g.fillRect(x, y, T, T);
    for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? col : (P.luz ? "#334155" : "#cbd5e1"); g.fillRect(x, y + k * 14, T, 12); }
    if (P.luz && hash(c, f) % 9 === 0) { g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.arc(x + T / 2, y + T / 2, 6, 0, 7); g.fill(); }
  }
  else if (t === "j") {   // cancha
    g.fillStyle = (Math.floor(c / 2) % 2) ? (P.luz ? "#15803d" : "#22c55e") : (P.luz ? "#166534" : "#16a34a"); g.fillRect(x, y, T, T);
    g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 2;
    if (mapa[f - 1]?.[c] !== "j") { g.beginPath(); g.moveTo(x, y + 4); g.lineTo(x + T, y + 4); g.stroke(); }
    if (mapa[f + 1]?.[c] !== "j") { g.beginPath(); g.moveTo(x, y + T - 4); g.lineTo(x + T, y + T - 4); g.stroke(); }
    const zz = ZONAS.find((z) => z.id === "estadio");
    if (zz && c === zz.ox + 12) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + T); g.stroke(); if (f === zz.oy + 8) { g.beginPath(); g.arc(x, y, 30, 0, 7); g.stroke(); } }
  }
  else if (t === "t") {   // boca del túnel
    g.fillStyle = P.calle[0]; g.fillRect(x, y, T, T);
    g.fillStyle = "#0b0f19"; g.beginPath(); g.ellipse(x + T / 2, y + T / 2, T / 2 - 2, T / 2 - 6, 0, 0, 7); g.fill();
    g.strokeStyle = "#94a3b8"; g.lineWidth = 5; g.beginPath(); g.ellipse(x + T / 2, y + T / 2, T / 2 - 2, T / 2 - 6, 0, 0, 7); g.stroke();
    g.fillStyle = "#fbbf24"; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x + 16 + k * 12, y + T / 2, 2.5, 0, 7); g.fill(); }
  }
  else if (t === "o" || t === "y") {   // terminal, bodega, torre de control, estatua
    const zona = ZONAS.find((z) => f >= z.oy && f < z.oy + z.h && c >= z.ox && c < z.ox + z.w);
    if (t === "y") {
      g.fillStyle = zona?.id === "parque" ? dos(P.parque) : dos(P.cesped); g.fillRect(x, y, T, T);
      g.fillStyle = "#64748b"; g.beginPath(); g.arc(x + T / 2, y + T / 2, 20, 0, 7); g.fill();
      g.fillStyle = zona?.id === "parque" ? "#94a3b8" : "#0ea5e9"; g.beginPath(); g.arc(x + T / 2, y + T / 2, 13, 0, 7); g.fill();
      if (zona?.id !== "parque") { g.fillStyle = "#ef4444"; g.beginPath(); g.arc(x + T / 2, y + T / 2, 4, 0, 7); g.fill(); }
    } else {
      const vidrio = zona?.id === "aeropuerto";
      g.fillStyle = vidrio ? (P.luz ? "#1e3a5f" : "#bfdbfe") : (P.luz ? "#3f3f46" : "#a1a1aa"); g.fillRect(x, y, T, T);
      g.strokeStyle = vidrio ? (P.luz ? "#60a5fa" : "#93c5fd") : "rgba(0,0,0,.2)"; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, y + T / 2); g.lineTo(x + T, y + T / 2); g.moveTo(x + T / 2, y); g.lineTo(x + T / 2, y + T); g.stroke();
      if (mapa[f + 1]?.[c] !== t) { g.fillStyle = "rgba(0,0,0,.3)"; g.fillRect(x, y + T - 6, T, 6); }
      if (P.luz && vidrio && hash(f, c) % 2) { g.fillStyle = "rgba(253,224,71,.35)"; g.fillRect(x + 4, y + 4, T / 2 - 6, T / 2 - 6); }
    }
  }
  else dibujarEdificio(g, f, c, x, y);
  // estilo cómic (inspirado en los juegos de GTA 2D): tinta negra en los bordes de cada edificio y sombra que cae de ellos a la calle
  const esEdif = (ff, cc) => ["e", "o", "y"].includes(mapa[ff]?.[cc]);
  if (!["e", "o", "y", "w"].includes(t)) {
    if (esEdif(f - 1, c)) { const gr = g.createLinearGradient(0, y, 0, y + 14); gr.addColorStop(0, "rgba(2,6,23,.4)"); gr.addColorStop(1, "rgba(2,6,23,0)"); g.fillStyle = gr; g.fillRect(x, y, T, 14); }
    if (esEdif(f, c - 1)) { const gr = g.createLinearGradient(x, 0, x + 14, 0); gr.addColorStop(0, "rgba(2,6,23,.4)"); gr.addColorStop(1, "rgba(2,6,23,0)"); g.fillStyle = gr; g.fillRect(x, y, 14, T); }
  }
  // rieles del tren elevado (pasan por encima de la avenida)
  const tren = TRENES.find((tr) => tr.f === f && c >= tr.c1 && c <= tr.c2);
  if (tren) {
    g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(x, y + 16, T, 26);
    g.fillStyle = P.luz ? "#475569" : "#64748b"; g.fillRect(x, y + 10, T, 24);
    g.fillStyle = P.luz ? "#94a3b8" : "#cbd5e1"; g.fillRect(x, y + 13, T, 3); g.fillRect(x, y + 28, T, 3);
    g.fillStyle = "rgba(0,0,0,.25)"; for (let k = 0; k < 4; k++) g.fillRect(x + 4 + k * 14, y + 12, 3, 20);
    if (c % 5 === 0) { g.fillStyle = P.luz ? "#334155" : "#475569"; g.fillRect(x + T / 2 - 5, y + 34, 10, 10); }
  }
  // sombra que los edificios proyectan sobre la calle (la luz viene de arriba a la izquierda)
  if (t !== "e" && t !== "w" && t !== "o") {
    g.fillStyle = P.sombra;
    if (["e", "o"].includes(mapa[f - 1]?.[c])) g.fillRect(x, y, T, 12);
    if (["e", "o"].includes(mapa[f]?.[c - 1])) g.fillRect(x, y, 12, T);
  }
}
// El suelo se dibuja por trozos de 16×16 casillas que se guardan ya pintados (caché): cada cuadro solo pega unas
// pocas imágenes en vez de dibujar cientos de casillas. Así va fluido también en celulares.
const TROZO = 16, MAX_TROZOS = 14, trozos = new Map();
function trozo(tf, tc) {
  const k = `${tf},${tc}`;
  let t = trozos.get(k);
  if (t) { trozos.delete(k); trozos.set(k, t); return t; }   // el usado más reciente va al final
  t = document.createElement("canvas"); t.width = TROZO * T; t.height = TROZO * T + ALTO_MAX;
  const g = t.getContext("2d");
  for (let f = tf * TROZO; f < Math.min(FILAS, (tf + 1) * TROZO); f++) for (let c = tc * TROZO; c < Math.min(COLS, (tc + 1) * TROZO); c++) dibujarCasilla(g, f, c, (c - tc * TROZO) * T, (f - tf * TROZO) * T + ALTO_MAX);
  trozos.set(k, t);
  while (trozos.size > MAX_TROZOS) trozos.delete(trozos.keys().next().value);
  return t;
}
// ¿Es un dispositivo con pantalla táctil? No basta con el puntero: tablets, el modo escritorio de Android y los
// computadores con pantalla táctil a veces no lo reportan como «coarse», y el joystick se escondía.
const TOQUE = navigator.maxTouchPoints > 0 || matchMedia("(pointer:coarse)").matches || matchMedia("(hover:none)").matches;
const TACTIL = TOQUE;
// Celular (pantalla angosta y dedo): la app ocupa toda la pantalla, sin el computador falso. El alto visible
// (visualViewport) se guarda en --vvh: cuando sale el teclado, la terminal y las respuestas siguen a la vista.
// Celular y tableta: el dedo es el puntero principal (un portátil con pantalla táctil sigue siendo PC).
const movil = () => matchMedia("(pointer:coarse)").matches;
// Teclado de CódigoCamp (Configuración → "Teclado de CódigoCamp (celular)"): si lo activaste, también sale en la ciudad.
try { if (localStorage.getItem("cc_teclado_propio") === "1") import("/js/teclado-cc.js").then((m) => m.iniciarTecladoCC()).catch(() => {}); } catch { /* sin almacenamiento */ }
function ajustarMovil() {
  const b = document.body.classList, m = Math.min(innerWidth, innerHeight), on = movil();
  b.toggle("ci-movil", on);
  // tamaños: pequeño (menos de 360), normal (360 a 413), grande (414 a 599) y tableta (600 o más)
  b.toggle("ci-tam-s", on && m < 360);
  b.toggle("ci-tam-l", on && m >= 414 && m < 600);
  b.toggle("ci-tableta", on && m >= 600);
  document.documentElement.style.setProperty("--vvh", `${Math.round(window.visualViewport?.height || innerHeight)}px`);
}
// Pantalla completa (Android/Chrome): el navegador se esconde y la app ocupa todo el teléfono.
function alternarPantallaCelular() {
  if (document.fullscreenElement) { document.exitFullscreen?.()?.catch?.(() => {}); return; }
  document.documentElement.requestFullscreen?.()?.catch?.(() => {});
}
ajustarMovil();
addEventListener("resize", ajustarMovil);
window.visualViewport?.addEventListener("resize", ajustarMovil);
document.addEventListener("focusin", (e) => { if (movil() && e.target.matches?.("input,textarea")) setTimeout(() => e.target.scrollIntoView({ block: "center", behavior: "smooth" }), 280); });
function dibujarVista(cx, cy, W, H) {
  const cv = $("ciMapa"), dpr = Math.min(TACTIL ? 1.5 : 2, devicePixelRatio || 1);
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const g = cv.getContext("2d", { alpha: false });
  g.setTransform(dpr, 0, 0, dpr, -Math.round(cx * dpr), -Math.round(cy * dpr));
  g.fillStyle = PAL.agua[0]; g.fillRect(cx, cy, W, H);
  const P = TROZO * T;
  for (let tf = Math.max(0, Math.floor(cy / P)); tf <= Math.floor((cy + H + ALTO_MAX) / P); tf++)
    for (let tc = Math.max(0, Math.floor(cx / P)); tc <= Math.floor((cx + W) / P); tc++) {
      if (tf * TROZO >= FILAS || tc * TROZO >= COLS) continue;
      g.drawImage(trozo(tf, tc), tc * P, tf * P - ALTO_MAX);
    }
  g.textAlign = "center"; g.font = "900 30px system-ui,sans-serif";
  for (const isla of ORDEN) {
    const [ox, oy] = ORIGEN[isla], x0 = ox * T, y0 = oy * T;
    if (x0 > cx + W || x0 + IW * T < cx || y0 > cy + H || y0 + IH * T < cy) continue;
    if (abierta(isla)) { g.fillStyle = PAL.luz ? "rgba(226,232,240,.35)" : "rgba(15,23,42,.5)"; g.fillText(infoIsla(isla).nombre.toUpperCase(), (ox + 12.5) * T, (oy + 5) * T + 40); }
    else { g.fillStyle = "rgba(2,6,23,.6)"; g.fillRect(x0, y0, IW * T, IH * T); }
  }
  for (const z of ZONAS) {
    const x0 = z.ox * T, y0 = z.oy * T;
    if (x0 > cx + W || x0 + z.w * T < cx || y0 > cy + H || y0 + z.h * T < cy) continue;
    if (abierta(z.ancla)) { g.font = "italic 900 34px system-ui,sans-serif"; g.lineWidth = 6; g.strokeStyle = "rgba(15,23,42,.55)"; g.fillStyle = "#fde68a"; g.strokeText(z.nombre.toUpperCase(), x0 + z.w * T / 2, y0 + 70); g.fillText(z.nombre.toUpperCase(), x0 + z.w * T / 2, y0 + 70); g.font = "900 30px system-ui,sans-serif"; }
    else { g.fillStyle = "rgba(2,6,23,.6)"; g.fillRect(x0, y0, z.w * T, z.h * T); }
  }
}

// lugares de la isla: andenes pegados a un edificio para los clientes, playa y parques para los paquetes
function sitios(isla, tipos, junto, separacion, evitar = []) {
  const [ox, oy] = ORIGEN[isla], lista = [];
  for (let r = 0; r < IH; r++) for (let c = 0; c < IW; c++) {
    const f = oy + r, k = ox + c;
    if (!tipos.includes(mapa[f][k])) continue;
    if (r >= 5 && r <= 11 && c >= 9 && c <= 15) continue;           // la plaza es para las tiendas
    if (junto && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => mapa[f + a]?.[k + b] === junto)) continue;
    if (evitar.some(([a, b]) => Math.abs(a - f) + Math.abs(b - k) < 2)) continue;
    lista.push([f, k]);
  }
  lista.sort((a, b) => hash(a[0], a[1]) - hash(b[0], b[1]));
  const elegidos = [];
  for (const s of lista) if (elegidos.every((e) => Math.max(Math.abs(e[0] - s[0]), Math.abs(e[1] - s[1])) >= separacion)) elegidos.push(s);
  return elegidos;
}

// -------------------------------------------------------------------------------------- vehículos ----
const MEDIDAS = { patineta: [30, 12], bici: [40, 16], scooter: [40, 16], moto: [44, 18], compacto: [54, 30], taxi: [56, 30], deportivo: [60, 30],
  camion: [70, 34], jeep: [58, 32], pickup: [66, 32], bus: [96, 36], limusina: [90, 30], hover: [62, 40], carreras: [66, 28], glitch: [64, 34], patrulla: [54, 30],
  jetski: [42, 20], lancha: [64, 28], helicoptero: [66, 58], avion: [70, 66],
  sofa: [48, 30], tuktuk: [46, 28], helados: [66, 32], ambulancia: [62, 30], monster: [64, 44], submarino: [66, 26], ovni: [58, 58] };
// forma = dibujo del vehículo (los que crea el administrador reusan una de estas)
const infoVeh = (id = vehiculoActual()) => datos?.tiendas?.vehiculos?.[id] || {};
const medioDe = (id = vehiculoActual()) => { const v = infoVeh(id); return v.medio || (v.agua ? "anfibio" : "tierra"); };
// ¿Puede estar este vehículo en esa casilla? Los botes solo en el agua; los que vuelan pasan por encima de todo
// menos de las islas que todavía no abres (como en GTA: primero hay que desbloquearlas).
function pisable(medio, f, c) {
  if (!(f >= 0 && c >= 0 && f < FILAS && c < COLS)) return false;   // también descarta NaN
  const t = mapa[f][c];
  if (medio === "aire") return t === "w" || abierta(islaMapa[f][c]);
  if (medio === "agua") return t === "w";
  if ((medio === "anfibio" || medio === "pie") && t === "w") return true;   // a pie también se puede nadar
  return !solido(f, c);
}
const enAgua = (x = jugador.x, y = jugador.y) => mapa[Math.floor(y / T)]?.[Math.floor(x / T)] === "w";
// Dónde dejar el vehículo cerca de (x, y): un bote, en el agua más cercana (pegado a la orilla)
function lugarVehiculo(x, y, id = vehiculoActual()) {
  if (medioDe(id) !== "agua") return { ...cercaDe(x, y), ang: 0 };
  const f0 = Math.floor(y / T), c0 = Math.floor(x / T);
  for (let r = 1; r < 60; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
    if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
    if (mapa[f0 + a]?.[c0 + b] === "w") return { ...centro(f0 + a, c0 + b), ang: 0 };
  }
  return { ...cercaDe(x, y), ang: 0 };
}
const formaDe = (id) => (datos?.tiendas?.vehiculos?.[id]?.forma) || (MEDIDAS[id] ? id : "compacto");
function vehiculoSVG(tipo, color, { neon = false, llantas = false, tam = 1 } = {}) {
  const [w, h] = MEDIDAS[tipo] || MEDIDAS.compacto, ll = llantas ? "#facc15" : "#111827";
  const glow = neon ? `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2 + 4}" ry="${h / 2 + 4}" fill="#22d3ee" opacity=".55" class="ci-neon"/>` : "";
  const ruedas = (x1, x2) => `<rect x="${x1}" y="-1" width="10" height="5" rx="2" fill="${ll}"/><rect x="${x2}" y="-1" width="10" height="5" rx="2" fill="${ll}"/>
      <rect x="${x1}" y="${h - 4}" width="10" height="5" rx="2" fill="${ll}"/><rect x="${x2}" y="${h - 4}" width="10" height="5" rx="2" fill="${ll}"/>`;
  const luces = `<rect x="${w - 5}" y="5" width="4" height="5" rx="1" fill="#fef9c3"/><rect x="${w - 5}" y="${h - 10}" width="4" height="5" rx="1" fill="#fef9c3"/>
      <rect x="1" y="5" width="3" height="5" fill="#ef4444"/><rect x="1" y="${h - 10}" width="3" height="5" fill="#ef4444"/>`;
  const vidrio = (x, ancho) => `<rect x="${x}" y="5" width="${ancho}" height="${h - 10}" rx="5" fill="#0f172a" opacity=".7"/>`;
  let cuerpo;
  if (tipo === "patineta") {
    cuerpo = `<rect x="2" y="1" width="${w - 4}" height="${h - 2}" rx="${h / 2}" fill="${color}" stroke="#0f172a" stroke-width="2"/><circle cx="7" cy="${h / 2}" r="2" fill="#0f172a"/><circle cx="${w - 7}" cy="${h / 2}" r="2" fill="#0f172a"/>
      <circle cx="${w / 2}" cy="${h / 2}" r="4" fill="#fbbf24" stroke="#0f172a" stroke-width="1.2"/>`;
  } else if (tipo === "bici" || tipo === "moto" || tipo === "scooter") {
    const m = tipo !== "bici", sc = tipo === "scooter";
    cuerpo = `<circle cx="7" cy="${h / 2}" r="${m ? 6 : 5}" fill="none" stroke="${ll}" stroke-width="3"/><circle cx="${w - 7}" cy="${h / 2}" r="${m ? 6 : 5}" fill="none" stroke="${ll}" stroke-width="3"/>
      <rect x="9" y="${h / 2 - (m ? 4 : 2)}" width="${w - 18}" height="${m ? 8 : 4}" rx="3" fill="${color}" stroke="#0f172a" stroke-width="1.5"/>
      <rect x="${w - 14}" y="1" width="3" height="${h - 2}" rx="1.5" fill="#334155"/>${sc ? `<rect x="${w - 16}" y="${h / 2 - 2}" width="8" height="4" fill="#38bdf8"/>` : ""}<circle cx="${w / 2 - 2}" cy="${h / 2}" r="${m ? 5 : 4}" fill="#fbbf24" stroke="#0f172a" stroke-width="1.2"/>`;
  } else if (tipo === "hover" || tipo === "glitch") {
    const gl = tipo === "glitch";
    cuerpo = `<rect x="0" y="0" width="${w}" height="${h}" rx="${h / 2}" fill="${gl ? "#111827" : "#1e293b"}" stroke="#0f172a" stroke-width="2"/>
      <rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="${h / 2 - 4}" fill="${gl ? "#a855f7" : color}" stroke="#0f172a" stroke-width="1.5"/>
      ${vidrio(w * .4, w * .3)}<circle cx="10" cy="${h / 2}" r="8" fill="#0f172a"/><path d="M4 ${h / 2}h12M10 ${h / 2 - 6}v12" stroke="${gl ? "#4ade80" : "#94a3b8"}" stroke-width="2" class="ci-helice"/>
      ${gl ? `<text x="${w * .55}" y="${h / 2 + 4}" font-size="10" font-weight="900" text-anchor="middle" fill="#4ade80" font-family="monospace">ERR</text>` : ""}`;
  } else if (tipo === "jetski" || tipo === "lancha") {
    const l = tipo === "lancha";
    cuerpo = `<g class="ci-estela"><path d="M-4 ${h / 2 - 6}Q-14 ${h / 2} -4 ${h / 2 + 6}" stroke="#e0f2fe" stroke-width="3" fill="none" opacity=".8"/><path d="M-10 ${h / 2 - 9}Q-22 ${h / 2} -10 ${h / 2 + 9}" stroke="#bae6fd" stroke-width="2" fill="none" opacity=".6"/></g>
      <path d="M2 4L${w - (l ? 18 : 12)} 2Q${w} ${h / 2} ${w - (l ? 18 : 12)} ${h - 2}L2 ${h - 4}Q0 ${h / 2} 2 4z" fill="${color}" stroke="#0f172a" stroke-width="2"/>
      ${l ? `<rect x="6" y="6" width="${w * .5}" height="${h - 12}" rx="4" fill="#f8fafc" opacity=".9"/><rect x="${w * .55}" y="5" width="6" height="${h - 10}" rx="2" fill="#0f172a" opacity=".75"/><rect x="10" y="9" width="8" height="${h - 18}" rx="2" fill="#1e3a8a"/><rect x="22" y="9" width="8" height="${h - 18}" rx="2" fill="#1e3a8a"/>`
        : `<rect x="8" y="${h / 2 - 3}" width="16" height="6" rx="3" fill="#111827"/><rect x="${w - 15}" y="4" width="3" height="${h - 8}" rx="1.5" fill="#111827"/>`}`;
  } else if (tipo === "helicoptero") {
    const cy = h / 2;
    cuerpo = `<rect x="2" y="${cy - 3}" width="${w * .5}" height="6" rx="3" fill="${color}" stroke="#0f172a" stroke-width="1.5"/><rect x="0" y="${cy - 9}" width="5" height="18" rx="2" fill="#0f172a"/>
      <path d="M${w * .38} ${cy - 15}h${w * .34}M${w * .38} ${cy + 15}h${w * .34}" stroke="#334155" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="${w * .62}" cy="${cy}" rx="${w * .24}" ry="13" fill="${color}" stroke="#0f172a" stroke-width="2"/><ellipse cx="${w * .72}" cy="${cy}" rx="${w * .12}" ry="9" fill="#0f172a" opacity=".75"/>
      <g class="ci-rotor"><rect x="${w * .62 - 31}" y="${cy - 2}" width="62" height="4" rx="2" fill="#1f2937" opacity=".85"/><rect x="${w * .62 - 2}" y="${cy - 29}" width="4" height="58" rx="2" fill="#1f2937" opacity=".85"/><circle cx="${w * .62}" cy="${cy}" r="4" fill="#94a3b8"/></g>`;
  } else if (tipo === "avion") {
    const cy = h / 2;
    cuerpo = `<path d="M${w * .42} 2L${w * .56} 2L${w * .6} ${h - 2}L${w * .42} ${h - 2}z" fill="${color}" stroke="#0f172a" stroke-width="2"/>
      <path d="M4 ${cy - 14}L12 ${cy - 14}L14 ${cy + 14}L4 ${cy + 14}z" fill="${color}" stroke="#0f172a" stroke-width="1.5"/>
      <rect x="2" y="${cy - 6}" width="${w - 8}" height="12" rx="6" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/><rect x="${w * .62}" y="${cy - 4}" width="10" height="8" rx="3" fill="#0f172a" opacity=".75"/>
      <rect x="8" y="${cy - 1.5}" width="${w * .5}" height="3" fill="${color}"/>
      <g class="ci-helice"><rect x="${w - 5}" y="${cy - 13}" width="3" height="26" rx="1.5" fill="#1f2937"/></g>`;
  } else if (tipo === "sofa") {
    cuerpo = `<circle cx="8" cy="2" r="3" fill="#111827"/><circle cx="${w - 8}" cy="2" r="3" fill="#111827"/><circle cx="8" cy="${h - 2}" r="3" fill="#111827"/><circle cx="${w - 8}" cy="${h - 2}" r="3" fill="#111827"/>
      <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="6" fill="${color}" stroke="#0f172a" stroke-width="2"/><rect x="2" y="2" width="11" height="${h - 4}" rx="5" fill="${color}" stroke="#0f172a" stroke-width="2" filter="brightness(.8)"/>
      <rect x="13" y="2" width="${w - 17}" height="6" rx="3" fill="${color}" stroke="#0f172a" stroke-width="1.5"/><rect x="13" y="${h - 8}" width="${w - 17}" height="6" rx="3" fill="${color}" stroke="#0f172a" stroke-width="1.5"/>
      <path d="M${w / 2 + 6} 9v${h - 18}" stroke="#0f172a" stroke-width="1.2" opacity=".5"/><rect x="-5" y="${h / 2 - 4}" width="7" height="8" rx="2" fill="#475569" stroke="#0f172a"/>`;
  } else if (tipo === "tuktuk") {
    cuerpo = `<rect x="${w - 12}" y="${h / 2 - 3}" width="10" height="6" rx="2" fill="${ll}"/><rect x="4" y="-1" width="10" height="5" rx="2" fill="${ll}"/><rect x="4" y="${h - 4}" width="10" height="5" rx="2" fill="${ll}"/>
      <path d="M2 3h${w * .62}Q${w - 2} ${h / 2} ${w * .62} ${h - 3}H2z" fill="${color}" stroke="#0f172a" stroke-width="2"/><rect x="4" y="5" width="${w * .5}" height="${h - 10}" rx="3" fill="#facc15" stroke="#0f172a" stroke-width="1.5"/>
      <path d="M6 7h${w * .46}M6 ${h / 2}h${w * .46}M6 ${h - 7}h${w * .46}" stroke="#0f172a" stroke-width="1" opacity=".5"/><rect x="${w * .58}" y="7" width="5" height="${h - 14}" rx="2" fill="#0f172a" opacity=".7"/>`;
  } else if (tipo === "helados" || tipo === "ambulancia") {
    const hel = tipo === "helados";
    cuerpo = `${ruedas(5, w - 17)}<rect x="1" y="2" width="${w - 2}" height="${h - 4}" rx="6" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/>
      <rect x="${w - 18}" y="5" width="11" height="${h - 10}" rx="3" fill="#0f172a" opacity=".75"/>
      ${hel ? `${[0, 1, 2, 3, 4].map((k) => `<rect x="${5 + k * 9}" y="4" width="5" height="${h - 8}" fill="${k % 2 ? "#f9a8d4" : "#a5f3fc"}"/>`).join("")}<circle cx="${w * .36}" cy="${h / 2}" r="7" fill="#fde68a" stroke="#0f172a" stroke-width="1.5"/><circle cx="${w * .36}" cy="${h / 2}" r="4" fill="#f472b6"/>`
        : `<rect x="${w * .3}" y="${h / 2 - 7}" width="5" height="14" fill="#ef4444"/><rect x="${w * .3 - 4.5}" y="${h / 2 - 2.5}" width="14" height="5" fill="#ef4444"/><rect x="5" y="4" width="${w * .5}" height="3" fill="#ef4444"/><rect x="5" y="${h - 7}" width="${w * .5}" height="3" fill="#ef4444"/>
          <rect x="${w - 24}" y="${h / 2 - 7}" width="4" height="7" class="ci-luz-r"/><rect x="${w - 24}" y="${h / 2}" width="4" height="7" class="ci-luz-a"/>`}${luces}`;
  } else if (tipo === "monster") {
    cuerpo = `${[[0, -6], [w - 18, -6], [0, h - 8], [w - 18, h - 8]].map(([x, y]) => `<rect x="${x}" y="${y}" width="18" height="14" rx="4" fill="${ll}" stroke="#374151" stroke-width="2"/><path d="M${x + 3} ${y + 2}v10M${x + 9} ${y + 2}v10M${x + 15} ${y + 2}v10" stroke="#374151" stroke-width="1.5"/>`).join("")}
      <rect x="8" y="7" width="${w - 16}" height="${h - 14}" rx="7" fill="${color}" stroke="#0f172a" stroke-width="2"/>${vidrio(w * .42, w * .22)}<path d="M12 ${h / 2 - 6}l6 6-6 6" stroke="#fff" stroke-width="2.5" fill="none" opacity=".8"/>${luces}`;
  } else if (tipo === "submarino") {
    cuerpo = `<g class="ci-estela"><path d="M-4 ${h / 2 - 5}Q-12 ${h / 2} -4 ${h / 2 + 5}" stroke="#e0f2fe" stroke-width="3" fill="none" opacity=".8"/></g>
      <rect x="1" y="2" width="${w - 2}" height="${h - 4}" rx="${(h - 4) / 2}" fill="#facc15" stroke="#0f172a" stroke-width="2"/><path d="M1 ${h / 2 - 8}L-6 ${h / 2 - 11}V${h / 2 + 11}L1 ${h / 2 + 8}" fill="#eab308" stroke="#0f172a" stroke-width="1.5"/>
      ${[.35, .55, .75].map((k) => `<circle cx="${w * k}" cy="${h / 2}" r="4" fill="#38bdf8" stroke="#0f172a" stroke-width="1.5"/>`).join("")}<rect x="${w * .45}" y="${h / 2 - 2}" width="12" height="4" rx="2" fill="#0f172a"/><circle cx="${w * .45 + 12}" cy="${h / 2}" r="3" fill="#0f172a"/>`;
  } else if (tipo === "ovni") {
    const cx = w / 2, cy = h / 2;
    cuerpo = `<circle cx="${cx}" cy="${cy}" r="${w / 2 - 1}" fill="${color}" stroke="#0f172a" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="${w / 2 - 8}" fill="#94a3b8" stroke="#0f172a" stroke-width="1.5" opacity=".9"/>
      <circle cx="${cx}" cy="${cy}" r="12" fill="#a7f3d0" stroke="#0f172a" stroke-width="2" opacity=".9"/><circle cx="${cx - 3}" cy="${cy - 2}" r="2.5" fill="#0f172a"/><circle cx="${cx + 3}" cy="${cy - 2}" r="2.5" fill="#0f172a"/>
      <g class="ci-ovni-luces">${Array.from({ length: 8 }, (_, k) => `<circle cx="${cx + Math.cos(k * Math.PI / 4) * (w / 2 - 4)}" cy="${cy + Math.sin(k * Math.PI / 4) * (w / 2 - 4)}" r="2.6" fill="${k % 2 ? "#facc15" : "#4ade80"}"/>`).join("")}</g>`;
  } else if (tipo === "patrulla") {
    cuerpo = `${ruedas(4, w - 16)}<rect x="1" y="2" width="${w - 2}" height="${h - 4}" rx="7" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/><rect x="1" y="2" width="13" height="${h - 4}" rx="6" fill="#111827"/><rect x="${w - 14}" y="2" width="13" height="${h - 4}" rx="6" fill="#111827"/>
      <rect x="17" y="6" width="${w - 34}" height="${h - 12}" rx="4" fill="#0f172a" opacity=".75"/><rect x="${w / 2 - 3}" y="5" width="5" height="${h / 2 - 5}" rx="1.5" class="ci-luz-r"/><rect x="${w / 2 - 3}" y="${h / 2}" width="5" height="${h / 2 - 5}" rx="1.5" class="ci-luz-a"/>${luces}`;
  } else if (tipo === "carreras") {
    cuerpo = `<rect x="4" y="-2" width="12" height="7" rx="2" fill="${ll}"/><rect x="${w - 18}" y="-2" width="12" height="7" rx="2" fill="${ll}"/><rect x="4" y="${h - 5}" width="12" height="7" rx="2" fill="${ll}"/><rect x="${w - 18}" y="${h - 5}" width="12" height="7" rx="2" fill="${ll}"/>
      <path d="M2 ${h / 2 - 9}h8v18H2zM${w - 4} ${h / 2 - 11}h4v22h-4z" fill="${color}" stroke="#0f172a" stroke-width="1.5"/>
      <path d="M10 ${h / 2 - 6}L${w - 6} ${h / 2 - 3}V${h / 2 + 3}L10 ${h / 2 + 6}z" fill="${color}" stroke="#0f172a" stroke-width="2"/><circle cx="${w * .45}" cy="${h / 2}" r="5" fill="#0f172a"/>`;
  } else {
    const camion = tipo === "camion", dep = tipo === "deportivo", bus = tipo === "bus", limo = tipo === "limusina", taxi = tipo === "taxi", pick = tipo === "pickup", jeep = tipo === "jeep";
    const c = taxi ? "#facc15" : bus ? "#f59e0b" : color;
    cuerpo = `${ruedas(bus || limo ? 8 : 4, w - (bus || limo ? 20 : 16))}${bus || limo ? ruedas(w / 2 - 5, w / 2 - 5) : ""}
      <rect x="1" y="2" width="${w - 2}" height="${h - 4}" rx="${dep ? 12 : jeep ? 4 : 7}" fill="${c}" stroke="#0f172a" stroke-width="2"/>
      ${camion ? `<rect x="5" y="5" width="${w - 26}" height="${h - 10}" rx="3" fill="#f8fafc" stroke="#0f172a" stroke-width="1.5"/><text x="${(w - 20) / 2 + 2}" y="${h / 2 + 4}" font-size="10" font-weight="900" text-anchor="middle" fill="#0f172a" font-family="monospace">&lt;/&gt;</text>
        <rect x="${w - 19}" y="5" width="12" height="${h - 10}" rx="3" fill="#0f172a" opacity=".7"/>`
      : bus ? `${Array.from({ length: 6 }, (_, k) => `<rect x="${8 + k * 12}" y="5" width="8" height="${h - 10}" rx="2" fill="#0f172a" opacity=".55"/>`).join("")}<rect x="${w - 14}" y="5" width="9" height="${h - 10}" rx="2" fill="#0f172a" opacity=".8"/>`
      : limo ? `${vidrio(w * .2, w * .18)}${vidrio(w * .5, w * .18)}<rect x="${w * .72}" y="5" width="${w * .1}" height="${h - 10}" rx="3" fill="#0f172a" opacity=".85"/>`
      : pick ? `${vidrio(w * .55, w * .2)}<rect x="5" y="5" width="${w * .45}" height="${h - 10}" rx="2" fill="#0f172a" opacity=".25"/><rect x="8" y="8" width="${w * .38}" height="${h - 16}" fill="none" stroke="#0f172a" stroke-width="1.5"/>`
      : jeep ? `${vidrio(w * .35, w * .35)}<rect x="${w * .35}" y="8" width="${w * .35}" height="${h - 16}" fill="none" stroke="${c}" stroke-width="2"/><circle cx="6" cy="${h / 2}" r="5" fill="#111827" stroke="#0f172a"/>`
      : `${vidrio(w * .28, w * .42)}<rect x="${w * .36}" y="7" width="${w * .26}" height="${h - 14}" rx="3" fill="${c}"/>
        ${dep ? `<rect x="3" y="${h / 2 - 2}" width="${w - 6}" height="4" fill="#fff" opacity=".7"/>` : ""}${taxi ? `<rect x="${w * .43}" y="${h / 2 - 4}" width="${w * .12}" height="8" rx="1" fill="#fff" stroke="#0f172a"/><text x="${w * .49}" y="${h / 2 + 2.5}" font-size="5.5" font-weight="900" text-anchor="middle" fill="#0f172a">TAXI</text>` : ""}`}
      ${luces}`;
  }
  return `<svg viewBox="-6 -6 ${w + 12} ${h + 12}" width="${(w + 12) * tam}" height="${(h + 12) * tam}" aria-hidden="true">${glow}${cuerpo}</svg>`;
}

// ------------------------------------------------------------------------------------------ iconos ----
// Dibujos vectoriales (un solo sprite SVG que se reutiliza con <use>; sin imágenes externas)
if (!document.getElementById("ciSprites")) document.body.insertAdjacentHTML("afterbegin", SPRITE_CIUDAD);
const svgUso = (id, vb = "0 0 64 64") => `<svg class="ci-ico-v" viewBox="${vb}" aria-hidden="true"><use href="#${id}"/></svg>`;
const icoTienda = (k) => (TIENDA_CON_ICONO.has(k) ? svgUso(`ci-t-${k}`) : ICO[k]);
const icoMueble = (id, emoji) => (MUEBLE_CON_ICONO.has(id) ? svgUso(`ci-m-${id}`) : emoji);
// Dibujo de un mueble o de una cosa de sala. Si la cosa ocupa más ancho que alto y hay dibujo ancho, usa ese.
const arteCosa = (x) => {
  const id = x.mueble ? (MUEBLE_CON_ICONO.has(x.mueble) ? `ci-m-${x.mueble}` : null) : ARTE_SALA[String(x.ico).replace(/\uFE0F/g, "")];
  if (!id) return null;
  const nombre = id.replace(/^ci-[tms]-/, "");
  if (x.w > x.h && ARTE_ANCHO[nombre]) return svgUso(`ci-w-${nombre}`, ARTE_ANCHO[nombre]);
  return svgUso(id);
};
const ICO = {
  sofa: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 10V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v2a2 2 0 0 1 2 2v5h-2v2h-2v-2H7v2H5v-2H3v-5a2 2 0 0 1 2-2zm2 0a2 2 0 0 1 2 2v1h6v-1a2 2 0 0 1 2-2V8a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1z" fill="currentColor"/></svg>',
  metro: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="5" y="3" width="14" height="15" rx="4" fill="currentColor"/><rect x="7.5" y="6" width="9" height="5" rx="1" fill="#fff"/><circle cx="9" cy="14.5" r="1.3" fill="#fff"/><circle cx="15" cy="14.5" r="1.3" fill="#fff"/><path d="M8 18l-2 3M16 18l2 3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  empeno: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="6" cy="6" r="3.2" fill="currentColor"/><circle cx="18" cy="6" r="3.2" fill="currentColor"/><circle cx="12" cy="11" r="3.2" fill="currentColor"/><path d="M4 21l2-7h12l2 7z" fill="currentColor"/></svg>',
  candado: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>',
  carro: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 15l1.6-5A2 2 0 0 1 7.5 8.6h9a2 2 0 0 1 1.9 1.4L20 15v3h-2.5v-1.5h-11V18H4z" fill="currentColor"/><circle cx="7.5" cy="14.3" r="1.3" fill="#0f172a"/><circle cx="16.5" cy="14.3" r="1.3" fill="#0f172a"/></svg>',
  pintura: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="4" y="3" width="13" height="7" rx="2" fill="currentColor"/><path d="M17 6.5h2.5V12H11v3" fill="none" stroke="currentColor" stroke-width="2"/><rect x="9" y="15" width="4" height="6" rx="1.5" fill="currentColor"/></svg>',
  kiosco: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3 9l2-5h14l2 5z" fill="currentColor"/><path d="M5 9v11h14V9" fill="none" stroke="currentColor" stroke-width="2.2"/><rect x="9.5" y="13" width="5" height="7" fill="currentColor"/></svg>',
  casa: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3 11l9-7 9 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M6 10v10h12V10" fill="currentColor"/><rect x="10" y="14" width="4" height="6" fill="#0f172a" opacity=".5"/></svg>',
  paquete: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 2l9 5v10l-9 5-9-5V7z" fill="#f59e0b" stroke="#78350f" stroke-width="1.5"/><path d="M3 7l9 5 9-5M12 12v10" fill="none" stroke="#78350f" stroke-width="1.5"/><text x="12" y="10" font-size="5.5" font-weight="900" text-anchor="middle" fill="#78350f" font-family="monospace">&lt;/&gt;</text></svg>',
  placa: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 2l8 3v6c0 5-3.4 9-8 11-4.6-2-8-6-8-11V5z" fill="currentColor"/><path d="M12 7l1.5 3 3.3.5-2.4 2.3.6 3.3L12 14.6l-3 1.5.6-3.3-2.4-2.3 3.3-.5z" fill="#fde68a"/></svg>',
  cajero: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="4" y="2" width="16" height="20" rx="3" fill="currentColor"/><rect x="7" y="5" width="10" height="6" rx="1" fill="#e0f2fe"/><rect x="8" y="14" width="8" height="2" rx="1" fill="#0f172a"/><rect x="9" y="18" width="6" height="2" rx="1" fill="#0f172a" opacity=".5"/></svg>',
  banco: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M2 9l10-6 10 6z" fill="currentColor"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8" stroke="currentColor" stroke-width="2.4"/><rect x="3" y="19" width="18" height="3" rx="1" fill="currentColor"/></svg>',
  terminal: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="3" fill="#052e16"/><path d="M6 9l3 3-3 3M11 15h6" fill="none" stroke="#4ade80" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chat: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="9" cy="10.5" r="1.2" fill="currentColor"/><circle cx="13" cy="10.5" r="1.2" fill="currentColor"/><circle cx="17" cy="10.5" r="1.2" fill="currentColor"/></svg>',
  ampliar: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  reducir: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  carrito: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3 4h3l2.4 10.2a1.5 1.5 0 0 0 1.5 1.1h7.6a1.5 1.5 0 0 0 1.4-1l2.1-6.3H7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="10" cy="19.5" r="1.6" fill="currentColor"/><circle cx="17" cy="19.5" r="1.6" fill="currentColor"/></svg>',
  oficina: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2.5" fill="currentColor"/><path d="M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 12h18" stroke="#fff" stroke-width="1.6"/></svg>',
  arcade: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="3" y="7" width="18" height="11" rx="5" fill="currentColor"/><path d="M8 10v5M5.5 12.5h5" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="15.5" cy="11.5" r="1.4" fill="#fff"/><circle cx="18" cy="14" r="1.4" fill="#fff"/></svg>',
  bandera: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 21V3" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M6 4h13l-3 4 3 4H6z" fill="currentColor"/><path d="M9 4v8M13 4v8M6 8h13" stroke="#fff" stroke-width="1.4" opacity=".7"/></svg>',
  libro: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" fill="currentColor"/><path d="M6 19h13" stroke="#7c3aed" stroke-width="1.6"/><path d="M9 7h7M9 10h5" stroke="#7c3aed" stroke-width="1.6" stroke-linecap="round"/></svg>',
  mapa: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 4v14M15 6v14" stroke="currentColor" stroke-width="2"/></svg>',
};
const NOMBRE_DIF = { facil: "Fácil", medio: "Medio", dificil: "Difícil" };
const LENG = { pc: "Soporte técnico", servidor: "Servidor Linux", html: "HTML", css: "CSS", python: "Python", sql: "SQL", js: "JavaScript", javascript: "JavaScript" };

// --------------------------------------------------------------------------------- estado del juego ----
let datos, npcs = [], tiendas = [], paquetes = [], parqueados = [], teclas = new Set(), cerca = null, abierto = false, ultimo = 0, islaAhora = "", destino = null;
let jugador = { x: 0, y: 0, dir: 1 }, auto = null, enAuto = false, cafeHasta = 0, guardadoEn = 0, entrega = null, quieto = 0;
const caja = $("ciJuego");
let joy = { on: false, x: 0, y: 0 };   // el joystick táctil: un vector de -1 a 1 (cero si lo sueltas)
const LS = "cc-ciudad-pos";
const vehiculoActual = () => datos.robado || datos.vehiculo;
const colorActual = () => (datos.robado ? ["#111827", "#7c3aed", "#dc2626", "#0d9488"][hashTxt(datos.robado) % 4] : datos.color);

async function cargar() {
  try { datos = await pedir("/api/ciudad/", undefined, { intentos: 3 }); } catch (e) {
    caja.innerHTML = `<div class="ci-cargando"><p>${esc(e.estado ? e.message : "No pudimos cargar la ciudad. Revisa tu conexión.")}</p><button type="button" class="bj" id="ciReintentar">Reintentar</button></div>`;
    $("ciReintentar").onclick = () => { caja.innerHTML = '<p class="ci-cargando">Cargando la ciudad…</p>'; cargar(); };
    return;
  }
  construirMundo();
  const yo = datos.corredor && POR_ID[datos.corredor] ? datos.corredor : "codi";
  caja.innerHTML = `<div class="ci-vista" id="ciVista" tabindex="0"><canvas id="ciMapa" class="ci-suelo"></canvas><div class="ci-mundo" id="ciMundo"><div id="ciCarros"></div><div id="ciCosas"></div><div id="ciNpcs"></div><div id="ciPoli"></div><div id="ciCandados"></div>
      <div class="ci-auto" id="ciAuto" hidden></div>
      <div id="ciOtros"></div><div class="ci-burbuja mia" id="ciMiBurbuja" hidden></div>
      <div class="ci-yo" id="ciYo">${corredorSVG(yo, 52, { animo: "feliz", accesorio: true, mio: true })}<i class="ci-sombra"></i></div></div>
      <div class="ci-noche" id="ciNoche"></div>
      <div class="ci-hud"><div class="ci-plata"><b id="ciDinero">$ 0</b><span class="ci-estrellas" id="ciEstrellas" title="Reputación"></span></div>
        <div class="ci-buscado" id="ciBuscado" hidden></div><div class="ci-confia" id="ciConfia"></div>
        <div class="ci-hechas" id="ciHechas"></div><div class="ci-inv" id="ciInv"></div><div class="ci-mision-hud" id="ciMisionHud" hidden></div>
        <button type="button" class="ci-hist-chip" id="ciHistChip" hidden></button><div class="ci-carrera-hud" id="ciCarreraHud" hidden></div></div>
      <div class="ci-clima" id="ciClima"></div>
      <button type="button" class="ci-online" id="ciOnline" data-online><i></i><span>Conectando…</span></button>
      <button type="button" class="ci-btn-chat" id="ciBtnChat" title="Mostrar u ocultar el chat" aria-label="Chat">${ICO.chat}<b id="ciChatNuevo" hidden></b></button>
      <div class="ci-chat" id="ciChat"><div class="ci-chat-log" id="ciChatLog" aria-live="polite"><p class="sis">Bienvenido a la ciudad. Sé amable: el chat tapa groserías y datos personales.</p></div>
        <form class="ci-chat-form" id="ciChatForm"><input id="ciChatTexto" maxlength="80" autocomplete="off" placeholder="Toca aquí o presiona / para chatear" aria-label="Escribe en el chat">
          <button type="button" id="ciEmoBtn" title="Emociones" aria-label="Emociones">☺</button></form>
        <div class="ci-emotes" id="ciEmotes" hidden></div></div>
      <div class="ci-radar"><canvas id="ciRadar" width="320" height="320" aria-label="Radar"></canvas><b class="ci-n">N</b></div>
      <div class="ci-gps" id="ciGps"><i>➤</i><span></span></div>
      <button type="button" class="ci-btn-pant" id="ciPantalla" title="Pantalla completa" aria-label="Pantalla completa">${ICO.ampliar}</button>
      <button type="button" class="ci-btn-pant ci-btn-manual" id="ciManual" title="Manual: cómo se juega" aria-label="Manual: cómo se juega">?</button>
      <button type="button" class="ci-btn-pant ci-btn-rest" id="ciRestaurar" title="Restaurar personaje (si se queda trabado)" aria-label="Restaurar personaje"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg></button>
      <button type="button" class="ci-btn-mapa" id="ciBtnMapa" title="Mapa (M)">${ICO.mapa}<span>Mapa</span><kbd>M</kbd></button>
      <div class="ci-barrio" id="ciBarrio"></div>
      <div class="ci-acciones"><button type="button" class="ci-hablar" id="ciHablar" hidden>Hablar <kbd>E</kbd></button>
        <button type="button" class="ci-subir" id="ciSubir" hidden>Subir <kbd>F</kbd></button></div>
      <div class="ci-pad ci-joy" id="ciJoy" aria-label="Joystick: empuja para caminar"><i class="ci-joy-palo"></i></div>
      <p class="ci-ayuda"><kbd>W A S D</kbd> moverte · <kbd>E</kbd> hablar · <kbd>F</kbd> vehículo · <kbd>M</kbd> mapa · <kbd>/</kbd> chat</p></div>
    <div class="ci-capa" id="ciCapa" hidden></div><div class="ci-cine" id="ciCine" hidden></div>
    <div class="ci-tunel" id="ciTunel" hidden><i></i><div><b></b><small></small></div></div>`;
  fondoMapa();
  ponerTiendas();
  repoblar();
  posicionInicial();
  restaurarEntrega();
  pintarAuto();
  pintarHud();
  noche();
  if (datos.busqueda) persecucion(false);
  conectarChat();
  ponerClima();
  pintarHistoria();
  cachearElementos();
  conectarPantalla();
  $("ciVista").focus();
  requestAnimationFrame(bucle);
  if (datos.renta_pendiente > 0) pedir("/api/ciudad/renta", {}).then((r) => { Object.assign(datos, r); pintarHud(); aviso(`Tus propiedades te dejaron $ ${r.cobrado} hoy.`); sonar("moneda"); }).catch(() => {});
}
function repoblar() {
  // clientes, carros parqueados, paquetes y tráfico solo en las islas abiertas (así la página no pesa)
  ponerParqueados();
  ponerNpcs();
  ponerPaquetes();
  ponerCandados();
  trafico();
  pintarCosas();
}

function posicionInicial() {
  const [f, c] = abs(ORDEN[0], 9, 11), ini = centro(f, c);
  let g = null;
  try { g = JSON.parse(localStorage.getItem(LS) || "null"); } catch { /* nada */ }
  const valido = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y) && p.x > 24 && p.y > 44 && p.x < ANCHO - 24 && p.y < ALTO - 24 && pisable("pie", Math.floor(p.y / T), Math.floor(p.x / T));
  // el vehículo se valida según por dónde anda (un bote guardado en el agua o un helicóptero sobre un edificio son válidos)
  const validoVeh = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y) && pisable(medioDe(), Math.floor(p.y / T), Math.floor(p.x / T));
  Object.assign(jugador, valido(g) ? { x: g.x, y: g.y } : ini);
  if (vehiculoActual()) {
    auto = validoVeh(g?.auto) ? { x: g.auto.x, y: g.auto.y, ang: g.auto.ang || 0 } : lugarVehiculo(jugador.x + 70, jugador.y);
    enAuto = !!g?.enAuto && validoVeh(g?.auto);
    if (enAuto) Object.assign(jugador, { x: auto.x, y: auto.y });
  }
}
function guardarPos() {
  if (!Number.isFinite(jugador.x) || !Number.isFinite(jugador.y)) return;
  try { localStorage.setItem(LS, JSON.stringify({ x: jugador.x, y: jugador.y, auto: auto && { x: auto.x, y: auto.y, ang: auto.ang }, enAuto })); } catch { /* nada */ }
}
function cercaDe(x, y) {
  const f0 = Math.floor(y / T), c0 = Math.floor(x / T);
  for (let r = 0; r < 8; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
    if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
    const f = f0 + a, c = c0 + b;
    if (!solido(f, c) && mapa[f][c] !== "u") return centro(f, c);
  }
  return { x: jugador.x, y: jugador.y };
}

function trafico() {
  const colores = ["#ef4444", "#f8fafc", "#22c55e", "#a855f7", "#0ea5e9", "#f59e0b", "#ec4899", "#64748b"];
  let html = "", k = 0;
  for (const isla of ORDEN.filter(abierta)) {
    const [ox, oy] = ORIGEN[isla];
    html += `<div class="ci-zona" data-cx="${(ox + IW / 2) * T}" data-cy="${(oy + IH / 2) * T}" data-r="${IW * T / 2}">`;
    [8, 3, 12].forEach((r, j) => { const ida = (k + j) % 2; html += `<i class="ci-carro h" style="left:${ox * T}px;top:${(oy + r) * T + (ida ? 8 : 30)}px;--c:${colores[(k + j) % 8]};--d:${IW * T - 34}px;animation-duration:${9 + j * 3 + k % 4}s;animation-delay:-${j * 3 + k}s;${ida ? "animation-direction:reverse" : ""}"></i>`; });
    [12, 5, 19].forEach((c, j) => { const ida = (k + j) % 2; html += `<i class="ci-carro v" style="top:${oy * T}px;left:${(ox + c) * T + (ida ? 8 : 30)}px;--c:${colores[(k + j + 3) % 8]};--d:${IH * T - 34}px;animation-duration:${7 + j * 2 + k % 4}s;animation-delay:-${j * 2 + k}s;${ida ? "" : "animation-direction:reverse"}"></i>`; });
    html += peatonesDe(isla, k) + "</div>";
    k++;
  }
  $("ciCarros").innerHTML = html;
}

function peatonesDe(isla, k) {
  const ropa = ["#ef4444", "#3b82f6", "#22c55e", "#eab308", "#a855f7", "#f97316", "#0ea5e9", "#f8fafc", "#111827"];
  let html = "";
  [isla].forEach(() => {
    const [ox, oy] = ORIGEN[isla];
    [[2, 1, 22], [7, 1, 22], [13, 1, 22]].forEach(([r, c0, c1], j) => {
      if (mapa[oy + r]?.[ox + c0] !== "a" && mapa[oy + r]?.[ox + c0 + 1] !== "a") return;
      const h = hash(k + 3, j + 5), d = (c1 - c0) * T;
      html += `<i class="ci-peaton" style="left:${(ox + c0) * T}px;top:${(oy + r) * T + 18 + (h % 20)}px;--r:${ropa[h % ropa.length]};--d:${d}px;animation-duration:${14 + h % 10}s;animation-delay:-${h % 14}s;${h % 2 ? "animation-direction:reverse" : ""}"></i>`;
    });
    [[4, 1, 14], [20, 1, 14], [11, 1, 14]].forEach(([c, r0, r1], j) => {
      if (mapa[oy + r0 + 1]?.[ox + c] !== "a") return;
      const h = hash(k + 9, j + 2), d = (r1 - r0) * T;
      html += `<i class="ci-peaton v" style="left:${(ox + c) * T + 18 + (h % 20)}px;top:${(oy + r0) * T}px;--r:${ropa[(h >> 2) % ropa.length]};--d:${d}px;animation-duration:${12 + h % 9}s;animation-delay:-${h % 12}s;${h % 2 ? "animation-direction:reverse" : ""}"></i>`;
    });
  });
  return html;
}
function ponerParqueados() {
  parqueados = [];
  const colores = ["#dc2626", "#7c3aed", "#0d9488", "#f97316", "#111827", "#2563eb"];
  for (const isla of ORDEN.filter(abierta)) {
    sitios(isla, ["a"], "c", 6).slice(1, 3).forEach(([f, c], j) => {
      const p = centro(f, c), h = hash(f, c);
      parqueados.push({ isla, x: p.x, y: p.y, tipo: ["compacto", "deportivo", "camion", "moto"][h % 4], color: colores[(h >> 3) % 6], ang: (j % 2) * Math.PI });
    });
  }
}
function ponerNpcs() {
  npcs = [];
  const ocupados = [...parqueados, ...tiendas].map((p) => [Math.floor(p.y / T), Math.floor(p.x / T)]);
  for (const isla of ORDEN.filter(abierta)) {
    const lista = datos.misiones.filter((m) => m.distrito === isla);
    let lugares = sitios(isla, ["a"], "e", 3, ocupados);
    if (lugares.length < lista.length) lugares = sitios(isla, ["a"], "e", 2, ocupados);
    const paso = Math.max(1, Math.floor(lugares.length / Math.max(1, lista.length)));
    lista.forEach((m, k) => {
      const [f, c] = lugares[(k * paso) % lugares.length] || abs(isla, 7, 9);
      npcs.push({ m, ...centro(f, c), hecho: datos.hechas.includes(m.id) });
    });
  }
  pintarNpcs();
}
// Cada misión normal tiene su glifo según el tipo de trabajo (como las letras de las misiones en el mapa de GTA).
const GLIFO_TIPO = { opcion: "?", ordenar: "≡", escribir: "✎" };
// Solo se pintan los NPC cerca de la cámara: el resto existe en memoria pero no en el DOM.
let npcCam = null;
const enVentanaNpc = (n) => !npcCam || (n.x > npcCam.x - 600 && n.x < npcCam.x + npcCam.w + 600 && n.y > npcCam.y - 600 && n.y < npcCam.y + npcCam.h + 600);
function pintarNpcs() {
  $("ciNpcs").innerHTML = npcs.map((n, k) => {
    if (!enVentanaNpc(n)) return "";
    const hk = datos.hackeadas.includes(n.m.id), vip = datos.vip.includes(n.m.id) && !n.hecho, md = n.m.modalidad;
    const marca = n.hecho ? "✓" : hk ? "×" : n.m.jefe ? "★" : md === "urgente" ? "⚡" : md === "entrega" ? "⇄" : md === "doble" ? "2" : GLIFO_TIPO[n.m.tipo] || "!";
    return `<div class="ci-npc${n.hecho ? " hecho" : ""}${n.m.jefe ? " jefe" : ""}${hk ? " hackeado" : ""}${vip ? " vip" : ""} md-${md}${n.m.tipo === "pc" ? " t-pc" : ""}" id="ciN${k}" data-mision="${esc(n.m.id)}" data-cx="${n.x}" data-cy="${n.y}" style="left:${n.x}px;top:${n.y}px;--d:${COLORES[n.m.distrito][0]}">
      ${corredorSVG(n.m.cliente, n.m.jefe ? 52 : 44, { animo: n.hecho ? "feliz" : hk ? "triste" : "preocupado" })}<b class="ci-marca">${marca}</b>${vip ? '<span class="ci-vip">VIP</span>' : ""}</div>`;
  }).join("");
}

const PLAZA = [
  { id: "auto", r: 6, c: 10, ico: "carro", nombre: "Concesionario" },
  { id: "policia", r: 6, c: 14, ico: "placa", nombre: "Comisaría" },
  { id: "kiosco", r: 10, c: 14, ico: "kiosco", nombre: "Kiosco" },
  { id: "taller", r: 7, c: 11, ico: "pintura", nombre: "Taller" },
  { id: "cajero", r: 9, c: 13, ico: "cajero", nombre: "Cajero" },
  { id: "carrera", r: 7, c: 13, ico: "bandera", nombre: "Carrera" },
  { id: "arcade", r: 9, c: 10, ico: "arcade", nombre: "Arcade" },
  { id: "super", r: 2, c: 8, ico: "carrito", nombre: "Supermercado" },
  { id: "oficina", r: 13, c: 16, ico: "oficina", nombre: "Bolsa de empleo" },
];
function ponerTiendas() {
  tiendas = [];
  ORDEN.forEach((isla, idx) => {
    const lista = [...PLAZA];
    const prop = Object.entries(datos.tiendas.propiedades).find(([, p]) => p.isla === isla);
    if (prop) lista.push({ id: "casa", r: 10, c: 10, ico: "casa", nombre: prop[1].nombre, prop: prop[0] });
    if (idx % 3 === 1) lista.push({ id: "banco", r: 9, c: 11, ico: "banco", nombre: "Banco" });
    if (idx % 3 !== 2) lista.push({ id: "compraventa", r: 10, c: 13, ico: "empeno", nombre: "El Mono" });
    if (idx % 2 === 0) lista.push({ id: "muebleria", r: 9, c: 14, ico: "sofa", nombre: "Muebles" });
    if (ORDEN.findIndex((b2) => GRUPO_DE[b2] === GRUPO_DE[isla]) === idx) lista.push({ id: "metro", r: 7, c: 14, ico: "metro", nombre: `Metro ${infoIsla(isla).isla_nombre?.replace("Isla ", "") || ""}`.trim() });
    const antes = tiendas.length;
    lista.forEach((t) => { const [f, c] = abs(isla, t.r, t.c); tiendas.push({ ...t, isla, ...centro(f, c) }); });
    // dos casas de vecinos por barrio (se pueden visitar… o robar)
    const ocupadas = tiendas.slice(antes);
    const sitiosCasa = sitios(isla, ["a"], "e", 2).filter(([f, c]) => { const p = centro(f, c); return ocupadas.every((o) => Math.hypot(o.x - p.x, o.y - p.y) > 2.2 * T); });
    [0, Math.floor(sitiosCasa.length / 2)].forEach((i, j) => { const s = sitiosCasa[i]; if (s && !(j && i === 0)) { const p = centro(s[0], s[1]); if (ocupadas.every((o) => Math.hypot(o.x - p.x, o.y - p.y) > 2.2 * T)) { const v = { id: "vivienda", ico: "casa", nombre: "Casa", casa: `${isla}-${j + 1}`, isla, ...p }; tiendas.push(v); ocupadas.push(v); } } });
  });
  ponerMetroZonas();
  armarMetro();
}
// estaciones de metro en los lugares grandes
const METRO_ZONA = { aeropuerto: [5, 24], puerto: [7, 14], estadio: [1, 4], parque: [2, 12] };
function ponerMetroZonas() {
  ZONAS.forEach((z) => { const [r, c] = METRO_ZONA[z.id] || []; if (r == null) return; tiendas.push({ id: "metro", ico: "metro", nombre: `Metro ${z.nombre.split(" ")[0]}`, isla: z.ancla, zona: z.id, ...centro(z.oy + r, z.ox + c) }); });
}
function ponerPaquetes() {
  paquetes = [];
  ORDEN.forEach((isla, k) => {
    if (!abierta(isla)) return;
    const visible = ([f, c]) => f > 2 && !(f < 8 && c < 11);   // no debajo del panel de arriba a la izquierda
    let lugares = sitios(isla, ["b", "p"], null, 7).filter(visible);   // barrios del centro de una isla no tienen playa: se usan andenes
    if (lugares.length < datos.paquetes_isla) lugares = lugares.concat(sitios(isla, ["a", "p", "z"], null, 4).filter(visible));
    if (!lugares.length) lugares = sitios(isla, ["a", "p", "z", "b"], null, 4);
    if (!lugares.length) return;
    for (let j = 0; j < datos.paquetes_isla; j++) { const [f, c] = lugares[(j * 5 + k) % lugares.length]; paquetes.push({ id: `pk-${isla}-${j + 1}`, isla, ...centro(f, c) }); }
  });
}
function pintarCosas() {
  if (!datos) return;
  const t = tiendas.map((s, k) => {
    if (!abierta(s.isla)) return "";
    const mia = s.prop && datos.propiedades.includes(s.prop);
    const robada = s.id === "vivienda" && (datos.casas_robadas || []).includes(s.casa);
    return `<div class="ci-tienda ci-t-${s.id}${mia ? " mia" : ""}${robada ? " robada" : ""}" id="ciT${k}" data-cx="${s.x}" data-cy="${s.y}" style="left:${s.x}px;top:${s.y}px">${icoTienda(s.ico)}<span>${esc(mia ? "Tu casa" : s.prop ? "Se vende" : robada ? "Con candado" : s.nombre)}</span></div>`;
  }).join("");
  const p = paquetes.filter((x) => !datos.paquetes.includes(x.id)).map((x) => `<div class="ci-paquete" data-pk="${x.id}" data-cx="${x.x}" data-cy="${x.y}" style="left:${x.x}px;top:${x.y}px">${ICO.paquete}</div>`).join("");
  const pq = parqueados.map((q, k) => q.robado ? "" : `<div class="ci-parqueado" id="ciP${k}" data-cx="${q.x}" data-cy="${q.y}" style="transform:translate(${q.x}px,${q.y}px) rotate(${q.ang}rad)">${vehiculoSVG(q.tipo, q.color)}</div>`).join("");
  const e = entrega ? `<div class="ci-entrega" style="left:${entrega.x}px;top:${entrega.y}px"><i></i><span>Entrega</span></div>` : "";
  $("ciCosas").innerHTML = t + p + pq + e;
  if (datos.historia) pintarHistoria();
  if (carrera) pintarCarrera();
}
function ponerCandados() {
  let html = "";
  const sigB = ORDEN.find((i) => !abierta(i));
  if (sigB) {
    const g = GRUPO_DE[sigB], gi = datos.grupos.findIndex((x) => x.id === g), prev = datos.grupos[gi - 1];
    const de = datos.misiones.filter((m) => GRUPO_DE[m.distrito] === prev?.id), hechas = de.filter((m) => datos.hechas.includes(m.id)).length, nec = Math.min(datos.abre_con, de.length);
    ORDEN.filter((b2) => GRUPO_DE[b2] === g).slice(0, 1).forEach((b2) => {
      const [ox, oy] = ORIGEN[b2];
      html += `<div class="ci-niebla" data-isla="${g}" style="left:${ox * T}px;top:${oy * T}px;width:${IW * T}px;height:${IH * T}px">
        <div>${ICO.candado}<b>${esc(grupo(g).nombre)}</b><span>Se abre al hacer ${nec} trabajos en ${esc(prev?.nombre || "")} (${Math.min(hechas, nec)}/${nec})</span></div></div>`;
    });
  }
  PUENTES.forEach((p) => {
    if (puenteAbierto(p)) return;
    const [f, c] = p.tiles[0], [f2, c2] = p.tiles[p.tiles.length - 1];
    [[f, c], [f2, c2]].forEach(([a, b2]) => { html += `<div class="ci-barrera ${p.h ? "h" : "v"}" data-puente="${p.id}" style="left:${b2 * T}px;top:${a * T}px"></div>`; });
  });
  $("ciCandados").innerHTML = html;
}

function pintarAuto() {
  const el = $("ciAuto"), v = vehiculoActual();
  if (!v || !auto) { el.hidden = true; return; }
  el.hidden = false;
  const medio = medioDe(v);
  el.className = `ci-auto ci-v-${v} m-${medio}${medio === "aire" && enAuto ? " vuela" : ""}${datos.mejoras.includes("neon") && !datos.robado ? " neon" : ""}${datos.robado ? " robado" : ""}`;
  el.innerHTML = vehiculoSVG(formaDe(v), colorActual(), { neon: datos.mejoras.includes("neon") && !datos.robado, llantas: datos.mejoras.includes("llantas") });
}

function pintarHud() {
  $("ciDinero").textContent = `$ ${datos.dinero.toLocaleString("es-CO")}`;
  $("ciEstrellas").innerHTML = Array.from({ length: 5 }, (_, k) => `<i class="${k < datos.estrellas ? "on" : ""}">★</i>`).join("");
  const bq = $("ciBuscado");
  // fichado: te escapaste, pero si vuelves a hacer algo malo pronto, las estrellas se suman a estas
  const min = datos.ficha_hasta ? Math.min(20, Math.max(1, Math.ceil((new Date(datos.ficha_hasta) - Date.now()) / 60000))) : 0, fichado = !datos.busqueda && datos.ficha > 0 && min > 0;
  bq.hidden = !datos.busqueda && !fichado;
  bq.classList.toggle("fichado", fichado);
  bq.innerHTML = fichado ? `<small>Fichado · se borra en ${min} min</small>${Array.from({ length: 5 }, (_, k) => `<i class="${k < datos.ficha ? "on" : ""}">★</i>`).join("")}`
    : `<small>Te busca la policía</small>${Array.from({ length: 5 }, (_, k) => `<i class="${k < datos.busqueda ? "on" : ""}">★</i>`).join("")}`;
  bq.title = fichado ? "Te escapaste, pero la policía te tiene fichado: si haces algo malo ahora, las estrellas se suman a estas." : "";
  $("ciVista")?.classList.toggle("buscado", !!datos.busqueda);
  const cf = datos.confianza;
  $("ciConfia").innerHTML = `<span>Confianza <b>${cf}%</b> · ${esc(datos.nivel_confianza)}</span><em><u style="width:${cf}%;background:${cf >= 65 ? "#22c55e" : cf >= 40 ? "#facc15" : "#ef4444"}"></u></em>`;
  const si = datos.siguiente_isla;
  $("ciHechas").innerHTML = `${si ? `<span class="ci-sig-isla" title="Cada trabajo nuevo que arreglas en ${esc(si.desde_nombre)} cuenta para abrir el puente">Para abrir <b>${esc(si.nombre)}</b>: <b>${Math.min(si.hechos, si.meta)}/${si.meta}</b> trabajos en ${esc(si.desde_nombre)}<em><u style="width:${Math.min(100, si.hechos / Math.max(1, si.meta) * 100)}%"></u></em></span>` : "Islas <b>4/4</b> abiertas"}
    · Con diamantes hoy: <b>${Math.max(0, datos.max_premiadas - datos.premiadas)}</b> · <button type="button" class="ci-cien-chip" data-cien>Ciudad ${datos.cien?.porcentaje ?? 0} %</button>`;
  const cafe = cafeHasta > performance.now() ? `<span class="ci-chip on">Café ${Math.ceil((cafeHasta - performance.now()) / 1000)} s</span>` : datos.cafes ? `<button type="button" class="ci-chip" data-cafe>Café turbo ×${datos.cafes}</button>` : "";
  $("ciInv").innerHTML = `${datos.pistas ? `<span class="ci-chip">Pistas ×${datos.pistas}</span>` : ""}${cafe}${datos.robado ? '<span class="ci-chip robado">Carro robado</span>' : ""}`;
  const mh = $("ciMisionHud");
  mh.hidden = !entrega;
  if (entrega) mh.innerHTML = `<b>Entrega</b> Lleva el arreglo de ${esc(entrega.m.quien)} al punto marcado`;
}
// Luz del ambiente: al atardecer y al amanecer el aire se pone naranja; de noche, un velo azul suave.
function noche() {
  const h = new Date().getHours() + new Date().getMinutes() / 60;
  const velo = h >= 18 || h < 6 ? "rgba(15,23,60,.2)" : (h >= 17 || h < 6.5) ? "rgba(251,146,60,.14)" : "transparent";
  $("ciNoche").style.background = velo;
}

// ------------------------------------------------------------------------------------- movimiento ----
function velocidad() {
  const cafe = cafeHasta > performance.now() ? 1.6 : 1;
  if (!enAuto) return VEL * cafe * (enAgua() ? .55 : 1);   // nadando vas más despacio
  const v = datos.tiendas.vehiculos[vehiculoActual()]?.vel || 1;
  return VEL * v * (datos.mejoras.includes("turbo") && !datos.robado ? 1.15 : 1) * (cafe > 1 ? 1.25 : 1);
}
function mover(dt) {
  let dx = 0, dy = 0;
  if (teclas.has("izquierda")) dx -= 1; if (teclas.has("derecha")) dx += 1;
  if (teclas.has("arriba")) dy -= 1; if (teclas.has("abajo")) dy += 1;
  const yo = $("ciYo");
  if (joy.on) { dx += joy.x; dy += joy.y; }   // joystick: empujar poco camina despacio
  const L = Math.hypot(dx, dy), fuerza = Math.min(1, L);
  if (L > 0) { dx /= L; dy /= L; }
  if (!dx && !dy) { yo.classList.remove("camina"); $("ciAuto").classList.remove("anda"); quieto += dt; return; }
  quieto = 0;
  const paso = velocidad() * dt * fuerza, r = enAuto ? 18 : 15;
  const medio = enAuto ? medioDe() : "pie";   // a pie: tierra y nadando; carros: tierra; botes: agua; helicóptero y avioneta: aire
  const pared = (f, c) => !pisable(medio, f, c);
  const sobreTechos = medio !== "aire";   // el helicóptero vuela por encima de los techos
  const libre = (x, y) => ![[x - r, y - r / 2], [x + r, y - r / 2], [x - r, y + r], [x + r, y + r]].some(([a, b]) => pared(Math.floor(b / T), Math.floor(a / T)) || (sobreTechos && tapadoPorTecho(a, b)));
  const nx = jugador.x + dx * paso, ny = jugador.y + dy * paso;
  const antesX = jugador.x, antesY = jugador.y;
  if (libre(nx, jugador.y)) jugador.x = Math.max(r + 4, Math.min(ANCHO - r - 4, nx));
  if (libre(jugador.x, ny)) jugador.y = Math.max(r + 24, Math.min(ALTO - r - 4, ny));
  if (jugador.x === antesX && jugador.y === antesY && ![[6, 0], [-6, 0], [0, 6], [0, -6]].some(([a, b2]) => libre(jugador.x + a, jugador.y + b2))) {
    atascado += dt;
    if (atascado > .8) { restaurarPersonaje("Estabas atascado: te llevamos a un lugar seguro."); return; }
  } else atascado = 0;
  if (dx) jugador.dir = dx > 0 ? 1 : -1;
  if (enAuto) {
    const meta = Math.atan2(dy, dx);
    let d = meta - auto.ang; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    auto.ang += d * Math.min(1, dt * 12);
    auto.x = jugador.x; auto.y = jugador.y;
    $("ciAuto").classList.add("anda");
  } else yo.classList.add("camina");
  const clave = `${Math.floor(jugador.y / T)},${Math.floor(jugador.x / T)}`, boca = tunelEn[clave];
  if (!boca) bocaPisada = "";
  else if (medio !== "aire" && medio !== "agua" && tunelAbierto(boca) && bocaPisada !== clave) { pisarBoca(boca, clave); return; }
  if (!enAuto) {   // nadar: chapuzón al entrar y al salir del agua
    const nada = enAgua();
    if (nada !== yo.classList.contains("nada")) { yo.classList.toggle("nada", nada); sonar(nada ? "boop" : "toque"); if (nada) vibrar(15); }
  }
}
let enTunel = false;
// ---------------------------------------------------------------- túnel bajo el mar ----
// Las bocas son teletransportes: pisas la boca de una ciudad, eliges a qué ciudad vas y apareces en su boca.
function construirRedTunel(lista) {
  TUNELES = lista; tunelEn = {};
  lista.forEach((b) => { tunelEn[`${b.f},${b.c}`] = b; b.conectada = true; });
}
// Al llegar apareces detrás de la boca, del lado de la ciudad (si está bloqueado, en la misma boca).
function puntoDeLlegada(boca) {
  const dentro = { f: 2 * boca.f - boca.sf, c: 2 * boca.c - boca.sc };
  const libre = !solido(dentro.f, dentro.c);
  return centro(libre ? dentro.f : boca.f, libre ? dentro.c : boca.c);
}
function pisarBoca(boca, clave) {
  bocaPisada = clave;
  abrirTunel(boca);
}
function abrirTunel(boca) {
  abierto = true; teclas.clear(); sonar("abrir");
  const capa = $("ciCapa"); capa.hidden = false;
  const destinos = TUNELES.filter((b) => b !== boca && tunelAbierto(b));
  capa.innerHTML = `<div class="ci-dialogo ci-tienda-d ci-tunel-d" role="dialog" aria-modal="true" aria-label="Túnel bajo el mar">
    <header><span class="ci-tienda-ico">🌊</span><div><small>Túnel bajo el mar · estás en</small><b>${esc(boca.nombre)}</b><p class="ci-saldo">Eliges a qué ciudad vas y apareces al instante en su boca.</p></div><button type="button" class="ci-x" data-cerrar aria-label="Cerrar">✕</button></header>
    ${destinos.length ? `<ol class="ci-linea-metro">${destinos.map((b) => `<li><i></i><b>${esc(b.nombre)}</b><small>${esc(infoIsla(b.isla).nombre)}</small><button type="button" class="bj" data-tunel="${TUNELES.indexOf(b)}">Ir</button></li>`).join("")}</ol>` : '<p class="ci-nota">Este túnel todavía no llega a otra ciudad: abre más islas.</p>'}
  </div>`;
  capa.onclick = (e) => {
    if (e.target === capa || e.target.closest("[data-cerrar]")) { cerrar(); return; }
    const d = e.target.closest("[data-tunel]"); if (!d) return;
    const llega = TUNELES[+d.dataset.tunel];
    cerrar(); empezarTunel(llega);
  };
}
function empezarTunel(llega) {
  if (!llega) return;
  const p = puntoDeLlegada(llega);
  Object.assign(jugador, p);
  if (enAuto && auto) Object.assign(auto, { x: p.x, y: p.y });
  bocaPisada = `${llega.f},${llega.c}`;
  camPrev = "";
  sonar("legendario");
  aviso(`Llegaste a ${llega.nombre}. Estás en ${infoIsla(llega.isla).nombre}.`);
  guardarPos();
}
const escondido = () => !enAuto && quieto > 1 && mapa[Math.floor(jugador.y / T)]?.[Math.floor(jugador.x / T)] === "p" &&
  [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => mapa[Math.floor(jugador.y / T) + a]?.[Math.floor(jugador.x / T) + b] === "r");

// Elementos que el bucle usa en cada cuadro (se buscan una sola vez) y medidas de la vista (cambian al girar o
// al poner pantalla completa).
const E = {};
let vistaW = 0, vistaH = 0, camPrev = "", cadaCerca = 0, cadaCull = 0, cuadro = 0, cercaEl = null;
function cachearElementos() {
  for (const id of ["ciVista", "ciMundo", "ciYo", "ciAuto", "ciHablar", "ciSubir", "ciBarrio"]) E[id] = $(id);
  E.yoSvg = E.ciYo.querySelector("svg");
  const medir = () => { vistaW = E.ciVista.clientWidth; vistaH = E.ciVista.clientHeight; camPrev = ""; };
  addEventListener("ci-medir", medir);
  medir();
  if ("ResizeObserver" in window) new ResizeObserver(medir).observe(E.ciVista); else addEventListener("resize", medir);
}
// Lo que está lejos de la cámara se oculta (display:none): así no gastan animaciones ni pintura.
function recortar(cx, cy, W, H) {
  const m = 260;
  if (!npcCam || Math.abs(npcCam.x - cx) > 300 || Math.abs(npcCam.y - cy) > 300 || npcCam.w !== W || npcCam.h !== H) { npcCam = { x: cx, y: cy, w: W, h: H }; pintarNpcs(); }
  for (const el of document.querySelectorAll("#ciMundo [data-cx]")) {
    const x = +el.dataset.cx, y = +el.dataset.cy, r = +(el.dataset.r || 0);
    const fuera = x + r < cx - m || x - r > cx + W + m || y + r < cy - m || y - r > cy + H + m;
    if (el.classList.contains("fuera") !== fuera) el.classList.toggle("fuera", fuera);
  }
}
let erroresBucle = 0, atascado = 0;
function bucle(t) {
  if (E.ciVista && !E.ciVista.isConnected) return;   // saliste de la página
  requestAnimationFrame(bucle);
  try { pasoBucle(t); erroresBucle = 0; }
  catch (er) {
    if (++erroresBucle === 3) { console.error("Ciudad:", er); try { restaurarPersonaje("Algo se trabó en la ciudad: te pusimos a salvo en la plaza."); } catch { /* nada */ } }
  }
}
function pasoBucle(t) {
  const dt = Math.min(.05, Math.max(0, (t - (ultimo || t)) / 1000) || 0); ultimo = t; cuadro++;
  if (sala) { if (!abierto) moverSala(dt); else E.ciHablar.hidden = true; if (cuadro % 12 === 0) sirenaCerca(); return; }   // adentro de un lugar, el mundo espera
  pasoMetro(dt);
  if (!abierto && !enTunel && !enMetro) mover(dt);
  if (!E.ciVista?.isConnected) return;
  if (cuadro % 12 === 0) sirenaCerca();
  if (!abierto) pasoEvento(t, dt);
  ambiente(t, dt);
  if (cuadro % 45 === 0 && !abierto) revisarGiro();
  const W = vistaW, H = vistaH;
  const cx = Math.round(Math.max(0, Math.min(ANCHO - W, jugador.x - W / 2))), cy = Math.round(Math.max(0, Math.min(ALTO - H, jugador.y - H / 2)));
  const cam = `${cx},${cy},${W},${H}`;
  if (cam !== camPrev) { camPrev = cam; dibujarVista(cx, cy, W, H); E.ciMundo.style.transform = `translate3d(${-cx}px,${-cy}px,0)`; }
  const yo = E.ciYo;
  if (yo.hidden !== enAuto) yo.hidden = enAuto;
  if (cuadro % 15 === 0) { yo.classList.toggle("escondido", escondido()); revisarAnimoYo(); }
  yo.style.transform = `translate3d(${jugador.x - 26}px,${jugador.y - 44}px,0)`;
  if (!E.yoSvg?.isConnected) E.yoSvg = yo.querySelector("svg");
  if (E.yoSvg && E.yoSvg.dataset.dir !== String(jugador.dir)) { E.yoSvg.dataset.dir = jugador.dir; E.yoSvg.style.transform = `scaleX(${jugador.dir})`; }
  if (auto) E.ciAuto.style.transform = `translate3d(${auto.x}px,${auto.y}px,0) rotate(${auto.ang}rad)`;
  if (t - cadaCerca > 110) {   // ¿hay alguien o algo cerca? (no hace falta revisarlo en cada cuadro)
    cadaCerca = t;
    let mejor = null, dmin = 1e9;
    // lo importante (la entrega, la historia) gana aunque haya un NPC o una tienda un poco más cerca
    const mirar = (tipo, k, x, y, prio = 0) => { const d = Math.hypot(x - jugador.x, y - jugador.y), dd = d - prio; if (d < (enAuto ? 90 : 76) && dd < dmin) { dmin = dd; mejor = { tipo, k, x, y }; } };
    npcs.forEach((n, k) => mirar("npc", k, n.x, n.y));
    tiendas.forEach((s, k) => { if (abierta(s.isla)) mirar("tienda", k, s.x, s.y); });
    if (!enAuto) parqueados.forEach((q, k) => { if (!q.robado) mirar("parqueado", k, q.x, q.y); });
    if (entrega) mirar("entrega", 0, entrega.x, entrega.y, 60);
    if (evento && !evento.huye) mirar("evento", 0, evento.x, evento.y, 50);
    const hp = puntoActual();
    if (hp && !hp.bloqueado && !hp.libre && ["hablar", "reto", "decidir", "golpe", "reparar", "pc"].includes(hp.paso.tipo)) mirar("historia", 0, hp.x, hp.y, 45);
    if (puedoArrestar()) for (const [id, o] of otros) if (o.j?.busqueda) mirar("jugador", id, o.x, o.y);   // en línea: los policías atrapan a jugadores buscados
    if (enAuto && medioDe() !== "tierra" && medioDe() !== "anfibio") mejor = null;   // volando o en bote no se entra a ningún lado: primero aterriza o llega a la orilla
    revisarHistoria(hp);
    revisarCarrera();
    cerca = mejor;
    const hb = E.ciHablar;
    hb.hidden = !cerca || abierto;
    if (cerca) hb.firstChild.textContent = { npc: "Hablar ", tienda: "Entrar ", parqueado: "Hackear ", entrega: "Entregar ", evento: "¿Qué pasa? ", historia: { golpe: "Dar el golpe ", reparar: "Arreglar ", hablar: "Hablar ", decidir: "Hablar " }[hp?.paso.tipo] || "Historia ", jugador: "Arrestar " }[cerca.tipo];
    const nuevo = cerca ? $({ npc: `ciN${cerca.k}`, tienda: `ciT${cerca.k}`, parqueado: `ciP${cerca.k}` }[cerca.tipo] || "") : null;
    if (nuevo !== cercaEl) { cercaEl?.classList.remove("cerca"); nuevo?.classList.add("cerca"); cercaEl = nuevo; }
    const sb = E.ciSubir;
    const md = medioDe(), juntoAuto = auto && !enAuto && Math.hypot(auto.x - jugador.x, auto.y - jugador.y) < (md === "agua" ? 110 : md === "aire" ? 95 : 80);
    sb.hidden = abierto || !(enAuto || juntoAuto);
    sb.firstChild.textContent = enAuto ? (md === "aire" ? "Aterrizar " : "Bajar ") : md === "aire" ? "Despegar " : "Subir ";
    for (const p of paquetes) if (!datos.paquetes.includes(p.id) && !p.pidiendo && Math.hypot(p.x - jugador.x, p.y - jugador.y) < 44) recoger(p);
    gps();
    const isla = islaDe(jugador.x, jugador.y);
    const fz = Math.floor(jugador.y / T), cz = Math.floor(jugador.x / T);
    const zona = ZONAS.find((z) => fz >= z.oy && fz < z.oy + z.h && cz >= z.ox && cz < z.ox + z.w);
    const lugar = zona ? `z-${zona.id}` : isla;
    if (isla && lugar !== islaAhora) { islaAhora = lugar; const e = E.ciBarrio; e.innerHTML = zona ? `${esc(zona.nombre)}<small>${esc(infoIsla(isla).isla_nombre || "")}</small>` : `${esc(infoIsla(isla).nombre)}<small>${esc(infoIsla(isla).isla_nombre || "")}</small>`; e.style.setProperty("--c", COLORES[isla][0]); e.classList.remove("ve"); void e.offsetWidth; e.classList.add("ve"); }
  }
  if (t - cadaCull > 250) { cadaCull = t; recortar(cx, cy, W, H); }
  if (!abierto) { moverPolicias(dt); moverSospechoso(dt); }
  if (cuadro % 2 === 0) radar();
  if (urgente) tic();
  moverOtros(dt);
  if (t - guardadoEn > 1500) { guardadoEn = t; guardarPos(); if (datos.ficha && !datos.busqueda && cuadro % 1800 < 100) pintarHud(); if (cafeHasta) { if (cafeHasta < performance.now()) cafeHasta = 0; pintarHud(); } }
  if (cuadro % 30 === 0 && !arrestando && !(Number.isFinite(jugador.x) && Number.isFinite(jugador.y) && jugador.x > 0 && jugador.y > 0 && jugador.x < ANCHO && jugador.y < ALTO)) {
    restaurarPersonaje("Te habías salido del mapa: te trajimos de vuelta a la plaza.");
  }
}
// ---------------------------------------------------------------- entrar a los lugares (y moverse adentro) ----
// Cada tienda, la comisaría, el banco, el arcade, tu casa y las casas de los vecinos tienen un cuarto por dentro.
// Caminas con las mismas teclas; vas al mostrador (o a la máquina, o a lo que quieras llevarte) y tocas E.
const L = 48;   // tamaño de cada casilla adentro
const SALAS = {
  super: { w: 12, h: 8, piso: ["#f1f5f9", "#e2e8f0"], pared: "#16a34a", nombre: "Supermercado", cosas: [
    { c: 1, r: 1, w: 3, h: 1, ico: "🥫🍞🧃", s: 1 }, { c: 5, r: 1, w: 3, h: 1, ico: "🍎🥦🧀", s: 1 }, { c: 1, r: 3, w: 3, h: 1, ico: "🧻🧼🧴", s: 1 }, { c: 5, r: 3, w: 3, h: 1, ico: "🍫🍪🥤", s: 1 },
    { c: 10, r: 1, w: 2, h: 2, ico: "🧊", s: 1, etq: "Nevera" }, { c: 9, r: 5, w: 2, h: 1, ico: "🧾", s: 1, accion: "mostrador", etq: "Caja" }] },
  auto: { w: 12, h: 8, piso: ["#e5e7eb", "#d1d5db"], pared: "#1e293b", nombre: "Concesionario", cosas: [
    { c: 1, r: 1, w: 3, h: 2, ico: "🏎️", s: 1, etq: "Exhibición" }, { c: 6, r: 1, w: 3, h: 2, ico: "🚙", s: 1, etq: "Exhibición" },
    { c: 9, r: 4, w: 2, h: 1, ico: "💼", s: 1, accion: "mostrador", etq: "Vendedor" }, { c: 1, r: 5, w: 1, h: 1, ico: "🪴", s: 1 }] },
  taller: { w: 11, h: 7, piso: ["#475569", "#3f4a5c"], pared: "#0f172a", nombre: "Taller", cosas: [
    { c: 1, r: 1, w: 4, h: 2, ico: "🚗🔧", s: 1, etq: "Elevador" }, { c: 7, r: 0, w: 3, h: 1, ico: "🛠️🪛🔩", s: 1 },
    { c: 7, r: 3, w: 2, h: 1, ico: "🎨", s: 1, accion: "mostrador", etq: "Mecánico" }] },
  kiosco: { w: 8, h: 6, piso: ["#fcd34d", "#fbbf24"], pared: "#92400e", nombre: "Kiosco", cosas: [
    { c: 0, r: 0, w: 2, h: 2, ico: "🍬🥤", s: 1 }, { c: 4, r: 2, w: 3, h: 1, ico: "☕", s: 1, accion: "mostrador", etq: "Mostrador" }] },
  policia: { w: 10, h: 7, piso: ["#cbd5e1", "#b9c3d1"], pared: "#1e3a8a", nombre: "Comisaría", cosas: [
    { c: 0, r: 0, w: 4, h: 2, ico: "⛓️", s: 1, etq: "Celdas" }, { c: 6, r: 2, w: 3, h: 1, ico: "👮", s: 1, accion: "mostrador", etq: "Recepción" }, { c: 9, r: 0, w: 1, h: 1, ico: "🗄️", s: 1 }] },
  banco: { w: 12, h: 8, piso: ["#a8a29e", "#9c958f"], pared: "#44403c", nombre: "Banco", cosas: [
    { c: 2, r: 2, w: 6, h: 1, ico: "🏦", s: 1, accion: "mostrador", etq: "Ventanillas" }, { c: 10, r: 0, w: 2, h: 2, ico: "🔒", s: 1, accion: "boveda", etq: "Bóveda" },
    { c: 0, r: 5, w: 1, h: 1, ico: "🪴", s: 1 }, { c: 11, r: 5, w: 1, h: 1, ico: "🪴", s: 1 }] },
  arcade: { w: 10, h: 7, piso: ["#1e1b4b", "#312e81"], pared: "#0f0a2e", nombre: "Arcade", cosas: [
    { c: 1, r: 1, w: 1, h: 1, ico: "🕹️", s: 1, accion: "maquina", etq: "Jugar" }, { c: 3, r: 1, w: 1, h: 1, ico: "👾", s: 1, accion: "maquina", etq: "Jugar" },
    { c: 5, r: 1, w: 1, h: 1, ico: "🎮", s: 1, accion: "maquina", etq: "Jugar" }, { c: 7, r: 1, w: 1, h: 1, ico: "🏁", s: 1, accion: "maquina", etq: "Jugar" }] },
  compraventa: { w: 10, h: 7, piso: ["#57534e", "#4a4541"], pared: "#1c1917", nombre: "Compraventa El Mono", cosas: [
    { c: 0, r: 0, w: 3, h: 1, ico: "📺🎸⌚", s: 1 }, { c: 7, r: 0, w: 3, h: 1, ico: "🎮📷💍", s: 1 }, { c: 0, r: 3, w: 1, h: 2, ico: "🚲", s: 1 },
    { c: 4, r: 2, w: 3, h: 1, ico: "🐒", s: 1, accion: "mostrador", etq: "El Mono" }] },
  muebleria: { w: 12, h: 8, piso: ["#e7e5e4", "#d6d3d1"], pared: "#9a3412", nombre: "Mueblería Hogar Dulce", cosas: [
    { c: 0, r: 0, w: 3, h: 1, ico: "🛋️🛋️", s: 1, etq: "Sofás" }, { c: 4, r: 0, w: 2, h: 2, ico: "🛏️", s: 1, etq: "Camas" }, { c: 7, r: 0, w: 2, h: 1, ico: "📺🖥️", s: 1, etq: "Tecnología" },
    { c: 10, r: 0, w: 2, h: 1, ico: "🪴💡", s: 1 }, { c: 0, r: 3, w: 2, h: 1, ico: "🐠🎹", s: 1 }, { c: 8, r: 4, w: 2, h: 1, ico: "🧾", s: 1, accion: "mostrador", etq: "Vendedora" }] },
  oficina: { w: 10, h: 7, piso: ["#94a3b8", "#8792a5"], pared: "#0284c7", nombre: "Bolsa de empleo", cosas: [
    { c: 9, r: 0, w: 1, h: 2, ico: "🗄️", s: 1, accion: "hackeo", etq: "Servidor" },
    { c: 1, r: 1, w: 2, h: 1, ico: "🖥️", s: 1 }, { c: 5, r: 1, w: 2, h: 1, ico: "🖥️", s: 1 }, { c: 6, r: 3, w: 2, h: 1, ico: "📋", s: 1, accion: "mostrador", etq: "Trabajos" }] },
  casa: { w: 10, h: 7, piso: ["#d6a873", "#c8955f"], pared: "#78350f", nombre: "Tu casa", cosas: [
    { c: 0, r: 6, w: 1, h: 1, ico: "💻", s: 0, accion: "mostrador", etq: "Mi casa" }, { c: 9, r: 6, w: 1, h: 1, ico: "🛠️", s: 0, accion: "decorar", etq: "Decorar" }] },
  vivienda: { w: 10, h: 7, piso: ["#e7d3b0", "#dcc49c"], pared: "#57534e", nombre: "Casa de un vecino", cosas: [
    { c: 0, r: 0, w: 3, h: 2, ico: "🛏️", s: 1 }, { c: 4, r: 2, w: 3, h: 1, ico: "🛋️", s: 1 }, { c: 8, r: 4, w: 1, h: 1, ico: "🪴", s: 1 }] },
};
const PUESTOS_OBJETO = [[4, 0], [8, 0], [1, 4], [7, 2]];   // dónde quedan las cosas que se pueden llevar en una casa
let sala = null;
function entrarLugar(s, { robo = false } = {}) {
  // los que no tienen cuarto (carrera, cajero) funcionan como antes
  if (s.id === "carrera" || s.id === "cajero" || s.id === "arcade") { tienda(s); return; }   // el arcade abre directo, como antes
  if (s.id === "metro") { abrirMetro(s); return; }
  if (s.id === "vivienda" && !robo) { puertaCasa(s); return; }
  if (s.id === "casa" && !datos.propiedades.includes(s.prop)) { tienda(s); return; }   // «se vende»: solo el letrero
  const def = SALAS[s.id] || SALAS.oficina;
  const cosas = def.cosas.filter((x) => x.accion !== "hackeo" || datos.interruptores?.fechorias !== false).map((x) => ({ ...x }));
  if (s.id === "casa") (datos.casa_muebles || []).forEach((m) => { const info = datos.catalogo_muebles?.[m.id]; if (info) cosas.push({ c: m.c, r: m.r, w: info[3], h: info[4], ico: info[2], s: m.id === "alfombra" ? 0 : 1, mueble: m.id, ...(USO_MUEBLE[m.id] ? { accion: "usar" } : {}) }); });
  if (s.id === "casa" && !(datos.casa_muebles || []).length) setTimeout(() => aviso("Tu casa está vacía: compra muebles en la Mueblería y ponlos con «Decorar»."), 600);
  if (robo) (datos.casa_abierta?.objetos || []).forEach((o, i) => {
    if (datos.casa_abierta.tomados.includes(o)) return;
    const [c, r] = PUESTOS_OBJETO[i % PUESTOS_OBJETO.length], info = datos.objetos_casa[o] || [o, 0, "📦"];
    cosas.push({ c, r, w: 1, h: 1, ico: info[2], s: 0, accion: "llevar", objeto: o, etq: `${info[0]} · $ ${info[1]}` });
  });
  cosas.push({ c: Math.floor(def.w / 2) - 1, r: def.h - 1, w: 2, h: 1, ico: "🚪", s: 0, accion: "salir", etq: "Salir" });
  sala = { s, def, cosas, robo, x: (def.w / 2) * L, y: (def.h - 1.6) * L, dir: 1, cerca: null, poli: false };
  teclas.clear(); sonar("abrir");
  pintarSala();
  if (robo) aviso("Estás adentro. Lo que tocas con E te lo llevas; los primeros dos objetos no hacen ruido.");
}
function pintarSala() {
  let el = $("ciSala");
  if (!el) { el = document.createElement("div"); el.id = "ciSala"; el.className = "ci-sala"; $("ciVista").appendChild(el); }
  document.body.classList.add("ci-en-sala");   // la cruz y el botón de acción quedan encima del cuarto (celular)
  const { def, cosas } = sala, W = def.w * L, H = def.h * L;
  const esc2 = Math.min(1.25, (vistaW - 24) / (W + 24), (vistaH - 110) / (H + 24));
  const yo = datos.corredor && POR_ID[datos.corredor] ? datos.corredor : "codi";
  el.innerHTML = `<div class="ci-sala-top"><b>${esc(sala.robo ? "Casa ajena" : def.nombre)}</b>${sala.robo ? '<span class="ci-sala-reloj" id="ciSalaReloj"></span>' : ""}<button type="button" class="ci-sala-salir" data-salir-sala>Salir</button></div>
    <div class="ci-sala-cuarto" style="width:${W}px;height:${H}px;zoom:${esc2};--p1:${def.piso[0]};--p2:${def.piso[1]};--pared:${def.pared}">
      <div class="ci-sala-pared" aria-hidden="true">${Array.from({ length: def.w }, (_, k) => `<i class="${k % 3 === 1 ? "v" : k % 5 === 3 ? "c" : ""}"></i>`).join("")}</div><div class="ci-sala-luz" aria-hidden="true"></div>
      ${cosas.map((x, i) => { const art = arteCosa(x); return `<div class="ci-sala-cosa a-${x.accion || "nada"}${x.s ? " solida" : ""}${art ? " arte" : ""}" data-i="${i}" style="left:${x.c * L}px;top:${x.r * L}px;width:${x.w * L}px;height:${x.h * L}px;--cw:${x.w * L}px;--ch:${x.h * L}px">${art ?? `<span>${x.ico}</span>`}${x.etq ? `<small>${esc(x.etq)}</small>` : ""}</div>`; }).join("")}
      <div class="ci-sala-yo" id="ciSalaYo">${corredorSVG(yo, 46, { animo: sala.robo ? "espia" : "feliz", accesorio: true, mio: true })}</div>
    </div>`;
  el.onclick = (e) => {
    if (e.target.closest("[data-salir-sala]")) { salirSala(); return; }
    const c = e.target.closest(".ci-sala-cosa.cerca"); if (c) usarSala();
  };
  posSala();
}
function posSala() {
  const y = $("ciSalaYo"); if (!y) return;
  y.style.transform = `translate(${sala.x - 23}px,${sala.y - 40}px)`;
  y.firstElementChild.style.transform = `scaleX(${sala.dir})`;
}
function moverSala(dt) {
  let dx = 0, dy = 0;
  if (teclas.has("izquierda")) dx -= 1; if (teclas.has("derecha")) dx += 1;
  if (teclas.has("arriba")) dy -= 1; if (teclas.has("abajo")) dy += 1;
  if (joy.on) { dx += joy.x; dy += joy.y; }
  const mag = Math.hypot(dx, dy), fuerza = Math.min(1, mag);   // magnitud del empuje; NO es el tamaño de casilla (eso es L)
  if (mag > 0) { dx /= mag; dy /= mag; }
  const { def, cosas } = sala;
  if (dx || dy) {
    const v = 190 * dt * fuerza, r = 13;
    const libre = (x, y) => x > r && y > r + 4 && x < def.w * L - r && y < def.h * L - 4 &&
      cosas.every((o) => !o.s || x + r < o.c * L || x - r > (o.c + o.w) * L || y < o.r * L || y - 2 * r > (o.r + o.h) * L);
    if (libre(sala.x + dx * v, sala.y)) sala.x += dx * v;
    if (libre(sala.x, sala.y + dy * v)) sala.y += dy * v;
    if (dx) sala.dir = dx < 0 ? -1 : 1;
    $("ciSalaYo")?.classList.add("camina");
    posSala();
    const puerta = cosas.find((o) => o.accion === "salir");
    if (puerta && sala.y > (def.h - .45) * L && sala.x > puerta.c * L && sala.x < (puerta.c + puerta.w) * L) { salirSala(); return; }   // solo la puerta saca al jugador
  } else $("ciSalaYo")?.classList.remove("camina");
  // lo que tienes al lado
  let mejor = null, dmin = 70;
  cosas.forEach((o, i) => {
    if (!o.accion) return;
    const px = Math.max(o.c * L, Math.min(sala.x, (o.c + o.w) * L)), py = Math.max(o.r * L, Math.min(sala.y - 14, (o.r + o.h) * L));
    const d = Math.hypot(px - sala.x, py - (sala.y - 14));
    if (d < dmin) { dmin = d; mejor = i; }
  });
  if (mejor !== sala.cerca) {
    document.querySelectorAll(".ci-sala-cosa.cerca").forEach((x) => x.classList.remove("cerca"));
    sala.cerca = mejor;
    if (mejor != null) document.querySelector(`.ci-sala-cosa[data-i="${mejor}"]`)?.classList.add("cerca");
  }
  const hb = E.ciHablar;
  hb.hidden = mejor == null;
  if (mejor != null) hb.firstChild.textContent = { mostrador: "Atender ", salir: "Salir ", llevar: "Llevar ", maquina: "Jugar ", boveda: "Bóveda ", decorar: "Decorar ", hackeo: "Hackear " }[cosas[mejor].accion] || "Usar ";
  E.ciSubir.hidden = true;
  if (sala.robo && cuadro % 15 === 0) {
    const r = $("ciSalaReloj"), hasta = datos.casa_abierta ? new Date(datos.casa_abierta.hasta) - Date.now() : 0;
    if (r) { const s2 = Math.max(0, Math.ceil(hasta / 1000)); r.textContent = s2 ? `⏱ ${Math.floor(s2 / 60)}:${String(s2 % 60).padStart(2, "0")} antes de que llame el vecino` : "¡El vecino ya llamó! Sal de ahí"; r.classList.toggle("poco", s2 < 30); }
  }
}
async function usarSala() {
  if (!sala || sala.cerca == null || abierto) return;
  const o = sala.cosas[sala.cerca], s = sala.s;
  if (o.accion === "salir") { salirSala(); return; }
  if (o.accion === "mostrador") { if (s.id === "muebleria") abrirMuebleria(); else tienda(s); return; }
  if (o.accion === "usar") { usarMueble(o.mueble); return; }
  if (o.accion === "decorar") { decorar(); return; }
  if (o.accion === "hackeo") { abrirHackeo(); return; }
  if (o.accion === "maquina") { abrirArcade(s); return; }
  if (o.accion === "boveda") {
    if (datos.robos_hoy >= datos.robos_dia || datos.interruptores?.fechorias === false) { aviso("La bóveda tiene doble candado hoy. Mejor no.", true); return; }
    salirSala(); hackear("banco"); return;
  }
  if (o.accion === "llevar") {
    try {
      const r = await pedir("/api/ciudad/casa", { id: s.casa, objeto: o.objeto });
      Object.assign(datos, r); pintarHud();
      if (!r.ok) { aviso(r.mensaje, true); sala.poli = true; return; }
      sonar(r.ruido ? "incorrecto" : "moneda"); vibrar(r.ruido ? [80, 40, 80] : 30); aviso(r.mensaje, r.ruido);
      if (r.ruido) { sala.poli = true; animoYo("alarma", 2500); }
      const el = document.querySelector(`.ci-sala-cosa[data-i="${sala.cerca}"]`); el?.classList.add("tomado");
      o.accion = null; sala.cerca = null; setTimeout(() => el?.remove(), 500);
    } catch (er) { aviso(er.message, true); }
  }
}
function salirSala() {
  if (!sala) return;
  const poli = sala.poli || (sala.robo && datos.busqueda);
  $("ciSala")?.remove(); sala = null; teclas.clear(); E.ciHablar.hidden = true; camPrev = "";
  document.body.classList.remove("ci-en-sala");
  sonar("toque"); $("ciVista")?.focus();
  if (poli && datos.busqueda) { persecucion(true); aviso("¡La policía ya viene! Corre."); }
}
function puertaCasa(s) {
  abierto = true; teclas.clear(); sonar("toque");
  const capa = $("ciCapa"); capa.hidden = false;
  const robada = (datos.casas_robadas || []).includes(s.casa), puede = datos.robos_hoy < datos.robos_dia && datos.interruptores?.fechorias !== false;
  capa.innerHTML = `<div class="ci-dialogo ci-tienda-d" role="dialog" aria-modal="true" aria-label="Casa de un vecino">
    <header><span class="ci-tienda-ico">${ICO.casa}</span><div><small>${esc(infoIsla(s.isla).nombre)}</small><b>Casa de un vecino</b><p class="ci-saldo">No hay nadie. La puerta tiene cerradura inteligente.</p></div><button type="button" class="ci-x" data-cerrar aria-label="Salir">✕</button></header>
    ${robada ? '<p class="ci-nota">Ya entraste hoy. Ahora tienen todo con candado.</p>' : datos.busqueda ? '<p class="ci-alerta">Con la policía encima no es buena idea.</p>' : puede
      ? `<p class="ci-nota">Puedes tocar el timbre e irte… o abrir la cerradura con la terminal. Adentro tendrás ${3} minutos; los primeros dos objetos no hacen ruido, desde el tercero un vecino escucha.</p><button type="button" class="ci-sucio" data-forzar>Abrir la cerradura (cuenta como delito)</button>`
      : '<p class="ci-nota">Hoy ya hiciste suficientes fechorías.</p>'}
    <button type="button" class="bb" data-timbre style="width:100%;margin-top:8px">Tocar el timbre</button></div>`;
  capa.onclick = (e) => {
    if (e.target === capa || e.target.closest("[data-cerrar]")) { cerrar(); return; }
    if (e.target.closest("[data-timbre]")) { cerrar(); aviso(["Nadie abre.", "Se escucha un perro ladrar adentro.", "«¡No compramos nada!», grita alguien desde la ventana."][Math.floor(Math.random() * 3)]); return; }
    if (e.target.closest("[data-forzar]")) { cerrar(); hackear("casa", { s }); }
  };
}

// ---------------------------------------------------------------------- muebles y tu casa ----
// Lo que se usa adentro de tu casa. El PC y el celular abren su equipo (empieza apagado, como en las misiones);
// los demás responden con una línea y no cambian la economía del juego.
const USO_MUEBLE = { pc: 1, celular: 1, router: 1, cafetera: 1, microondas: 1, lavadora: 1, impresora: 1 };
const FRASES_MUEBLE = {
  router: "📶 Wi-Fi con tres barras, conectado a «CasaDelCodigo». Velocidad: la de siempre.",
  cafetera: "☕ Café listo. Sabe a bug, pero funciona.",
  microondas: "🍲 Calentaste el almuerzo 45 segundos. Todo vibra, pero nada explota.",
  lavadora: "🧺 La ropa quedó limpia. Tu reputación, no tanto.",
  impresora: "🖨️ Imprimiste «Hola, mundo». Sale en blanco y negro, pero sale.",
};
function usarMueble(id) {
  if (id === "pc" || id === "celular") { abrirEquipoCasa(id); return; }
  aviso(FRASES_MUEBLE[id] || "Funciona.");
}
function abrirEquipoCasa(id) {
  if (abierto) return;
  abierto = true; teclas.clear(); sonar("abrir");
  const capa = $("ciCapa"), pc = id === "pc", nombre = pc ? "Tu PC" : "Tu celular";
  capa.hidden = false;
  capa.innerHTML = `<div class="ci-dialogo ci-term" role="dialog" aria-modal="true" aria-label="${nombre}">
    <header><span class="ci-tienda-ico">${pc ? "🖥️" : "📱"}</span><div><small>Tu casa · ${pc ? "PC para programar" : "Celular"}</small><b>${nombre}</b></div><button type="button" class="ci-x" data-cerrar aria-label="Cerrar">✕</button></header>
    <div class="ci-term-grupo" id="ciEquipoGrupo"></div></div>`;
  bootPC(capa, $("ciEquipoGrupo"), { quien: "tu casa", principal: "studio", equipo: pc ? "PC" : "Celular", inicio: true });
  // al cerrar vuelves a tu casa, con los muebles al día (igual que al decorar)
  capa.onclick = (e) => {
    if (e.target === capa || e.target.closest("[data-cerrar]")) {
      cerrar();
      if (sala?.s.id === "casa") { const s = sala.s, x = sala.x, y = sala.y; $("ciSala")?.remove(); sala = null; entrarLugar(s); if (sala) { sala.x = x; sala.y = y; posSala(); } }
    }
  };
}

function abrirMuebleria() {
  abierto = true; teclas.clear(); sonar("abrir");
  const capa = $("ciCapa"); capa.hidden = false;
  const pintar = () => {
    const cat = Object.entries(datos.catalogo_muebles || {});
    capa.innerHTML = `<div class="ci-dialogo ci-tienda-d" role="dialog" aria-modal="true" aria-label="Mueblería">
      <header><span class="ci-tienda-ico">${icoTienda("sofa")}</span><div><small>Mueblería Hogar Dulce</small><b>Muebles para tu casa</b><p class="ci-saldo">Tienes $ ${datos.dinero.toLocaleString("es-CO")}</p></div><button type="button" class="ci-x" data-cerrar aria-label="Cerrar">✕</button></header>
      ${datos.propiedades.length ? "" : '<p class="ci-alerta suave">Primero compra una casa (busca los letreros «Se vende»): los muebles van adentro.</p>'}
      <div class="ci-muebles">${cat.map(([k, m]) => `<div class="ci-mueble"><span>${icoMueble(k, m[2])}</span><b>${esc(m[0])}</b><small>${m[3]}×${m[4]} · tienes ${(datos.muebles || {})[k] || 0} guardados</small><button type="button" class="bj" data-comprar-mueble="${k}" ${datos.dinero < m[1] || !datos.propiedades.length ? "disabled" : ""}>$ ${m[1]}</button></div>`).join("")}</div></div>`;
  };
  pintar();
  capa.onclick = async (e) => {
    if (e.target === capa || e.target.closest("[data-cerrar]")) { cerrar(); return; }
    const bt = e.target.closest("[data-comprar-mueble]"); if (!bt) return;
    bt.disabled = true;
    try { const r = await pedir("/api/ciudad/hogar", { accion: "comprar", id: bt.dataset.comprarMueble }); Object.assign(datos, r); sonar("moneda"); aviso(r.mensaje); pintarHud(); pintar(); }
    catch (er) { aviso(er.message, true); bt.disabled = false; }
  };
}
function decorar() {
  abierto = true; teclas.clear(); sonar("abrir");
  const capa = $("ciCapa"); capa.hidden = false;
  const W = 10, H = 6;
  let elegido = null;
  const pintar = () => {
    const inv = Object.entries(datos.muebles || {}).filter(([, n]) => n > 0), cat = datos.catalogo_muebles || {};
    const celdas = [];
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) celdas.push(`<button type="button" class="ci-dec-celda" data-c="${c}" data-r="${r}" style="grid-column:${c + 1};grid-row:${r + 1}" aria-label="Casilla ${c + 1}, ${r + 1}"></button>`);
    const puestos = (datos.casa_muebles || []).map((m) => { const i = cat[m.id]; return i ? `<button type="button" class="ci-dec-mueble${m.id === "alfombra" ? " plano" : ""}${MUEBLE_CON_ICONO.has(m.id) ? " arte" : ""}" data-quitar-m="${m.id}" data-c="${m.c}" data-r="${m.r}" style="grid-column:${m.c + 1}/span ${i[3]};grid-row:${m.r + 1}/span ${i[4]}" title="Quitar ${esc(i[0])}">${arteCosa({ mueble: m.id, w: i[3], h: i[4] }) ?? i[2]}</button>` : ""; }).join("");
    capa.innerHTML = `<div class="ci-dialogo ci-tienda-d ci-decorar" role="dialog" aria-modal="true" aria-label="Decorar tu casa">
      <header><span class="ci-tienda-ico">${ICO.casa}</span><div><small>Tu casa</small><b>Decorar</b><p class="ci-saldo">${elegido ? `Toca dónde poner: <b>${esc(cat[elegido][0])}</b>` : "Elige un mueble guardado y toca dónde va. Toca un mueble puesto para guardarlo."}</p></div><button type="button" class="ci-x" data-cerrar aria-label="Listo">✕</button></header>
      <div class="ci-dec-plano">${celdas.join("")}${puestos}</div><p class="ci-nota" style="text-align:center">⬇ La puerta está abajo</p>
      <div class="ci-dec-inv">${inv.length ? inv.map(([k, n]) => `<button type="button" class="ci-mueble-chip${elegido === k ? " on" : ""}" data-elegir="${k}"><span>${icoMueble(k, cat[k]?.[2])}</span>${esc(cat[k]?.[0] || k)} ×${n}</button>`).join("") : '<p class="ci-nota">No tienes muebles guardados. Cómpralos en la Mueblería.</p>'}</div></div>`;
  };
  pintar();
  capa.onclick = async (e) => {
    if (e.target === capa || e.target.closest("[data-cerrar]")) { cerrar(); if (sala?.s.id === "casa") { const s = sala.s, x = sala.x, y = sala.y; $("ciSala")?.remove(); sala = null; entrarLugar(s); if (sala) { sala.x = x; sala.y = y; posSala(); } } return; }
    const el = e.target.closest("[data-elegir]"); if (el) { elegido = el.dataset.elegir; pintar(); return; }
    const q = e.target.closest("[data-quitar-m]");
    const cel = e.target.closest("[data-c]");
    try {
      if (q && !elegido) { const r = await pedir("/api/ciudad/hogar", { accion: "quitar", id: q.dataset.quitarM, c: +q.dataset.c, r: +q.dataset.r }); Object.assign(datos, r); sonar("toque"); pintar(); return; }
      if (cel && elegido) { const r = await pedir("/api/ciudad/hogar", { accion: "poner", id: elegido, c: +cel.dataset.c, r: +cel.dataset.r }); Object.assign(datos, r); sonar("equipar"); if (!(datos.muebles || {})[elegido]) elegido = null; pintar(); }
    } catch (er) { aviso(er.message, true); }
  };
}

// ---------------------------------------------------------------------- metro y taxi ----
// ---------------------------------------------------------------- metro ----
// Una línea de metro de punta a punta, con dos trenes (uno en cada sentido). Paran en cada estación con las
// puertas abiertas un rato: si el tren está en el andén subes, eliges a qué estación vas y te bajas donde quieras
// con «Bajar aquí». El tren recorre su vía entre estaciones y la cámara va contigo.
const METRO_PARADA = 6.5;
let METRO_LINEA = [], METRO_TRENES = [], enMetro = null, metroUIEl = null, metroClave = "";
let metroMarcaT = 0;
function armarMetro() {
  METRO_TRENES.forEach((tr) => tr.el?.remove());
  enMetro = null;
  METRO_LINEA = tiendas.filter((t) => t.id === "metro").sort((a, b) => a.x - b.x);
  METRO_TRENES = [];
  const n = METRO_LINEA.length;
  if (n < 2) return;
  METRO_TRENES.push({ i: 0, dir: 1, fase: "parado", t: 3, via: 1, dur: 1 });
  METRO_TRENES.push({ i: n - 1, dir: -1, fase: "parado", t: 9, via: n - 2, dur: 1 });
}
// cuánto tarda el tren entre dos estaciones (según la distancia)
const metroTiempo = (i, j) => 4 + Math.hypot(METRO_LINEA[j].x - METRO_LINEA[i].x, METRO_LINEA[j].y - METRO_LINEA[i].y) / T * .3;
const metroDestinos = (i, dir) => METRO_LINEA.map((_, j) => j).filter((j) => (j - i) * dir > 0);
function metroEta(tr, idx) {
  const n = METRO_LINEA.length;
  let s, pos, dir = tr.dir;
  if (tr.fase === "viaja") { if (tr.via === idx) return tr.t; s = tr.t + METRO_PARADA; pos = tr.via; }
  else { if (tr.i === idx) return 0; s = tr.t; pos = tr.i; }
  for (let g = 0; g < 40; g++) {
    if (pos + dir < 0 || pos + dir >= n) dir *= -1;
    s += metroTiempo(pos, pos + dir);
    pos += dir;
    if (pos === idx) return s;
    s += METRO_PARADA;
  }
  return null;
}
// los trenes van por debajo de la ciudad: no se dibujan en la calle. La estación se ilumina cuando su puerta está abierta
function pasoMetro(dt) {
  if (!METRO_TRENES.length) return;
  const n = METRO_LINEA.length;
  let cambio = false;
  METRO_TRENES.forEach((tr) => {
    tr.t -= dt;
    if (tr.fase === "viaja" && tr.t <= 0) {   // llegó a la estación: abre puertas
      tr.i = tr.via; tr.fase = "parado"; tr.t = METRO_PARADA; cambio = true;
      if (tr.i + tr.dir < 0 || tr.i + tr.dir >= n) tr.dir *= -1;   // en la cabecera da la vuelta
    } else if (tr.fase === "parado" && tr.t <= 0) {   // cierra puertas y sale hacia la siguiente
      tr.via = tr.i + tr.dir; tr.dur = metroTiempo(tr.i, tr.via); tr.fase = "viaja"; tr.t = tr.dur; cambio = true;
    }
  });
  metroMarcaT -= dt;
  if (cambio || metroMarcaT <= 0) { metroMarcaT = 0.5; marcarAndenes(); }
  if (enMetro) {   // adentro no caminas: te quedas en la estación de origen mientras el tren viaja
    const tr = enMetro.tren;
    if (tr.fase === "parado" && tr.i === enMetro.destino && tr.t < METRO_PARADA - 1.2) { bajarMetro(tr.i); return; }
    actualizarMetroUI();
  }
}
// la estación se ilumina mientras el tren está abierto en su andén
function marcarAndenes() {
  document.querySelectorAll(".ci-anden-abierto").forEach((e) => e.classList.remove("ci-anden-abierto"));
  METRO_TRENES.forEach((tr) => {
    if (tr.fase === "parado") $(`ciT${tiendas.indexOf(METRO_LINEA[tr.i])}`)?.classList.add("ci-anden-abierto");
  });
}
async function subirMetro(tr, j, desde, boton) {
  if (!tr || tr.fase !== "parado" || tr.i !== desde) { aviso("El metro ya salió. Mira cuánto falta para el siguiente.", true); abrirMetro(METRO_LINEA[desde]); return; }
  try {
    const r = await pedir("/api/ciudad/viaje", { medio: "metro" });
    Object.assign(datos, r); pintarHud();
  } catch (er) { aviso(er.message, true); if (boton) boton.disabled = false; return; }
  cerrar();
  enMetro = { tren: tr, destino: j };
  E.ciYo.style.visibility = "hidden";
  metroClave = "";
  sonar("boop"); vibrar([15, 40, 15]);
  aviso(`Subiste al metro hacia ${METRO_LINEA[j].nombre}. Puedes bajarte en cualquier estación.`);
  guardarPos();
}
function bajarMetro(i) {
  const est = METRO_LINEA[i], p = cercaDe(est.x, est.y + 70) || est;
  enMetro = null; E.ciYo.style.visibility = ""; metroClave = "";
  Object.assign(jugador, { x: p.x, y: p.y });
  metroUI().hidden = true;
  camPrev = "";
  aviso(`Bajaste en ${est.nombre}.`);
  guardarPos();
}
function metroUI() {
  if (!metroUIEl) {
    metroUIEl = document.createElement("div"); metroUIEl.className = "ci-metro-ui"; metroUIEl.hidden = true;
    metroUIEl.onclick = (e) => { const b = e.target.closest("[data-bajar]"); if (b) bajarMetro(+b.dataset.bajar); };
    $("ciVista")?.appendChild(metroUIEl);
  }
  return metroUIEl;
}
function actualizarMetroUI() {
  const el = metroUI();
  if (!enMetro) { el.hidden = true; return; }
  el.hidden = false;
  const tr = enMetro.tren, dest = METRO_LINEA[enMetro.destino];
  const clave = `${tr.fase}-${tr.i}-${tr.via}`;
  if (clave !== metroClave) {   // solo se redibuja al cambiar de estación (así los botones no se pierden)
    metroClave = clave;
    el.innerHTML = tr.fase === "viaja"
      ? `<b>🚇 Metro · en camino</b><small>Próxima: ${esc(METRO_LINEA[tr.via].nombre)} · <span class="cuenta"></span> s</small><small class="dest">Vas hacia ${esc(dest.nombre)}</small>`
      : `<b>🚇 ${esc(METRO_LINEA[tr.i].nombre)}</b><small>Puertas abiertas · cierran en <span class="cuenta"></span> s</small>${tr.i !== enMetro.destino ? `<button type="button" class="bj" data-bajar="${tr.i}">Bajar aquí</button>` : ""}<small class="dest">Vas hacia ${esc(dest.nombre)}</small>`;
  }
  const c = el.querySelector(".cuenta"); if (c) c.textContent = Math.max(0, Math.ceil(tr.t));
}
// Diálogo en la estación: si el tren está en el andén, eliges destino y subes; si no, cuánto falta.
function abrirMetro(s) {
  const idx = METRO_LINEA.indexOf(s);
  if (idx < 0) { aviso("Este metro todavía no tiene servicio.", true); return; }
  abierto = true; teclas.clear(); sonar("abrir");
  const capa = $("ciCapa"); capa.hidden = false;
  const enAndén = METRO_TRENES.find((tr) => tr.fase === "parado" && tr.i === idx);
  const proximo = METRO_TRENES.map((tr) => metroEta(tr, idx)).filter((x) => x != null).sort((a, b) => a - b)[0];
  let cuerpo;
  if (datos.busqueda >= 2) cuerpo = '<p class="ci-alerta">Hay policías en los torniquetes: con tantas estrellas no puedes entrar.</p>';
  else if (enAndén) {
    const destinos = metroDestinos(idx, enAndén.dir), n = METRO_TRENES.indexOf(enAndén);
    cuerpo = `<p class="ci-saldo">Puertas abiertas: el metro sale en ${Math.ceil(enAndén.t)} s. Elige a dónde vas (pasaje $ ${datos.metro_precio}):</p><ol class="ci-linea-metro">${destinos.map((j) => `<li><i></i><b>${esc(METRO_LINEA[j].nombre)}</b><small>${Math.abs(j - idx)} estación(es)</small><button type="button" class="bj" data-subir="${j}" data-tren="${n}" data-desde="${idx}">Subir</button></li>`).join("")}</ol>`;
  } else cuerpo = `<p class="ci-saldo">${proximo != null ? `El próximo metro llega en unos ${Math.ceil(proximo)} s. Espera en el andén.` : "Este metro no tiene servicio en este momento."}</p>`;
  capa.innerHTML = `<div class="ci-dialogo ci-tienda-d ci-metro" role="dialog" aria-modal="true" aria-label="Metro">
    <header><span class="ci-tienda-ico m">${ICO.metro}</span><div><small>Estación de metro · estás en</small><b>${esc(s.nombre)}</b><p class="ci-saldo">Tienes $ ${datos.dinero.toLocaleString("es-CO")}</p></div><button type="button" class="ci-x" data-cerrar aria-label="Cerrar">✕</button></header>
    ${cuerpo}</div>`;
  capa.onclick = async (e) => {
    if (e.target === capa || e.target.closest("[data-cerrar]")) { cerrar(); return; }
    const b = e.target.closest("[data-subir]"); if (!b) return;
    b.disabled = true;
    await subirMetro(METRO_TRENES[+b.dataset.tren], +b.dataset.subir, +b.dataset.desde, b);
  };
}
const precioTaxi = (o) => Math.round(Math.max(datos.taxi[0], Math.min(datos.taxi[1], datos.taxi[0] + Math.hypot(o.x - jugador.x, o.y - jugador.y) / T * 10 / 60)));
async function pedirTaxi(o) {
  try {
    const r = await pedir("/api/ciudad/viaje", { medio: "taxi", metros: Math.hypot(o.x - jugador.x, o.y - jugador.y) / T * 10 });
    Object.assign(datos, r); pintarHud();
    viajeRapido("🚕", "Taxi", `Vas para: ${o.nombre || "tu destino"} · $ ${r.precio}`, cercaDe(o.x, o.y), "taxi");
  } catch (er) { aviso(er.message, true); }
}
function viajeRapido(ico, titulo, texto, llegada, clase) {
  enTunel = true; teclas.clear(); sonar("boop");
  if (enAuto) { enAuto = false; pintarAuto(); }
  const el = $("ciTunel");
  if (el) { el.className = `ci-tunel ${clase}`; el.querySelector("b").textContent = `${ico} ${titulo}`; el.querySelector("small").textContent = texto; el.hidden = false; void el.offsetWidth; el.classList.add("entra"); }
  setTimeout(() => { Object.assign(jugador, llegada); camPrev = ""; guardarPos(); }, 1300);
  setTimeout(() => { if (el) { el.classList.add("sale"); setTimeout(() => { el.hidden = true; el.className = "ci-tunel"; }, 450); } enTunel = false; aviso(clase === "taxi" ? "Llegaste. El taxista te desea un buen día." : "Llegaste a la estación."); }, 1900);
}

// ---------------------------------------------------------------------- en línea: quién está y el ranking ----
async function abrirOnline(tab = "linea") {
  if (abierto) return;
  abierto = true; teclas.clear(); sonar("abrir");
  const capa = $("ciCapa"); capa.hidden = false;
  const CAM = { policia: "👮 Policía", delincuente: "🦹 Delincuente", ciudadano: "🧑‍💻 Ciudadano" };
  const pintar = async () => {
    capa.innerHTML = `<div class="ci-dialogo ci-tienda-d ci-online-d" role="dialog" aria-modal="true" aria-label="En línea"><header><span class="ci-tienda-ico">🌐</span><div><small>La ciudad en línea</small><b>${tab === "linea" ? "Quién está jugando" : "Ranking de la ciudad"}</b></div><button type="button" class="ci-x" data-cerrar aria-label="Cerrar">✕</button></header>
      <nav class="ci-tabs"><button type="button" class="${tab === "linea" ? "on" : ""}" data-tab="linea">En línea</button><button type="button" class="${tab === "ranking" ? "on" : ""}" data-tab="ranking">Ranking</button></nav><div id="ciOnCuerpo"><p class="ci-nota">Cargando…</p></div></div>`;
    try {
      if (tab === "linea") {
        const r = await api("/api/ciudad/jugadores");
        $("ciOnCuerpo").innerHTML = r.jugadores.length ? `<ul class="ci-lista-on">${r.jugadores.map((j) => `<li class="${j.yo ? "yo" : ""}"><b>${esc(j.nombre)}${j.yo ? " (tú)" : ""}</b><small>${esc(CAM[j.camino] || "Sin camino")} · ${esc(infoIsla(j.barrio)?.nombre || "En camino")}${j.busqueda ? ` · <span class="ci-se-busca">${"★".repeat(j.busqueda)}</span>` : ""}${j.en_auto ? " · 🚗" : ""}</small>${j.yo ? "" : `<button type="button" class="bb" data-ir-j="${j.x},${j.y}" data-nom="${esc(j.nombre)}">Ir hacia allá</button>`}</li>`).join("")}</ul>` : '<p class="ci-nota">No hay nadie más en línea ahora.</p>';
      } else {
        const r = await api("/api/ciudad/ranking");
        const tabla = (t, k, f) => `<section class="ci-rank"><h3>${t}</h3><ol>${r[k].lista.map((x) => `<li class="${x.yo ? "yo" : ""}"><b>${esc(x.nombre)}</b><span>${f(x)}</span></li>`).join("") || "<li>Todavía nadie</li>"}</ol>${r[k].mi_puesto ? `<small>Tu puesto: #${r[k].mi_puesto}</small>` : ""}</section>`;
        $("ciOnCuerpo").innerHTML = `<div class="ci-ranks">${tabla("💰 Los más ricos", "dinero", (x) => `$ ${x.valor.toLocaleString("es-CO")}`)}${tabla("⭐ Mejor reputación", "reputacion", (x) => x.valor.toLocaleString("es-CO"))}${tabla("🏁 Más lejos en su camino", "camino", (x) => `Nivel ${x.valor} · ${esc(CAM[x.camino] || "")}`)}</div>`;
      }
    } catch (er) { $("ciOnCuerpo").innerHTML = `<p class="ci-alerta">${esc(er.message)}</p>`; }
  };
  await pintar();
  capa.onclick = (e) => {
    if (e.target === capa || e.target.closest("[data-cerrar]")) { cerrar(); return; }
    const t = e.target.closest("[data-tab]"); if (t) { tab = t.dataset.tab; pintar(); return; }
    const ir = e.target.closest("[data-ir-j]"); if (ir) { const [x, y] = ir.dataset.irJ.split(",").map(Number); destino = { x, y, nombre: ir.dataset.nom }; cerrar(); aviso(`Destino: ${ir.dataset.nom}`); }
  };
}

// ---------------------------------------------------------------------- hackeo (minijuego, no es real) ----
// Tres fases de videojuego: romper el «firewall» (memoria), adivinar la clave de 4 cifras con pistas y escoger
// el archivo que vale. La clave la guarda el servidor del juego.
async function abrirHackeo() {
  if (abierto) return;
  if (datos.busqueda) { aviso("Con la policía encima no te puedes sentar a hackear.", true); return; }
  let h;
  try { h = (await api("/api/ciudad/hackeo")).hackeo; } catch (er) { aviso(er.message, true); return; }
  if (h.hecho) { aviso("Hoy ya hackeaste ese servidor: cambiaron todas las claves.", true); return; }
  abierto = true; teclas.clear(); sonar("abrir");
  const capa = $("ciCapa"); capa.hidden = false;
  let fase = h.abierto ? 3 : h.intentos.length ? 2 : 1, ronda = 0, seq = [], toque = [], mostrando = false, cifras = [0, 0, 0, 0];
  const rastreo = { hasta: performance.now() + 150000 };
  const marco = (cuerpo) => `<div class="ci-dialogo ci-hack" role="dialog" aria-modal="true" aria-label="Hackeo"><header><span class="ci-hack-ico">⌁</span><div><small>Minijuego · servidor de ${esc(h.empresa)}</small><b>${["", "Fase 1: rompe el firewall", "Fase 2: adivina la clave", "Fase 3: llévate el archivo"][fase]}</b></div><button type="button" class="ci-x" data-cerrar aria-label="Salir">✕</button></header>
    <div class="ci-hack-rastreo"><span>Rastreo</span><i><u id="ciRastreo"></u></i></div>${cuerpo}</div>`;
  const pintar = () => {
    if (fase === 1) {
      capa.innerHTML = marco(`<p class="ci-nota">Mira qué nodos se prenden y tócalos en el mismo orden. Ronda ${ronda + 1} de 3.</p><div class="ci-hack-nodos">${Array.from({ length: 9 }, (_, k) => `<button type="button" class="ci-nodo" data-nodo="${k}" aria-label="Nodo ${k + 1}"></button>`).join("")}</div><p class="ci-resultado" id="ciRes"></p>`);
      setTimeout(mostrarSeq, 500);
    } else if (fase === 2) {
      const quedan = h.max - h.intentos.length;
      capa.innerHTML = marco(`<p class="ci-nota">La clave tiene 4 cifras. Después de cada intento: <b>🟢</b> = cifras en su lugar, <b>🟡</b> = cifras que están pero en otro lugar. Te quedan <b>${quedan}</b> intentos.</p>
        <div class="ci-hack-clave">${cifras.map((n, k) => `<div><button type="button" data-mas="${k}" aria-label="Subir">▲</button><b>${n}</b><button type="button" data-menos="${k}" aria-label="Bajar">▼</button></div>`).join("")}</div>
        <button type="button" class="bj" data-probar style="width:100%">Probar clave</button>
        <ol class="ci-hack-hist">${h.intentos.map((x) => `<li><code>${x.intento.join(" ")}</code><span>${"🟢".repeat(x.exactos)}${"🟡".repeat(x.presentes)}${!x.exactos && !x.presentes ? "⚪ ninguna" : ""}</span></li>`).join("")}</ol>`);
    } else {
      capa.innerHTML = marco(`<p class="ci-nota">¡Entraste! Solo alcanzas a bajar <b>un</b> archivo antes de que te saquen. Escoge el que vale plata.</p>
        <ul class="ci-hack-arch">${h.archivos.map((a) => `<li><button type="button" data-arch="${esc(a.nombre)}"><b>📄 ${esc(a.nombre)}</b><small>${esc(a.desc)}</small></button></li>`).join("")}</ul>`);
    }
  };
  const mostrarSeq = async () => {
    mostrando = true; toque = [];
    seq = Array.from({ length: 3 + ronda }, () => Math.floor(Math.random() * 9));
    for (const k of seq) {
      const b = capa.querySelector(`[data-nodo="${k}"]`); if (!b) return;
      b.classList.add("on"); sonar("clic"); await new Promise((r) => setTimeout(r, 420)); b.classList.remove("on"); await new Promise((r) => setTimeout(r, 160));
    }
    mostrando = false;
  };
  const tic2 = () => {
    if (!capa.querySelector(".ci-hack")) return;
    const q = Math.max(0, (rastreo.hasta - performance.now()) / 150000);
    const u = $("ciRastreo"); if (u) { u.style.width = `${(1 - q) * 100}%`; u.classList.toggle("alto", q < .25); }
    if (q <= 0) { cerrar(); aviso("Te rastrearon y cortaste la conexión a tiempo. Puedes volver a intentarlo.", true); return; }
    requestAnimationFrame(tic2);
  };
  pintar(); requestAnimationFrame(tic2);
  capa.onclick = async (e) => {
    if (e.target === capa || e.target.closest("[data-cerrar]")) { cerrar(); return; }
    const nd = e.target.closest("[data-nodo]");
    if (nd && fase === 1 && !mostrando) {
      const k = +nd.dataset.nodo; nd.classList.add("on"); setTimeout(() => nd.classList.remove("on"), 150);
      toque.push(k);
      if (seq[toque.length - 1] !== k) { $("ciRes").className = "ci-resultado mal"; $("ciRes").textContent = "Alarma: ese no era. Mira otra vez."; sonar("incorrecto"); setTimeout(mostrarSeq, 700); return; }
      if (toque.length === seq.length) { sonar("correcto"); ronda++; if (ronda >= 3) { fase = 2; } pintar(); }
      return;
    }
    const mas = e.target.closest("[data-mas]"), menos = e.target.closest("[data-menos]");
    if (mas || menos) { const k = +(mas || menos).dataset[mas ? "mas" : "menos"]; cifras[k] = (cifras[k] + (mas ? 1 : 9)) % 10; sonar("clic"); pintar(); return; }
    if (e.target.closest("[data-probar]")) {
      try {
        const r = await pedir("/api/ciudad/hackeo", { accion: "probar", intento: cifras });
        Object.assign(datos, r); h = r.hackeo; pintarHud();
        if (h.abierto) { sonar("premio"); fase = 3; }
        else if (h.hecho) { cerrar(); aviso("Se acabaron los intentos: el sistema bloqueó la cuenta y avisó a la policía.", true); if (datos.busqueda) persecucion(true); return; }
        else sonar("incorrecto");
        pintar();
      } catch (er) { aviso(er.message, true); }
      return;
    }
    const ar = e.target.closest("[data-arch]");
    if (ar && fase === 3) {
      try {
        const r = await pedir("/api/ciudad/hackeo", { accion: "descargar", archivo: ar.dataset.arch });
        Object.assign(datos, r); pintarHud(); cerrar();
        aviso(r.mensaje, !r.pago); sonar(r.pago ? "moneda" : "incorrecto"); if (r.pago) animoYo("guino", 2000);
        if (sala) sala.poli = true; else if (datos.busqueda) persecucion(true);
      } catch (er) { aviso(er.message, true); }
    }
  };
}

// ---------------------------------------------------------------------- la ciudad está viva ----
// Aviones que despegan en el aeropuerto y barcos que van y vienen por los canales.
let avion = null, proxAvion = 0;
const AVION_SVG = '<svg viewBox="0 0 120 100" width="150" height="125" aria-hidden="true"><path d="M60 4c5 0 7 8 7 16v18l46 22v10l-46-12v22l12 9v7l-19-5-19 5v-7l12-9V58L7 70V60l46-22V20c0-8 2-16 7-16z" fill="#f8fafc" stroke="#334155" stroke-width="2.5"/><path d="M53 22h14v6H53z" fill="#38bdf8"/><path d="M57 80h6v6h-6z" fill="#ef4444"/></svg>';
function ambiente(t, dt) {
  const aero = ZONAS.find((z) => z.id === "aeropuerto");
  if (aero && !avion && t > proxAvion) {
    proxAvion = t + 32000 + Math.random() * 20000;
    const y = (aero.oy + 11.5) * T, x0 = (aero.ox + 4) * T, x1 = (aero.ox + 44) * T;
    if (Math.hypot(jugador.x - (x0 + x1) / 2, jugador.y - y) < 3200) {
      const el = document.createElement("div"); el.className = "ci-avion-amb"; el.innerHTML = `<i class="ci-avion-sombra">${AVION_SVG}</i>${AVION_SVG}`;
      E.ciMundo.appendChild(el); avion = { el, x: x0, y, v: 40, x1, alto: 0 };
      if (Math.hypot(jugador.x - x0, jugador.y - y) < 1400) sonar("boop");
    }
  }
  if (avion) {
    const a = avion; a.v = Math.min(620, a.v + 120 * dt); a.x += a.v * dt;
    const k = (a.x - (a.x1 - 26 * T)) / (26 * T);
    if (k > .35) a.alto = Math.min(1, a.alto + dt * .45);
    a.el.style.transform = `translate3d(${a.x - 75}px,${a.y - 62 - a.alto * 40}px,0) rotate(90deg) scale(${1 + a.alto * .9})`;
    a.el.firstElementChild.style.transform = `translate(${a.alto * 60}px,${-a.alto * 90}px)`;
    a.el.firstElementChild.style.opacity = String(.35 * (1 - a.alto));
    a.el.dataset.cx = a.x; a.el.dataset.cy = a.y;
    if (a.x > a.x1 + 30 * T) { a.el.remove(); avion = null; }
  }
  // tren elevado: va de punta a punta y para un momento en cada extremo
  TRENES.forEach((tr) => {
    if (!tr.el) { tr.el = document.createElement("div"); tr.el.className = "ci-tren"; tr.el.innerHTML = "<i></i><i></i><i></i><i></i>"; E.ciMundo.appendChild(tr.el); }
    const largo = (tr.c2 - tr.c1) * T;
    if (tr.espera > 0) tr.espera -= dt;
    else { tr.k += tr.dir * dt * 240 / largo; if (tr.k > 1 || tr.k < 0) { tr.dir *= -1; tr.k = Math.max(0, Math.min(1, tr.k)); tr.espera = 3; } }
    const x = tr.c1 * T + largo * tr.k, y = tr.f * T + 22;
    tr.el.style.transform = `translate3d(${x}px,${y}px,0) scaleX(${tr.dir})`;
    tr.el.dataset.cx = x; tr.el.dataset.cy = y;
  });
  // barcos
  BARCOS.forEach((bc) => {
    if (!bc.el) { bc.el = document.createElement("div"); bc.el.className = `ci-barco b-${bc.tipo}`; bc.el.innerHTML = bc.tipo === "carga" ? '<i></i><i></i><i></i><i></i>' : "<i></i><b></b>"; E.ciMundo.appendChild(bc.el); }
    const largo = (bc.c2 - bc.c1) * T;
    bc.k += bc.dir * dt * (bc.tipo === "carga" ? 28 : 55) / largo;
    if (bc.k > 1 || bc.k < 0) { bc.dir *= -1; bc.k = Math.max(0, Math.min(1, bc.k)); }
    const x = bc.c1 * T + largo * bc.k, y = (bc.f + .5) * T;
    bc.el.style.transform = `translate3d(${x}px,${y}px,0) scaleX(${bc.dir})`;
    bc.el.dataset.cx = x; bc.el.dataset.cy = y;
  });
}
// Cada minuto: si cambió de día a noche la ciudad se repinta, y si cambió el clima se actualiza.
// El tema claro u oscuro de la app no toca el mapa.
function revisarDia() {
  const nueva = esDeNoche() ? PALETAS.oscuro : PALETAS.claro;
  if (nueva !== PAL && mapa.length) { PAL = nueva; trozos.clear(); camPrev = ""; try { fondoMapa(); } catch { /* aún no */ } }
  noche(); ponerClima();
}
setInterval(revisarDia, 60000);

// ---------------------------------------------------------------------- eventos locos de la calle ----
// Cada rato pasa algo raro cerca de ti: una vaca con gafas, un OVNI, un payaso en monociclo que roba bolsos…
// Los que huyen (aspiradora, payaso) hay que alcanzarlos; los demás tienen opciones buenas… y otras no tanto.
// Los eventos se dibujan a mano (eventos-locos.js): cada escena tiene su arte, su caso y su pista.
const EVENTO_HUYE = new Set(["aspiradora", "payaso", "perro"]);
let evento = null, proxEvento = 0;
function pasoEvento(t, dt) {
  if (!datos?.eventos || datos.interruptores?.fechorias === false && false) return;
  if (!proxEvento) proxEvento = t + 25000 + Math.random() * 20000;
  if (!evento) {
    if (t < proxEvento || carrera || datos.busqueda || datos.eventos_hoy >= datos.eventos_dia) return;
    proxEvento = t + 55000 + Math.random() * 50000;
    crearEvento();
    return;
  }
  const d = Math.hypot(evento.x - jugador.x, evento.y - jugador.y);
  if (evento.huye) {
    // huye de verdad: busca calles lejos de ti, corre a toda (se cansa a ratos) y dobla en las esquinas
    const e = evento;
    e.aliento = (e.aliento ?? 3) - dt;
    if (e.aliento < -1.6) e.aliento = 2.5 + Math.random() * 2;
    const animo = e.aliento > 0 ? 1.05 : .7;   // sprint… y se cansa
    e.tm = (e.tm ?? 0) - dt; e.tp = (e.tp ?? 0) - dt;
    if (!e.meta || e.tm <= 0 || (e.sig && d < 140 && e.tp <= 0)) { e.meta = lugarHuida(e) || e.meta; e.tm = 2.2; e.tp = .8; e.sig = null; }
    if (e.meta && (!e.sig || Math.hypot(centro(e.sig[0], e.sig[1]).x - e.x, centro(e.sig[0], e.sig[1]).y - e.y) < 6)) e.sig = caminoA(Math.floor(e.y / T), Math.floor(e.x / T), e.meta[0], e.meta[1]);
    const v = (enAuto ? .78 : .9) * velocidad() * animo * dt;
    if (e.sig) {
      const m = centro(e.sig[0], e.sig[1]), dx = m.x - e.x, dy = m.y - e.y, l = Math.hypot(dx, dy) || 1, p2 = Math.min(l, v);
      e.x += dx / l * p2; e.y += dy / l * p2;
    }
    e.el?.classList.toggle("cansado", e.aliento <= 0);
    if (d < (enAuto ? 50 : 40)) { evento.huye = false; abrirEvento(); return; }
  } else if (evento.tipo === "vaca" && cuadro % 4 === 0) {
    const nx = evento.x + Math.sin(t / 900) * .6, ny = evento.y + Math.cos(t / 1300) * .4;
    if (pisable("tierra", Math.floor(ny / T), Math.floor(nx / T))) { evento.x = nx; evento.y = ny; }
  }
  if (evento.el) {
    evento.el.style.transform = `translate3d(${evento.x}px,${evento.y}px,0)`;
    evento.el.dataset.cx = evento.x; evento.el.dataset.cy = evento.y;
    evento.el.classList.toggle("izq", evento.huye && evento.x < jugador.x);
  }
  if (t > evento.hasta || d > 1400) { aviso(evento.huye ? "Se te escapó… La ciudad sigue rara." : "Lo que pasaba se terminó solo."); quitarEvento(); }
}
function crearEvento() {
  const tipos = Object.keys(datos.eventos);
  const tipo = tipos[Math.floor(Math.random() * tipos.length)];
  let sitio = null;
  for (let i = 0; i < 40 && !sitio; i++) {
    const a = Math.random() * Math.PI * 2, r = (4 + Math.random() * 4) * T;
    const x = jugador.x + Math.cos(a) * r, y = jugador.y + Math.sin(a) * r, f = Math.floor(y / T), c = Math.floor(x / T);
    if (pisable("tierra", f, c) && abierta(islaMapa[f]?.[c])) sitio = centro(f, c);
  }
  if (!sitio) return;
  const info = datos.eventos[tipo];
  evento = { tipo, ...sitio, huye: EVENTO_HUYE.has(tipo), hasta: performance.now() + 60000 };
  const el = document.createElement("div");
  el.className = `ci-evento ev-${tipo}`;
  el.innerHTML = `<span class="ci-ev-sprite">${eventoSVG(tipo)}</span><b>!</b>`;
  E.ciMundo.appendChild(el); evento.el = el;
  const dx = evento.x - jugador.x, dy = evento.y - jugador.y;
  const lado = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "a la derecha" : "a la izquierda") : (dy > 0 ? "abajo" : "arriba");
  aviso(`Escena ${info.escena}: ${info.titulo}, ${lado}. ${evento.huye ? "¡Alcánzalo!" : "Ve a ver."}`);
  sonar("toque"); vibrar([30, 30, 30]);
}
function quitarEvento() { evento?.el?.remove(); evento = null; }
function abrirEvento() {
  if (!evento || abierto) return;
  const ev = evento, info = datos.eventos[ev.tipo];
  abierto = true; teclas.clear(); sonar("abrir");
  const capa = $("ciCapa"); capa.hidden = false;
  // el caso: el acto de la película y las últimas pistas del cuaderno
  const bloqueCaso = () => {
    const pel = datos.pelicula, cua = datos.cuaderno || [];
    return `<section class="ci-ev-caso"><small>${esc(pel?.titulo || "Glitch")}</small><b>${esc(pel?.acto?.titulo || "")}</b><p>${esc(pel?.acto?.texto || "")}</p>
      ${cua.length ? `<ol>${cua.slice(-3).map((x) => `<li>${esc(x.texto)}</li>`).join("")}</ol><small>${cua.length} pista${cua.length === 1 ? "" : "s"} en el cuaderno</small>` : "<small>El cuaderno está vacío: cada escena deja una pista.</small>"}</section>`;
  };
  let resuelto = null;
  capa.innerHTML = `<div class="ci-dialogo ci-ev-d" role="dialog" aria-modal="true" aria-label="${esc(info.titulo)}">
    <header><span class="ci-ev-marco">${eventoSVG(ev.tipo)}</span><div><small>Escena ${esc(String(info.escena))} · caso ${esc(info.caso)}</small><b>${esc(info.titulo)}</b><p class="ci-ev-tag">${esc(info.tagline)}</p></div><button type="button" class="ci-x" data-cerrar aria-label="Ignorar">✕</button></header>
    <div class="ci-ev-cuerpo">
      <p class="ci-ev-plano">${esc(info.texto)}</p>
      <p class="ci-ev-fondo"><b>Lo que pasa de fondo:</b> ${esc(info.historia)}</p>
      <div class="ci-ev-ops">${Object.entries(info.ops).map(([k, o]) => `<button type="button" class="${o.malo ? "ci-sucio" : "bj"}" data-ev="${esc(k)}">${esc(o.etiqueta || k)}</button>`).join("")}</div>
      ${bloqueCaso()}
    </div></div>`;
  capa.onclick = async (e) => {
    if (e.target === capa || e.target.closest("[data-cerrar]")) {
      cerrar(); quitarEvento();
      if (!resuelto) aviso("Lo dejaste pasar.");
      else if (resuelto.persecucion) persecucion(true);
      return;
    }
    const b = e.target.closest("[data-ev]");
    if (!b || resuelto) return;
    capa.querySelectorAll("[data-ev]").forEach((x) => { x.disabled = true; });
    try {
      const antes = datos.busqueda;
      const r = await pedir("/api/ciudad/evento", { tipo: ev.tipo, opcion: b.dataset.ev });
      Object.assign(datos, r); pintarHud(); quitarEvento();
      resuelto = { persecucion: datos.busqueda > antes };
      sonar(r.malo ? "incorrecto" : "premio"); vibrar(r.malo ? [80, 40, 80] : 40);
      animoYo(r.malo ? "guino" : "celebra", 2500);
      capa.querySelector(".ci-ev-cuerpo").innerHTML = `<div class="ci-ev-fin ${r.malo ? "malo" : "bueno"}">
        <small>${r.malo ? "Mala jugada" : "Buena jugada"}</small>
        <p class="ci-ev-msg">${esc(r.mensaje)}</p>
        ${r.dinero_ganado ? `<p class="ci-ev-plata">+ $ ${esc(String(r.dinero_ganado))}</p>` : ""}
        ${r.pista ? `<div class="ci-ev-pista"><small>Pista nueva en el cuaderno</small><b>${esc(r.pista.texto)}</b></div>` : `<p class="ci-nota">Esa pista ya estaba en tu cuaderno.</p>`}
        ${bloqueCaso()}
        <button type="button" class="bj" data-cerrar>Seguir</button></div>`;
      if (r.vehiculo_nuevo) pedir("/api/ciudad/").then((x) => { datos.tiendas = x.tiendas; }).catch(() => {});
    } catch (er) { aviso(er.message, true); cerrar(); quitarEvento(); }
  };
}

// ---- el rol cambia según lo que haces: escena cuando pasa
function revisarGiro() {
  const g = datos?.camino?.giro;
  if (!g?.id) return;
  let visto = "";
  try { visto = localStorage.getItem("cc-ciudad-giro") || ""; } catch { /* nada */ }
  if (visto === g.id) return;
  try { localStorage.setItem("cc-ciudad-giro", g.id); } catch { /* nada */ }
  const NOM = { policia: "Policía", delincuente: "Delincuente", ciudadano: "Ciudadano" };
  abierto = true; teclas.clear(); sonar(g.a === "delincuente" ? "incorrecto" : "legendario"); vibrar([60, 40, 120]);
  const capa = $("ciCapa"); capa.hidden = false;
  const otro = datos.camino.nivel;
  capa.innerHTML = `<div class="ci-dialogo ci-giro g-${g.a}" role="dialog" aria-modal="true" aria-label="${esc(g.titulo)}">
    <div class="ci-giro-roles"><span class="r-${g.de}">${NOM[g.de]}</span><i>→</i><span class="r-${g.a}">${NOM[g.a]}</span></div>
    <b>${esc(g.titulo)}</b><p>${esc(g.texto)}</p>
    <p class="ci-nota">Tu historia cambia: ahora sigues el camino de <b>${NOM[g.a]}</b> desde el nivel ${otro}. Lo que llevabas como ${NOM[g.de].toLowerCase()} queda guardado por si vuelves.</p>
    <button type="button" class="bj" data-cerrar>Seguir</button></div>`;
  capa.onclick = (e) => { if (e.target === capa || e.target.closest("[data-cerrar]")) { cerrar(); pintarHistoria?.(); } };
}

// ---- la sirena suena más fuerte entre más cerca está la patrulla
const sirenaLoop = { ac: null, o: null, g: null, lfo: null };
function sirenaCerca() {
  let dmin = 1e9;
  for (const q of policias) dmin = Math.min(dmin, Math.hypot(q.x - jugador.x, q.y - jugador.y));
  const vol = !policias.length || !sonidoActivo() ? 0 : Math.max(0, 1 - dmin / 950) * (sala ? .018 : .045);
  if (!vol && !sirenaLoop.o) return;
  try {
    if (!sirenaLoop.o) {
      const ac = (pitar.ac ||= new AudioContext()), o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
      o.type = "square"; o.frequency.value = 820; lfo.type = "triangle"; lfo.frequency.value = 1.4; lg.gain.value = 260;
      lfo.connect(lg).connect(o.frequency); g.gain.value = 0; o.connect(g).connect(ac.destination); o.start(); lfo.start();
      Object.assign(sirenaLoop, { ac, o, g, lfo });
    }
    sirenaLoop.g.gain.setTargetAtTime(vol, sirenaLoop.ac.currentTime, .2);
    if (!vol && !policias.length) {
      const s = sirenaLoop, o = s.o, lfo = s.lfo; s.o = null;
      setTimeout(() => { try { o.stop(); lfo.stop(); } catch { /* ya paró */ } }, 900);
    }
  } catch { /* sin audio */ }
}

// ---- la ciudad al 100 %
async function abrirCien() {
  if (abierto) return;
  abierto = true; teclas.clear(); sonar("abrir");
  const capa = $("ciCapa"); capa.hidden = false;
  capa.innerHTML = '<div class="ci-dialogo ci-cien"><p class="ci-nota">Contando todo lo que has hecho…</p></div>';
  let c;
  try { const r = await pedir("/api/ciudad/"); c = r.cien; datos.cien = c; } catch (er) { cerrar(); aviso(er.message, true); return; }
  const pintar = () => {
    capa.innerHTML = `<div class="ci-dialogo ci-tienda-d ci-cien" role="dialog" aria-modal="true" aria-label="Ciudad al 100 %">
      <header><span class="ci-cien-num">${c.porcentaje}<small>%</small></span><div><small>Progreso total</small><b>La Ciudad del Código al 100 %</b><p class="ci-saldo">Completa todo para ganar el Deportivo de Oro y el título «Leyenda de la Ciudad».</p></div><button type="button" class="ci-x" data-cerrar aria-label="Cerrar">✕</button></header>
      <div class="ci-cap-barra grande"><u style="width:${c.porcentaje}%"></u></div>
      <ul class="ci-cien-lista">${c.partes.map((p) => `<li class="${p.avance >= 1 ? "completo" : ""}"><span>${p.avance >= 1 ? "✔" : "○"}</span><b>${esc(p.texto)}</b><em>${Math.round(p.avance * 100)} %</em><i><u style="width:${p.avance * 100}%"></u></i><small>${p.peso} pts</small></li>`).join("")}</ul>
      <div class="ci-cien-hitos">${Object.entries(c.hitos).map(([h, pr]) => {
        const cobrado = c.cobrados.includes(h), listo = c.porcentaje >= +h;
        return `<div class="ci-hito${cobrado ? " cobrado" : listo ? " listo" : ""}"><b>${h} %</b><span>$ ${pr.dinero.toLocaleString("es-CO")} · ${pr.gemas} 💎${pr.vehiculo ? " · Deportivo de Oro" : ""}${pr.titulo ? ` · «${esc(pr.titulo)}»` : ""}</span>
          ${cobrado ? "<em>Cobrado</em>" : listo ? `<button type="button" class="bj" data-hito="${h}">Cobrar</button>` : `<em>Falta ${+h - c.porcentaje} %</em>`}</div>`;
      }).join("")}</div></div>`;
  };
  pintar();
  capa.onclick = async (e) => {
    if (e.target === capa || e.target.closest("[data-cerrar]")) { cerrar(); return; }
    const h = e.target.closest("[data-hito]"); if (!h) return;
    h.disabled = true;
    try {
      const r = await pedir("/api/ciudad/cien", { hito: h.dataset.hito });
      Object.assign(datos, r); c.cobrados.push(h.dataset.hito); pintarHud(); pintar();
      sonar("legendario"); vibrar([60, 40, 120]); import("/js/celebracion.js").then((x) => x.confeti?.()).catch(() => {});
      aviso(`¡Premio del ${h.dataset.hito} %! +$ ${r.premio.dinero.toLocaleString("es-CO")} y ${r.premio.gemas} 💎${r.premio.vehiculo ? ". El Deportivo de Oro ya está en tu garaje." : ""}`);
      if (r.premio.vehiculo) pedir("/api/ciudad/").then((x) => { datos.tiendas = x.tiendas; }).catch(() => {});
    } catch (er) { aviso(er.message, true); h.disabled = false; }
  };
}

// ---- manual: cómo se juega la ciudad (se abre solo la primera vez y con el botón «?»)
const MANUAL = [
  ["basico", "🎮", "Lo básico", `<p><b>Moverte:</b> W A S D o las flechas. En el celular, el joystick de abajo a la izquierda. Pon el celular en horizontal y usa <b>pantalla completa</b> (el botón de las esquinas).</p>
    <ul><li><kbd>E</kbd> o el botón amarillo: hablar, entrar, hackear o hacer lo que diga el botón.</li><li><kbd>F</kbd>: subir o bajar de tu vehículo.</li><li><kbd>M</kbd>: abrir el mapa (toca un lugar para marcarlo en el GPS).</li><li><kbd>/</kbd>: escribir en el chat.</li></ul>
    <p>La flecha amarilla de arriba es el <b>GPS</b>: siempre te dice a dónde ir. El círculo de arriba a la derecha es el radar.</p>`],
  ["trabajos", "💼", "Trabajos, dinero y diamantes", `<p>Los clientes con <b>!</b> sobre la cabeza tienen un problema de código. Habla con ellos, arregla el código y te pagan <b>$</b> y a veces <b>💎</b>.</p>
    <ul><li>Hay trabajos fáciles y difíciles, <b>urgentes</b> (con reloj), <b>VIP</b> (pagan más) y <b>grandes trabajos</b>.</li><li>Cada día salen trabajos nuevos.</li><li>Si haces bien el trabajo, sube tu <b>confianza</b> y tu <b>reputación</b> (las estrellas buenas): pagan más.</li><li>Si te equivocas mucho o haces trampa, la gente confía menos en ti.</li></ul>`],
  ["islas", "🏝️", "Islas y barrios", `<p>La ciudad tiene <b>4 islas</b> y cada curso de Aprende es un <b>barrio</b>. Empiezas en una isla; cada <b>trabajo nuevo</b> que arreglas en ella cuenta para abrir la siguiente. Arriba ves cuánto llevas: «Para abrir Isla de Datos: 7/15 trabajos en Isla de los Lenguajes».</p><p>Ojo: repetir un trabajo que ya hiciste hoy no cuenta, y las entregas cuentan cuando terminas el último arreglo en el punto de entrega.</p>`],
  ["tiendas", "🛒", "Tiendas y lugares", `<ul><li><b>Concesionario:</b> carros, motos, botes, helicóptero y avioneta.</li><li><b>Taller:</b> mejoras (turbo, neón), pintura y despistar a la policía.</li><li><b>Kiosco y supermercado:</b> café turbo (corres más), pistas y mapas.</li><li><b>Casas y edificios:</b> se compran, te dan plata cada día y sirven de escondite.</li><li><b>Arcade:</b> los minijuegos, dentro de la ciudad.</li><li><b>Carrera:</b> carreras contra el reloj con medallas.</li><li><b>Comisaría:</b> ahí te puedes entregar.</li></ul><p><b>Puedes entrar a casi todo</b>: acércate, toca <kbd>E</kbd> y adentro caminas como afuera. Ve al mostrador (o a la máquina) y toca <kbd>E</kbd> otra vez. Para salir, camina por la puerta o toca «Salir».</p>`],
  ["vehiculos", "🚗", "Vehículos, nadar y volar", `<ul><li><b>Carros y motos:</b> por tierra.</li><li><b>Moto de agua y lancha:</b> solo por el agua; te bajas en la orilla (o te tiras al agua y nadas).</li><li><b>Aerodeslizador y Glitchmóvil:</b> tierra y agua.</li><li><b>Helicóptero:</b> vuela sobre todo y aterriza donde haya tierra libre.</li><li><b>Avioneta:</b> la más rápida; solo aterriza en una calle.</li><li><b>Nadar:</b> a pie puedes meterte al agua; vas más despacio.</li></ul><p>Si tu vehículo quedó lejos: Mapa → <b>Traer mi vehículo</b>.</p>`],
  ["robar", "🦹", "Robar y hacer cosas malas", `<p>Puedes ir por el mal camino… pero todo se hace como un hacker de verdad, con la <b>terminal</b>:</p>
    <ul><li><b>Banco y cajero:</b> entra y toca el botón rojo («Hackear la bóveda del banco» o «Hackear un cajero»).</li><li><b>Kiosco:</b> «Forzar la caja».</li><li><b>Carros parqueados:</b> acércate a uno y toca <kbd>E</kbd> para hackearlo y llevártelo.</li><li><b>Clientes:</b> en un trabajo, «Atajo sucio: meterle un virus» (te pagan más, pero es un delito).</li><li><b>Casas de los vecinos</b> (las casitas grises): abre la cerradura inteligente con la terminal, entra y llévate cosas con <kbd>E</kbd>. Tienes 3 minutos; los dos primeros objetos no hacen ruido, desde el tercero un vecino llama a la policía.</li><li><b>La bóveda del banco</b> está adentro del banco, al fondo.</li><li><b>Lo robado va a tu bolsa</b>: véndelo en la <b>Compraventa El Mono</b> (paga menos si te buscan) o devuélvelo en la comisaría para recuperar confianza.</li></ul>
    <p>Se abre un sistema con archivos y tablas. Averigua lo que te piden (un código, una clave, una placa…) y mándalo con <code>enviar</code>. Tienes un <b>reloj</b> y <b>un solo intento</b>: si fallas o te demoras, suena la alarma y no te llevas nada. A veces sale un <b>imprevisto</b> aunque lo hagas bien.</p>
    <p>Cada robo te da <b>estrellas de búsqueda</b> y baja tu confianza. Hay un límite de robos por día.</p>`],
  ["policia", "🚨", "La policía y cómo perderla", `<p>Las estrellas de arriba (rojas) dicen cuánto te busca la policía. La <b>sirena</b> suena más fuerte entre más cerca está una patrulla. Como en GTA: con <b>3★</b> llega el escuadrón especial, con <b>4★</b> un helicóptero que no te pierde de vista y con <b>5★</b> el ejército con tanques. Las patrullas te persiguen; si te alcanzan, te arrestan: pagas una multa, pierdes confianza y, si huías con un botín, lo pierdes.</p>
    <ul><li><b>Aléjate</b> y que no te vean un rato: van bajando las estrellas.</li><li><b>Escóndete:</b> quieto en un parque junto a los arbustos, o entra a una casa tuya.</li><li><b>Taller:</b> píntale el carro o paga para despistarlos.</li><li><b>Agua y aire:</b> nadando, en bote o volando las patrullas no te alcanzan (te esperan en la orilla).</li><li><b>Entrégate</b> en la comisaría: la multa es la mitad.</li></ul><p>Mientras te buscan no puedes hacer trabajos.</p>
    <p><b>Fichado:</b> aunque te escapes, la policía se acuerda. Durante 20 minutos después de tu último delito las estrellas se <b>suman</b>: si te escapaste con 1 y vuelves a robar, ya vas con 2, y así. La ficha se borra sola si pasan 20 minutos sin hacer nada malo, o al pagar en la comisaría.</p>`],
  ["terminal", "💻", "La terminal (para hackear e investigar)", `<pre>ls -a          lo que hay (con los ocultos)
cd carpeta     entrar a una carpeta (cd .. sube)
cat archivo    leer un archivo
grep texto archivo   buscar líneas
tablas         ver las tablas
describe t     columnas de la tabla t
SELECT * FROM t WHERE col = 'valor' ORDER BY col DESC
enviar respuesta     mandar lo que averiguaste</pre><p>Los textos con espacios van entre comillas: <code>WHERE cargo = 'jefe de seguridad'</code>. También sirven <code>AND</code>, <code>OR</code>, <code>LIKE '%texto%'</code>, <code>COUNT(*)</code> y <code>SUM(col)</code>. Si te pierdes, escribe <code>pista</code>.</p>`],
  ["historia", "📖", "Historia y caminos (100 niveles)", `<p>Toca la barra morada de arriba (la de la historia) para ver qué sigue. Primero juegas el <b>prólogo «El Gran Bug»</b> (4 capítulos contra Glitch). Lo que decidas ahí define tu vida en la ciudad:</p>
    <ul><li><b>Policía:</b> investigas en las bases de datos y persigues sospechosos.</li><li><b>Delincuente:</b> golpes a bancos y blindados, y luego a huir de la policía.</li><li><b>Ciudadano:</b> arreglas sistemas y construyes tu negocio.</li></ul>
    <p>Cada camino tiene <b>100 niveles</b> en 10 partes. Subes de rango, ganas un vehículo especial en el nivel 10, y cada 10 niveles hay una decisión grande que cambia tu <b>final</b> (hay 2 finales por camino).</p><p><b>Ningún nivel es igual:</b> cada uno trae un <b>giro</b> (un testigo disfrazado de pollo, dos cajas fuertes, un sospechoso en moto, un repuesto que se llama Kevin…) y en medio de cada parte hay <b>dilemas</b> pequeños que también suman a tu final.</p>`],
  ["online", "🌐", "En línea con otros jugadores", `<ul><li>Ves a los demás jugadores moverse; tócalos para ver su ficha o saludarlos.</li><li><b>Chat</b> abajo a la izquierda y <b>emociones</b> con la carita. El chat tapa groserías y datos personales: sé amable.</li><li>Los que tienen la placa <b>POLICÍA</b> pueden arrestar a los jugadores buscados (los que brillan rojo y azul) si los alcanzan.</li><li>Toca el letrero <b>«En línea»</b> para ver quién está jugando (y en qué barrio) y el <b>ranking</b>: los más ricos, la mejor reputación y los que van más lejos en su camino.</li><li>En la ficha de alguien que está cerca puedes <b>regalarle plata</b> (hasta $ 500, 3 regalos al día).</li></ul>`],
  ["hackeo", "⌁", "Hackeo (minijuego)", `<p>En la <b>Bolsa de empleo</b> hay un servidor. Es un minijuego, no un hackeo real:</p><ol><li><b>Firewall:</b> mira qué nodos se prenden y repítelos en orden (3 rondas).</li><li><b>Clave:</b> adivina 4 cifras. 🟢 = cifra en su lugar, 🟡 = está pero en otro lugar. Tienes 8 intentos; entre menos uses, más te pagan.</li><li><b>Archivo:</b> solo alcanzas a bajar uno. Escoge el que vale plata.</li></ol><p>Una vez al día. Cuenta como fechoría: te buscan con 2 estrellas y baja tu confianza.</p>`],
  ["rol", "🔀", "Tu rol cambia con tus actos", `<p>Policía, delincuente o ciudadano no es para siempre. Depende de tu <b>confianza</b>:</p><ul><li>Si eres <b>policía</b> y te pones a robar hasta bajar de 30 %, te quitan la placa y sigues la <b>historia del ladrón</b>.</li><li>Si eres <b>delincuente</b> y trabajas honrado hasta llegar a 70 %, dejas la calle y pasas a <b>ciudadano</b>.</li><li>Un <b>ciudadano</b> que baja de 25 % se tuerce; uno que llega a 85 % sin fichas, lo recluta la <b>comisaría</b>.</li></ul><p>Cada camino guarda su nivel: si vuelves, sigues donde ibas.</p>`],
  ["locuras", "🛸", "Eventos locos", `<p>De vez en cuando pasa algo raro cerca de ti: una vaca con gafas en la avenida, un OVNI que se lleva carros, un payaso en monociclo que roba bolsos, lluvia de pizzas, un cajero que escupe billetes… Ve a ver y decide qué haces. Los que huyen hay que alcanzarlos.</p><p>Resuelve <b>10</b> y los extraterrestres te dejan su <b>platillo volador</b>.</p>`],
  ["studio", "💻", "Todo se arregla en el computador", `<p>Cada encargo de código y cada pregunta de la historia se resuelven en el computador del cliente: lo <b>prendes</b>, arranca CódigOS y en el escritorio tienes <b>Codi Studio</b>, la Terminal, Archivos, el Correo del cliente y el Navegador con documentación. En Codi Studio tienes: un editor con explorador de archivos, pestañas, código con colores, panel de <b>Problemas</b> y barra de estado.</p><ul><li><b>Arreglos rápidos:</b> escoge la opción que lo arregla.</li><li><b>Marcar la línea:</b> toca en el editor la línea con el error.</li><li><b>Escribir:</b> escribe la respuesta en la terminal de abajo y Enter.</li><li><b>Ordenar:</b> toca las líneas en orden y «Ejecutar y comprobar».</li></ul><p>Las fechorías y los pasos de consola usan la terminal de un portátil.</p>`],
  ["soporte", "🖥️", "Soporte técnico de verdad", `<p>Los clientes con 🖥️ tienen un <b>computador de verdad</b> con un problema: lento, sin internet, disco lleno, virus, impresora trabada, reloj atrasado o sin sonido. Lo abres, revisas con el Administrador de tareas, Archivos, Configuración, Seguridad, el Navegador o la Terminal, y lo arreglas.</p><p>Los difíciles a veces son un <b>servidor Linux</b> (nivel ingeniero): servicios caídos, disco lleno de logs, puertos ocupados o certificados vencidos.</p><p>Si estás empezando, toca <b>💡 Ayuda</b>: te da pistas de a una. Ojo: si cierras procesos del sistema o borras las fotos del cliente, cuenta como un trabajo mal hecho.</p>`],
  ["moverse", "🚇", "Metro, taxi, túneles y tren", `<ul><li><b>Metro</b>: dos trenes, uno en cada sentido, que van por debajo de la ciudad. Cuando la puerta de una estación está abierta, la estación se ilumina: toca la estación, elige a dónde vas (pasaje de $ 8) y sube. Adentro puedes bajarte en cualquier parada con «Bajar aquí».</li><li><b>Taxi</b>: marca un destino en el mapa y toca «Ir en taxi». Cobra según la distancia.</li><li><b>Túnel bajo el mar</b> (la T del mapa): entras por una boca, eliges a qué ciudad vas y apareces al instante en su boca.</li><li>El <b>tren elevado</b> pasa por encima de las avenidas y los aviones despegan en el Aeropuerto Byte.</li></ul><p>El mapa (<kbd>M</kbd>) se acerca con + / −, la rueda o pellizcando, y ⛶ lo pone en grande.</p>`],
  ["hogar", "🛋️", "Tu casa y los muebles", `<p>Compra una casa (letreros «Se vende») y luego muebles en la <b>Mueblería</b>: sofás, camas, televisor, PC, celular, cafetera, acuario, piano… Adentro de tu casa, toca <b>Decorar</b> y ponlos donde quieras.</p>`],
  ["cien", "🏆", "La ciudad al 100 %", `<p>Toca «Ciudad X %» arriba (o en el mapa) para ver cuánto llevas: el prólogo, las islas, los encargos fijos, tu camino de 100 niveles, los paquetes escondidos, las propiedades, las carreras con oro y tu garaje.</p><p>Al llegar al <b>25, 50 y 75 %</b> cobras premios, y al <b>100 %</b> ganas $ 50.000, 300 💎, el <b>Deportivo de Oro</b> y el título «Leyenda de la Ciudad».</p><p>Los <b>paquetes escondidos</b> brillan un poquito en el mapa y se ven como puntitos en el radar; con el mapa del tesoro del kiosco se ven clarísimos.</p>`],
  ["ayuda", "🛟", "Si algo se traba", `<ul><li>Botón <b>⟲ Restaurar personaje</b> (arriba, al lado de pantalla completa): te lleva a la plaza de tu barrio.</li><li>Si te quedas atascado, el juego te saca solo.</li><li>Si se cae el internet, la ciudad reintenta sola; si sigue raro, recarga la página.</li></ul>`],
];
function abrirManual(seccion = "basico") {
  if (abierto) return;
  abierto = true; teclas.clear(); sonar("abrir");
  const capa = $("ciCapa"); capa.hidden = false;
  capa.innerHTML = `<div class="ci-dialogo ci-manual" role="dialog" aria-modal="true" aria-label="Manual de la ciudad">
    <header><span class="ci-tienda-ico">${ICO.libro}</span><div><small>Manual</small><b>Cómo se juega la Ciudad del Código</b></div><button type="button" class="ci-x" data-cerrar aria-label="Cerrar">✕</button></header>
    <div class="ci-manual-cuerpo">${MANUAL.map(([id, ico, tit, html]) => `<details data-sec="${id}" ${id === seccion ? "open" : ""}><summary><span>${ico}</span>${tit}</summary><div class="ci-manual-txt">${html}</div></details>`).join("")}</div>
    <button type="button" class="bj" data-cerrar style="width:100%">¡A jugar!</button></div>`;
  capa.onclick = (e) => { if (e.target === capa || e.target.closest("[data-cerrar]")) { cerrar(); $("ciVista")?.focus(); } };
  // solo una sección abierta a la vez (en el celular no hay espacio para todas)
  capa.querySelectorAll("details").forEach((d) => d.addEventListener("toggle", () => { if (d.open) capa.querySelectorAll("details[open]").forEach((o) => { if (o !== d) o.open = false; }); }));
}
// Botón «Restaurar personaje» (y rescate automático): te deja en la plaza de tu barrio, a pie, con tu vehículo al lado.
function restaurarPersonaje(motivo = "") {
  if (enMetro) bajarMetro(enMetro.tren.i);
  if (arrestando) return;
  teclas.clear(); enAuto = false; quieto = 0; atascado = 0;
  const b0 = ORDEN.find((b2) => abierta(b2)) || ORDEN[0], [f, c] = abs(b0, 9, 11), p = centro(f, c);
  Object.assign(jugador, cercaDe(p.x, p.y), { dir: 1 });
  if (!Number.isFinite(jugador.x) || !Number.isFinite(jugador.y)) Object.assign(jugador, p);
  auto = datos.vehiculo && !datos.robado ? lugarVehiculo(jugador.x + 70, jugador.y) : null;
  const yo = $("ciYo");
  if (yo) {
    yo.hidden = false; yo.classList.remove("nada", "arrestado", "camina", "escondido");
    if (!yo.querySelector("svg")) yo.insertAdjacentHTML("afterbegin", corredorSVG(datos.corredor && POR_ID[datos.corredor] ? datos.corredor : "codi", 52, { animo: "feliz", accesorio: true, mio: true }));
    E.yoSvg = yo.querySelector("svg");
  }
  yoAnimo = ""; miEmoteHasta = 0; pintarYo("feliz");
  camPrev = ""; pintarAuto(); guardarPos(); pintarHud(); pintarHistoria();
  sonar("equipar"); vibrar(30);
  aviso(motivo || "Listo: tu personaje está en la plaza de tu barrio.");
}

function objetivo() {
  if (carrera) { const p = carrera.puntos[carrera.i]; return { x: p.x, y: p.y, nombre: `Punto ${carrera.i + 1} de ${carrera.puntos.length}` }; }
  if (entrega) return { x: entrega.x, y: entrega.y, nombre: "Punto de entrega" };
  if (destino) return destino;
  let pend = null, dp = 1e9;
  for (const n of npcs) {
    if (n.hecho) continue;
    const d = Math.hypot(n.x - jugador.x, n.y - jugador.y);
    if (d < dp) { dp = d; pend = { x: n.x, y: n.y, nombre: n.m.quien }; }
  }
  return pend;
}
function gps() {
  const g = $("ciGps"), o = objetivo();
  if (destino && !entrega && Math.hypot(destino.x - jugador.x, destino.y - jugador.y) < 60) { destino = null; aviso("Llegaste a tu destino."); }
  if (!o) { g.hidden = true; return; }
  g.hidden = false;
  g.classList.toggle("marcado", !!destino || !!entrega);
  g.querySelector("i").style.transform = `rotate(${Math.atan2(o.y - jugador.y, o.x - jugador.x)}rad)`;
  g.querySelector("span").textContent = `${Math.round(Math.hypot(o.x - jugador.x, o.y - jugador.y) / T * 10)} m · ${o.nombre}`;
}

// --------------------------------------------------------------------------------- radar y mapa ----
const FS = .1;
const COLOR_MINI = { h: "#1e293b", m: "#64748b", g: "#86efac", x: "#1f2937", o: "#94a3b8", y: "#f8fafc", k: "#9ca3af", q: "#f97316", n: "#f59e0b", s: "#e2e8f0", j: "#16a34a", t: "#facc15" };
let fondo = null;
function fondoMapa() {
  const o = document.createElement("canvas"); o.width = Math.round(ANCHO * FS); o.height = Math.round(ALTO * FS);
  const g = o.getContext("2d"), s = T * FS;
  for (let f = 0; f < FILAS; f++) for (let c = 0; c < COLS; c++) {
    const t = mapa[f][c], isla = islaMapa[f][c];
    g.fillStyle = t === "w" ? PAL.agua[0] : COLOR_MINI[t] || (t === "c" ? "#475569" : t === "u" ? (puenteAbierto(puenteEn[`${f},${c}`]) ? "#475569" : "#b91c1c") : t === "w" ? "#0ea5e9" : t === "b" ? "#fde68a" : t === "p" || t === "r" ? "#4ade80" : t === "z" ? "#e9d5b0" : t === "a" ? "#cbd5e1" : COLORES[isla]?.[1] || "#64748b");
    g.fillRect(c * s, f * s, s + .5, s + .5);
  }
  ORDEN.forEach((isla) => { if (abierta(isla)) return; const [ox, oy] = ORIGEN[isla]; g.fillStyle = "rgba(15,23,42,.62)"; g.fillRect(ox * s, oy * s, IW * s, IH * s); });
  ZONAS.forEach((z) => { if (abierta(z.ancla)) return; g.fillStyle = "rgba(15,23,42,.62)"; g.fillRect(z.ox * s, z.oy * s, z.w * s, z.h * s); });
  fondo = o;
}
function puntos(g, e, ox, oy, grande) {
  const P = (x, y) => [ox + x * e, oy + y * e];
  tiendas.forEach((t) => {
    if (!abierta(t.isla)) return; const [x, y] = P(t.x, t.y), s = grande ? 7 : 3.5;
    g.fillStyle = t.prop && datos.propiedades.includes(t.prop) ? "#22c55e" : t.id === "policia" ? "#3b82f6" : "#f8fafc"; g.strokeStyle = "#0f172a"; g.lineWidth = 1.5;
    g.fillRect(x - s, y - s, s * 2, s * 2); g.strokeRect(x - s, y - s, s * 2, s * 2);
  });
  npcs.forEach((n) => {
    if (n.hecho && !grande) return;
    const [x, y] = P(n.x, n.y), r = grande ? (n.m.jefe ? 6 : 4.5) : (n.m.jefe ? 5 : 3.5);
    g.fillStyle = n.hecho ? "#22c55e" : n.m.jefe ? "#f59e0b" : datos.vip.includes(n.m.id) ? "#e879f9" : "#facc15"; g.strokeStyle = "#0f172a"; g.lineWidth = 1.5;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
  });
  const mapaTesoro = tesoroHasta > performance.now();
  paquetes.forEach((q) => {   // los paquetes se ven un poquito siempre; con el mapa del tesoro, clarísimos
    if (datos.paquetes.includes(q.id) || !abierta(q.isla)) return;
    const [x, y] = P(q.x, q.y); g.globalAlpha = mapaTesoro ? 1 : .45; g.fillStyle = "#f59e0b"; g.strokeStyle = "#78350f"; g.lineWidth = 1.5;
    const s = mapaTesoro ? 4 : 2.5; g.beginPath(); g.rect(x - s, y - s, s * 2, s * 2); g.fill(); if (mapaTesoro) g.stroke(); g.globalAlpha = 1;
  });
  if (auto && !enAuto) { const [x, y] = P(auto.x, auto.y); g.fillStyle = "#3b82f6"; g.strokeStyle = "#fff"; g.lineWidth = 2; g.fillRect(x - 6, y - 4, 12, 8); g.strokeRect(x - 6, y - 4, 12, 8); }
  policias.forEach((q) => { const [x, y] = P(q.x, q.y); g.fillStyle = (performance.now() / 250 | 0) % 2 ? "#ef4444" : "#3b82f6"; g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, grande ? 6 : 4.5, 0, 7); g.fill(); g.stroke(); });
  const o = entrega || destino;
  if (o) { const [x, y] = P(o.x, o.y); g.fillStyle = "#ec4899"; g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.arc(x, y - 12, 7, Math.PI * .8, Math.PI * .2); g.closePath(); g.fill(); g.stroke(); }
  const [x, y] = P(jugador.x, jugador.y), a = enAuto ? auto.ang : (jugador.dir > 0 ? 0 : Math.PI);
  g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2); g.fillStyle = "#ef4444"; g.strokeStyle = "#fff"; g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, -9); g.lineTo(7, 7); g.lineTo(0, 3); g.lineTo(-7, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
}
const RS = .14;
function radar() {
  const cv = $("ciRadar"); if (!cv || !fondo) return;
  const g = cv.getContext("2d"), R = cv.width / 2;
  g.clearRect(0, 0, cv.width, cv.height);
  g.save(); g.beginPath(); g.arc(R, R, R - 2, 0, 7); g.clip();
  g.fillStyle = "#0ea5e9"; g.fillRect(0, 0, cv.width, cv.height);
  const k = RS * 2, ox = R - jugador.x * k, oy = R - jugador.y * k;
  g.imageSmoothingEnabled = false;
  g.drawImage(fondo, ox, oy, ANCHO * k, ALTO * k);
  puntos(g, k, ox, oy, false);
  const o = objetivo();
  if (o) {
    const dx = o.x * k + ox - R, dy = o.y * k + oy - R, d = Math.hypot(dx, dy);
    if (d > R - 14) { const a = Math.atan2(dy, dx); g.save(); g.translate(R + Math.cos(a) * (R - 16), R + Math.sin(a) * (R - 16)); g.rotate(a); g.fillStyle = destino || entrega ? "#ec4899" : "#facc15"; g.strokeStyle = "#0f172a"; g.lineWidth = 2; g.beginPath(); g.moveTo(10, 0); g.lineTo(-6, -8); g.lineTo(-6, 8); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  }
  g.restore();
}

function abrirMapa() {
  if (abierto) return;
  abierto = true; teclas.clear(); sonar("abrir");
  const capa = $("ciCapa"); capa.hidden = false;
  const prog = datos.grupos.map((gr) => `<li class="ci-grupo">${esc(gr.nombre)}</li>` + ORDEN.filter((b2) => GRUPO_DE[b2] === gr.id).map((isla) => {
    const tot = datos.misiones.filter((m) => m.distrito === isla), h = tot.filter((m) => datos.hechas.includes(m.id)).length;
    return `<li class="${abierta(isla) ? "" : "cerrada"}" data-ir="${isla}"><i style="background:${COLORES[isla][0]}"></i><b>${esc(infoIsla(isla).nombre)}</b><span>${abierta(isla) ? `${h}/${tot.length}` : ICO.candado}</span>
      <em><u style="width:${tot.length ? h / tot.length * 100 : 0}%;background:${COLORES[isla][0]}"></u></em></li>`;
  }).join("")).join("");
  capa.innerHTML = `<div class="ci-mapa" role="dialog" aria-modal="true" aria-label="Mapa de la ciudad">
    <header><b>Mapa de la ciudad</b><span>Toca un lugar para marcar el destino · acerca con + / − o la rueda</span><div class="ci-zoom"><button type="button" data-zoom="-1" aria-label="Alejar">−</button><button type="button" data-zoom="1" aria-label="Acercar">+</button><button type="button" data-expandir aria-label="Mapa en grande" title="Mapa en grande">⛶</button></div><button type="button" class="ci-x" data-cerrar aria-label="Cerrar">✕</button></header>
    <div class="ci-mapa-cuerpo"><div class="ci-mapa-lienzo"><canvas id="ciMapaG"></canvas></div>
      <aside><ul class="ci-ley"><li><i class="l-mis"></i>Trabajo</li><li><i class="l-vip"></i>Cliente VIP</li><li><i class="l-jefe"></i>Gran trabajo</li><li><i class="l-hecho"></i>Hecho</li><li>✈ ⚓ 🏟 🌳 Lugares grandes</li><li><b class="l-tun">T</b> Túnel bajo el mar</li><li><i class="l-tienda"></i>Tienda · <i class="l-poli"></i>Comisaría</li><li><i class="l-auto"></i>Tu vehículo</li><li><i class="l-yo"></i>Tú</li></ul>
        <div class="ci-mapa-bts">${destino ? `<button type="button" class="bj" data-taxi>🚕 Ir en taxi ($ ${precioTaxi(destino)})</button><button type="button" class="bb" data-quitar>Quitar destino</button>` : ""}${datos.vehiculo && !datos.robado ? '<button type="button" class="bb" data-traer>Traer mi vehículo</button>' : ""}<button type="button" class="bb" data-restaurar>Restaurar personaje</button><button type="button" class="bb" data-manual>Manual: cómo se juega</button><button type="button" class="bb" data-cien>Ciudad al 100 %</button></div>
        <ul class="ci-islas">${prog}</ul></aside></div></div>`;
  const cv = $("ciMapaG"), cont = cv.parentElement;
  const s0 = Math.max(cont.clientWidth / ANCHO, .065), dpr = Math.min(2, devicePixelRatio || 1);
  let s = mapaZoom ? Math.min(s0 * 5, Math.max(s0, mapaZoom)) : s0;
  const medidas = () => { const sw = ANCHO * s; cv.width = Math.round(sw * dpr); cv.height = Math.round(ALTO * s * dpr); cv.style.width = `${sw}px`; cv.style.height = `${ALTO * s}px`; };
  medidas();
  const zoom = (k, px = cont.clientWidth / 2, py = cont.clientHeight / 2) => {
    const mx = (cont.scrollLeft + px) / s, my = (cont.scrollTop + py) / s;
    const nuevo = Math.min(s0 * 5, Math.max(s0, s * k));
    if (nuevo === s) return;
    s = nuevo; mapaZoom = s; medidas(); dibujar();
    cont.scrollLeft = mx * s - px; cont.scrollTop = my * s - py;
  };
  cont.addEventListener("wheel", (e) => { e.preventDefault(); const r = cont.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.25 : .8, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  let pinza = 0;   // pellizcar con dos dedos
  cont.addEventListener("touchmove", (e) => {
    if (e.touches.length !== 2) { pinza = 0; return; }
    const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    if (pinza) { e.preventDefault(); if (Math.abs(d / pinza - 1) > .08) { zoom(d / pinza); pinza = d; } } else pinza = d;
  }, { passive: false });
  cont.addEventListener("touchend", () => { pinza = 0; });
  const dibujar = () => {
    const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.imageSmoothingEnabled = false;
    g.drawImage(fondo, 0, 0, ANCHO * s, ALTO * s);
    g.textAlign = "center"; g.font = `800 ${Math.max(9, Math.min(13, IW * T * s / 9))}px system-ui`;
    ORDEN.forEach((isla) => { const [ox, oy] = ORIGEN[isla]; g.fillStyle = abierta(isla) ? "rgba(15,23,42,.85)" : "rgba(255,255,255,.8)"; g.fillText(infoIsla(isla).curso, (ox + IW / 2) * T * s, (oy + 3) * T * s); });
    g.font = `italic 900 ${Math.max(12, 22 * s / .065)}px system-ui`;
    datos.grupos.forEach((gr) => {
      const bs = ORDEN.filter((b2) => GRUPO_DE[b2] === gr.id); if (!bs.length) return;
      const xs = bs.map((b2) => ORIGEN[b2][0]), ys = bs.map((b2) => ORIGEN[b2][1]);
      const x = (Math.min(...xs) + Math.max(...xs) + IW) / 2 * T * s, y = (Math.min(...ys) + Math.max(...ys) + IH) / 2 * T * s;
      g.lineWidth = 4; g.strokeStyle = "#0f172a"; g.fillStyle = gr.color; g.strokeText(gr.nombre, x, y); g.fillText(gr.nombre, x, y);
    });
    // lugares grandes con su ícono (como la leyenda de un mapa de GTA)
    const ICON_Z = { aeropuerto: "✈", puerto: "⚓", estadio: "🏟", parque: "🌳" };
    ZONAS.forEach((z) => {
      const x = (z.ox + z.w / 2) * T * s, y = (z.oy + z.h / 2) * T * s;
      g.font = `${Math.max(14, 30 * s / .08)}px system-ui`; g.fillText(ICON_Z[z.id] || "★", x, y);
      g.font = `800 ${Math.max(9, 13 * s / .08)}px system-ui`; g.lineWidth = 3; g.strokeStyle = "#0f172a"; g.fillStyle = abierta(z.ancla) ? "#fde68a" : "#94a3b8";
      g.strokeText(z.nombre, x, y + Math.max(14, 24 * s / .08)); g.fillText(z.nombre, x, y + Math.max(14, 24 * s / .08));
    });
    TUNELES.forEach((p) => { const x = (p.c + .5) * T * s, y = (p.f + .5) * T * s; g.fillStyle = "#0f172a"; g.beginPath(); g.arc(x, y, Math.max(6, 9 * s / .08), 0, 7); g.fill(); g.fillStyle = "#facc15"; g.font = `900 ${Math.max(8, 11 * s / .08)}px system-ui`; g.fillText("T", x, y + 4); });
    if (s > s0 * 2.6) {   // de cerca: el nombre de cada lugar
      g.font = `700 ${Math.max(9, Math.min(14, 9 * s / .1))}px system-ui`;
      tiendas.forEach((t) => { if (!abierta(t.isla) || t.id === "vivienda") return; g.lineWidth = 3; g.strokeStyle = "rgba(15,23,42,.8)"; g.fillStyle = "#fff"; g.strokeText(t.nombre, t.x * s, t.y * s + 16); g.fillText(t.nombre, t.x * s, t.y * s + 16); });
    }
    puntos(g, s, 0, 0, true);
  };
  dibujar();
  cont.scrollLeft = jugador.x * s - cont.clientWidth / 2; cont.scrollTop = jugador.y * s - cont.clientHeight / 2;
  cv.onclick = (e) => {
    const r = cv.getBoundingClientRect(), girado = document.body.classList.contains("ci-girar");
    const x = (girado ? e.offsetX : e.clientX - r.left) / s, y = (girado ? e.offsetY : e.clientY - r.top) / s;
    let mejor = null, dm = 22 / s;
    [...npcs.map((n) => ({ x: n.x, y: n.y, nombre: n.m.quien })), ...tiendas.filter((t) => abierta(t.isla)).map((t) => ({ x: t.x, y: t.y, nombre: `${t.nombre} · ${infoIsla(t.isla).curso}` }))]
      .forEach((p) => { const d = Math.hypot(p.x - x, p.y - y); if (d < dm) { dm = d; mejor = p; } });
    if (!mejor) { const i = islaDe(x, y); if (!i || !abierta(i)) { aviso("Esa zona todavía está cerrada.", true); return; } mejor = { ...cercaDe(x, y), nombre: "Destino marcado" }; }
    destino = mejor; sonar("clic"); dibujar();
    aviso(`Destino: ${mejor.nombre}`);
    const bts = capa.querySelector(".ci-mapa-bts");
    if (bts && !bts.querySelector("[data-taxi]")) bts.insertAdjacentHTML("afterbegin", `<button type="button" class="bj" data-taxi>🚕 Ir en taxi ($ ${precioTaxi(destino)})</button>`);
    else if (bts) bts.querySelector("[data-taxi]").textContent = `🚕 Ir en taxi ($ ${precioTaxi(destino)})`;
  };
  capa.onclick = (e) => {
    const ir = e.target.closest("[data-ir]");
    if (ir && abierta(ir.dataset.ir)) { const [f, c] = abs(ir.dataset.ir, 9, 12); destino = { ...centro(f, c), nombre: infoIsla(ir.dataset.ir).nombre }; dibujar(); aviso(`Destino: ${destino.nombre}`); return; }
    if (e.target === capa || e.target.closest("[data-cerrar]")) cerrar();
    else if (e.target.closest("[data-quitar]")) { destino = null; cerrar(); }
    else if (e.target.closest("[data-taxi]") && destino) { const o = destino; cerrar(); pedirTaxi(o); }
    else if (e.target.closest("[data-traer]")) { traerAuto(); cerrar(); }
    else if (e.target.closest("[data-restaurar]")) { cerrar(); restaurarPersonaje(); }
    else if (e.target.closest("[data-manual]")) { cerrar(); abrirManual(); }
    else if (e.target.closest("[data-cien]")) { cerrar(); abrirCien(); }
    const zb = e.target.closest("[data-zoom]"); if (zb) zoom(+zb.dataset.zoom > 0 ? 1.5 : 1 / 1.5);
    if (e.target.closest("[data-expandir]")) {   // el mapa ocupa toda la pantalla (como el mapa de pausa de GTA)
      const m = capa.querySelector(".ci-mapa"); m.classList.toggle("grande");
      const cx = (cont.scrollLeft + cont.clientWidth / 2) / s, cy = (cont.scrollTop + cont.clientHeight / 2) / s;
      requestAnimationFrame(() => { const s1 = Math.max(cont.clientWidth / ANCHO, cont.clientHeight / ALTO, .065); if (s < s1) { s = s1; medidas(); dibujar(); } cont.scrollLeft = cx * s - cont.clientWidth / 2; cont.scrollTop = cy * s - cont.clientHeight / 2; });
    }
  };
}
let mapaZoom = 0;   // el zoom del mapa grande se recuerda mientras juegas
// Cambiaste de vehículo (compra o garaje): se deja donde puede estar (un bote, en el agua) y te bajas si ibas en otro
function cambiarVehiculo() {
  if (enAuto) { enAuto = false; Object.assign(jugador, cercaDe(jugador.x, jugador.y)); }
  auto = datos.vehiculo ? lugarVehiculo(jugador.x + 70, jugador.y) : null;
  pintarAuto(); guardarPos();
  if (auto && medioDe() === "agua" && Math.hypot(auto.x - jugador.x, auto.y - jugador.y) > 200) { destino = { x: auto.x, y: auto.y, nombre: "Tu bote (en el muelle)" }; aviso("Tu bote te espera en el agua más cercana: mira la flecha."); }
}
function traerAuto() {
  if (!datos.vehiculo || enAuto) return;
  auto = lugarVehiculo(jugador.x + 64, jugador.y);
  pintarAuto(); guardarPos(); sonar("equipar");
  aviso(`${datos.tiendas.vehiculos[datos.vehiculo]?.nombre || "Tu vehículo"} te está esperando al lado.`);
}
function subirBajar() {
  if (abierto || !auto) return;
  const medio = medioDe();
  if (enAuto) {
    const f = Math.floor(auto.y / T), c = Math.floor(auto.x / T);
    let p = null;
    if (medio === "aire") {   // aterrizar: el helicóptero donde haya tierra libre; la avioneta, solo en una calle
      if (!solido(f, c) && mapa[f][c] !== "u" && (vehiculoActual() !== "avion" && infoVeh().forma !== "avion" || mapa[f][c] === "c")) p = centro(f, c);
      if (!p) { aviso(infoVeh().forma === "avion" ? "La avioneta solo aterriza en una calle." : "Busca tierra libre para aterrizar (no sobre edificios ni agua).", true); return; }
      sonar("clic"); aviso("Aterrizaste.");
    } else if (medio === "agua") {   // del bote a la orilla
      let mejor = 1e9;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        if (solido(f + a, c + b) || mapa[f + a]?.[c + b] === "u") continue;
        const q = centro(f + a, c + b), d = Math.hypot(q.x - auto.x, q.y - auto.y);
        if (d < mejor) { mejor = d; p = q; }
      }
      if (!p) { p = { x: auto.x, y: auto.y + 30 }; aviso("¡Al agua! Nada hasta la orilla o vuelve a subirte (F)."); }
    } else {
      p = cercaDe(auto.x, auto.y + 40);
      if (solido(Math.floor(p.y / T), Math.floor(p.x / T)) || mapa[Math.floor(p.y / T)]?.[Math.floor(p.x / T)] === "w") { aviso("Acércate a tierra para bajarte.", true); return; }
    }
    enAuto = false; Object.assign(jugador, p); sonar("clic"); $("ciYo").classList.toggle("nada", enAgua());
  }
  else if (Math.hypot(auto.x - jugador.x, auto.y - jugador.y) < (medio === "agua" ? 110 : medio === "aire" ? 95 : 80)) {
    enAuto = true; Object.assign(jugador, { x: auto.x, y: auto.y }); sonar("arranque"); vibrar(25);
    if (medio === "aire") aviso(infoVeh().forma === "avion" ? "¡A volar! Para bajarte, aterriza en una calle." : "¡A volar! Aterriza donde haya tierra libre.");
  }
  pintarAuto();
  guardarPos();
}
let pitando = 0;
function pitar() {
  if (!enAuto || !datos.mejoras.includes("bocina") || performance.now() - pitando < 600) return;
  pitando = performance.now();
  try {
    const ac = (pitar.ac ||= new AudioContext()), t0 = ac.currentTime;
    [523, 659, 784].forEach((f, k) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = "square"; o.frequency.value = f; g.gain.setValueAtTime(.06, t0 + k * .12); g.gain.exponentialRampToValueAtTime(.001, t0 + k * .12 + .11); o.connect(g).connect(ac.destination); o.start(t0 + k * .12); o.stop(t0 + k * .12 + .12); });
  } catch { /* sin audio */ }
}

async function recoger(p) {
  p.pidiendo = true;
  try {
    const r = await pedir("/api/ciudad/paquete", { id: p.id });
    Object.assign(datos, r);
    document.querySelector(`[data-pk="${p.id}"]`)?.classList.add("tomado");
    setTimeout(pintarCosas, 600);
    pintarHud(); sonar("cofre"); vibrar([20, 30, 60]);
    if (r.nuevo) aviso(r.todos ? "¡Encontraste todos los paquetes! +$ 1.000 y +25 💎" : `Paquete escondido ${datos.paquetes.length}/${datos.total_paquetes}: +$ ${r.pago} y +${r.diamantes} 💎`);
    if (r.nuevo) api("/api/progreso/").then(actualizarStats).catch(() => {});
  } catch { p.pidiendo = false; }
}

// ---------------------------------------------------------------------------------- retos (código) ----
// Un mismo «tablero» sirve para los trabajos, el segundo problema de un trabajo doble y los hackeos.
const pcGuardado = {}, pcPrendido = {};   // cómo dejaste cada computador (si fallas, sigues desde ahí)
// ---------------------------------------------------------------- Codi Studio: el editor del computador ----
// Todas las preguntas de código de la ciudad se resuelven en el computador del cliente, en «Codi Studio»
// (un editor de código de mentiras): explorador de archivos, pestañas, código con colores, panel de problemas
// y barra de estado. Las respuestas siguen siendo las mismas (opciones, escribir, marcar la línea, ordenar).
const EXT = { python: "py", py: "py", javascript: "js", js: "js", html: "html", css: "css", sql: "sql", java: "java", c: "c", cpp: "cpp", csharp: "cs", php: "php",
  ruby: "rb", go: "go", kotlin: "kt", swift: "swift", rust: "rs", typescript: "ts", ts: "ts", bash: "sh", git: "sh", github: "yml", dart: "dart", r: "r", lua: "lua",
  bd: "sql", nosql: "js", node: "js", react: "jsx", reactnative: "jsx", docker: "dockerfile", linux: "sh", terminal: "sh" };
const NOMBRE_LENG = { bd: "SQL", c: "C", cpp: "C++", csharp: "C#", docker: "Dockerfile", git: "Git", github: "YAML", go: "Go", java: "Java", kotlin: "Kotlin", linux: "Shell", lua: "Lua",
  node: "Node.js", nosql: "NoSQL", php: "PHP", r: "R", react: "React", reactnative: "React Native", ruby: "Ruby", rust: "Rust", swift: "Swift", terminal: "Shell", typescript: "TypeScript" };
const PALABRAS = /^(if|else|elif|for|while|def|return|function|const|let|var|class|import|from|export|print|console|true|false|True|False|None|null|undefined|SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|JOIN|ON|AND|OR|NOT|ORDER|BY|GROUP|LIMIT|public|private|static|void|int|float|double|string|String|bool|boolean|new|try|except|catch|finally|in|and|or|not|is|lambda|async|await|struct|fn|func|package|echo|then|fi|do|done|switch|case|break|continue)$/;
function resaltar(linea, len) {
  const com = ["python", "py", "bash", "ruby", "r", "linux", "terminal", "git", "github", "docker"].includes(len) ? /#.*/ : ["sql", "bd", "lua"].includes(len) ? /--.*/ : len === "html" ? /<!--.*?-->/ : len === "css" ? /\/\*.*?\*\// : /\/\/.*|\/\*.*?\*\//;
  const re = new RegExp(`(${com.source})|("(?:\\\\.|[^"\\\\])*"|'(?:\\\\.|[^'\\\\])*'|\`(?:\\\\.|[^\`\\\\])*\`)|(\\b\\d+(?:\\.\\d+)?\\b)|(<\\/?[a-zA-Z][\\w-]*|\\/?>)|([A-Za-z_][\\w]*)(?=\\s*\\()|([A-Za-z_]\\w*)`, "g");
  let out = "", k = 0;
  for (const mt of linea.matchAll(re)) {
    out += esc(linea.slice(k, mt.index)); k = mt.index + mt[0].length;
    const t = esc(mt[0]);
    if (mt[1]) out += `<i class="tk-c">${t}</i>`;
    else if (mt[2]) out += `<i class="tk-s">${t}</i>`;
    else if (mt[3]) out += `<i class="tk-n">${t}</i>`;
    else if (mt[4]) out += `<i class="tk-t">${t}</i>`;
    else if (mt[5]) out += PALABRAS.test(mt[5]) ? `<i class="tk-k">${t}</i>` : `<i class="tk-f">${t}</i>`;
    else out += PALABRAS.test(mt[6]) ? `<i class="tk-k">${t}</i>` : t;
  }
  return out + esc(linea.slice(k));
}
const slug = (s) => String(s || "proyecto").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 24) || "proyecto";
function archivoDe(m) {
  const len = String(m.lenguaje || "").toLowerCase(), ext = EXT[len] || "txt";
  return ext === "dockerfile" ? "Dockerfile" : `${len === "html" ? "index" : slug(m.quien)}.${ext}`;
}
// ---- el computador de verdad: se prende, arranca, inicia sesión y muestra el escritorio con sus programas.
// `objetivo` es el elemento que va adentro de la ventana principal (Codi Studio o la Terminal).
// Celular: iconos de app en SVG y colores de la rejilla de inicio (estilo Android, sin marcas).
const ICONO_APP = {
  studio: '<svg viewBox="0 0 24 24"><path d="M8 7 3 12l5 5M16 7l5 5-5 5M14 4l-4 16"/></svg>',
  terminal: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 9 3 3-3 3M13 15h4"/></svg>',
  archivos: '<svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  notas: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
  navegador: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/></svg>',
  correo: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
};
const ICONO_SENAL = '<svg viewBox="0 0 16 16"><rect x="1" y="11" width="2.6" height="4" rx=".6"/><rect x="4.7" y="8" width="2.6" height="7" rx=".6"/><rect x="8.4" y="5" width="2.6" height="10" rx=".6"/><rect x="12.1" y="1.5" width="2.6" height="13.5" rx=".6"/></svg>';
const ICONO_WIFI = '<svg viewBox="0 0 16 16"><path d="M8 13.4 5.9 11.2a3 3 0 0 1 4.2 0z"/><path d="M3 8.7a7 7 0 0 1 10 0l-1.3 1.3a5.1 5.1 0 0 0-7.4 0z"/><path d="M.8 6.3a10.2 10.2 0 0 1 14.4 0l-1.3 1.3a8.3 8.3 0 0 0-11.8 0z"/></svg>';
const ICONO_PANTALLA = '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
const ICONO_RECIENTES = '<svg viewBox="0 0 24 24"><rect x="5" y="5" width="14" height="14" rx="2.5"/></svg>';
const ICONO_INICIO = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6.6" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>';
const ICONO_ATRAS = '<svg viewBox="0 0 24 24"><path d="M6 12 18 5v14z"/></svg>';
const COLOR_APP = { studio: "#7c3aed", terminal: "#16a34a", archivos: "#f59e0b", notas: "#eab308", navegador: "#0ea5e9", correo: "#ef4444" };
function bootPC(capa, objetivo, { quien = "Cliente", principal = "studio", m = null, rapido = false, equipo = "PC", auto = false, inicio = false } = {}) {
  // inicio: el equipo de tu casa muestra su pantalla de inicio (iconos) en vez de abrir la app principal, como una computadora de verdad
  if (!objetivo) return;
  const caja = document.createElement("div");
  const telefono = movil();   // celular: inicio con iconos grandes y apps a pantalla completa
  caja.className = "ci-pc-equipo";
  objetivo.before(caja);
  const archivo = m ? archivoDe(m) : "";
  const apps = principal === "terminal"
    ? [["terminal", "⌨️", "Terminal"], ["archivos", "📁", "Archivos"], ["notas", "📝", "Notas"], ["navegador", "🌐", "Navegador"]]
    : [["studio", "💻", "Codi Studio"], ["terminal", "⌨️", "Terminal"], ["archivos", "📁", "Archivos"], ["correo", "✉️", "Correo"], ["navegador", "🌐", "Navegador"]];
  const hora = new Date().toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" });
  caja.innerHTML = `<div class="ci-pc-apagado"><div class="ci-pc-monitor-off"><i></i></div><p><b>${esc(equipo)} de ${esc(quien)}</b><small>Está apagado.</small></p><button type="button" class="bj" data-pc-prender>⏻ Prender</button></div>
    <div class="ci-pc-boot" hidden><b class="ci-pc-logo">◆ CódigOS</b><i class="ci-pc-carga"><u></u></i><small>Iniciando…</small></div>
    <div class="ci-pc-esc" hidden>
      ${telefono ? `<div class="ci-and-estado"><b>${hora}</b><span class="ci-and-iconos">${ICONO_SENAL}${ICONO_WIFI}<span class="ci-and-bat">86</span></span><button type="button" class="ci-and-pan" data-pantalla aria-label="Pantalla completa" title="Pantalla completa">${ICONO_PANTALLA}</button></div>` : ""}
      <div class="ci-pc-iconos">${apps.map(([id, ico, n]) => `<button type="button" class="ci-pc-icono" data-app="${id}"${telefono ? ` style="--c:${COLOR_APP[id]}"` : ""}><span>${telefono ? ICONO_APP[id] : ico}</span>${n}</button>`).join("")}</div>
      <div class="ci-pc-ventanas"><section class="ci-pc-v principal" data-v="${principal}"></section></div>
      ${telefono ? `<footer class="ci-pc-barra ci-and-nav"><button type="button" data-and="recientes" aria-label="Apps recientes">${ICONO_RECIENTES}</button><button type="button" data-and="inicio" aria-label="Inicio">${ICONO_INICIO}</button><button type="button" data-and="atras" aria-label="Atrás">${ICONO_ATRAS}</button></footer>`
        : `<footer class="ci-pc-barra"><span class="ci-pc-inicio">◆</span>${apps.map(([id, ico, n]) => `<button type="button" class="ci-pc-tarea" data-app="${id}" title="${n}" aria-label="${n}">${ico}</button>`).join("")}<span class="ci-pc-esp"></span><span>📶 🔊</span><span class="ci-pc-hora">${hora}</span></footer>`}
    </div>`;
  caja.querySelector(".principal").appendChild(objetivo);
  const esc2 = caja.querySelector(".ci-pc-esc"), vent = caja.querySelector(".ci-pc-ventanas");
  const marcar = (id) => caja.querySelectorAll(".ci-pc-tarea").forEach((x) => x.classList.toggle("on", x.dataset.app === id));
  const irInicio = () => { caja.classList.remove("en-app"); vent.querySelectorAll(".ci-pc-v").forEach((v) => { v.hidden = true; }); marcar(""); };
  const abrirApp = (id) => {
    caja.classList.add("en-app");
    vent.querySelectorAll(".ci-pc-v").forEach((v) => { v.hidden = v.dataset.v !== id; });
    let v = vent.querySelector(`[data-v="${id}"]`);
    if (!v) {
      v = document.createElement("section"); v.className = "ci-pc-v"; v.dataset.v = id;
      const t = apps.find((a) => a[0] === id);
      const cuerpo = id === "archivos" ? `<ul class="ci-pc-arch">${(m ? [archivo, "README.md", "notas.md"] : ["documentos", "descargas", "registro.log"]).map((f, k) => `<li><button type="button" ${k === 0 && m ? 'data-app="studio"' : ""}>${k === 0 && m ? "✏️" : "📄"} ${esc(f)}</button></li>`).join("")}</ul>`
        : id === "correo" ? `<div class="ci-pc-mail"><small>De: ${esc(quien)} · Para: ti</small><b>Asunto: ¡Ayuda con ${esc(archivo)}!</b><p>${esc(m?.historia || "")}</p><p><b>Lo que necesito:</b> ${esc(m?.pregunta || "")}</p><p>Gracias 🙏</p></div>`
          : id === "notas" ? `<div class="ci-pc-mail"><b>📝 Notas</b><p>${esc(capa.querySelector(".ci-term-obj")?.textContent || "")}</p><p>Escribe <b>ayuda</b> en la terminal para ver los comandos.</p></div>`
            : id === "navegador" ? `<div class="ci-pc-web"><div class="ci-pc-url">🔒 docs.codigocamp.dev/${esc(m?.lenguaje || "terminal")}</div><h3>Documentación de ${esc(LENG[m?.lenguaje] || NOMBRE_LENG[m?.lenguaje] || (m ? m.lenguaje : "la terminal"))}</h3><p>Lee el código con calma: los errores casi siempre están en un detalle (una comilla, un paréntesis, un nombre mal escrito, una etiqueta sin cerrar).</p><p>¿Te trabaste? Usa una <b>pista</b> (el botón de abajo del computador) o repasa el curso en Aprende.</p></div>`
              : `<pre class="ci-pc-term" data-term></pre><form class="ci-pc-term-in" data-term-form><span>${esc(slug(quien))}@pc:~$</span><input autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Comando"></form>`;
      v.innerHTML = `<header class="ci-pc-vt">${telefono ? `<button type="button" data-min aria-label="Volver al inicio">←</button><b>${t[2]}</b>` : `<span>${t[1]} ${t[2]}</span><button type="button" data-min aria-label="Minimizar">—</button>`}</header><div class="ci-pc-vc">${cuerpo}</div>`;
      vent.appendChild(v);
      if (id === "terminal") {
        const out = v.querySelector("[data-term]"), f = v.querySelector("[data-term-form]"), inp = f.querySelector("input");
        const say = (s) => { out.textContent += s + "\n"; out.scrollTop = out.scrollHeight; };
        say(`CódigOS · ${quien}\nEscribe «ayuda».\n`);
        f.onsubmit = (e) => {
          e.preventDefault(); const c = inp.value.trim(); inp.value = ""; say(`$ ${c}`);
          const [cmd, arg] = c.split(/\s+/);
          if (cmd === "ayuda" || cmd === "help") say("ls · cat <archivo> · ejecutar · whoami · fecha · limpiar");
          else if (cmd === "ls") say(m ? `${archivo}  README.md  notas.md` : "documentos  descargas  registro.log");
          else if (cmd === "cat") say(m && (arg === archivo || !arg) ? (m.codigo || "(vacío)") : arg === "README.md" ? `Proyecto de ${quien}. Si algo falla, revisa ${archivo}.` : `cat: ${arg || "?"}: no existe`);
          else if (cmd === "ejecutar" || cmd === "run") say(m ? `▶ ${archivo}\n✗ Algo no funciona como el cliente espera. Abre Codi Studio y mira el panel PROBLEMAS.` : "Nada que ejecutar.");
          else if (cmd === "whoami") say(slug(quien)); else if (cmd === "fecha" || cmd === "date") say(new Date().toLocaleString("es-CO"));
          else if (cmd === "limpiar" || cmd === "clear") out.textContent = ""; else if (cmd) say(`${cmd}: comando no encontrado`);
        };
        setTimeout(() => inp.focus(), 30);
      }
    }
    v.hidden = false; marcar(id);
  };
  const prender = () => {
    caja.querySelector(".ci-pc-apagado").hidden = true;
    const boot = caja.querySelector(".ci-pc-boot"); boot.hidden = false; sonar("boop");
    const listo = () => { if (!boot.hidden) { boot.hidden = true; esc2.hidden = false; if (!inicio) abrirApp(principal); caja.classList.add("encendido"); sonar("abrir"); objetivo.querySelector("input,#ciTexto,#ciTermIn")?.focus(); } };
    setTimeout(() => { boot.querySelector("small").textContent = `Bienvenido, ${quien}`; }, 650);
    setTimeout(listo, 1300);
    boot.onclick = listo;   // tocar = saltar el arranque
  };
  caja.addEventListener("click", (e) => {
    if (e.target.closest("[data-pc-prender]")) { prender(); return; }
    const a = e.target.closest("[data-app]"); if (a) { abrirApp(a.dataset.app); return; }
    if (e.target.closest("[data-min-casa],[data-min]")) irInicio();
    if (e.target.closest("[data-and]")) { irInicio(); return; }
    if (e.target.closest("[data-pantalla]")) { alternarPantallaCelular(); return; }
  });
  if (rapido || telefono) { caja.querySelector(".ci-pc-apagado").hidden = true; esc2.hidden = false; if (!inicio) abrirApp(principal); caja.classList.add("encendido"); }
  else if (auto) prender();
}
function htmlReto(m) {
  if (m.tipo === "pc") return `<div class="ci-pc-tarjeta"><span>${m.pc?.servidor ? "🗄️" : "🖥️"}</span><div><b>${m.pc?.servidor ? "Servidor Linux de la tienda (te conectas por SSH)" : "El computador del cliente"}</b>
    <p>${m.pc?.servidor ? "Nivel ingeniero: solo tienes la terminal. Revisa servicios, logs, disco y puertos como un administrador de sistemas." : "Revísalo como en la vida real: Administrador de tareas, Archivos, Configuración, Seguridad, Navegador y Terminal."} Cuidado: si dañas algo más, el cliente lo nota.</p>
    <button type="button" class="bj" id="ciPrender">${m.pc?.servidor ? "Conectarse al servidor" : "Prender el computador"}</button></div></div>`;
  const len = String(m.lenguaje || "").toLowerCase(), ext = EXT[len] || "txt";
  const archivo = archivoDe(m);
  const otros = { py: ["utils.py", "requirements.txt"], js: ["utils.js", "package.json"], html: ["estilos.css", "app.js"], css: ["index.html", "app.js"], sql: ["datos.sql", "consultas.md"] }[ext] || ["notas.md", "config.json"];
  const lineas = (m.codigo || "").split("\n");
  let editor = "";
  if (m.tipo === "linea") editor = `<div class="cs-codigo ci-lineas" data-ayuda="Toca la línea que tiene el error">${lineas.map((l, i) => `<button type="button" class="ci-linea cs-l" data-resp="${i}"><span>${i + 1}</span><code>${resaltar(l, len) || " "}</code></button>`).join("")}</div>`;
  else if (m.tipo === "ordenar") editor = `<div class="cs-codigo"><ol class="ci-orden cs-orden" id="ciOrden"></ol></div>`;
  else if (m.codigo) editor = `<div class="cs-codigo">${lineas.map((l, i) => `<div class="cs-l"><span>${i + 1}</span><code>${resaltar(l, len) || " "}</code></div>`).join("")}</div>`;
  else editor = `<div class="cs-codigo cs-vacio"><div class="cs-l"><span>1</span><code><i class="tk-c">${len === "python" || len === "py" ? "# " : "// "}El cliente no mandó código: lee el problema abajo</i></code></div></div>`;
  let panel = `<p class="ci-preg cs-preg"><b>⚠ Problema:</b> ${esc(m.pregunta)}</p>`;
  if (m.tipo === "opcion") panel += `<p class="cs-sub">💡 Arreglos rápidos (escoge uno)</p><div class="ci-ops cs-ops">${m.opciones.map((o) => `<button type="button" class="ci-op" data-resp="${o.i}"><code>${resaltar(o.texto, len)}</code></button>`).join("")}</div>`;
  if (m.tipo === "escribir") panel += `<form class="ci-escribir cs-term-in" id="ciEscribir"><span>${esc(slug(m.quien))} ❯</span><input id="ciTexto" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Escribe la respuesta y Enter…" aria-label="Tu respuesta"><button type="submit" class="bj">Comprobar</button></form>`;
  if (m.tipo === "ordenar") panel += `<p class="cs-sub">Toca las líneas en el orden correcto (se van armando arriba)</p><div class="ci-piezas" id="ciPiezas">${m.piezas.map((p) => `<button type="button" class="ci-pieza" data-pieza="${p.i}"><code>${resaltar(p.texto, len)}</code></button>`).join("")}</div>
    <button type="button" class="bj ci-comprobar" id="ciComprobar" disabled>▶ Ejecutar y comprobar</button>`;
  if (m.tipo === "linea") panel += `<p class="cs-sub">👆 Toca en el editor la línea que tiene el error.</p>`;
  return `<div class="cs-app ci-tablero"><div class="cs-titulo"><i></i><i></i><i></i><b>${esc(archivo)} — Codi Studio</b></div>
    <div class="cs-cuerpo"><nav class="cs-actividad" aria-hidden="true"><span class="on">📄</span><span>🔍</span><span>⎇</span><span>▶</span><span>🧩</span></nav>
      <aside class="cs-explorador"><small>EXPLORADOR</small><b>▾ ${esc(slug(m.quien))}</b>${[archivo, ...otros, "README.md"].map((f, k) => `<span class="${k ? "" : "on"}">${k ? "📄" : "✏️"} ${esc(f)}</span>`).join("")}</aside>
      <main class="cs-editor"><div class="cs-tabs"><span class="on">${esc(archivo)} <i>●</i></span><span>README.md</span></div>${editor}
        <section class="cs-panel"><nav><span class="on">PROBLEMAS</span><span>TERMINAL</span><span>SALIDA</span></nav><div class="cs-panel-c">${panel}</div></section></main></div>
    <footer class="cs-estado"><span>⎇ main</span><span>⊗ 1 problema</span><span class="cs-esp"></span><span>${esc(LENG[len] || NOMBRE_LENG[len] || len.toUpperCase() || "Texto")}</span><span>UTF-8</span><span>🤖 Codi</span></footer></div>`;
}
function conectarReto(capa, m, enviar) {
  // devuelve el manejador de clics del tablero; enviar(respuesta, boton)
  const orden = [];
  const pintarOrden = () => {
    $("ciOrden").innerHTML = orden.map((i) => `<li><button type="button" class="ci-pieza puesta" data-quitar="${i}"><code>${esc(m.piezas.find((p) => p.i === i).texto)}</code></button></li>`).join("") || '<li class="ci-vacio">Toca las líneas de abajo en orden</li>';
    capa.querySelectorAll("#ciPiezas .ci-pieza").forEach((b) => { b.hidden = orden.includes(Number(b.dataset.pieza)); });
    $("ciComprobar").disabled = orden.length !== m.piezas.length;
  };
  if (m.tipo === "ordenar") pintarOrden();
  $("ciEscribir")?.addEventListener("submit", (e) => { e.preventDefault(); const v = $("ciTexto").value.trim(); if (v) enviar(v, $("ciTexto")); });
  setTimeout(() => $("ciTexto")?.focus(), 50);
  return (e) => {
    const pz = e.target.closest("#ciPiezas [data-pieza]");
    if (pz) { orden.push(Number(pz.dataset.pieza)); sonar("clic"); pintarOrden(); return true; }
    const q = e.target.closest("[data-quitar]");
    if (q && m.tipo === "ordenar") { orden.splice(orden.indexOf(Number(q.dataset.quitar)), 1); pintarOrden(); return true; }
    if (e.target.closest("#ciComprobar")) { enviar([...orden], $("ciOrden")); return true; }
    const pr = e.target.closest("#ciPrender");
    if (pr && m.tipo === "pc") {
      pr.disabled = true;
      (async () => {
        try {
          const pc = (await api(`/api/ciudad/pc?id=${encodeURIComponent(m.id)}`)).pc;   // el estado lo guarda el servidor: siempre se pide
          const { abrirPC } = await import("/js/ciudad-pc.js");
          sonar("abrir");
          const final = await abrirPC(pc, { cliente: m.quien, sintoma: m.historia, enviar: (datos) => pedir("/api/ciudad/pc/accion", { id: m.id, ...datos }, { intentos: 0 }) });
          if (final) await enviar(final, pr);
        } catch (er) { aviso(er.message, true); }
        pr.disabled = false;
      })();
      return true;
    }
    const b = e.target.closest("[data-resp]");
    if (b && !b.disabled) { enviar(Number(b.dataset.resp), b); return true; }
    return false;
  };
}
const bloquear = (capa, si) => capa.querySelectorAll(".ci-tablero [data-resp]:not(.mal):not(.fuera),.ci-tablero .ci-pieza,#ciComprobar,#ciEscribir button").forEach((x) => { x.disabled = si; });

// --------------------------------------------------------------------------------------- encargos ----
let urgente = null;   // { hasta, el }
function interactuar() {
  if (sala) { usarSala(); return; }
  if (enMetro) return;
  if (abierto || !cerca) return;
  if (cerca.tipo === "npc") encargo(cerca.k);
  else if (cerca.tipo === "tienda") entrarLugar(tiendas[cerca.k]);
  else if (cerca.tipo === "parqueado") hackear("auto", { parq: cerca.k });
  else if (cerca.tipo === "entrega") encargo(npcs.indexOf(entrega.n), true);
  else if (cerca.tipo === "evento") abrirEvento();
  else if (cerca.tipo === "historia") pasoHistoria();
  else if (cerca.tipo === "jugador") arrestarJugador(cerca.k);
}
// ---- policías y ladrones de verdad (en línea): un jugador policía atrapa a un jugador buscado. El servidor revisa todo.
const puedoArrestar = () => datos.camino?.tipo === "policia" && !datos.busqueda && datos.interruptores?.policia !== false && datos.interruptores?.online !== false;
async function arrestarJugador(id) {
  if (abierto || arrestando) return;
  const o = otros.get(id); if (!o) return;
  abierto = true; teclas.clear();
  try {
    const r = await pedir("/api/ciudad/arrestar", { id });
    Object.assign(datos, r); pintarHud();
    sonarSirena(); vibrar([80, 40, 80]);
    const cine = $("ciCine"); cine.hidden = false;
    animoYo("celebra", 3000);
    cine.innerHTML = `<div class="ci-arresto policia"><small>Policía de la ciudad</small><b>¡DETENIDO!</b><span>Atrapaste a ${esc(r.capturado)} (${"★".repeat(r.capturado_estrellas)}). Recompensa: +$ ${r.recompensa}</span></div>`;
    o.el.classList.add("esposado");
    setTimeout(() => { cine.hidden = true; cine.innerHTML = ""; o.el.classList.remove("esposado"); }, 2600);
  } catch (er) { aviso(er.message, true); }
  abierto = false; $("ciVista")?.focus();
}
async function arrestadoPorJugador(info) {
  if (arrestando) { setTimeout(() => arrestadoPorJugador(info), 3600); return; }   // ya lo estaban arrestando: se muestra después
  arrestando = true; abierto = true; teclas.clear();
  sonar("incorrecto"); vibrar([80, 50, 80, 50, 200]);
  $("ciYo").classList.add("arrestado");
  const cine = $("ciCine"); cine.hidden = false;
  cine.innerHTML = `<div class="ci-arresto"><small>Te atrapó un jugador policía</small><b>¡ARRESTADO!</b><span>${esc(info.nombre)} te puso las esposas.</span></div>`;
  quitarPolicias(); soltarSospechoso();
  await new Promise((r) => setTimeout(r, 1800));
  await resincronizar(false);
  const isla = abierta(islaDe(jugador.x, jugador.y)) ? islaDe(jugador.x, jugador.y) : ORDEN[0];
  const est = tiendas.find((t) => t.id === "policia" && t.isla === isla) || tiendas.find((t) => t.id === "policia");
  enAuto = false;
  if (est) Object.assign(jugador, cercaDe(est.x, est.y + 110));
  if (!datos.vehiculo) auto = null; else auto = lugarVehiculo(jugador.x + 80, jugador.y + 60);
  pintarAuto();
  animoYo("triste", 5000);
  cine.innerHTML = `<div class="ci-arresto"><small>Comisaría</small><b>Multa pagada</b><span>− $ ${info.multa}${info.perdio ? " · Perdiste el botín: tendrás que repetir el golpe" : ""}</span></div>`;
  pintarHud(); guardarPos(); pintarHistoria();
  setTimeout(() => { cine.hidden = true; cine.innerHTML = ""; $("ciYo").classList.remove("arrestado"); abierto = false; arrestando = false; $("ciVista")?.focus(); }, 3200);
}
function puntoEntrega(n) {
  // lejos del cliente y sin nadie encima: ni NPCs, ni tiendas, ni carros parqueados tapando el punto
  const ocupado = [...npcs, ...tiendas, ...parqueados];
  const libre = ([f, c]) => { const p = centro(f, c); return ocupado.every((o) => Math.hypot(o.x - p.x, o.y - p.y) > 1.6 * T); };
  let lugares = sitios(n.m.distrito, ["a", "z"], null, 2).filter(([f, c]) => Math.hypot(centro(f, c).x - n.x, centro(f, c).y - n.y) > 8 * T);
  if (lugares.some(libre)) lugares = lugares.filter(libre);
  const [f, c] = lugares[hashTxt(n.m.id) % Math.max(1, lugares.length)] || abs(n.m.distrito, 9, 13);
  return centro(f, c);
}
function restaurarEntrega() {
  const n = npcs.find((x) => x.m.id === datos.activo && x.m.modalidad === "entrega" && !x.hecho);
  if (n) { entrega = { n, m: n.m, ...puntoEntrega(n) }; pintarCosas(); }
}
function encargo(k, enDestino = false) {
  const n = npcs[k], m = n.m;
  if (!n) return;
  // las entregas: primero recoges el arreglo; la pregunta llega en el punto de entrega
  if (m.modalidad === "entrega" && !enDestino && !n.hecho && !(entrega && entrega.m.id === m.id)) return ofrecerEntrega(n);
  if (m.modalidad === "entrega" && !enDestino && entrega?.m.id === m.id) { aviso("Lleva el arreglo al punto de entrega (sigue el GPS)."); return; }
  abierto = true; teclas.clear(); sonar("toque");
  const capa = $("ciCapa"); capa.hidden = false;
  const dif = m.jefe ? "Gran trabajo" : NOMBRE_DIF[m.dif];
  const md = datos.modalidades[m.modalidad];
  const vip = datos.vip.includes(m.id) && !n.hecho;
  const pago = n.hecho ? `Ya lo hiciste · repetir paga $ ${Math.floor(m.pago / 4)}` : `$ ${m.pago}${md.bono ? ` +${Math.round(md.bono * 100)} %` : ""} · ${m.gemas * (vip ? 2 : 1)} 💎`;
  capa.innerHTML = `<div class="ci-dialogo${m.jefe ? " jefe" : ""} md-${m.modalidad}${m.tipo !== "pc" ? " ci-compu" : ""}" role="dialog" aria-modal="true" aria-label="Encargo de ${esc(m.quien)}">
    <header><span class="ci-cli">${corredorSVG(m.cliente, 64, { animo: n.hecho ? "feliz" : "preocupado" })}</span><div><small style="color:${COLORES[m.distrito][1]}">${esc(infoIsla(m.distrito).nombre)} · ${esc(LENG[m.lenguaje] || infoIsla(m.distrito).curso)}${m.diario ? " · trabajo de hoy" : ""}</small><b>${esc(m.quien)}</b>
      <p class="ci-historia">“${esc(enDestino ? "¡Llegó mi arreglo! Antes de instalarlo, ayúdame con esto:" : m.historia)}”</p></div><button type="button" class="ci-x" data-cerrar aria-label="Cerrar">✕</button></header>
    <div class="ci-meta"><span class="ci-dif d-${m.jefe ? "jefe" : m.dif}">${dif}</span>${m.modalidad !== "taller" ? `<span class="ci-mod m-${m.modalidad}">${md.nombre}</span>` : ""}${vip ? '<span class="ci-mod m-vip">VIP ×2 💎</span>' : ""}<span class="ci-pago">${pago}</span></div>
    ${m.modalidad === "urgente" && !n.hecho ? '<div class="ci-reloj" id="ciReloj"><u></u><span>60 s</span></div>' : ""}
    ${m.modalidad === "doble" && !n.hecho ? '<p class="ci-paso" id="ciPaso">Problema 1 de 2</p>' : ""}
    ${datos.busqueda ? '<p class="ci-alerta">Con la policía detrás nadie te deja trabajar. Piérdela, despístala en el taller, escóndete o entrégate.</p>' : ""}
    ${datos.hackeadas.includes(m.id) ? '<p class="ci-alerta suave">A este cliente le metiste un virus. Si lo arreglas bien, recuperas su confianza.</p>' : ""}
    <div id="ciRetoCaja">${htmlReto(m)}</div>
    <div class="ci-pie"><button type="button" class="ci-pista" id="ciPista" ${datos.pistas ? "" : "disabled"}>${datos.pistas ? `Usar pista (${datos.pistas})` : "Sin pistas · el kiosco las vende"}</button>
      ${!n.hecho && !datos.hackeadas.includes(m.id) && !datos.busqueda && !enDestino ? `<button type="button" class="ci-sucio" id="ciSucio">Atajo sucio: meterle un virus</button>` : ""}</div>
    <p class="ci-resultado" id="ciRes" aria-live="polite"></p></div>`;
  if (m.modalidad === "urgente" && !n.hecho && !datos.busqueda) {
    pedir("/api/ciudad/aceptar", { id: m.id }).then((r) => { urgente = { hasta: performance.now() + r.segundos * 1000, total: r.segundos }; }).catch(() => {});
  }
  if (m.tipo !== "pc") bootPC(capa, $("ciRetoCaja"), { quien: m.quien, m, rapido: !!pcPrendido[m.id] });
  if (m.tipo !== "pc") pcPrendido[m.id] = true;
  let paso = 1, actual = m, clicReto;
  const enviar = async (respuesta, boton) => {
    bloquear(capa, true);
    try {
      const r = await pedir("/api/ciudad/resolver", { id: m.id, respuesta, paso });
      if (!r.ok) {
        boton?.classList.add("mal"); vibrar([20, 40, 20]); sonar("incorrecto");
        if (r.busqueda !== undefined) { Object.assign(datos, r); pintarHud(); }
        $("ciRes").className = "ci-resultado mal"; $("ciRes").textContent = r.mensaje + (r.intentos_quedan === 1 ? " Un error más y el cliente llama a la policía." : "");
        if (r.policia) { urgente = null; setTimeout(() => { cerrar(); persecucion(); }, 1400); return; }
        setTimeout(() => bloquear(capa, false), 600);
        if (actual.tipo === "ordenar") $("ciComprobar").disabled = false;
        return;
      }
      if (r.sigue) {   // trabajo doble: llega el segundo problema
        sonar("correcto"); vibrar(30);
        paso = 2; actual = r.reto;
        $("ciPaso").textContent = "Problema 2 de 2"; $("ciPaso").classList.add("dos");
        $("ciRes").className = "ci-resultado bien"; $("ciRes").textContent = r.mensaje;
        $("ciRetoCaja").innerHTML = htmlReto(actual);
        $("ciPista")?.remove();
        clicReto = conectarReto(capa, actual, enviar);
        return;
      }
      urgente = null;
      boton?.classList.add("bien"); sonar("premio"); vibrar([30, 50, 90]);
      const antes = datos.islas_abiertas.length;
      Object.assign(datos, r);
      n.hecho = true;
      if (entrega?.m.id === m.id) { entrega = null; pintarCosas(); }
      const el = $(`ciN${k}`);
      if (el) { el.className = `ci-npc hecho${m.jefe ? " jefe" : ""}`; el.querySelector(".ci-marca").textContent = "✓"; el.querySelector(".ci-vip")?.remove(); el.querySelector("svg").outerHTML = corredorSVG(m.cliente, m.jefe ? 52 : 44, { animo: "celebra" }); }
      $("ciRes").className = "ci-resultado bien";
      $("ciRes").innerHTML = `<b>¡Funcionó!</b> ${esc(r.explicacion)}<br><span class="ci-cobro">+$ ${r.pago}${r.bono ? ` (bono ${r.bono} %)` : ""}${r.xp ? ` · +${r.xp} XP` : ""}${r.diamantes ? ` · +${r.diamantes} 💎` : ""}</span>
        ${r.sin_confianza ? '<small class="ci-nota">La gente todavía no confía en ti: sin diamantes y con menos pago. Sigue haciendo trabajos bien para recuperarla.</small>' : ""}
        <button type="button" class="bj" data-cerrar style="margin-top:10px">Seguir</button>`;
      $("ciPista")?.remove(); $("ciSucio")?.remove(); $("ciReloj")?.remove();
      pintarHud();
      const din = $("ciDinero"); din.classList.remove("sube"); void din.offsetWidth; din.classList.add("sube");
      if (r.isla_nueva || datos.islas_abiertas.length > antes) capa.dataset.isla = r.isla_nueva;
      if (r.nueva && datos.hechas.length === datos.misiones.length) aviso("Arreglaste el código de todas las islas. La ciudad es tuya.");
      if (r.xp || r.diamantes) api("/api/progreso/").then(actualizarStats).catch(() => {});
      if (r.desafios_completados?.length) import("/js/cofres.js").then((x) => x.abrirPremiosNuevos(r.desafios_completados)).catch(() => {});
    } catch (er) { aviso(er.message, true); bloquear(capa, false); }
  };
  clicReto = conectarReto(capa, m, enviar);
  capa.onclick = async (e) => {
    if (e.target === capa || e.target.closest("[data-cerrar]")) { cerrar(); return; }
    if (clicReto(e)) return;
    if (e.target.closest("#ciSucio")) { cerrar(); hackear("virus", { m, k }); return; }
    if (e.target.closest("#ciPista")) {
      const b = $("ciPista"); b.disabled = true;
      try {
        const r = await pedir("/api/ciudad/pista", { id: actual.id });
        datos.pistas = r.pistas; pintarHud(); sonar("abrir");
        (r.quitar || []).forEach((i) => { const o = capa.querySelector(`.ci-op[data-resp="${i}"]`); if (o) { o.disabled = true; o.classList.add("fuera"); } });
        b.outerHTML = `<p class="ci-ayudita">${esc(r.texto)}</p>`;
      } catch (er) { aviso(er.message, true); b.disabled = false; }
    }
  };
}
function tic() {
  const r = $("ciReloj");
  if (!r || !urgente) return;
  const queda = Math.max(0, (urgente.hasta - performance.now()) / 1000);
  r.querySelector("u").style.width = `${queda / urgente.total * 100}%`;
  r.querySelector("span").textContent = queda > 0 ? `${Math.ceil(queda)} s` : "Se acabó el tiempo: ya no hay bono";
  r.classList.toggle("poco", queda < 15);
  if (queda <= 0) { r.classList.add("fin"); urgente = null; }
}
function ofrecerEntrega(n) {
  abierto = true; teclas.clear(); sonar("toque");
  const capa = $("ciCapa"); capa.hidden = false;
  const m = n.m;
  capa.innerHTML = `<div class="ci-dialogo md-entrega" role="dialog" aria-modal="true" aria-label="Entrega de ${esc(m.quien)}">
    <header><span class="ci-cli">${corredorSVG(m.cliente, 64, { animo: "preocupado" })}</span><div><small style="color:${COLORES[m.distrito][1]}">${esc(infoIsla(m.distrito).nombre)}</small><b>${esc(m.quien)}</b>
      <p class="ci-historia">“${esc(m.historia)} Tengo el arreglo en esta memoria USB, pero hay que llevarlo a nuestra sede. ¿Me haces el favor?”</p></div><button type="button" class="ci-x" data-cerrar aria-label="Cerrar">✕</button></header>
    <div class="ci-meta"><span class="ci-mod m-entrega">Entrega</span><span class="ci-pago">$ ${m.pago} +${Math.round(datos.modalidades.entrega.bono * 100)} %</span></div>
    <p class="ci-nota">Lleva la memoria al punto marcado en el GPS. Allá te van a pedir un último arreglo. En vehículo llegas más rápido.</p>
    ${datos.busqueda ? '<p class="ci-alerta">Con la policía detrás nadie te da trabajo.</p>' : '<button type="button" class="bj" data-aceptar style="width:100%">Aceptar la entrega</button>'}</div>`;
  capa.onclick = async (e) => {
    if (e.target === capa || e.target.closest("[data-cerrar]")) { cerrar(); return; }
    if (e.target.closest("[data-aceptar]")) {
      try {
        await pedir("/api/ciudad/aceptar", { id: m.id });
        entrega = { n, m, ...puntoEntrega(n) }; datos.activo = m.id;
        pintarCosas(); pintarHud(); sonar("equipar"); cerrar();
        aviso("Memoria USB en el bolsillo. Sigue el GPS hasta el punto de entrega.");
      } catch (er) { aviso(er.message, true); }
    }
  };
}

// --------------------------------------------------------------------- el mal camino (con hackeo) ----
async function hackear(tipo, extra = {}) {
  if (abierto) return;
  if (datos.busqueda && tipo !== "auto") { aviso("Ya te busca la policía. Primero piérdela.", true); return; }
  let r;
  try { r = await pedir("/api/ciudad/fechoria", { tipo, id: extra.m?.id || extra.s?.casa }); } catch (er) { aviso(er.message, true); return; }
  const f = r.fechoria, reto = r.reto;
  const botin = f.botin && f.botin[1] ? `$ ${f.botin[0]}–${f.botin[1]}` : tipo === "virus" ? `$ ${extra.m.pago * 2}` : tipo === "casa" ? "lo que encuentres adentro" : "un carro";
  term = null;   // cada golpe es un sistema nuevo
  abrirTerminal({ ...reto }, {
    clave: `fechoria-${Date.now()}`, titulo: `Modo hacker · ${r.titulo}`, tema: "delincuente", segundos: reto.segundos, textoListo: "Correr",
    aviso: `Botín: <b>${botin}</b> · al terminar: +${f.estrellas} ${f.estrellas === 1 ? "estrella" : "estrellas"} de búsqueda. Tienes ${Math.round(reto.segundos / 60 * 10) / 10} min antes de que suene la alarma, y solo un intento.`,
    enviar: async (respuesta) => {
      const x = await pedir("/api/ciudad/fechoria", { tipo, id: extra.m?.id || extra.s?.casa, respuesta });
      if (!x.fallo && tipo === "casa") { term.textoListo = "Entrar a la casa"; term.alListo = () => entrarLugar(extra.s, { robo: true }); pintarCosas(); }
      Object.assign(datos, x); pintarHud();
      $("ciCapa").dataset.policia = "1";   // al cerrar arranca la persecución
      if (!x.fallo && tipo === "virus") ponerNpcs();
      if (!x.fallo && tipo === "auto") {
        const q = parqueados[extra.parq]; q.robado = true;
        auto = { x: q.x, y: q.y, ang: q.ang }; enAuto = true; Object.assign(jugador, { x: q.x, y: q.y });
        pintarCosas(); pintarAuto();
      }
      animoYo(x.fallo ? "alarma" : "guino", 3000);
      return { bien: !x.fallo, final: true, html: `${x.fallo ? (x.imprevisto ? "⚠ ¡IMPREVISTO!" : "✗ ¡ALARMA!") : "✓ ACCESO CONCEDIDO"} ${esc(x.mensaje)}` };
    },
  });
}

// --------------------------------------------------------------------------------------- tiendas ----
function tienda(s) {
  if (s.id === "carrera") { ofrecerCarrera(s); return; }
  if (s.id === "arcade") { abrirArcade(s); return; }
  if (s.id === "cajero" || s.id === "banco") {
    abierto = true; teclas.clear(); sonar("abrir");
    const capa = $("ciCapa"); capa.hidden = false;
    const f = datos.fechorias[s.id];
    capa.innerHTML = interior(s.id, `<div class="ci-dialogo ci-tienda-d" role="dialog" aria-modal="true" aria-label="${esc(s.nombre)}">
      <header><span class="ci-tienda-ico">${icoTienda(s.ico)}</span><div><small>${esc(infoIsla(s.isla).nombre)}</small><b>${esc(s.nombre)}</b><p class="ci-saldo">Tienes <b>$ ${datos.dinero.toLocaleString("es-CO")}</b></p></div><button type="button" class="ci-x" data-cerrar aria-label="Salir">✕</button></header>
      <p class="ci-nota">${s.id === "banco" ? "La bóveda del banco guarda mucho dinero. Abrirla exige un código difícil… y trae a toda la policía." : "Un cajero automático. Tu dinero de la ciudad está seguro en el juego; aquí no hay nada que sacar… a menos que lo hackees."}</p>
      ${datos.robos_hoy < datos.robos_dia && datos.interruptores?.fechorias !== false ? `<button type="button" class="ci-sucio" data-hack="${s.id}">${esc(f.nombre)} ($ ${f.botin[0]}–${f.botin[1]}, +${f.estrellas} estrellas)</button>` : '<p class="ci-nota">Hoy no se puede: mejor trabaja.</p>'}</div>`);
    capa.onclick = (e) => {
      if (e.target === capa || e.target.closest("[data-cerrar]")) { cerrar(); return; }
      const h = e.target.closest("[data-hack]"); if (h) { cerrar(); hackear(h.dataset.hack); }
    };
    return;
  }
  abierto = true; teclas.clear(); sonar("abrir");
  const capa = $("ciCapa"); capa.hidden = false;
  const pintar = () => {
    const T_ = datos.tiendas;
    let cuerpo = "";
    if (s.id === "auto") cuerpo = `<div class="ci-vitrina">${Object.entries(T_.vehiculos).sort((a, b) => a[1].precio - b[1].precio).map(([id, v]) => {
      const mio = datos.garaje.includes(id), uso = datos.vehiculo === id && !datos.robado;
      return `<div class="ci-prod${uso ? " uso" : ""}"><div class="ci-prod-img">${vehiculoSVG(formaDe(id), datos.color, { tam: 1.3, neon: datos.mejoras.includes("neon"), llantas: datos.mejoras.includes("llantas") })}</div>
        <b>${esc(v.nombre)}</b><small>${esc(v.desc)}</small><span class="ci-vel" title="Velocidad"><u style="width:${v.vel / 3.1 * 100}%"></u></span>
        ${uso ? '<button type="button" class="bb" disabled>En uso</button>' : mio ? `<button type="button" class="bb" data-usar="${id}">Usar</button>` : `<button type="button" class="bj" data-comprar="vehiculo:${id}">$ ${v.precio.toLocaleString("es-CO")}</button>`}</div>`;
    }).join("")}</div>`;
    else if (s.id === "taller") cuerpo = `${datos.busqueda ? `<div class="ci-fila ci-despiste"><div><b>Pintura nueva y placas falsas</b><small>La policía te pierde de vista al instante.</small></div><button type="button" class="bj" data-comprar="despiste:x">$ ${datos.precio_despiste * datos.busqueda}</button></div>` : ""}
      <h3>Pintura <small>$ ${T_.pintura} cada color</small></h3><div class="ci-colores">${T_.colores.map((c) => {
      const mio = datos.colores.includes(c), uso = datos.color === c;
      return `<button type="button" class="ci-color${uso ? " uso" : ""}${mio ? " mio" : ""}" style="--c:${c}" ${mio ? `data-color="${c}"` : `data-comprar="color:${c}"`} aria-label="${mio ? "Usar" : "Comprar"} color"><i></i>${mio ? "" : `<small>$ ${T_.pintura}</small>`}</button>`;
    }).join("")}</div>
      ${datos.vehiculo ? `<div class="ci-prev">${vehiculoSVG(formaDe(datos.vehiculo), datos.color, { tam: 1.6, neon: datos.mejoras.includes("neon"), llantas: datos.mejoras.includes("llantas") })}</div>` : '<p class="ci-nota">Todavía no tienes vehículo: el concesionario los vende.</p>'}
      <h3>Mejoras</h3><div class="ci-lista">${Object.entries(T_.mejoras).map(([id, x]) => `<div class="ci-fila"><div><b>${esc(x.nombre)}</b><small>${esc(x.desc)}</small></div>
        ${datos.mejoras.includes(id) ? '<span class="ci-ok">Instalada</span>' : `<button type="button" class="bj" data-comprar="mejora:${id}">$ ${x.precio}</button>`}</div>`).join("")}</div>`;
    else if (s.id === "oficina") {
      const lista = npcs.filter((n) => n.m.distrito === s.isla && !n.hecho);
      cuerpo = `<p class="ci-nota">Trabajos que la gente del barrio necesita hoy. Toca uno para marcarlo en el GPS.</p><div class="ci-lista">${lista.map((n) => `<div class="ci-fila"><div><b>${esc(n.m.quien)}</b><small>${esc(datos.modalidades[n.m.modalidad]?.nombre || "")} · ${n.m.jefe ? "Gran trabajo" : NOMBRE_DIF[n.m.dif]} · $ ${n.m.pago}${n.m.diario ? " · de hoy" : ""}</small></div>
        <button type="button" class="bb" data-gps-npc="${npcs.indexOf(n)}">GPS</button></div>`).join("") || '<p class="ci-nota">¡Ya hiciste todo lo de este barrio! Mañana hay trabajos nuevos.</p>'}</div>`;
    }
    else if (s.id === "kiosco" || s.id === "super") cuerpo = `<div class="ci-lista">${Object.entries(T_.kiosco).filter(([, x]) => x.activo !== false).map(([id, x]) => `<div class="ci-fila"><div><b>${esc(x.nombre)}</b><small>${esc(x.desc)} · Tienes ${datos[x.clave] ?? 0}</small></div>
        <button type="button" class="bj" data-comprar="kiosco:${id}">$ ${x.precio}</button></div>`).join("")}</div>
      ${datos.mapas ? `<button type="button" class="bb" data-mapa-tesoro style="margin-top:10px">Usar mapa del tesoro (${datos.mapas})</button>` : ""}
      ${datos.robos_hoy < datos.robos_dia && datos.interruptores?.fechorias !== false ? `<button type="button" class="ci-sucio" data-hack="kiosco">Forzar la caja (hay que hackear la cerradura)</button>` : ""}`;
    else if (s.id === "compraventa") {
      const bol = Object.entries(datos.bolsa || {});
      cuerpo = `<p class="ci-nota">${datos.venta < .5 ? "«Uy, te están buscando… así te pago menos, parcero. Tómalo o déjalo.»" : "«Lo que traigas te lo compro. No pregunto de dónde salió.»"} — El Mono paga el <b>${Math.round(datos.venta * 100)} %</b> de lo que vale.</p>
        ${bol.length ? `<div class="ci-bolsa">${bol.map(([k, n]) => { const o = datos.objetos_casa[k] || [k, 0, "📦"]; return `<div class="ci-fila"><span class="ci-bolsa-ico">${o[2]}</span><div><b>${esc(o[0])}${n > 1 ? ` ×${n}` : ""}</b><small>Vale $ ${o[1]} · te dan $ ${Math.floor(o[1] * datos.venta)}</small></div>
          <button type="button" class="bj" data-vender="${k}">Vender</button>${n > 1 ? `<button type="button" class="bb" data-vender="${k}" data-todo="1">Todo</button>` : ""}</div>`; }).join("")}</div>`
          : '<p class="ci-nota">Tu bolsa está vacía. Lo que te lleves de las casas de los vecinos se vende aquí (o se devuelve en la comisaría).</p>'}`;
    }
    else if (s.id === "policia") cuerpo = `${Object.keys(datos.bolsa || {}).length ? `<div class="ci-bolsa"><h3>Devolver lo robado <small>+${datos.devolver_confianza} de confianza cada uno${datos.busqueda ? " y una estrella menos" : ""}</small></h3>${Object.entries(datos.bolsa).map(([k, n]) => { const o = datos.objetos_casa[k] || [k, 0, "📦"]; return `<div class="ci-fila"><span class="ci-bolsa-ico">${o[2]}</span><div><b>${esc(o[0])}${n > 1 ? ` ×${n}` : ""}</b><small>Se lo devuelven a su dueño</small></div><button type="button" class="bb" data-devolver="${k}">Devolver</button></div>`; }).join("")}</div>` : ""}<div class="ci-casa">${ICO.placa}<div><b>Tu ficha</b><small>Reputación ${"★".repeat(datos.estrellas)}${"☆".repeat(5 - datos.estrellas)} · Confianza ${datos.confianza}% (${esc(datos.nivel_confianza)}) · Arrestos: ${datos.arrestos}</small></div></div>
      <p class="ci-nota">Cada estrella de reputación paga ${Math.round(datos.bono_estrella * 100)} % más. Con poca confianza te pagan menos y no hay diamantes. Las fechorías y los arrestos las bajan; los trabajos bien hechos las suben.</p>
      <p class="ci-nota"><b>¿Cómo perder a la policía?</b> Aléjate de las patrullas un rato, escóndete quieto entre los árboles de un parque, entra a tu casa o cambia la pintura en el taller.</p>
      ${datos.busqueda ? `<button type="button" class="bj" data-entregar>Entregarte (la multa es la mitad)</button>` : '<p class="ci-nota">La policía no te está buscando. Sigue así.</p>'}`;
    else {
      const p = T_.propiedades[s.prop], mia = datos.propiedades.includes(s.prop);
      cuerpo = `<div class="ci-casa">${ICO.casa}<div><b>${esc(p.nombre)}</b><small>${mia ? "Es tuya." : "Se vende."} Te deja $ ${p.renta} cada día que entres a la ciudad, y es tu escondite.</small></div></div>
        ${mia ? `<div class="ci-casa-bts"><button type="button" class="bj" data-esconder>${datos.busqueda ? "Esconderte en la cama (la policía te pierde)" : "Dormir un rato"}</button>
          <button type="button" class="bb" data-ver="garaje">Garaje</button><button type="button" class="bb" data-ver="compu">Computador</button><button type="button" class="bb" data-ver="vitrina">Vitrina de trofeos</button></div><div id="ciCasaVista"></div>`
          : `<button type="button" class="bj" data-comprar="propiedad:${s.prop}">Comprar por $ ${p.precio.toLocaleString("es-CO")}</button>`}`;
    }
    capa.innerHTML = interior(s.prop && !datos.propiedades.includes(s.prop) ? "venta" : s.id, `<div class="ci-dialogo ci-tienda-d" role="dialog" aria-modal="true" aria-label="${esc(s.nombre)}">
      <header><span class="ci-tienda-ico">${icoTienda(s.ico)}</span><div><small>${esc(infoIsla(s.isla).nombre)}</small><b>${esc(s.nombre)}</b><p class="ci-saldo">Tienes <b>$ ${datos.dinero.toLocaleString("es-CO")}</b></p></div><button type="button" class="ci-x" data-cerrar aria-label="Salir">✕</button></header>
      ${cuerpo}</div>`);
  };
  pintar();
  capa.onclick = async (e) => {
    if (e.target === capa || e.target.closest("[data-cerrar]")) { cerrar(); return; }
    const c = e.target.closest("[data-comprar]"), u = e.target.closest("[data-usar]"), col = e.target.closest("[data-color]");
    const h = e.target.closest("[data-hack]");
    if (h) { cerrar(); hackear(h.dataset.hack); return; }
    if (e.target.closest("[data-entregar]")) { cerrar(); arrestar(true); return; }
    const vd = e.target.closest("[data-vender]"), dv = e.target.closest("[data-devolver]");
    if (vd || dv) {
      (vd || dv).disabled = true;
      try {
        const r = vd ? await pedir("/api/ciudad/vender", { objeto: vd.dataset.vender, todo: !!vd.dataset.todo }) : await pedir("/api/ciudad/devolver", { objeto: dv.dataset.devolver });
        Object.assign(datos, r); sonar(vd ? "moneda" : "premio"); vibrar(30); aviso(r.mensaje); pintarHud(); pintar();
        if (dv && !datos.busqueda) quitarPolicias();
      } catch (er) { aviso(er.message, true); (vd || dv).disabled = false; }
      return;
    }
    if (e.target.closest("[data-esconder]")) {
      if (!datos.busqueda) { $("ciCasaVista").innerHTML = '<p class="ci-nota">Zzz… Descansaste un rato. Tu partida queda guardada aquí.</p>'; guardarPos(); sonar("boop"); return; }
      try { Object.assign(datos, await pedir("/api/ciudad/escapar", { casa: s.prop })); quitarPolicias(); cerrar(); aviso("Te escondiste en tu casa. La policía se fue."); sonar("premio"); } catch (er) { aviso(er.message, true); }
      return;
    }
    const ver = e.target.closest("[data-ver]");
    if (ver) { $("ciCasaVista").innerHTML = vistaCasa(ver.dataset.ver); return; }
    const gpsN = e.target.closest("[data-gps-npc]");
    if (gpsN) { const n = npcs[Number(gpsN.dataset.gpsNpc)]; destino = { x: n.x, y: n.y, nombre: n.m.quien }; cerrar(); aviso(`GPS: ${n.m.quien}`); return; }
    if (e.target.closest("[data-mapa-tesoro]")) {
      try { Object.assign(datos, await pedir("/api/ciudad/usar", { mapa: true })); tesoroHasta = performance.now() + 300000; cerrar(); aviso("Los paquetes escondidos salen en tu radar por 5 minutos."); sonar("premio"); pintarHud(); } catch (er) { aviso(er.message, true); }
      return;
    }
    try {
      if (c) {
        const [tipo, id] = c.dataset.comprar.split(/:(.*)/s);
        c.disabled = true;
        const antes = datos.vehiculo;
        const r = await pedir("/api/ciudad/comprar", { tipo, id });
        Object.assign(datos, r); sonar("moneda"); vibrar(30); aviso(r.mensaje);
        if (tipo === "vehiculo") cambiarVehiculo();
        if (tipo === "color" || tipo === "mejora") pintarAuto();
        if (tipo === "propiedad") pintarCosas();
        if (tipo === "despiste") { quitarPolicias(); sonar("premio"); }
      } else if (u) {
        Object.assign(datos, await pedir("/api/ciudad/usar", { vehiculo: u.dataset.usar })); sonar("equipar");
        cambiarVehiculo();
      } else if (col) {
        Object.assign(datos, await pedir("/api/ciudad/usar", { color: col.dataset.color })); sonar("equipar"); pintarAuto();
      } else return;
      pintarHud(); pintar();
    } catch (er) { aviso(er.message, true); sonar("incorrecto"); if (c) c.disabled = false; }
  };
}

async function tomarCafe() {
  try {
    Object.assign(datos, await pedir("/api/ciudad/usar", { cafe: true }));
    cafeHasta = performance.now() + 60000; sonar("premio"); aviso("Café turbo: vas más rápido durante 60 segundos.");
    pintarHud();
  } catch (er) { aviso(er.message, true); }
}

function cerrar() {
  const c = $("ciCapa"), isla = c.dataset.isla, poli = c.dataset.policia;
  c.hidden = true; c.innerHTML = ""; delete c.dataset.isla; delete c.dataset.policia; abierto = false; urgente = null; $("ciVista")?.focus();
  if (isla) islaAbierta(isla);
  if (poli && datos.busqueda) { if (sala) sala.poli = true; else persecucion(); }   // si estás adentro, la policía te espera afuera
}

function islaAbierta(g) {
  fondoMapa();
  document.querySelectorAll(`.ci-niebla[data-isla="${g}"]`).forEach((e) => e.classList.add("abre"));
  PUENTES.filter(puenteAbierto).forEach((p) => document.querySelectorAll(`.ci-barrera[data-puente="${p.id}"]`).forEach((e) => e.classList.add("abre")));
  setTimeout(repoblar, 1400);
  const p = PUENTES.find((x) => puenteAbierto(x) && (GRUPO_DE[x.a] === g || GRUPO_DE[x.b] === g));
  if (p) { const [f, c] = p.tiles[0]; destino = { ...centro(f, c), nombre: `Puente a ${grupo(g).nombre}` }; }
  const cine = $("ciCine");
  cine.hidden = false;
  cine.innerHTML = `<div><small>Nueva isla</small><b style="--c:${grupo(g).color}">${esc(grupo(g).nombre)}</b><span>${ORDEN.filter((b2) => GRUPO_DE[b2] === g).length} barrios nuevos. +$ ${datos.premio_isla.dinero} · +${datos.premio_isla.gemas} 💎</span></div>`;
  sonar("legendario"); vibrar([40, 60, 40, 60, 120]);
  setTimeout(() => { cine.hidden = true; cine.innerHTML = ""; }, 3600);
}

// -------------------------------------------------------------------------------- policía y búsqueda ----
// Con estrellas de búsqueda salen patrullas que te siguen por las calles. Si te tocan, te arrestan. Si las pierdes
// de vista un rato (lejos de todas), baja una estrella. En el taller puedes pintar el carro para despistarlas.
let policias = [], perdidoT = 0, arrestando = false;
function policiaSVG() {
  return `<svg viewBox="-6 -6 66 42" width="66" height="42" aria-hidden="true"><rect x="4" y="-1" width="10" height="5" rx="2" fill="#111827"/><rect x="40" y="-1" width="10" height="5" rx="2" fill="#111827"/><rect x="4" y="26" width="10" height="5" rx="2" fill="#111827"/><rect x="40" y="26" width="10" height="5" rx="2" fill="#111827"/>
    <rect x="1" y="2" width="52" height="26" rx="7" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/><rect x="1" y="2" width="13" height="26" rx="6" fill="#111827"/><rect x="40" y="2" width="13" height="26" rx="6" fill="#111827"/>
    <rect x="17" y="6" width="20" height="18" rx="4" fill="#0f172a" opacity=".75"/><rect x="24" y="5" width="5" height="10" rx="1.5" class="ci-luz-r"/><rect x="24" y="15" width="5" height="10" rx="1.5" class="ci-luz-a"/></svg>`;
}
function caminoA(f0, c0, f1, c1) {
  // BFS en la cuadrícula: devuelve la siguiente casilla hacia el objetivo
  if (f0 === f1 && c0 === c1) return null;
  const vis = new Map(), cola = [[f0, c0]]; vis.set(f0 * COLS + c0, -1);
  while (cola.length) {
    const [f, c] = cola.shift();
    if (f === f1 && c === c1) {
      let k = f * COLS + c, prev = vis.get(k);
      while (prev !== -1 && vis.get(prev) !== -1) { k = prev; prev = vis.get(k); }
      return [Math.floor(k / COLS), k % COLS];
    }
    for (const [a, b2] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nf = f + a, nc = c + b2, key = nf * COLS + nc;
      if (vis.has(key) || solido(nf, nc)) continue;
      vis.set(key, f * COLS + c); cola.push([nf, nc]);
    }
    if (vis.size > 2600) break;
  }
  return null;
}
function lugarPatrulla() {
  const libres = [];
  for (let f = 0; f < FILAS; f++) for (let c = 0; c < COLS; c++) {
    if (mapa[f][c] !== "c" || solido(f, c)) continue;
    const p = centro(f, c), d = Math.hypot(p.x - jugador.x, p.y - jugador.y);
    if (d > 520 && d < 950) libres.push(p);
  }
  return libres.length ? libres[Math.floor(Math.random() * libres.length)] : null;
}
// Como en GTA: entre más estrellas, más pesado viene. 3★ llega el escuadrón especial, 4★ el helicóptero y
// 5★ el ejército con tanques. El helicóptero no te arresta, pero desde arriba no te pierde de vista.
const UNIDADES = { 0: [], 1: ["patrulla"], 2: ["patrulla", "patrulla"], 3: ["patrulla", "patrulla", "swat"], 4: ["patrulla", "patrulla", "swat", "heli"],
  5: ["patrulla", "swat", "heli", "tanque", "tanque", "militar"] };
const VEL_UNIDAD = { patrulla: 1, swat: .92, militar: .86, tanque: .62, heli: 1.15 };
let nivelAviso = 0;
function unidadSVG(tipo) {
  if (tipo === "patrulla") return policiaSVG();
  if (tipo === "swat") return `<svg viewBox="-6 -6 74 46" width="74" height="46" aria-hidden="true"><rect x="4" y="-2" width="12" height="6" rx="2" fill="#111827"/><rect x="46" y="-2" width="12" height="6" rx="2" fill="#111827"/><rect x="4" y="30" width="12" height="6" rx="2" fill="#111827"/><rect x="46" y="30" width="12" height="6" rx="2" fill="#111827"/>
    <rect x="0" y="1" width="62" height="32" rx="6" fill="#1f2937" stroke="#000" stroke-width="2"/><rect x="46" y="5" width="12" height="24" rx="3" fill="#0f172a"/><text x="24" y="22" font-size="10" font-weight="900" fill="#e5e7eb" text-anchor="middle">SWAT</text><rect x="38" y="4" width="5" height="12" class="ci-luz-r"/><rect x="38" y="18" width="5" height="12" class="ci-luz-a"/></svg>`;
  if (tipo === "militar") return `<svg viewBox="-6 -6 80 46" width="80" height="46" aria-hidden="true">${[4, 22, 50].map((x) => `<rect x="${x}" y="-2" width="12" height="6" rx="2" fill="#111"/><rect x="${x}" y="30" width="12" height="6" rx="2" fill="#111"/>`).join("")}
    <rect x="0" y="1" width="48" height="32" rx="3" fill="#4d5d2a" stroke="#1a2010" stroke-width="2"/><path d="M4 6h40M4 17h40M4 28h40" stroke="#3a4720" stroke-width="2"/><rect x="50" y="3" width="18" height="28" rx="4" fill="#5b6b33" stroke="#1a2010" stroke-width="2"/><rect x="58" y="7" width="8" height="20" rx="2" fill="#1a2010" opacity=".7"/></svg>`;
  if (tipo === "tanque") return `<svg viewBox="-8 -8 96 64" width="96" height="64" aria-hidden="true"><rect x="-2" y="-4" width="80" height="12" rx="5" fill="#222"/><rect x="-2" y="40" width="80" height="12" rx="5" fill="#222"/>
    <path d="M2-2h72M2 46h72" stroke="#444" stroke-width="2" stroke-dasharray="4 4"/><rect x="0" y="4" width="76" height="40" rx="6" fill="#556b2f" stroke="#1f2a10" stroke-width="2"/><g class="ci-torreta"><circle cx="36" cy="24" r="14" fill="#6b8e23" stroke="#1f2a10" stroke-width="2"/><rect x="46" y="21" width="38" height="6" rx="2" fill="#3f5216" stroke="#1f2a10" stroke-width="1.5"/></g><circle cx="30" cy="20" r="3" fill="#1f2a10"/></svg>`;
  return `<svg viewBox="-40 -40 80 80" width="96" height="96" aria-hidden="true"><circle r="30" fill="rgba(254,249,195,.18)" class="ci-foco"/><rect x="-6" y="-22" width="12" height="44" rx="5" fill="#1e3a8a" stroke="#0f172a" stroke-width="2"/><rect x="-3" y="14" width="6" height="18" fill="#1e3a8a"/><rect x="-9" y="28" width="18" height="4" fill="#0f172a"/>
    <rect x="-4" y="-16" width="8" height="10" rx="2" fill="#7dd3fc"/><g class="ci-rotor"><rect x="-34" y="-2" width="68" height="4" rx="2" fill="#0f172a" opacity=".75"/><rect x="-2" y="-34" width="4" height="68" rx="2" fill="#0f172a" opacity=".75"/></g><circle r="3" fill="#ef4444" class="ci-luz-r"/></svg>`;
}
function persecucion(sirena = true) {
  const quiero = UNIDADES[Math.min(5, datos.busqueda)] || [];
  const cuenta = (t) => policias.filter((q) => q.tipo === t).length;
  for (const tipo of new Set(quiero)) {
    while (cuenta(tipo) < quiero.filter((x) => x === tipo).length) {
      let p = tipo === "heli" ? { x: jugador.x + (Math.random() > .5 ? 1 : -1) * 900, y: jugador.y - 600 } : lugarPatrulla();
      if (!p) break;
      const el = document.createElement("div");
      el.className = `ci-poli u-${tipo}`; el.innerHTML = unidadSVG(tipo);
      $("ciPoli").appendChild(el);
      policias.push({ ...p, ang: 0, el, sig: null, t: 0, tipo });
    }
  }
  const nivel = Math.min(5, datos.busqueda);
  if (nivel > nivelAviso && nivel >= 3) aviso(nivel === 3 ? "¡Llegó el escuadrón especial!" : nivel === 4 ? "¡Un helicóptero te sigue desde el aire!" : "¡¡Llegó el EJÉRCITO con tanques!! Escóndete o entrégate.", true);
  nivelAviso = nivel;
  perdidoT = 0;
  pintarHud();
  if (sirena && quiero.length) sonarSirena();
}
function quitarPolicias() {
  policias.forEach((q) => { q.el.classList.add("se-va"); setTimeout(() => q.el.remove(), 500); });
  policias = []; perdidoT = 0; nivelAviso = 0;
  pintarHud();
}
function moverPolicias(dt) {
  if (!policias.length || arrestando) return;
  const vel = 250 + 55 * datos.busqueda;
  let lejos = true;
  const fj = Math.floor(jugador.y / T), cj = Math.floor(jugador.x / T);
  // nadando, en bote o volando la patrulla no te alcanza: se queda en la orilla con la sirena prendida esperando
  const md = enAuto ? medioDe() : "pie", inaccesible = md === "aire" || md === "agua" || ((md === "pie" || md === "anfibio") && enAgua());
  for (const q of policias) {
    const d = Math.hypot(jugador.x - q.x, jugador.y - q.y);
    if (q.tipo === "heli") {   // vuela derecho hacia ti y te alumbra; mientras te vea, no te pierde
      if (d < 700 && !escondido()) lejos = false;
      const m = { x: jugador.x + Math.cos(performance.now() / 900) * 90, y: jugador.y + Math.sin(performance.now() / 900) * 60 };
      const dx = m.x - q.x, dy = m.y - q.y, l = Math.hypot(dx, dy) || 1, paso = Math.min(l, vel * VEL_UNIDAD.heli * dt);
      q.x += dx / l * paso; q.y += dy / l * paso;
      q.el.style.transform = `translate(${q.x}px,${q.y}px)`;
      continue;
    }
    if (d < (escondido() ? 150 : 560)) lejos = false;
    if (d < (q.tipo === "tanque" ? 44 : 30) && !inaccesible) { arrestar(false); return; }
    q.t -= dt;
    if (q.t <= 0 || !q.sig) { q.t = .35; q.sig = caminoA(Math.floor(q.y / T), Math.floor(q.x / T), fj, cj); }
    const meta = inaccesible ? (q.sig ? centro(q.sig[0], q.sig[1]) : null) : d < T * 1.2 || !q.sig ? { x: jugador.x, y: jugador.y } : centro(q.sig[0], q.sig[1]);
    if (!meta) continue;
    const dx = meta.x - q.x, dy = meta.y - q.y, l = Math.hypot(dx, dy) || 1;
    const paso = Math.min(l, vel * (VEL_UNIDAD[q.tipo] || 1) * dt);
    q.x += dx / l * paso; q.y += dy / l * paso;
    if (q.tipo === "tanque") { const tr = q.el.querySelector(".ci-torreta"); if (tr) tr.style.transform = `rotate(${Math.atan2(jugador.y - q.y, jugador.x - q.x) - q.ang}rad)`; }
    if (l > 2) { let a = Math.atan2(dy, dx) - q.ang; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; q.ang += a * Math.min(1, dt * 10); }
    if (q.sig && Math.hypot(centro(q.sig[0], q.sig[1]).x - q.x, centro(q.sig[0], q.sig[1]).y - q.y) < 6) q.t = 0;
    q.el.style.transform = `translate(${q.x}px,${q.y}px) rotate(${q.ang}rad)`;
  }
  perdidoT = lejos ? perdidoT + dt * (escondido() ? 2 : 1) : 0;
  if (perdidoT > 10) {
    perdidoT = 0;
    pedir("/api/ciudad/escapar", {}).then((r) => {
      Object.assign(datos, r);
      // se van las unidades que sobran para las estrellas que quedan (primero las más pesadas)
      const quedan = [...(UNIDADES[Math.min(5, datos.busqueda)] || [])];
      policias.sort((a, b2) => Math.hypot(a.x - jugador.x, a.y - jugador.y) - Math.hypot(b2.x - jugador.x, b2.y - jugador.y));
      policias = policias.filter((q) => { const i = quedan.indexOf(q.tipo); if (i >= 0) { quedan.splice(i, 1); return true; } q.el.classList.add("se-va"); setTimeout(() => q.el.remove(), 500); return false; });
      nivelAviso = Math.min(5, datos.busqueda);
      pintarHud();
      aviso(datos.busqueda ? `La policía te perdió un poco: ${datos.busqueda} ${datos.busqueda === 1 ? "estrella" : "estrellas"}.` : "Perdiste a la policía. Ya puedes volver a trabajar.");
    }).catch(() => {});
  }
}
let sirenaSonando = 0;
function sonarSirena() {
  if (performance.now() - sirenaSonando < 4000) return;
  sirenaSonando = performance.now();
  try {
    const ac = (pitar.ac ||= new AudioContext()), t0 = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = "sawtooth"; g.gain.value = .035;
    for (let k = 0; k < 4; k++) { o.frequency.setValueAtTime(700, t0 + k * .5); o.frequency.linearRampToValueAtTime(1100, t0 + k * .5 + .25); o.frequency.linearRampToValueAtTime(700, t0 + k * .5 + .5); }
    g.gain.setValueAtTime(.035, t0 + 1.8); g.gain.linearRampToValueAtTime(0, t0 + 2);
    o.connect(g).connect(ac.destination); o.start(t0); o.stop(t0 + 2);
  } catch { /* sin audio */ }
}
async function arrestar(entregarse) {
  if (arrestando) return;
  arrestando = true; abierto = true; teclas.clear();
  const cine = $("ciCine");
  if (!entregarse) {
    sonar("incorrecto"); vibrar([80, 50, 80, 50, 200]);
    $("ciYo").classList.add("arrestado");
    cine.hidden = false;
    cine.innerHTML = `<div class="ci-arresto"><small>Policía de la ciudad</small><b>¡ARRESTADO!</b><span>Te llevan a la comisaría…</span></div>`;
    await new Promise((r) => setTimeout(r, 1800));
  }
  try {
    const r = await pedir("/api/ciudad/arresto", { entregarse });
    Object.assign(datos, r);
    const isla = abierta(islaDe(jugador.x, jugador.y)) ? islaDe(jugador.x, jugador.y) : ORDEN[0];
    const est = tiendas.find((t) => t.id === "policia" && t.isla === isla);
    const robado = enAuto && !datos.vehiculo;
    enAuto = false;
    Object.assign(jugador, cercaDe(est.x, est.y + 110));
    if (robado || !datos.vehiculo) auto = null;
    if (!auto && datos.vehiculo) auto = lugarVehiculo(est.x + 80, est.y + 60);
    pintarAuto();
    quitarPolicias();
    cine.hidden = false;
    cine.innerHTML = `<div class="ci-arresto"><small>${entregarse ? "Te entregaste" : "Comisaría"}</small><b>${entregarse ? "Cuentas claras" : r.multa ? "Multa pagada" : "Sin cargos"}</b>
      <span>− $ ${r.multa} · Confianza ${entregarse ? "−10" : "−20"} · Reputación ${"★".repeat(datos.estrellas)}${"☆".repeat(5 - datos.estrellas)}</span><span>Haz trabajos bien hechos para recuperar la confianza de la gente.</span></div>`;
    pintarHud(); guardarPos(); pintarHistoria(); animoYo("triste", 5000);
    if (r.perdio_botin) setTimeout(() => aviso("Te quitaron el botín. Tienes que volver a dar el golpe.", true), 3300);
  } catch (er) { aviso(er.message, true); }
  $("ciYo").classList.remove("arrestado");
  setTimeout(() => { cine.hidden = true; cine.innerHTML = ""; arrestando = false; abierto = false; $("ciVista")?.focus(); }, 3200);
}




// ------------------------------------------------------------------- en línea (estilo Club Penguin) ----
// Cada segundo mandamos dónde estamos y recibimos a quienes están cerca. Hablan con burbujas (frases seguras o
// texto filtrado) y hacen emociones con su mascota. Toca a alguien para ver su ficha, agregarlo o reportarlo.
const otros = new Map();
let enviando = false, miEmoteHasta = 0, primerLatido = false;
const NOMBRE_EMOTE = { saludo: "Saludar", baila: "Bailar", celebra: "Celebrar", ama: "Amor", asombro: "¡Wow!", guino: "Guiño", pensando: "Pensar", triste: "Triste", dormido: "Dormir", fuego: "¡En llamas!",
  preocupado: "Nervioso", alarma: "¡Ayuda!", espia: "Sigiloso", tapa: "No veo" };
let latidoEspera = 1000, latidoT = 0;
function programarLatido(ms) { clearTimeout(latidoT); latidoT = setTimeout(latido, ms); }
async function latido() {
  if (!datos || enviando) return programarLatido(1000);
  if (document.hidden) return programarLatido(3000);
  enviando = true;
  try {
    const r = await pedir("/api/ciudad/online", {
      desde: ultimoChat, x: Math.round(jugador.x), y: Math.round(jugador.y), dir: jugador.dir, ang: auto ? +auto.ang.toFixed(2) : 0, barrio: islaDe(jugador.x, jugador.y) || "",
      en_auto: enAuto, vehiculo: enAuto ? vehiculoActual() : "", color: enAuto ? colorActual() : "",
    }, { intentos: 0, espera: 6000 });
    const vistos = new Set();
    for (const j of r.jugadores) { if (!otros.has(j.id) && primerLatido) lineaChat(`${j.nombre} llegó cerca de ti.`, true); vistos.add(j.id); ponerOtro(j); }
    for (const [id, o] of otros) if (!vistos.has(id)) { o.el.classList.add("se-va"); setTimeout(() => o.el.remove(), 400); otros.delete(id); }
    if (r.yo_corredor && r.yo_corredor !== datos.corredor) ponerPersonaje(r.yo_corredor);
    if (r.arrestado) arrestadoPorJugador(r.arrestado);
    if (r.regalos?.length) { datos.dinero = r.dinero; pintarHud(); r.regalos.forEach((g) => { aviso(`🎁 ${g.de} te regaló $ ${g.monto}.`); lineaChat(`${g.de} te regaló $ ${g.monto}.`, true); }); sonar("moneda"); }
    for (const m of r.chat || []) { if (m.id > ultimoChat) { ultimoChat = m.id; if (m.de !== datos.yo_id) lineaChat(m); else if (!datos.yo) datos.yo = m.nombre; } }
    primerLatido = true;
    $("ciOnline").innerHTML = `<i></i><span>${r.en_linea === 1 ? "Solo tú en línea" : `${r.en_linea} en línea`}</span>`;
    $("ciOnline").classList.add("on"); $("ciOnline").classList.remove("mal");
    latidoEspera = 1000;
  } catch {
    latidoEspera = Math.min(15000, latidoEspera * 2);
    $("ciOnline").classList.remove("on"); $("ciOnline").classList.add("mal");
    $("ciOnline").querySelector("span").textContent = navigator.onLine === false ? "Sin internet · el juego sigue" : "Reconectando…";
  }
  enviando = false;
  programarLatido(latidoEspera);
}
addEventListener("online", () => { latidoEspera = 1000; programarLatido(0); aviso("Volvió la conexión."); });
addEventListener("offline", () => { const o = $("ciOnline"); if (o) { o.classList.remove("on"); o.classList.add("mal"); o.querySelector("span").textContent = "Sin internet · el juego sigue"; } });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { ocultaDesde = performance.now(); return; }
  programarLatido(0);
  if (datos && performance.now() - ocultaDesde > 20000) resincronizar(false);   // pudo jugar en otro lado mientras tanto
});
let ocultaDesde = performance.now();
// Cambió de personaje (en el arcade de la ciudad, en otra pestaña o en otro dispositivo): se redibuja al instante
function ponerPersonaje(id) {
  if (!POR_ID[id] || !datos) return;
  datos.corredor = id;
  yoAnimo = ""; pintarYo(performance.now() < miEmoteHasta ? ($("ciYo")?.dataset.animo || "feliz") : animoBase());
  const dentro = document.querySelector(".ci-yo-dentro");
  if (dentro) dentro.innerHTML = corredorSVG(id, 70, { animo: "feliz", accesorio: true, mio: true });
}
try { new BroadcastChannel("codigocamp").onmessage = (e) => { if (e.data?.tipo === "corredor") ponerPersonaje(e.data.id); }; } catch { /* navegador viejo */ }
// La partida cambió en otro lado (otra pestaña, el celular…): se trae el estado del servidor sin recargar la página
let resincronizando = null;
function resincronizar(avisar = true) {
  if (resincronizando) return resincronizando;
  resincronizando = pedir("/api/ciudad/", undefined, { intentos: 2 }).then((r) => {
    const antes = datos.vehiculo;
    for (const k of ["dinero", "busqueda", "confianza", "reputacion", "estrellas", "garaje", "vehiculo", "color", "mejoras", "propiedades", "inventario", "historia", "camino", "capitulos",
      "titulo", "hechas", "hackeadas", "islas_abiertas", "tiendas", "interruptores", "corredor", "robado", "por_isla"]) if (k in r) datos[k] = r[k];
    histT = null;
    if (datos.busqueda && !policias.length) persecucion(false);
    if (antes !== datos.vehiculo && !datos.robado) {   // le quitaron o cambió el vehículo que tenía sacado
      if (enAuto) { enAuto = false; Object.assign(jugador, cercaDe(jugador.x, jugador.y)); }
      auto = datos.vehiculo ? lugarVehiculo(jugador.x + 80, jugador.y + 60) : null;
      pintarAuto();
    }
    if (r.corredor) ponerPersonaje(r.corredor);
    pintarHud(); pintarHistoria();
    if (avisar) aviso("Tu partida avanzó en otra pestaña o dispositivo: ya la puse al día.");
  }).catch(() => {}).finally(() => { resincronizando = null; });
  return resincronizando;
}
function cuerpoOtro(j) {
  if (j.en_auto && j.vehiculo) return `<span class="ci-o-auto m-${medioDe(j.vehiculo)}" style="rotate:${j.ang}rad">${vehiculoSVG(formaDe(j.vehiculo), j.color || "#64748b")}</span>`;
  return `<span class="ci-o-pet">${corredorSVG(POR_ID[j.corredor] ? j.corredor : "codi", 46, { animo: j.emote || "feliz" })}</span>`;
}
function ponerOtro(j) {
  let o = otros.get(j.id);
  const firma = `${j.en_auto}|${j.vehiculo}|${j.color}|${j.emote}|${j.corredor}|${j.busqueda}|${j.camino}`;
  if (!o) {
    const el = document.createElement("div");
    el.className = "ci-otro"; el.dataset.otro = j.id;
    $("ciOtros").appendChild(el);
    o = { el, x: j.x, y: j.y, tx: j.x, ty: j.y, firma: "", msg: 0, dir: j.dir };
    otros.set(j.id, o);
  }
  o.tx = j.x; o.ty = j.y; o.j = j;
  o.el.classList.toggle("nada", !j.en_auto && enAgua(j.x, j.y));
  if (o.firma !== firma) {
    o.firma = firma;
    o.el.classList.toggle("buscado", !!j.busqueda); o.el.classList.toggle("es-poli", j.camino === "policia");
    o.el.innerHTML = `<div class="ci-o-cuerpo">${cuerpoOtro(j)}</div><b class="ci-o-nombre">${j.camino === "policia" ? '<i class="ci-placa" title="Policía">POLICÍA</i> ' : ""}${esc(j.nombre)}${j.estrellas ? ` <em>${"★".repeat(j.estrellas)}</em>` : ""}${j.busqueda ? ` <u>${"★".repeat(j.busqueda)}</u>` : ""}</b><div class="ci-burbuja" hidden></div>`;
    if (j.emote) o.el.classList.add("emote"); else o.el.classList.remove("emote");
  }
  if (j.mensaje && j.mensaje.id !== o.msg) {
    o.msg = j.mensaje.id;
    const bu = o.el.querySelector(".ci-burbuja");
    bu.textContent = j.mensaje.texto; bu.hidden = false; bu.classList.remove("ve"); void bu.offsetWidth; bu.classList.add("ve");
    clearTimeout(o.tb); o.tb = setTimeout(() => { bu.hidden = true; }, 6000);
    if (Math.hypot(j.x - jugador.x, j.y - jugador.y) < 700) sonar("boop");
  }
}
function moverOtros(dt) {
  for (const o of otros.values()) {
    const k = Math.min(1, dt * 6), dx = o.tx - o.x, dy = o.ty - o.y;
    if (Math.hypot(dx, dy) > 900) { o.x = o.tx; o.y = o.ty; } else { o.x += dx * k; o.y += dy * k; }
    const anda = Math.hypot(dx, dy) > 3;
    o.el.classList.toggle("camina", anda && !o.j?.en_auto);
    o.el.style.transform = `translate(${o.x}px,${o.y}px)`;
    const pet = o.el.querySelector(".ci-o-pet svg");
    if (!o.burbuja) o.burbuja = o.el.querySelector(".ci-burbuja");
    if (pet && Math.abs(dx) > 2) pet.style.transform = `scaleX(${dx > 0 ? 1 : -1})`;
  }
  const mb = $("ciMiBurbuja");
  if (mb && !mb.hidden) mb.style.transform = `translate(${jugador.x}px,${jugador.y - (enAuto ? 40 : 62)}px)`;
}
function miBurbuja(texto) {
  const mb = $("ciMiBurbuja");
  mb.textContent = texto; mb.hidden = false; mb.classList.remove("ve"); void mb.offsetWidth; mb.classList.add("ve");
  clearTimeout(miBurbuja.t); miBurbuja.t = setTimeout(() => { mb.hidden = true; }, 6000);
}
async function decir(cuerpo) {
  try { const r = await pedir("/api/ciudad/decir", cuerpo); miBurbuja(r.texto); ultimoChat = Math.max(ultimoChat, r.id); lineaChat({ nombre: datos.yo || "Tú", texto: r.texto }); sonar("boop"); } catch (er) { aviso(er.message, true); }
}
async function hacerEmote(e) {
  try {
    await pedir("/api/ciudad/emote", { emote: e });
    animoYo(e, 4000);
    sonar("toque");
  } catch (er) { aviso(er.message, true); }
}
// Tu muñeco cambia de cara según lo que pasa: nervioso si te busca la policía, celebra cuando ganas, triste si te
// arrestan… y vuelve a su ánimo de base solo.
const animoBase = () => (datos?.busqueda ? (datos.busqueda >= 3 ? "alarma" : "preocupado") : quieto > 25 ? "dormido" : "feliz");
let yoAnimo = "";
function pintarYo(animo) {
  const svg = $("ciYo")?.querySelector("svg"); if (!svg || yoAnimo === animo) return;
  yoAnimo = animo;
  const id = datos.corredor && POR_ID[datos.corredor] ? datos.corredor : "codi";
  svg.outerHTML = corredorSVG(id, 52, { animo, accesorio: true, mio: true });
  $("ciYo").dataset.animo = animo;
}
function animoYo(animo, ms = 2500) {
  miEmoteHasta = performance.now() + ms;
  pintarYo(animo);
  clearTimeout(animoYo.t); animoYo.t = setTimeout(() => { if (performance.now() >= miEmoteHasta - 50) pintarYo(animoBase()); }, ms);
}
function revisarAnimoYo() { if (performance.now() >= miEmoteHasta) pintarYo(animoBase()); }
// chat como el de Roblox: ventana con los mensajes, barra para escribir (tecla / o T), burbuja sobre la mascota
// y comandos: /e baila, /e saludo… (las emociones también están en el botón ☺)
let ultimoChat = 0, chatTimer = 0;
const COLOR_NOMBRE = ["#f87171", "#60a5fa", "#4ade80", "#facc15", "#c084fc", "#fb923c", "#2dd4bf", "#f472b6"];
function lineaChat(m, sis = false) {
  const log = $("ciChatLog");
  const p = document.createElement("p");
  if (sis) { p.className = "sis"; p.textContent = m; }
  else p.innerHTML = `<b style="color:${COLOR_NOMBRE[hashTxt(m.nombre) % COLOR_NOMBRE.length]}">${esc(m.nombre)}:</b> ${esc(m.texto)}`;
  log.appendChild(p);
  while (log.children.length > 60) log.firstChild.remove();
  log.scrollTop = log.scrollHeight;
  despertarChat();
  const ch = $("ciChat");
  if (ch.classList.contains("cerrado") && !sis) $("ciChatNuevo").hidden = false;
}
function despertarChat() {
  const ch = $("ciChat"); ch.classList.add("vivo");
  clearTimeout(chatTimer); chatTimer = setTimeout(() => { if (document.activeElement !== $("ciChatTexto")) ch.classList.remove("vivo"); }, 9000);
}
function conectarChat() {
  const inp = $("ciChatTexto");
  inp.addEventListener("focus", () => { teclas.clear(); despertarChat(); });
  inp.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") { inp.blur(); $("ciVista").focus(); } });
  $("ciChatForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const t = inp.value.trim(); if (!t) { inp.blur(); $("ciVista").focus(); return; }
    inp.value = "";
    const cmd = t.match(/^\/(?:e|emote)\s+(\S+)/i);
    if (cmd) { const nom = Object.entries(NOMBRE_EMOTE).find(([k, v]) => k === cmd[1].toLowerCase() || v.toLowerCase().replace(/[¡!]/g, "") === cmd[1].toLowerCase()); if (nom) hacerEmote(nom[0]); else lineaChat(`Emociones: ${Object.keys(NOMBRE_EMOTE).map((k) => `/e ${k}`).join(", ")}`, true); return; }
    try { const r = await pedir("/api/ciudad/decir", { texto: t }); miBurbuja(r.texto); ultimoChat = Math.max(ultimoChat, r.id); lineaChat({ nombre: datos.yo || "Tú", texto: r.texto }); sonar("boop"); }
    catch (er) { lineaChat(er.message, true); }
  });
  $("ciEmoBtn").onclick = () => {
    const em = $("ciEmotes"); em.hidden = !em.hidden;
    if (!em.hidden) em.innerHTML = Object.entries(NOMBRE_EMOTE).map(([e, n]) => `<button type="button" data-emote="${e}">${corredorSVG(datos.corredor && POR_ID[datos.corredor] ? datos.corredor : "codi", 30, { animo: e })}<span>${n}</span></button>`).join("");
  };
  $("ciEmotes").onclick = (e) => { const b2 = e.target.closest("[data-emote]"); if (b2) { hacerEmote(b2.dataset.emote); $("ciEmotes").hidden = true; } };
  if (matchMedia("(max-width:640px)").matches) $("ciChat").classList.add("cerrado");
}
function abrirChat() {
  const ch = $("ciChat");
  ch.classList.remove("cerrado"); $("ciChatNuevo").hidden = true;
  $("ciChatTexto").focus();
}
function alternarChat() {
  const ch = $("ciChat");
  ch.classList.toggle("cerrado"); $("ciChatNuevo").hidden = true;
  if (!ch.classList.contains("cerrado")) despertarChat();
}
async function fichaJugador(id) {
  const o = otros.get(id); if (!o || abierto) return;
  const j = o.j;
  abierto = true; teclas.clear(); sonar("abrir");
  const capa = $("ciCapa"); capa.hidden = false;
  capa.innerHTML = `<div class="ci-dialogo ci-ficha" role="dialog" aria-modal="true" aria-label="Ficha de ${esc(j.nombre)}">
    <header><span class="ci-cli">${corredorSVG(POR_ID[j.corredor] ? j.corredor : "codi", 72, { animo: "saludo" })}</span><div><small>Jugador en línea · nivel ${j.nivel}</small><b>${esc(j.nombre)}</b>
      <p class="ci-historia">Reputación ${"★".repeat(j.estrellas)}${"☆".repeat(5 - j.estrellas)}${j.busqueda ? ` · <span class="ci-se-busca">Lo busca la policía</span>` : ""}${j.barrio ? ` · ${esc(infoIsla(j.barrio).nombre || j.barrio)}` : ""}</p></div>
      <button type="button" class="ci-x" data-cerrar aria-label="Cerrar">✕</button></header>
    <div class="ci-ficha-bts">${j.busqueda && puedoArrestar() ? '<button type="button" class="bj ci-bt-arresto" data-arrestar>Arrestar</button>' : ""}<button type="button" class="bj" data-hola>Saludar</button><button type="button" class="bb" data-regalar>🎁 Regalar plata</button><button type="button" class="bb" data-amigo>Agregar a amigos</button><button type="button" class="bb" data-seguir>Ir hacia allá</button></div>
    <details class="ci-reportar"><summary>Reportar a ${esc(j.nombre)}</summary>
      <form id="ciRepForm"><select id="ciRepCat" aria-label="Motivo"><option value="acoso">Me molesta o insulta</option><option value="inapropiado">Dice cosas inapropiadas</option><option value="datos">Pide datos personales</option><option value="spam">Spam</option><option value="otro">Otro</option></select>
      <input id="ciRepTxt" maxlength="300" placeholder="Cuéntanos qué pasó"><button type="submit" class="bb">Enviar reporte</button></form></details></div>`;
  capa.onclick = async (e) => {
    if (e.target === capa || e.target.closest("[data-cerrar]")) { cerrar(); return; }
    try {
      if (e.target.closest("[data-arrestar]")) { cerrar(); arrestarJugador(j.id); }
      else if (e.target.closest("[data-hola]")) { cerrar(); hacerEmote("saludo"); decir({ texto: `¡Hola, ${j.nombre}!` }); }
      else if (e.target.closest("[data-amigo]")) { await pedir("/api/amigos/agregar/", { usuario: j.nombre }); aviso(`Le enviaste una solicitud de amistad a ${j.nombre}.`); sonar("moneda"); }
      else if (e.target.closest("[data-seguir]")) { destino = { x: o.x, y: o.y, nombre: j.nombre }; cerrar(); }
      else if (e.target.closest("[data-regalar]")) {
        const bts = capa.querySelector(".ci-ficha-bts");
        if (!capa.querySelector("#ciRegalo")) bts.insertAdjacentHTML("afterend", `<form id="ciRegalo" class="ci-regalo"><label>¿Cuánto le regalas? <input type="number" min="1" max="500" value="50" id="ciRegMonto"></label><button type="submit" class="bj">Regalar</button><small>Máximo $ 500 por regalo y 3 regalos al día. Tienen que estar cerca.</small></form>`);
        $("ciRegalo").onsubmit = async (ev) => {
          ev.preventDefault();
          try { const r = await pedir("/api/ciudad/regalar", { id: j.id, monto: +$("ciRegMonto").value }); datos.dinero = r.dinero; pintarHud(); sonar("moneda"); aviso(`${r.mensaje} Te quedan ${r.quedan} regalos hoy.`); hacerEmote("ama"); cerrar(); }
          catch (er) { aviso(er.message, true); }
        };
      }
    } catch (er) { aviso(er.message, true); }
  };
  $("ciRepForm").onsubmit = async (e) => {
    e.preventDefault();
    try {
      await pedir("/api/reportes/usuario", { usuario_id: j.id, categoria: $("ciRepCat").value, motivo: $("ciRepTxt").value || $("ciRepCat").selectedOptions[0].textContent, donde: "ciudad" });
      aviso("Gracias. El equipo de CódigoCamp va a revisar el reporte."); cerrar();
    } catch (er) { aviso(er.message, true); }
  };
}
programarLatido(1500);


// ------------------------------------------------------------------------------- clima de la ciudad ----
const NOMBRE_CLIMA = { soleado: "Soleado", despejado: "Despejado", nublado: "Nublado", lluvia: "Lluvia", niebla: "Niebla", tormenta: "Tormenta" };
const NUBES = '<i class="ci-nube n1"></i><i class="ci-nube n2"></i><i class="ci-nube n3"></i><i class="ci-nube n4"></i><i class="ci-nube n5"></i>';
const LLUVIA = '<i class="ci-lluvia"></i><i class="ci-lluvia l2"></i>';
const CAPAS_CLIMA = {
  soleado: '<i class="ci-sol"></i>',
  despejado: '<i class="ci-luna"></i>',
  nublado: NUBES,
  lluvia: NUBES + LLUVIA,
  tormenta: NUBES + LLUVIA + '<i class="ci-rayo"></i>',
  niebla: '<i class="ci-bruma b1"></i><i class="ci-bruma b2"></i>',
};
let climaPuesto = "";
function ponerClima() {
  const c = climaAhora(), el = $("ciClima");
  if (!el || c === climaPuesto) return;
  const primera = !climaPuesto;
  climaPuesto = c;
  const cambiar = () => { el.className = `ci-clima cl-${c}`; el.innerHTML = CAPAS_CLIMA[c] || ""; el.classList.remove("cambia"); };
  if (primera) cambiar();
  else { el.classList.add("cambia"); setTimeout(cambiar, 800); }   // se desvanece y aparece el nuevo
}


// ------------------------------------------------------------------------- por dentro de los lugares ----
// Al entrar a un lugar se ve el interior (dibujado) con tu mascota adentro, y al lado lo que puedes hacer ahí.
function escenario(tipo) {
  const piso = (c1, c2) => `<defs><pattern id="pz${tipo}" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="${c1}"/><rect width="20" height="20" fill="${c2}"/><rect x="20" y="20" width="20" height="20" fill="${c2}"/></pattern></defs><rect y="120" width="320" height="100" fill="url(#pz${tipo})"/>`;
  const pared = (c) => `<rect width="320" height="120" fill="${c}"/><rect y="112" width="320" height="8" fill="rgba(0,0,0,.18)"/>`;
  const estante = (x, cols) => `<g transform="translate(${x} 30)"><rect width="70" height="84" rx="3" fill="#78350f"/>${[0, 1, 2].map((f) => `<rect x="4" y="${6 + f * 27}" width="62" height="22" fill="#fef3c7"/>${[0, 1, 2, 3].map((k) => `<rect x="${8 + k * 15}" y="${10 + f * 27}" width="11" height="16" rx="2" fill="${cols[(f + k) % cols.length]}"/>`).join("")}`).join("")}</g>`;
  const S = {
    casa: `${pared("#fde68a")}${piso("#d6a873", "#c8955f")}<rect x="18" y="128" width="110" height="50" rx="8" fill="#60a5fa"/><rect x="18" y="122" width="34" height="30" rx="6" fill="#f8fafc"/><rect x="190" y="40" width="80" height="50" rx="4" fill="#0f172a"/><rect x="196" y="46" width="68" height="38" fill="#38bdf8"/><path d="M200 80l14-14 10 10 12-16 22 20z" fill="#22c55e"/><rect x="180" y="140" width="110" height="34" rx="10" fill="#f97316"/><rect x="60" y="36" width="44" height="34" rx="3" fill="#fff" stroke="#78350f" stroke-width="4"/><circle cx="82" cy="53" r="9" fill="#facc15"/>`,
    venta: `${pared("#e2e8f0")}${piso("#cbd5e1", "#b9c3d1")}<rect x="40" y="30" width="90" height="70" fill="#fff" stroke="#94a3b8" stroke-width="3"/><text x="85" y="72" font-size="16" font-weight="900" text-anchor="middle" fill="#dc2626">SE VENDE</text><rect x="200" y="40" width="70" height="80" fill="#a16207"/><circle cx="258" cy="82" r="4" fill="#facc15"/>`,
    auto: `${pared("#1e293b")}${piso("#e5e7eb", "#d1d5db")}<rect x="0" y="10" width="320" height="16" fill="#facc15"/><text x="160" y="23" font-size="12" font-weight="900" text-anchor="middle" fill="#0f172a">CONCESIONARIO</text><g transform="translate(30 140)">${vehiculoSVG("deportivo", "#ef4444", { tam: 1.4 })}</g><g transform="translate(180 150)">${vehiculoSVG("jeep", "#22c55e", { tam: 1.3 })}</g><ellipse cx="80" cy="175" rx="60" ry="8" fill="rgba(0,0,0,.15)"/>`,
    taller: `${pared("#334155")}${piso("#475569", "#3f4a5c")}<rect x="20" y="40" width="120" height="60" fill="#64748b"/>${[0, 1, 2, 3, 4].map((k) => `<rect x="${30 + k * 22}" y="50" width="6" height="40" rx="3" fill="#cbd5e1"/>`).join("")}<g transform="translate(170 140)">${vehiculoSVG("compacto", "#a855f7", { tam: 1.4 })}</g><circle cx="270" cy="60" r="22" fill="#f97316"/><circle cx="270" cy="60" r="9" fill="#334155"/>`,
    kiosco: `${pared("#fef3c7")}${piso("#fcd34d", "#fbbf24")}${estante(20, ["#ef4444", "#22c55e", "#3b82f6", "#f97316"])}<rect x="150" y="120" width="140" height="50" rx="6" fill="#92400e"/><rect x="150" y="112" width="140" height="12" rx="4" fill="#b45309"/><rect x="250" y="88" width="30" height="24" rx="3" fill="#0f172a"/>`,
    super: `${pared("#ecfccb")}${piso("#f1f5f9", "#e2e8f0")}${estante(10, ["#ef4444", "#facc15", "#22c55e"])}${estante(90, ["#3b82f6", "#a855f7", "#f97316"])}${estante(170, ["#ec4899", "#14b8a6", "#eab308"])}<rect x="250" y="40" width="60" height="18" rx="4" fill="#16a34a"/><text x="280" y="53" font-size="9" font-weight="900" text-anchor="middle" fill="#fff">OFERTAS</text><g transform="translate(250 150)"><rect width="44" height="26" rx="3" fill="none" stroke="#64748b" stroke-width="3"/><circle cx="8" cy="32" r="4" fill="#334155"/><circle cx="36" cy="32" r="4" fill="#334155"/></g>`,
    policia: `${pared("#1e3a8a")}${piso("#cbd5e1", "#b9c3d1")}<rect x="20" y="30" width="110" height="80" fill="#0f172a"/>${[0, 1, 2, 3, 4, 5].map((k) => `<rect x="${26 + k * 18}" y="30" width="5" height="80" fill="#94a3b8"/>`).join("")}<rect x="170" y="125" width="120" height="40" rx="5" fill="#78350f"/><circle cx="250" cy="60" r="20" fill="#fde68a"/><path d="M250 46l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="#1e3a8a"/>`,
    banco: `${pared("#f5f5f4")}${piso("#a8a29e", "#9c958f")}${[0, 1, 2, 3].map((k) => `<rect x="${20 + k * 34}" y="20" width="14" height="96" fill="#e7e5e4" stroke="#a8a29e"/>`).join("")}<circle cx="250" cy="70" r="44" fill="#78716c" stroke="#44403c" stroke-width="6"/><circle cx="250" cy="70" r="14" fill="#44403c"/><path d="M250 40v60M220 70h60" stroke="#a8a29e" stroke-width="4"/>`,
    cajero: `${pared("#0f172a")}${piso("#334155", "#2b3546")}<rect x="120" y="30" width="80" height="140" rx="8" fill="#16a34a"/><rect x="132" y="44" width="56" height="40" rx="3" fill="#bbf7d0"/><rect x="138" y="96" width="44" height="30" rx="3" fill="#0f172a"/><rect x="140" y="140" width="40" height="6" rx="3" fill="#052e16"/>`,
    compraventa: `${pared("#292524")}${piso("#57534e", "#4a4541")}${estante(14, ["#facc15", "#94a3b8", "#ef4444"])}${estante(236, ["#a855f7", "#22c55e", "#f97316"])}<rect x="110" y="120" width="100" height="40" rx="4" fill="#78350f"/><text x="160" y="60" font-size="20" font-weight="900" text-anchor="middle" fill="#facc15">EL MONO</text><text x="160" y="82" font-size="8" text-anchor="middle" fill="#d6d3d1">compramos de todo · sin preguntas</text>`,
    oficina: `${pared("#e0f2fe")}${piso("#94a3b8", "#8792a5")}<rect x="20" y="24" width="130" height="80" rx="4" fill="#fff" stroke="#0284c7" stroke-width="3"/>${[0, 1, 2, 3].map((k) => `<rect x="30" y="${34 + k * 16}" width="${110 - k * 15}" height="8" rx="2" fill="#bae6fd"/>`).join("")}<rect x="190" y="125" width="100" height="40" rx="5" fill="#475569"/><rect x="215" y="100" width="50" height="28" rx="3" fill="#0f172a"/><rect x="219" y="104" width="42" height="20" fill="#38bdf8"/>`,
  };
  return `<svg viewBox="0 0 320 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${S[tipo] || S.oficina}</svg>`;
}
function interior(tipo, panel) {
  const yo = datos.corredor && POR_ID[datos.corredor] ? datos.corredor : "codi";
  return `<div class="ci-interior i-${tipo}"><div class="ci-escenario">${escenario(tipo)}<span class="ci-yo-dentro">${corredorSVG(yo, 70, { animo: "feliz", accesorio: true, mio: true })}</span></div>${panel}</div>`;
}
function vistaCasa(cual) {
  if (cual === "garaje") {
    const mios = datos.garaje.filter((v) => datos.tiendas.vehiculos[v]);
    return mios.length ? `<div class="ci-vitrina">${mios.map((v) => `<div class="ci-prod${datos.vehiculo === v && !datos.robado ? " uso" : ""}"><div class="ci-prod-img">${vehiculoSVG(formaDe(v), datos.color, { tam: 1.1 })}</div><b>${esc(datos.tiendas.vehiculos[v].nombre)}</b>
      ${datos.vehiculo === v && !datos.robado ? '<button type="button" class="bb" disabled>En uso</button>' : `<button type="button" class="bb" data-usar="${v}">Usar</button>`}</div>`).join("")}</div>` : '<p class="ci-nota">Tu garaje está vacío. El concesionario vende vehículos.</p>';
  }
  if (cual === "compu") {
    return `<div class="ci-compu"><p><b>Trabajos hechos hoy:</b> ${datos.hechas.length} de ${datos.misiones.length}</p><p><b>Dinero:</b> $ ${datos.dinero.toLocaleString("es-CO")} · <b>Reputación:</b> ${"★".repeat(datos.estrellas)}${"☆".repeat(5 - datos.estrellas)}</p>
      <p><b>Confianza:</b> ${datos.confianza}% (${esc(datos.nivel_confianza)}) · <b>Arrestos:</b> ${datos.arrestos}</p><p><b>Islas:</b> ${new Set(datos.islas_abiertas.map((b2) => GRUPO_DE[b2])).size} de ${datos.grupos.length} · <b>Paquetes:</b> ${datos.paquetes.length} de ${datos.total_paquetes}</p>
      <p><b>Historia:</b> ${datos.historia?.terminada ? "terminada" : esc(capituloActual()?.titulo || "")} · <b>Clima ahora:</b> ${NOMBRE_CLIMA[climaAhora()]}</p></div>`;
  }
  const rec = Object.entries(datos.carreras_mejor || {});
  return `<div class="ci-trofeos">${datos.titulo ? `<span class="ci-trofeo oro">🏆 ${esc(datos.titulo)}</span>` : ""}${rec.map(([b2, s]) => `<span class="ci-trofeo">${esc(infoIsla(b2).curso || b2)} · ${Number(s).toFixed(1)} s</span>`).join("") || '<p class="ci-nota">Aún no tienes trofeos. Gana carreras y termina la historia.</p>'}</div>`;
}
let tesoroHasta = 0;

// ------------------------------------------------------------------- arcade: los minijuegos en la ciudad ----
function abrirArcade(s) {
  abierto = true; teclas.clear(); sonar("abrir");
  const capa = $("ciCapa"); capa.hidden = false;
  capa.innerHTML = `<div class="ci-arcade" role="dialog" aria-modal="true" aria-label="Arcade">
    <header><span>${ICO.arcade}</span><b>Arcade · ${esc(infoIsla(s.isla).nombre)}</b><small>Los minijuegos de CódigoCamp, con sus premios de siempre</small><button type="button" class="ci-x" data-cerrar aria-label="Salir del arcade">✕</button></header>
    <iframe src="/pages/minijuegos.html?incrustado=1" title="Minijuegos" loading="eager"></iframe></div>`;
  capa.onclick = (e) => { if (e.target === capa || e.target.closest("[data-cerrar]")) { cerrar(); api("/api/progreso/").then(actualizarStats).catch(() => {}); } };
}

// ------------------------------------------------------------------------- carreras callejeras ----
// En cada plaza hay una bandera: pasas por 6 cruces del barrio en orden y vuelves a la meta. Oro, plata o bronce.
let carrera = null;
function rutaCarrera(barrio) {
  const [ox, oy] = ORIGEN[barrio];
  const cruces = [];
  for (const r of [3, 8, 12]) for (const c of [5, 12, 19]) if (!(r === 8 && c === 12)) cruces.push([r, c]);
  const dia = new Date().toISOString().slice(0, 10);
  cruces.sort((a, b2) => hash(a[0] * 31 + a[1], hashTxt(barrio + dia)) - hash(b2[0] * 31 + b2[1], hashTxt(barrio + dia)));
  return cruces.slice(0, 6).map(([r, c]) => centro(oy + r, ox + c));
}
function ofrecerCarrera(s) {
  abierto = true; teclas.clear(); sonar("abrir");
  const capa = $("ciCapa"); capa.hidden = false;
  const mejor = datos.carreras_mejor?.[s.isla];
  capa.innerHTML = `<div class="ci-dialogo ci-tienda-d" role="dialog" aria-modal="true" aria-label="Carrera callejera">
    <header><span class="ci-tienda-ico">${ICO.bandera}</span><div><small>${esc(infoIsla(s.isla).nombre)}</small><b>Carrera callejera</b><p class="ci-saldo">${mejor ? `Tu récord aquí: <b>${mejor.toFixed(1)} s</b>` : "Aún no corres aquí"}</p></div><button type="button" class="ci-x" data-cerrar aria-label="Cerrar">✕</button></header>
    <p class="ci-nota">Pasa por los 6 puntos en orden y vuelve a la bandera. Mejor en vehículo.</p>
    <div class="ci-medallas"><span class="m-oro">Oro · menos de 40 s · $ 220 + 2 💎</span><span class="m-plata">Plata · menos de 55 s · $ 140 + 1 💎</span><span class="m-bronce">Bronce · menos de 75 s · $ 80</span></div>
    <p class="ci-nota">Carreras con premio hoy: ${Math.max(0, datos.carreras_dia - datos.carreras_hoy)} de ${datos.carreras_dia}.</p>
    ${datos.interruptores?.carreras === false ? '<p class="ci-alerta">Las carreras están cerradas por ahora.</p>' : '<button type="button" class="bj" data-correr style="width:100%">¡Correr!</button>'}</div>`;
  capa.onclick = (e) => {
    if (e.target === capa || e.target.closest("[data-cerrar]")) { cerrar(); return; }
    if (e.target.closest("[data-correr]")) { cerrar(); empezarCarrera(s); }
  };
}
function empezarCarrera(s) {
  const puntos = [...rutaCarrera(s.isla), { x: s.x, y: s.y }];
  carrera = { barrio: s.isla, puntos, i: 0, desde: 0 };
  pintarCarrera();
  const hud = $("ciCarreraHud"); hud.hidden = false;
  let n = 3;
  const cuenta = () => {
    hud.innerHTML = `<b class="ci-cuenta">${n || "¡YA!"}</b>`; sonar(n ? "clic" : "premio");
    if (n-- > 0) setTimeout(cuenta, 700); else carrera.desde = performance.now();
  };
  cuenta();
}
function pintarCarrera() {
  document.querySelectorAll(".ci-punto").forEach((e) => e.remove());
  if (!carrera) return;
  const html = carrera.puntos.map((p, k) => `<div class="ci-punto${k === carrera.i ? " ya" : k < carrera.i ? " paso" : ""}${k === carrera.puntos.length - 1 ? " meta" : ""}" style="left:${p.x}px;top:${p.y}px"><span>${k === carrera.puntos.length - 1 ? "META" : k + 1}</span></div>`).join("");
  $("ciCosas").insertAdjacentHTML("beforeend", html);
}
function revisarCarrera() {
  if (!carrera) return;
  const hud = $("ciCarreraHud");
  if (!carrera.desde) return;
  const seg = (performance.now() - carrera.desde) / 1000;
  hud.innerHTML = `<b>${seg.toFixed(1)} s</b><span>Punto ${Math.min(carrera.i + 1, carrera.puntos.length)} de ${carrera.puntos.length}</span><button type="button" data-salir-carrera>Salir</button>`;
  const p = carrera.puntos[carrera.i];
  if (Math.hypot(p.x - jugador.x, p.y - jugador.y) < 52) {
    carrera.i++; sonar("toque"); vibrar(20);
    if (carrera.i >= carrera.puntos.length) return terminarCarrera(seg);
    pintarCarrera();
  }
  if (seg > 180) { aviso("Se acabó el tiempo de la carrera.", true); salirCarrera(); }
}
function salirCarrera() { carrera = null; pintarCarrera(); $("ciCarreraHud").hidden = true; }
async function terminarCarrera(seg) {
  const barrio = carrera.barrio;
  salirCarrera();
  try {
    const r = await pedir("/api/ciudad/carrera", { barrio, segundos: +seg.toFixed(2) });
    Object.assign(datos, r); pintarHud();
    const cine = $("ciCine"); cine.hidden = false;
    cine.innerHTML = `<div><small>Carrera terminada · ${seg.toFixed(1)} s${r.record ? " · ¡récord!" : ""}</small><b style="--c:${{ oro: "#facc15", plata: "#e2e8f0", bronce: "#f97316" }[r.medalla] || "#94a3b8"}">${r.medalla ? `Medalla de ${r.medalla}` : "Sin medalla"}</b><span>${r.ganado ? `+$ ${r.ganado}${r.diamantes ? ` · +${r.diamantes} 💎` : ""}` : r.medalla ? "Ya usaste las carreras con premio de hoy" : "Baja de 75 s para ganar algo"}</span></div>`;
    sonar(r.medalla ? "premio" : "incorrecto");
    setTimeout(() => { cine.hidden = true; cine.innerHTML = ""; }, 3200);
  } catch (er) { aviso(er.message, true); }
}

// ------------------------------------------------------------------- modo historia: «El Gran Bug» ----
let histT = null;   // reloj de los pasos «conducir»
function capituloActual() {
  const h = datos.historia;
  if (!h || h.terminada || !datos.capitulos) return null;
  return datos.capitulos[h.cap] || null;
}
function puntoActual() {
  if (datos.historia?.terminada) return puntoCamino();
  const cap = capituloActual();
  if (!cap || datos.interruptores?.historia === false) return null;
  const paso = cap.pasos[datos.historia.paso];
  if (!paso) return null;
  const grupoAbierto = datos.islas_abiertas.some((b2) => GRUPO_DE[b2] === cap.isla) || !ORDEN.some((b2) => GRUPO_DE[b2] === cap.isla);
  if (!grupoAbierto) return { cap, paso, bloqueado: true };
  const barrio = ORDEN.includes(paso.barrio) ? paso.barrio : ORDEN.find((b2) => GRUPO_DE[b2] === cap.isla && abierta(b2)) || ORDEN[0];
  const ultimo = [...cap.pasos.slice(0, datos.historia.paso + 1)].reverse().find((x) => x.barrio);
  const usar = paso.barrio ? paso : ultimo || paso;
  const b3 = ORDEN.includes(usar.barrio) ? usar.barrio : barrio;
  const [f, c] = abs(b3, ...(usar.punto || [11, 13]));
  return { cap, paso, ...cercaDe(c * T + T / 2, f * T + T / 2) };
}
function textoObjetivo(hp) {
  if (!hp) return "";
  if (hp.bloqueado) return `Abre la ${grupo(hp.cap.isla).nombre} para seguir la historia`;
  const p = hp.paso;
  if (hp.cap.camino) {
    if (p.tipo === "consola") return `Terminal: ${p.objetivo}`;
    if (p.tipo === "escapar") return datos.busqueda ? `¡Piérdele el rastro a la policía! (${"★".repeat(datos.busqueda)})` : "Nadie te sigue. Listo.";
    if (p.tipo === "persecucion") return sospechoso ? "¡Alcanza al sospechoso!" : "Ve a donde vieron al sospechoso";
    if (p.tipo === "golpe" || p.tipo === "reparar" || p.tipo === "pc") return `${p.texto} en ${p.quien}`;
    if (p.tipo === "hablar" || p.tipo === "decidir") return p.ir ? `${p.ir}: ${p.quien}` : `Habla con ${p.quien}`;
  }
  return p.tipo === "ir" || p.tipo === "conducir" ? p.texto : p.tipo === "decidir" ? (p.quien === "Tú" ? "Toma una decisión" : `Decide: ${p.quien}`) : p.tipo === "hablar" ? `Habla con ${p.quien}` : `Ayuda a ${p.quien}`;
}
// Los personajes que dan trabajo en tu camino: cada uno tiene su sitio fijo en la ciudad y su letra en el mapa.
// El que tiene tu trabajo de ahora sale con «!». Si el paso es hablar con él, ya lo marca el aviso de la historia.
function pintarPersonajes(hp) {
  const c = datos.camino;
  if (!c?.tipo || c.terminado || !c.personajes?.length) return;
  c.personajes.forEach((p) => {
    if (!ORDEN.includes(p.barrio) || !abierta(p.barrio)) return;
    if (p.activo && hp && hp.paso.cliente === p.cliente && (hp.paso.tipo === "hablar" || hp.paso.tipo === "decidir")) return;
    const [f, col] = abs(p.barrio, ...p.punto);
    $("ciCosas").insertAdjacentHTML("beforeend", `<div class="ci-giver${p.activo ? " activo" : ""}" data-camino="${esc(c.tipo)}" style="left:${col * T + T / 2}px;top:${f * T + T / 2}px" title="${esc(p.nombre)}"><b>${esc(p.letra)}</b><span>${esc(p.nombre)}</span>${p.activo ? "<i>!</i>" : ""}</div>`);
  });
}
function pintarHistoria() {
  const chip = $("ciHistChip");
  if (!chip) return;
  document.querySelectorAll(".ci-hist").forEach((e) => e.remove());
  document.querySelectorAll(".ci-giver").forEach((e) => e.remove());
  if (datos.interruptores?.historia === false) { chip.hidden = true; return; }
  chip.hidden = false;
  if (datos.historia?.terminada) {
    const c = datos.camino || {};
    if (!c.tipo) { chip.innerHTML = `${ICO.libro}<span><small>Prólogo terminado</small>Elige tu camino: policía, delincuente o ciudadano</span>`; return; }
    if (c.terminado) { chip.innerHTML = `${ICO.libro}<span><small>${esc(c.nombre)} · 100 niveles</small>Camino terminado · ${esc(datos.titulo || c.rango)}</span>`; return; }
  }
  const hp = puntoActual();
  pintarPersonajes(hp);
  chip.innerHTML = `${ICO.libro}<span><small>${esc(hp?.cap.camino ? `${datos.camino.nombre} · ${datos.camino.rango} · ${hp.cap.titulo}${datos.camino.villano ? ` · Villano: ${esc(datos.camino.villano)}` : ""}` : hp?.cap.titulo || "")}</small>${esc(textoObjetivo(hp))}${histT ? ` · <b id="ciHistReloj"></b>` : ""}</span>`;
  chip.dataset.camino = hp?.cap.camino ? datos.camino.tipo : "";
  if (hp && !hp.bloqueado && !hp.libre && !(hp.paso.tipo === "persecucion" && sospechoso)) $("ciCosas").insertAdjacentHTML("beforeend", `<div class="ci-hist${hp.paso.cliente ? " con-pj" : ""}" style="left:${hp.x}px;top:${hp.y}px">${hp.paso.cliente && POR_ID[hp.paso.cliente]
    ? `<b class="ci-hist-pj a-${animoMarcador(hp.paso)}">${corredorSVG(hp.paso.cliente, 44, { animo: animoMarcador(hp.paso) })}</b>` : "<i></i>"}<span>${esc(hp.paso.quien || "Historia")}</span></div>`);
}
async function avanzarHistoria(extra = {}) {
  const h = datos.historia;
  let r;
  try { r = await pedir("/api/ciudad/historia", { cap: h.cap, paso: h.paso, ...extra }); }
  catch (er) { if (er.estado === 409) { await resincronizar(); cerrar(); return { ok: false }; } throw er; }
  if (r.ok) {
    const antes = datos.historia;
    Object.assign(datos, r);
    histT = null;
    if (r.evento === "capitulo") finCapitulo(datos.capitulos[antes.cap], r.premio);
    if (r.evento === "final") finalHistoria(r.premio);
    const sig = capituloActual()?.pasos[datos.historia.paso];
    if (sig?.tipo === "conducir" && !r.evento) histT = { hasta: performance.now() + sig.segundos * 1000, total: sig.segundos };
    pintarHistoria(); pintarHud();
    const hp = puntoActual();
    if (hp && !hp.bloqueado) destino = { x: hp.x, y: hp.y, nombre: textoObjetivo(hp) };
  }
  return r;
}
let avanzando = false;
function revisarHistoria(hp) {
  if (!hp || hp.bloqueado || abierto || avanzando) return;
  const t = hp.paso.tipo, d = Math.hypot(hp.x - jugador.x, hp.y - jugador.y);
  if (t === "conducir" && histT) {
    const queda = (histT.hasta - performance.now()) / 1000;
    const rel = $("ciHistReloj"); if (rel) rel.textContent = queda > 0 ? `${Math.ceil(queda)} s` : "¡tiempo!";
    if (queda <= 0) { histT = null; aviso("Se acabó el tiempo… ¡pero igual puedes llegar!", true); pintarHistoria(); return; }
  }
  if ((t === "ir" || t === "conducir") && d < 70) {   // si llegas tarde igual sigue la historia (nadie se queda trancado)
    avanzando = true; sonar("premio");
    (hp.cap.camino ? avanzarCamino() : avanzarHistoria()).catch((er) => aviso(er.message, true)).finally(() => { avanzando = false; });
  }
  if (t === "escapar" && !datos.busqueda && !policias.length && !arrestando) {
    avanzando = true;
    avanzarCamino().then((r) => { if (r.ok) { sonar("premio"); aviso("¡Te perdiste de la policía! Lleva el botín."); } }).catch((er) => aviso(er.message, true)).finally(() => { avanzando = false; });
  }
  if (t === "persecucion" && !sospechoso && d < 170) empezarPersecucion(hp);
}
// ---- emociones en la historia: cada línea trae su cara (se puede forzar escribiendo «[triste] texto» en la línea)
const ANIMOS_HIST = ["feliz", "fuego", "preocupado", "alarma", "dormido", "saludo", "pensando", "triste", "celebra", "guino", "asombro", "ama", "baila", "tapa", "espia"];
function partirLinea(t) {
  const m = String(t || "").match(/^\[([a-z]+)\]\s*(.*)$/s);
  return m && ANIMOS_HIST.includes(m[1]) ? { animo: m[1], texto: m[2] } : { animo: null, texto: String(t || "") };
}
function animoDe(texto, paso, k, total) {
  const t = sinTilde(texto);
  if (paso.cliente === "glitch") return /jaja|nunca|nadie|mio|destru|borra/.test(t) ? "fuego" : /no!|imposible|como\?|error/.test(t) ? "asombro" : "fuego";
  if (/llorando|perdon|lo siento|duele|triste|se fue|ya no te saludan|quebr|nadie vuelve|cerro la semana/.test(t)) return "triste";
  if (/cuidado|alarma|polic|peligro|rapido|corre|huye|apagon|se cayo|no responde|no deja|vaciaron|robaron|desaparecio|virus|glitch|ataca|traicion|traidor|rehenes|loca|como loca/.test(t)) return /!/.test(t) ? "alarma" : "preocupado";
  if (/lo lograste|felicidades|bien hecho|gracias|excelente|eres un duro|buen trabajo|asi se hace|perfecto|limpio|leyenda|heroe|a salvo|caso cerrado|toma tu parte/.test(t)) return "celebra";
  if (/te quiero|adoran|mejor vecina|amor/.test(t)) return "ama";
  if (/sin ruido|nadie (te )?vio|nadie puede saber|en secreto|de civil|nadie lo sabe|guarida|capucha|tarjeta negra|no se entero/.test(t)) return "espia";
  if (/wow|increible|no puede ser|^¡|millones|el golpe del siglo|imposible/.test(t)) return "asombro";
  if (/\?$/.test(t.trim()) || /pregunto|que hago|no se que|piensa/.test(t)) return "pensando";
  if (/jaja|jeje|ja,|por ahora\.$/.test(t)) return "guino";
  if (/dormir|descansa|zzz|cansad/.test(t)) return "dormido";
  if (k === 0 && /bienvenid|hola|asi que tu|soy |me llamo/.test(t)) return "saludo";
  return k === 0 ? "saludo" : k === total - 1 ? "feliz" : "feliz";
}
const REACCION = { fuego: "preocupado", alarma: "asombro", preocupado: "preocupado", triste: "triste", celebra: "celebra", ama: "ama", espia: "guino", asombro: "asombro", pensando: "pensando", guino: "guino", saludo: "saludo", dormido: "dormido" };
function animoMarcador(p) { return p.cliente === "glitch" ? "fuego" : p.tipo === "decidir" ? "pensando" : p.tipo === "reto" ? "preocupado" : "saludo"; }
function escena(paso, { reto = false } = {}) {
  // diálogo tipo novela: quien habla a la izquierda (con la cara de cada línea), tú a la derecha reaccionando,
  // y el texto se escribe solo (toca para verlo completo)
  return new Promise((listo) => {
    abierto = true; teclas.clear(); sonar("toque");
    const capa = $("ciCapa"); capa.hidden = false;
    let k = 0, escribe = 0;
    const lineas = (paso.texto || []).map(partirLinea);
    const titulo = puntoActual()?.cap.titulo || "Historia", malo = paso.cliente === "glitch";
    const yoId = datos.corredor && POR_ID[datos.corredor] ? datos.corredor : "codi", soyYo = paso.quien === "Tú";
    const quien = soyYo ? yoId : POR_ID[paso.cliente] ? paso.cliente : "codi";
    const pintar = () => {
      const fin = k >= lineas.length - 1, ops = fin && paso.tipo === "decidir" && Array.isArray(paso.opciones) ? paso.opciones : null;   // los retos también traen «opciones», pero esas son del código
      const l = lineas[k] || { texto: "" }, animo = ops ? "pensando" : l.animo || animoDe(l.texto, paso, k, lineas.length);
      const mio = ops ? "pensando" : REACCION[animo] || "feliz";
      capa.innerHTML = `<div class="ci-dialogo ci-escena e-${animo}${malo ? " villano" : ""}${ops ? " decide" : ""}" role="dialog" aria-modal="true" aria-label="${esc(paso.quien)}">
        <header><span class="ci-cli a-${animo}">${corredorSVG(quien, 72, { animo, accesorio: soyYo })}</span><div><small>${esc(titulo)}</small><b>${esc(paso.quien)}</b><em class="ci-emocion">${esc(NOMBRE_ANIMO[animo] || "")}</em></div><button type="button" class="ci-x" data-cerrar aria-label="Cerrar">✕</button></header>
        <p class="ci-linea-hist" id="ciLineaHist" aria-live="polite"></p>
        ${soyYo ? "" : `<span class="ci-yo-escena a-${mio}" title="Tú">${corredorSVG(yoId, 54, { animo: mio, accesorio: true })}</span>`}
        <div class="ci-pasos-hist">${lineas.map((_, j) => `<i class="${j <= k ? "on" : ""}"></i>`).join("")}</div>
        ${ops ? `<div class="ci-opciones-hist">${paso.opciones.map((o, j) => `<button type="button" data-op="${j}"><b>${"ABC"[j]}</b>${esc(o.texto)}</button>`).join("")}</div><p class="ci-nota">Esta decisión cambia tu futuro en la ciudad.</p>`
          : `<button type="button" class="bj" data-sig style="width:100%">${fin ? (reto ? "Ver el código" : "Continuar") : "Siguiente"}</button>`}</div>`;
      if (["fuego", "alarma"].includes(animo)) { vibrar(40); }
      // texto que se escribe solo
      const p = $("ciLineaHist"), txt = l.texto, rapido = matchMedia("(prefers-reduced-motion: reduce)").matches;
      clearInterval(escribe);
      if (rapido) { p.textContent = txt; return; }
      let n = 0;
      escribe = setInterval(() => { n += 2; p.textContent = txt.slice(0, n); if (n >= txt.length) { clearInterval(escribe); escribe = 0; } }, 16);
    };
    const completar = () => { if (escribe) { clearInterval(escribe); escribe = 0; $("ciLineaHist").textContent = lineas[k]?.texto || ""; return true; } return false; };
    pintar();
    capa.onclick = (e) => {
      if (e.target.closest("[data-cerrar]")) { clearInterval(escribe); cerrar(); listo(false); return; }
      const op = e.target.closest("[data-op]");
      if (op) { sonar("clic"); clearInterval(escribe); listo(+op.dataset.op); return; }
      if (e.target.closest("[data-sig]") || e.target.closest("#ciLineaHist")) {
        if (completar()) return;
        if (!e.target.closest("[data-sig]")) return;
        if (k < lineas.length - 1) { k++; sonar("clic"); pintar(); } else { clearInterval(escribe); listo(true); }
      }
    };
  });
}
const NOMBRE_ANIMO = { feliz: "", fuego: "furioso", preocupado: "preocupado", alarma: "¡alarmado!", dormido: "con sueño", saludo: "", pensando: "pensando…", triste: "triste", celebra: "¡feliz!",
  guino: "pícaro", asombro: "¡sorprendido!", ama: "encantado", baila: "bailando", tapa: "no quiere ver", espia: "en secreto" };
async function pasoHistoria() {
  const hp = puntoActual(); if (!hp || hp.bloqueado) return;
  if (hp.cap.camino) return pasoCamino(hp);
  const p = hp.paso;
  if (p.tipo === "decidir") {
    const op = await escena(p); if (op === false) return;
    try {
      const r = await avanzarHistoria({ opcion: op });
      if (!r.evento) consecuencia(p, r.decision);
    } catch (er) { aviso(er.message, true); cerrar(); }
    return;
  }
  if (p.tipo === "hablar") {
    if (!(await escena(p))) return;
    try { await avanzarHistoria(); } catch (er) { aviso(er.message, true); }
    if (!$("ciCapa").dataset.fin) cerrar();
    return;
  }
  if (p.tipo !== "reto") return;
  if (!(await escena(p, { reto: true }))) return;
  const capa = $("ciCapa");
  const m = { tipo: p.opciones ? "opcion" : "escribir", codigo: p.codigo, pregunta: p.pregunta, lenguaje: p.lenguaje, quien: p.quien, opciones: (p.opciones || []).map((t, i) => ({ i, texto: t })) };
  capa.innerHTML = `<div class="ci-dialogo ci-escena ci-compu${p.cliente === "glitch" ? " villano" : ""}" role="dialog" aria-modal="true" aria-label="${esc(p.quien)}">
    <header><span class="ci-cli">${corredorSVG(POR_ID[p.cliente] ? p.cliente : "codi", 64, { animo: "pensando" })}</span><div><small>${esc(hp.cap.titulo)} · ${esc(LENG[p.lenguaje] || p.lenguaje)}</small><b>${esc(p.quien)}</b></div><button type="button" class="ci-x" data-cerrar aria-label="Cerrar">✕</button></header>
    <div id="ciRetoCaja">${htmlReto(m)}</div><p class="ci-resultado" id="ciRes" aria-live="polite"></p></div>`;
  bootPC(capa, $("ciRetoCaja"), { quien: p.quien, m, auto: true });
  const enviar = async (respuesta, boton) => {
    bloquear(capa, true);
    try {
      const r = await avanzarHistoria({ respuesta });
      if (!r.ok) { boton?.classList.add("mal"); sonar("incorrecto"); $("ciRes").className = "ci-resultado mal"; $("ciRes").textContent = r.mensaje; setTimeout(() => bloquear(capa, false), 500); return; }
      boton?.classList.add("bien"); sonar("premio");
      if (!r.evento) { $("ciRes").className = "ci-resultado bien"; $("ciRes").innerHTML = `<b>¡Eso era!</b> ${esc(r.explicacion)}<br><button type="button" class="bj" data-cerrar style="margin-top:10px">Seguir la historia</button>`; }
    } catch (er) { aviso(er.message, true); bloquear(capa, false); }
  };
  const clic = conectarReto(capa, m, enviar);
  capa.onclick = (e) => { if (e.target === capa || e.target.closest("[data-cerrar]")) { cerrar(); return; } clic(e); };
}
function finCapitulo(cap, premio) {
  if (!cap) return;
  const capa = $("ciCapa"); capa.hidden = false; abierto = true; capa.dataset.fin = "1";
  capa.innerHTML = `<div class="ci-dialogo ci-fin-cap" role="dialog" aria-modal="true" aria-label="Capítulo completado">
    <small>Capítulo completado</small><b>${esc(cap.titulo)}</b>
    <div class="ci-premios"><span>+$ ${premio.dinero}</span><span>+${premio.gemas} 💎</span><span>+50 XP</span></div>
    <p class="ci-nota">${datos.historia.terminada ? "" : `Sigue: ${esc(datos.capitulos[datos.historia.cap]?.titulo || "")}`}</p>
    <button type="button" class="bj" data-cerrar style="width:100%">Continuar</button></div>`;
  capa.onclick = (e) => { if (e.target.closest("[data-cerrar]")) { delete capa.dataset.fin; cerrar(); } };
  sonar("legendario"); vibrar([40, 60, 40, 60, 120]);
  import("/js/celebracion.js").then((x) => x.confeti?.()).catch(() => {});
}
async function finalHistoria(premio) {
  // el final: Glitch aprende a parar (caso base) y la ciudad te premia
  try { const r = await pedir("/api/ciudad/"); Object.assign(datos, r); } catch { /* nada */ }
  const capa = $("ciCapa"); capa.hidden = false; abierto = true; capa.dataset.fin = "1";
  capa.innerHTML = `<div class="ci-dialogo ci-final" role="dialog" aria-modal="true" aria-label="Final de la historia">
    <div class="ci-final-error"><code>if (todoBien) return; // caso base: Glitch ya sabe cuándo parar</code></div>
    <small>Fin de «El Gran Bug»</small><b>¡Salvaste la Ciudad del Código!</b>
    <p>No borraste a Glitch: le enseñaste a parar. El Gran Despliegue salió y las cuatro islas funcionan gracias a tu código.</p>
    <div class="ci-final-premio">${vehiculoSVG("glitch", "#a855f7", { tam: 1.8 })}<div><b>Glitchmóvil</b><small>Ya está en tu garaje: anda por tierra y por agua.</small></div></div>
    <div class="ci-premios"><span>Título «Héroe del Código»</span><span>+$ ${premio?.dinero ?? 2000}</span><span>+${premio?.gemas ?? 50} 💎</span><span>+500 de reputación</span></div>
    ${datos.camino?.tipo ? `<div class="ci-camino-nuevo" data-c="${datos.camino.tipo}"><small>Por tus decisiones, tu vida en la ciudad será…</small><b>${esc(datos.camino.nombre)}</b><span>${esc(CAMINO_TXT[datos.camino.tipo])}</span><span>100 niveles te esperan. Empiezas como ${esc(datos.camino.rango)}.</span></div>` : ""}
    <div class="ci-creditos"><p>Prólogo: Profe Ada y tú</p><p>Villano: Glitch</p><p>Continúa en tu camino</p></div>
    <button type="button" class="bj" data-cerrar style="width:100%">Empezar mi camino</button></div>`;
  capa.onclick = (e) => { if (e.target.closest("[data-cerrar]")) { delete capa.dataset.fin; cerrar(); pintarHud(); } };
  sonar("legendario"); vibrar([60, 80, 60, 80, 200]);
  import("/js/celebracion.js").then((x) => x.confeti?.()).catch(() => {});
}
function panelHistoria() {
  if (abierto) return;
  if (datos.historia?.terminada) return panelCamino();
  abierto = true; teclas.clear(); sonar("abrir");
  const capa = $("ciCapa"); capa.hidden = false;
  const h = datos.historia;
  const hp = puntoActual();
  capa.innerHTML = `<div class="ci-dialogo ci-tienda-d" role="dialog" aria-modal="true" aria-label="Modo historia">
    <header><span class="ci-tienda-ico">${ICO.libro}</span><div><small>Modo historia</small><b>Prólogo: El Gran Bug</b><p class="ci-saldo">Un virus llamado Glitch rompe el código de la ciudad. Lo que decidas en el camino define si terminas de policía, delincuente o ciudadano.</p></div><button type="button" class="ci-x" data-cerrar aria-label="Cerrar">✕</button></header>
    <ol class="ci-caps">${datos.capitulos.map((c, k) => `<li class="${h.terminada || k < h.cap ? "hecho" : k === h.cap ? "ahora" : ""}"><b>${esc(c.titulo)}</b><small>${grupo(c.isla).nombre} · $ ${c.premio.dinero} + ${c.premio.gemas} 💎${k === datos.capitulos.length - 1 ? " + Glitchmóvil y título" : ""}</small>
      ${k === h.cap && !h.terminada ? `<div class="ci-cap-barra"><u style="width:${(h.paso / c.pasos.length) * 100}%"></u></div>` : ""}</li>`).join("")}</ol>
    ${hp && !hp.bloqueado ? `<p class="ci-nota"><b>Ahora:</b> ${esc(textoObjetivo(hp))}</p><button type="button" class="bj" data-gps style="width:100%">${hp.paso.tipo === "conducir" && !histT ? "Empezar (corre el reloj)" : "Marcar en el GPS"}</button>` : hp?.bloqueado ? `<p class="ci-alerta suave">${esc(textoObjetivo(hp))}</p>` : ""}</div>`;
  capa.onclick = (e) => {
    if (e.target === capa || e.target.closest("[data-cerrar]")) { cerrar(); return; }
    if (e.target.closest("[data-gps]")) {
      destino = { x: hp.x, y: hp.y, nombre: textoObjetivo(hp) };
      if (hp.paso.tipo === "conducir" && !histT) histT = { hasta: performance.now() + hp.paso.segundos * 1000, total: hp.paso.segundos };
      cerrar(); pintarHistoria();
    }
  };
}

// ------------------------------------------------------------ caminos: policía, delincuente o ciudadano ----
// Después del prólogo, tus decisiones te dejan en un camino de 100 niveles. En cada nivel: alguien te da el
// trabajo, entras a un sistema con la terminal (archivos + SQL) a averiguar algo y luego actúas en el mapa.
const CAMINO_TXT = {
  policia: "Placa, patrulla y casos: investigas en las bases de datos y persigues a los que rompen la ciudad.",
  delincuente: "Golpes, hackeos y huidas: entras a los sistemas, sacas lo que necesitas y te pierdes de la policía.",
  ciudadano: "Ni placa ni capucha: arreglas sistemas, ayudas a los vecinos y construyes tu negocio hasta liderar la ciudad.",
};
const NOMBRE_CAMINO = { policia: "Policía", delincuente: "Delincuente", ciudadano: "Ciudadano" };
const caminoActivo = () => !!(datos.historia?.terminada && datos.camino?.tipo && datos.camino.actual && datos.interruptores?.historia !== false);
function puntoCamino() {
  if (!caminoActivo()) return null;
  const c = datos.camino, paso = c.actual.pasos[c.paso];
  if (!paso) return null;
  const cap = { titulo: c.actual.titulo, camino: true };
  if (!paso.barrio) return { cap, paso, libre: true, x: jugador.x, y: jugador.y };
  const b3 = ORDEN.includes(paso.barrio) && abierta(paso.barrio) ? paso.barrio : ORDEN.find((b2) => abierta(b2)) || ORDEN[0];
  const [f, cc] = abs(b3, ...(paso.punto || [11, 13]));
  return { cap, paso, ...cercaDe(cc * T + T / 2, f * T + T / 2) };
}
const LS_DATO = "cc-camino-dato";
function leerDato() {
  try { const d = JSON.parse(localStorage.getItem(LS_DATO) || "{}"); return d.clave === `${datos.camino.tipo}-${datos.camino.nivel}` ? d.valor : ""; } catch { return ""; }
}
function guardarDato(valor) { try { localStorage.setItem(LS_DATO, JSON.stringify({ clave: `${datos.camino.tipo}-${datos.camino.nivel}`, valor })); } catch { /* sin almacenamiento */ } }
async function avanzarCamino(extra = {}) {
  const c = datos.camino;
  let r;
  try { r = await pedir("/api/ciudad/camino", { nivel: c.nivel, paso: c.paso, ...extra }); }
  catch (er) { if (er.estado === 409) { await resincronizar(); cerrar(); return { ok: false }; } throw er; }
  if (r.ok) {
    Object.assign(datos, r);
    histT = null;
    if (r.vehiculo_nuevo) pedir("/api/ciudad/").then((x) => { datos.tiendas = x.tiendas; }).catch(() => {});
    if (r.evento === "nivel") { finNivel(r); animoYo("celebra", 3500); }
    if (r.evento === "final") { finalCamino(r); animoYo("celebra", 6000); }
    const sig = datos.camino.actual?.pasos[datos.camino.paso];
    if (sig?.tipo === "conducir" && !r.evento) histT = { hasta: performance.now() + sig.segundos * 1000, total: sig.segundos };
    pintarHistoria(); pintarHud();
    const hp = puntoActual();
    if (hp && !hp.bloqueado && !hp.libre) destino = { x: hp.x, y: hp.y, nombre: textoObjetivo(hp) };
  }
  return r;
}
function consecuencia(p, texto) {
  if (!texto) { cerrar(); return; }
  const capa = $("ciCapa"); capa.hidden = false; abierto = true;
  capa.innerHTML = `<div class="ci-dialogo ci-escena" role="dialog" aria-modal="true" aria-label="Tu decisión">
    <header><span class="ci-cli">${corredorSVG(POR_ID[p.cliente] ? p.cliente : "codi", 64, { animo: "pensando" })}</span><div><small>Tu decisión</small><b>${esc(p.quien)}</b></div></header>
    <p class="ci-linea-hist">${esc(texto)}</p><button type="button" class="bj" data-cerrar style="width:100%">Seguir</button></div>`;
  capa.onclick = (e) => { if (e.target.closest("[data-cerrar]")) cerrar(); };
}
async function pasoCamino(hp) {
  const p = hp.paso;
  if (p.tipo === "hablar") {
    if (!(await escena(p))) return;
    try { await avanzarCamino(); } catch (er) { aviso(er.message, true); }
    if ($("ciCapa").dataset.fin) return;
    cerrar();
    const sig = puntoActual();
    if (sig?.paso.tipo === "consola") setTimeout(() => abrirTerminal(sig.paso), 250);   // el trabajo empieza en la terminal
    return;
  }
  if (p.tipo === "decidir") {
    const op = await escena(p); if (op === false) return;
    try { const r = await avanzarCamino({ opcion: op }); consecuencia(p, r.decision); } catch (er) { aviso(er.message, true); cerrar(); }
    return;
  }
  if (p.tipo === "golpe" || p.tipo === "reparar") return accionLugar(p);
  if (p.tipo === "pc") return pcHistoria(p);
  if (p.tipo === "consola") return abrirTerminal(p);
}
// en la historia también hay computadores de verdad: el del cliente se revisa y se arregla en CódigOS
async function pcHistoria(p) {
  if (abierto) return;
  abierto = true; teclas.clear();
  const clave = `${datos.camino.nivel}-${datos.camino.paso}`;
  try {
    const { abrirPC } = await import("/js/ciudad-pc.js");
    const pantallaPC = (await api(`/api/ciudad/pc-camino`)).pc;   // el estado lo guarda el servidor: siempre se pide
    sonar("abrir");
    const final = await abrirPC(pantallaPC, { cliente: p.quien, sintoma: datos.camino.actual.titulo, enviar: (datos) => pedir("/api/ciudad/pc/accion", { camino: true, ...datos }, { intentos: 0 }) });
    abierto = false;
    if (!final) return;
    const r = await avanzarCamino({ respuesta: final });
    if (!r.ok) { sonar("incorrecto"); aviso(r.mensaje, true); return; }
    sonar("premio"); vibrar([30, 50, 90]); animoYo("celebra", 2000); aviso("¡Quedó funcionando! Vuelve a cobrar.");
  } catch (er) { abierto = false; aviso(er.message, true); }
}
function accionLugar(p) {
  if (abierto) return;
  abierto = true; teclas.clear(); sonar("abrir");
  const golpe = p.tipo === "golpe", capa = $("ciCapa"); capa.hidden = false;
  const etiqueta = datos.camino.actual.pasos.find((x) => x.tipo === "consola")?.etiqueta || "lo que averiguaste";
  capa.innerHTML = `<div class="ci-dialogo ci-accion${golpe ? " golpe" : ""}" role="dialog" aria-modal="true" aria-label="${esc(p.texto)}">
    <header><span class="ci-tienda-ico">${golpe ? ICO.banco : ICO.terminal}</span><div><small>${esc(datos.camino.actual.titulo)}</small><b>${esc(p.quien.charAt(0).toUpperCase() + p.quien.slice(1))}</b></div><button type="button" class="ci-x" data-cerrar aria-label="Cerrar">✕</button></header>
    ${golpe ? `<p class="ci-nota">Usa ${esc(etiqueta)} que sacaste de la terminal. En cuanto abras, suena la alarma: prepárate para huir.</p>
      <label class="ci-accion-dato"><span>${esc(etiqueta[0].toUpperCase() + etiqueta.slice(1))}</span><input id="ciDato" value="${esc(leerDato())}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>`
      : `<p class="ci-nota">Ya sabes qué falla. Instala el arreglo y no cierres hasta que termine.</p>`}
    <div class="ci-accion-barra"><u id="ciAccBarra"></u><span id="ciAccTxt">${golpe ? "Bolsa vacía" : "Listo para instalar"}</span></div>
    <p class="ci-resultado" id="ciRes" aria-live="polite"></p>
    <button type="button" class="bj" data-hacer style="width:100%">${golpe ? "Dar el golpe" : "Instalar el arreglo"}</button></div>`;
  let corriendo = false;
  capa.onclick = async (e) => {
    if (e.target.closest("[data-cerrar]") && !corriendo) { cerrar(); return; }
    if (!e.target.closest("[data-hacer]") || corriendo) return;
    const dato = golpe ? $("ciDato").value.trim() : "";
    if (golpe && !dato) { $("ciRes").className = "ci-resultado mal"; $("ciRes").textContent = `Primero escribe ${etiqueta}.`; return; }
    corriendo = true; e.target.closest("[data-hacer]").disabled = true;
    const total = (p.segundos || 3) * 1000, t0 = performance.now();
    const fases = golpe ? ["Abriendo…", "Adentro", "Llenando la bolsa", "¡Casi!"] : ["Conectando…", "Copiando archivos", "Reiniciando el servicio", "Probando"];
    await new Promise((listo) => {
      const tic2 = () => {
        const k = Math.min(1, (performance.now() - t0) / total);
        const barra = $("ciAccBarra"); if (!barra) { listo(); return; }
        barra.style.width = `${k * 100}%`; $("ciAccTxt").textContent = fases[Math.min(fases.length - 1, Math.floor(k * fases.length))];
        if (k >= 1) listo(); else requestAnimationFrame(tic2);
      };
      requestAnimationFrame(tic2);
    });
    try {
      const r = await avanzarCamino(golpe ? { respuesta: dato } : {});
      if (!r.ok) {
        sonar("incorrecto"); $("ciRes").className = "ci-resultado mal"; $("ciRes").textContent = r.mensaje;
        $("ciAccBarra").style.width = "0"; corriendo = false; capa.querySelector("[data-hacer]").disabled = false; return;
      }
      cerrar();
      if (golpe) {
        sonar("moneda"); vibrar([60, 40, 60, 40, 200]); animoYo("guino", 2000);
        if (datos.busqueda) { persecucion(true); aviso(`¡Golpe hecho! Sonó la alarma: ${datos.busqueda} ${datos.busqueda === 1 ? "estrella" : "estrellas"}. ¡Huye!`); } else aviso("¡Golpe hecho! Nadie te vio.");
      } else { sonar("premio"); aviso("¡Arreglo instalado! Vuelve a cobrar."); }
    } catch (er) { aviso(er.message, true); corriendo = false; const bt = capa.querySelector("[data-hacer]"); if (bt) bt.disabled = false; }
  };
}

// ---- persecución (policía): el sospechoso huye por las calles y tienes que pegarte a él
let sospechoso = null;
function lugarHuida(s) {
  const dj = Math.hypot(s.x - jugador.x, s.y - jugador.y);
  let mejor = null, puntaje = -1;
  for (let k = 0; k < 60; k++) {
    const f = Math.floor(s.y / T) + Math.floor(Math.random() * 15) - 7, c = Math.floor(s.x / T) + Math.floor(Math.random() * 15) - 7;
    if (mapa[f]?.[c] !== "c" || solido(f, c)) continue;
    const p = centro(f, c), lejos = Math.hypot(p.x - jugador.x, p.y - jugador.y);
    if (lejos > puntaje && lejos > dj * .8) { puntaje = lejos; mejor = [f, c]; }
  }
  return mejor;
}
function empezarPersecucion(hp) {
  const p = hp.paso, el = document.createElement("div");
  el.className = "ci-sosp"; el.innerHTML = `${vehiculoSVG("deportivo", "#dc2626")}<span>Sospechoso</span>`;
  $("ciPoli").appendChild(el);
  sospechoso = { x: hp.x, y: hp.y, ang: 0, el, sig: null, meta: null, t: 0, tm: 0, pegado: 0, rapidez: p.rapidez || .8, hasta: performance.now() + (p.segundos || 60) * 1000, total: p.segundos || 60 };
  histT = { hasta: sospechoso.hasta, total: sospechoso.total };
  sonarSirena(); vibrar([40, 40, 40]);
  aviso("¡Te vio y arrancó! Pégate a él hasta detenerlo.");
  pintarHistoria();
}
function soltarSospechoso() { if (!sospechoso) return; const el = sospechoso.el; el.classList.add("se-va"); setTimeout(() => el.remove(), 500); sospechoso = null; histT = null; }
function moverSospechoso(dt) {
  const s = sospechoso;
  if (!s) return;
  const hp = puntoActual();
  if (!hp || hp.paso.tipo !== "persecucion") { soltarSospechoso(); pintarHistoria(); return; }
  if (performance.now() > s.hasta) { soltarSospechoso(); sonar("incorrecto"); aviso("Se te escapó… Vuelve a donde lo vieron para intentarlo otra vez.", true); pintarHistoria(); return; }
  s.t -= dt; s.tm -= dt;
  if (!s.meta || s.tm <= 0) { s.meta = lugarHuida(s) || s.meta; s.tm = 2.5; s.t = 0; }
  if (s.meta && s.t <= 0) { s.t = .3; s.sig = caminoA(Math.floor(s.y / T), Math.floor(s.x / T), s.meta[0], s.meta[1]); }
  s.aliento = (s.aliento ?? 3.5) - dt;
  if (s.aliento < -1.4) s.aliento = 3 + Math.random() * 2.5;
  const vel = Math.max(150, velocidad() * s.rapidez * (s.aliento > 0 ? 1.06 : .78));
  s.el.classList.toggle("cansado", s.aliento <= 0);
  if (s.sig) {
    const m = centro(s.sig[0], s.sig[1]), dx = m.x - s.x, dy = m.y - s.y, l = Math.hypot(dx, dy) || 1, paso = Math.min(l, vel * dt);
    s.x += dx / l * paso; s.y += dy / l * paso;
    if (l > 2) { let a = Math.atan2(dy, dx) - s.ang; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; s.ang += a * Math.min(1, dt * 10); }
    if (l < 6) s.t = 0;
  }
  s.el.style.transform = `translate(${s.x}px,${s.y}px)`;
  s.el.firstElementChild.style.transform = `rotate(${s.ang}rad)`;
  const d = Math.hypot(s.x - jugador.x, s.y - jugador.y);
  s.pegado = d < 64 ? s.pegado + dt : Math.max(0, s.pegado - dt * .5);
  s.el.classList.toggle("casi", s.pegado > 0);
  if (cuadro % 10 === 0) { destino = { x: s.x, y: s.y, nombre: "Sospechoso" }; const rel = $("ciHistReloj"); if (rel) rel.textContent = `${Math.ceil((s.hasta - performance.now()) / 1000)} s`; }
  if (s.pegado > .7 && !avanzando) {
    avanzando = true; abierto = true; teclas.clear();
    soltarSospechoso(); sonar("premio"); vibrar([80, 40, 80]);
    const cine = $("ciCine"); cine.hidden = false;
    cine.innerHTML = `<div class="ci-arresto policia"><small>Policía de la ciudad</small><b>¡DETENIDO!</b><span>Le pusiste las esposas. Vuelve a reportar el caso.</span></div>`;
    avanzarCamino().catch((er) => aviso(er.message, true)).finally(() => {
      avanzando = false;
      setTimeout(() => { cine.hidden = true; cine.innerHTML = ""; abierto = false; $("ciVista")?.focus(); }, 2200);
    });
  }
}

function finNivel(r) {
  const n = datos.camino.nivel - 1, cine = $("ciCine");
  cine.hidden = false;
  const arco = n % 10 === 0;
  cine.innerHTML = `<div class="ci-nivel-ok${arco ? " arco" : ""}" data-c="${datos.camino.tipo}"><small>${arco ? `Arco terminado · ${esc(datos.camino.arcos[n / 10 - 1] || "")}` : `${esc(datos.camino.nombre)} · Nivel ${n}`}</small><b>¡Nivel ${n} completado!</b>
    <span>+$ ${r.premio.dinero} · +${r.premio.gemas} 💎 · +${r.premio.xp} XP</span>
    ${r.rango ? `<span class="ci-rango-nuevo">Nuevo rango: ${esc(r.rango)}</span>` : ""}${r.vehiculo_nuevo ? `<span class="ci-rango-nuevo">Nuevo vehículo en tu garaje: ${esc({ patrulla: "Patrulla del Código", fantasma: "Fantasma", ejecutivo: "Ejecutivo eléctrico" }[r.vehiculo_nuevo] || r.vehiculo_nuevo)}</span>` : ""}</div>`;
  sonar(arco || r.rango ? "legendario" : "nivel"); vibrar([40, 60, 120]);
  if (arco || r.rango) import("/js/celebracion.js").then((x) => x.confeti?.()).catch(() => {});
  clearTimeout(finNivel.t); finNivel.t = setTimeout(() => { if (!arrestando) { cine.hidden = true; cine.innerHTML = ""; } }, arco ? 4200 : 3000);
}
function finalCamino(r) {
  const fin = r.final || datos.camino.final || {}, capa = $("ciCapa");
  capa.hidden = false; abierto = true; capa.dataset.fin = "1";
  capa.innerHTML = `<div class="ci-dialogo ci-final camino" data-c="${datos.camino.tipo}" role="dialog" aria-modal="true" aria-label="Final de tu camino">
    <small>Fin del camino · ${esc(datos.camino.nombre)} · 100 niveles</small><b>${esc(fin.titulo || "")}</b>
    ${(fin.texto || []).map((t) => `<p>${esc(t)}</p>`).join("")}
    <div class="ci-premios"><span>Título «${esc(fin.titulo || "")}»</span><span>+$ ${r.premio?.dinero ?? 0}</span><span>+${r.premio?.gemas ?? 0} 💎</span></div>
    <p class="ci-nota">${(datos.camino.honor >= 0) ? "Tus decisiones fueron, casi siempre, las correctas." : "Tus decisiones te trajeron hasta aquí. Hay otro final si eliges distinto."}</p>
    <div class="ci-creditos"><p>Prólogo: El Gran Bug</p><p>Tu camino: ${esc(datos.camino.nombre)}</p><p>Gracias por jugar la Ciudad del Código</p></div>
    <button type="button" class="bj" data-cerrar style="width:100%">Seguir jugando</button></div>`;
  capa.onclick = (e) => { if (e.target.closest("[data-cerrar]")) { delete capa.dataset.fin; cerrar(); pintarHud(); } };
  sonar("legendario"); vibrar([60, 80, 60, 80, 200]);
  import("/js/celebracion.js").then((x) => x.confeti?.()).catch(() => {});
}
function panelCamino() {
  abierto = true; teclas.clear(); sonar("abrir");
  const capa = $("ciCapa"); capa.hidden = false;
  const c = datos.camino || {};
  if (!c.tipo) {
    capa.innerHTML = `<div class="ci-dialogo ci-tienda-d ci-elegir" role="dialog" aria-modal="true" aria-label="Elige tu camino">
      <header><span class="ci-tienda-ico">${ICO.libro}</span><div><small>La encrucijada</small><b>¿Qué vida eliges en la ciudad?</b><p class="ci-saldo">Cada camino tiene 100 niveles, sus propios personajes, decisiones y dos finales.</p></div><button type="button" class="ci-x" data-cerrar aria-label="Cerrar">✕</button></header>
      <div class="ci-caminos">${["policia", "delincuente", "ciudadano"].map((t) => `<button type="button" data-elegir="${t}" data-c="${t}"><b>${NOMBRE_CAMINO[t]}</b>${c.sugerido === t ? "<em>Según tus decisiones</em>" : ""}<span>${esc(CAMINO_TXT[t])}</span><small>${(c.opciones?.[t]?.rangos || []).map((x) => esc(x[1])).join(" → ")}</small></button>`).join("")}</div>
      <p class="ci-nota">Ojo: no se puede cambiar después.</p></div>`;
    capa.onclick = async (e) => {
      if (e.target === capa || e.target.closest("[data-cerrar]")) { cerrar(); return; }
      const b2 = e.target.closest("[data-elegir]"); if (!b2) return;
      capa.querySelectorAll("[data-elegir]").forEach((x) => { x.disabled = true; });
      try { const r = await pedir("/api/ciudad/camino", { eleccion: b2.dataset.elegir }); Object.assign(datos, r); cerrar(); pintarHistoria(); sonar("legendario"); aviso(`Ahora eres ${datos.camino.rango}. Busca a ${datos.camino.actual?.pasos[0]?.quien || "tu contacto"} en el mapa.`); const hp = puntoActual(); if (hp && !hp.libre) destino = { x: hp.x, y: hp.y, nombre: textoObjetivo(hp) }; }
      catch (er) { aviso(er.message, true); capa.querySelectorAll("[data-elegir]").forEach((x) => { x.disabled = false; }); }
    };
    return;
  }
  const hp = puntoActual(), n = Math.min(c.nivel, c.niveles), arcoAhora = Math.floor((n - 1) / 10);
  capa.innerHTML = `<div class="ci-dialogo ci-tienda-d ci-camino-panel" data-c="${c.tipo}" role="dialog" aria-modal="true" aria-label="Tu camino">
    <header><span class="ci-tienda-ico">${ICO.libro}</span><div><small>Tu camino · ${esc(c.rango)}</small><b>${esc(c.nombre)}</b><p class="ci-saldo">${c.terminado ? `Terminaste los 100 niveles: ${esc(c.final?.titulo || "")}` : `Nivel ${c.nivel} de ${c.niveles} · ${esc(c.actual?.arco || "")}`}</p></div><button type="button" class="ci-x" data-cerrar aria-label="Cerrar">✕</button></header>
    <div class="ci-cap-barra grande"><u style="width:${((c.terminado ? c.niveles : c.nivel - 1) / c.niveles) * 100}%"></u></div>
    <ol class="ci-arcos">${c.arcos.map((a, k) => `<li class="${c.terminado || k < arcoAhora ? "hecho" : k === arcoAhora ? "ahora" : ""}"><b>${k * 10 + 1}–${k * 10 + 10}</b><span>${esc(a)}</span></li>`).join("")}</ol>
    <p class="ci-nota">Conciencia: <b>${c.honor > 2 ? "limpia" : c.honor >= 0 ? "tranquila" : c.honor > -3 ? "pesada" : "muy manchada"}</b> · ${Object.keys(c.decisiones || {}).length} decisiones grandes tomadas. Tus decisiones cambian el final.</p>
    ${c.actual?.giro && !c.terminado ? `<p class="ci-giro-nivel">🌀 <b>Giro de este nivel:</b> ${esc(c.actual.giro)}</p>` : ""}${c.otros && Object.keys(c.otros).length ? `<p class="ci-nota">Guardado de antes: ${Object.entries(c.otros).map(([t, nv]) => `${esc({ policia: "Policía", delincuente: "Delincuente", ciudadano: "Ciudadano" }[t] || t)} nivel ${nv}`).join(" · ")}. Tu rol cambia según tus actos.</p>` : ""}
    ${hp && !hp.bloqueado ? `<p class="ci-nota"><b>Ahora:</b> ${esc(textoObjetivo(hp))}</p>${hp.paso.tipo === "consola" ? `<button type="button" class="bj" data-term style="width:100%">Abrir la terminal</button>` : hp.libre || (hp.paso.tipo === "persecucion" && sospechoso) ? "" : `<button type="button" class="bj" data-gps style="width:100%">${hp.paso.tipo === "conducir" && !histT ? "Empezar (corre el reloj)" : "Marcar en el GPS"}</button>`}` : ""}</div>`;
  capa.onclick = (e) => {
    if (e.target === capa || e.target.closest("[data-cerrar]")) { cerrar(); return; }
    if (e.target.closest("[data-term]")) { cerrar(); setTimeout(() => abrirTerminal(hp.paso), 50); return; }
    if (e.target.closest("[data-gps]")) {
      destino = { x: hp.x, y: hp.y, nombre: textoObjetivo(hp) };
      if (hp.paso.tipo === "conducir" && !histT) histT = { hasta: performance.now() + hp.paso.segundos * 1000, total: hp.paso.segundos };
      cerrar(); pintarHistoria();
    }
  };
}

// ---- la terminal: archivos (ls, cd, cat, grep) y tablas (SELECT … FROM … WHERE … ORDER BY … LIMIT)
const sinTilde = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
let term = null;
function rutaDe(cwd, ruta, inicio) {
  if (!ruta || ruta === "~") return inicio;
  if (ruta.startsWith("~/")) ruta = inicio + ruta.slice(1);
  const partes = ruta.startsWith("/") ? [] : cwd.split("/").filter(Boolean);
  for (const x of ruta.split("/")) { if (!x || x === ".") continue; if (x === "..") partes.pop(); else partes.push(x); }
  return "/" + partes.join("/");
}
function sistemaFS(sis) {
  const archivos = sis.archivos || {}, dirs = new Set(["/"]);
  for (const r of Object.keys(archivos)) { const ps = r.split("/").filter(Boolean); for (let i = 1; i < ps.length; i++) dirs.add("/" + ps.slice(0, i).join("/")); }
  return { archivos, dirs };
}
function hijosDe(fs, dir) {
  const pref = dir === "/" ? "/" : dir + "/", vistos = new Map();
  for (const r of [...Object.keys(fs.archivos), ...fs.dirs]) if (r !== dir && r.startsWith(pref)) { const nom = r.slice(pref.length).split("/")[0]; vistos.set(nom, fs.dirs.has(pref + nom)); }
  return [...vistos].sort((a, b2) => a[0].localeCompare(b2[0]));
}
function buscarTabla(tablas, nombre) { const k = Object.keys(tablas).find((x) => sinTilde(x) === sinTilde(nombre)); return k ? [k, tablas[k]] : [null, null]; }
function valorSql(tok) { return /^'.*'$|^".*"$/s.test(tok) ? tok.slice(1, -1).replace(/''/g, "'") : tok; }
function comparar(a, b2) {
  const na = Number(a), nb = Number(b2);
  if (String(a).trim() !== "" && String(b2).trim() !== "" && !isNaN(na) && !isNaN(nb)) return na - nb;
  const x = sinTilde(a), y = sinTilde(b2); return x < y ? -1 : x > y ? 1 : 0;
}
function condicionesSql(txt) {
  const toks = txt.match(/'(?:[^']|'')*'|"[^"]*"|<=|>=|!=|<>|=|<|>|[^\s=<>!]+/g) || [];
  const grupos = [[]]; let i = 0;
  while (i < toks.length) {
    const col = toks[i], op = (toks[i + 1] || "").toLowerCase(), val = toks[i + 2];
    if (val === undefined) throw new Error("Condición incompleta en el WHERE. Ejemplo: WHERE cargo = 'gerente'");
    if (!["=", "!=", "<>", "<", ">", "<=", ">=", "like"].includes(op)) throw new Error(`No entiendo «${toks[i + 1]}» en el WHERE. Usa =, !=, <, >, <=, >= o LIKE.`);
    grupos.at(-1).push({ col, op, val: valorSql(val) });
    i += 3;
    const con = (toks[i] || "").toLowerCase();
    if (con === "and") i++; else if (con === "or") { grupos.push([]); i++; }
    else if (toks[i] !== undefined) throw new Error(`Sobra «${toks[i]}» en el WHERE. Los textos con espacios van entre comillas: 'jefe de seguridad'.`);
  }
  return grupos;
}
function sqlCorrer(q, tablas) {
  const m = q.trim().replace(/;\s*$/, "").match(/^select\s+(.+?)\s+from\s+([\wáéíóúñ]+)(?:\s+where\s+(.+?))?(?:\s+order\s+by\s+([\wáéíóúñ]+)(?:\s+(asc|desc))?)?(?:\s+limit\s+(\d+))?$/is);
  if (!m) throw new Error("No entiendo la consulta. Forma: SELECT columnas FROM tabla WHERE condición ORDER BY columna LIMIT n");
  const [, colsTxt, tn, where, ord, dir, lim] = m;
  const [nombreT, t] = buscarTabla(tablas, tn);
  if (!t) throw new Error(`La tabla «${tn}» no existe. Escribe: tablas`);
  const idx = (c) => { const i = t.cols.findIndex((x) => sinTilde(x) === sinTilde(c)); if (i < 0) throw new Error(`La columna «${c}» no existe en ${nombreT}. Columnas: ${t.cols.join(", ")}`); return i; };
  let filas = t.filas.slice();
  if (where) {
    const grupos = condicionesSql(where).map((g) => g.map((x) => ({ ...x, i: idx(x.col) })));
    filas = filas.filter((f) => grupos.some((g) => g.every(({ i, op, val }) => {
      const v = f[i];
      if (op === "like") return new RegExp(`^${sinTilde(val).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".")}$`).test(sinTilde(v));
      const c = comparar(v, val);
      return { "=": c === 0, "!=": c !== 0, "<>": c !== 0, "<": c < 0, ">": c > 0, "<=": c <= 0, ">=": c >= 0 }[op];
    })));
  }
  if (ord) { const i = idx(ord), s = (dir || "").toLowerCase() === "desc" ? -1 : 1; filas.sort((a, b2) => comparar(a[i], b2[i]) * s); }
  if (lim) filas = filas.slice(0, +lim);
  const piezas = colsTxt.split(",").map((x) => x.trim());
  const agg = piezas.map((x) => x.match(/^(count|sum|avg|max|min)\s*\(\s*(\*|[\wáéíóúñ]+)\s*\)$/i));
  if (agg.some(Boolean)) {
    if (!agg.every(Boolean)) throw new Error("No mezcles COUNT/SUM/AVG/MAX/MIN con columnas normales (aquí no hay GROUP BY).");
    const fila = agg.map(([, fn, col]) => {
      fn = fn.toLowerCase();
      if (fn === "count") return col === "*" ? filas.length : filas.filter((f) => f[idx(col)] !== "" && f[idx(col)] != null).length;
      const vals = filas.map((f) => Number(f[idx(col)])).filter((v) => !isNaN(v));
      if (!vals.length) return "NULL";
      return fn === "sum" ? vals.reduce((a, v) => a + v, 0) : fn === "avg" ? Math.round(vals.reduce((a, v) => a + v, 0) / vals.length * 100) / 100 : fn === "max" ? Math.max(...vals) : Math.min(...vals);
    });
    return { cols: piezas.map((x) => x.toUpperCase().replace(/\s+/g, "")), filas: [fila] };
  }
  if (piezas.length === 1 && piezas[0] === "*") return { cols: t.cols, filas };
  const is = piezas.map(idx);
  return { cols: is.map((i) => t.cols[i]), filas: filas.map((f) => is.map((i) => f[i])) };
}
function tablaTerm(cols, filas) {
  return `<div class="ci-term-tabla"><table><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr>${filas.slice(0, 80).map((f) => `<tr>${f.map((v) => `<td>${esc(String(v))}</td>`).join("")}</tr>`).join("")}</table></div><span class="gris">(${filas.length} ${filas.length === 1 ? "fila" : "filas"}${filas.length > 80 ? ", se muestran 80" : ""})</span>`;
}
const AYUDA_TERM = `<b>Archivos</b>
  ls            lista lo que hay en la carpeta (ls -a muestra los ocultos)
  cd carpeta    entra a una carpeta (cd .. para subir)
  cat archivo   muestra un archivo
  grep texto archivo   busca las líneas que tienen ese texto
  pwd           dónde estás
<b>Base de datos</b>
  tablas        las tablas que hay
  describe t    las columnas de la tabla t
  SELECT * FROM t WHERE col = 'valor' ORDER BY col DESC LIMIT 5
  También: COUNT(*), SUM(col), AVG(col), MAX(col), MIN(col), AND, OR, LIKE '%texto%'
<b>Para terminar</b>
  enviar respuesta   manda lo que averiguaste
  pista · limpiar · salir`;
async function ejecutarTerm(linea, p) {
  const sis = p.sistema, fs = term.fs, out = (html, cls = "") => term.lineas.push(`<div class="${cls}">${html}</div>`);
  out(`<span class="ci-term-prompt">${esc(sis.usuario || "invitado")}@${esc(term.host)}:${esc(term.cwd)}$</span> ${esc(linea)}`, "cmd");
  const [cmd0, ...resto] = linea.trim().split(/\s+/), cmd = (cmd0 || "").toLowerCase(), arg = resto.join(" ");
  try {
    if (!cmd) return;
    if (cmd === "select") { const r = sqlCorrer(linea, sis.tablas || {}); out(tablaTerm(r.cols, r.filas)); return; }
    if (cmd === "ayuda" || cmd === "help") { out(`<pre>${AYUDA_TERM}</pre>`); return; }
    if (cmd === "limpiar" || cmd === "clear") { term.lineas = []; return; }
    if (cmd === "salir" || cmd === "exit") { cerrar(); return; }
    if (cmd === "pwd") { out(esc(term.cwd)); return; }
    if (cmd === "pista") { out(`💡 ${esc(p.pista)}`, "pista"); return; }
    if (cmd === "ls" || cmd === "dir") {
      const ocultos = /(^|\s)-\w*a/.test(arg), ruta = arg.replace(/(^|\s)-\w+/g, "").trim();
      const dir = rutaDe(term.cwd, ruta || ".", term.inicio);
      if (fs.archivos[dir] !== undefined) { out(esc(dir.split("/").pop())); return; }
      if (!fs.dirs.has(dir)) throw new Error(`ls: no existe «${ruta}»`);
      const h = hijosDe(fs, dir).filter(([nom]) => ocultos || !nom.startsWith("."));
      out(h.length ? h.map(([nom, esDir]) => `<span class="${esDir ? "dir" : nom.startsWith(".") ? "oculto" : ""}">${esc(nom)}${esDir ? "/" : ""}</span>`).join("  ") : '<span class="gris">(vacío)</span>');
      return;
    }
    if (cmd === "cd") {
      const dir = rutaDe(term.cwd, arg || "~", term.inicio);
      if (!fs.dirs.has(dir)) throw new Error(fs.archivos[dir] !== undefined ? `cd: «${arg}» es un archivo, usa cat` : `cd: no existe «${arg}»`);
      term.cwd = dir; return;
    }
    if (cmd === "cat" || cmd === "type") {
      if (!arg) throw new Error("cat: ¿qué archivo? Ejemplo: cat notas.txt");
      const r = rutaDe(term.cwd, arg, term.inicio);
      if (fs.dirs.has(r)) throw new Error(`cat: «${arg}» es una carpeta`);
      if (fs.archivos[r] === undefined) throw new Error(`cat: no existe «${arg}»`);
      out(`<pre>${esc(fs.archivos[r])}</pre>`); return;
    }
    if (cmd === "grep") {
      const partes = arg.match(/'[^']*'|"[^"]*"|\S+/g) || [];
      const flags = partes.filter((x) => /^-\w+$/.test(x)), resto2 = partes.filter((x) => !/^-\w+$/.test(x));
      if (resto2.length < 2) throw new Error("grep: escribe grep texto archivo. Ejemplo: grep ERROR /var/log/app.log");
      const patron = sinTilde(valorSql(resto2[0])), r = rutaDe(term.cwd, resto2[1], term.inicio);
      const archivos = fs.archivos[r] !== undefined ? [r] : fs.dirs.has(r) ? Object.keys(fs.archivos).filter((x) => x.startsWith(r === "/" ? "/" : r + "/")) : null;
      if (!archivos) throw new Error(`grep: no existe «${resto2[1]}»`);
      const hall = [];
      for (const a of archivos) fs.archivos[a].split("\n").forEach((l) => { if (sinTilde(l).includes(patron) !== flags.includes("-v")) hall.push(archivos.length > 1 ? `${a}: ${l}` : l); });
      out(hall.length ? `<pre>${esc(hall.join("\n"))}</pre>` : '<span class="gris">(nada)</span>'); return;
    }
    if (cmd === "tablas" || (cmd === "show" && /^tables/i.test(arg))) {
      const ts = Object.entries(sis.tablas || {});
      out(ts.length ? ts.map(([k, t]) => `<b>${esc(k)}</b> <span class="gris">(${t.filas.length} filas)</span>`).join("<br>") : '<span class="gris">Este sistema no tiene base de datos: busca en los archivos.</span>'); return;
    }
    if (cmd === "describe" || cmd === "desc") {
      const [k, t] = buscarTabla(sis.tablas || {}, arg.replace(/;$/, ""));
      if (!t) throw new Error(`No existe la tabla «${arg}». Escribe: tablas`);
      out(`<b>${esc(k)}</b>: ${t.cols.map(esc).join(", ")}`); return;
    }
    if (cmd === "enviar" || cmd === "responder") {
      if (!arg) throw new Error("enviar: escribe la respuesta. Ejemplo: enviar 4821");
      await enviarTerm(valorSql(arg), p);
      return;
    }
    throw new Error(`${cmd0}: comando no encontrado. Escribe ayuda.`);
  } catch (er) { out(esc(er.message || String(er)), "mal"); }
}
// Mandar lo que averiguaste. term.enviar lo pone quien abrió la terminal (camino o fechoría) y devuelve
// { bien, final, html }: final = se acabó la sesión (bien o con la alarma sonando).
async function enviarTerm(valor, p) {
  term.lineas.push('<div class="gris">Comprobando…</div>');
  pintarTerm(p);
  let res;
  try { res = await term.enviar(valor); } catch (er) { res = { bien: false, final: false, html: `✗ ${esc(er.message)}` }; }
  term.lineas.pop();
  if (!res) return;
  term.lineas.push(`<div class="${res.bien ? "bien" : "mal"}">${res.html}</div>`);
  if (res.extra) term.lineas.push(`<div class="gris">${res.extra}</div>`);
  sonar(res.bien ? "premio" : "incorrecto"); vibrar(res.bien ? [30, 40, 80] : [80, 40, 80]);
  if (res.final) { term.listo = true; term.hasta = 0; }
}
function pintarTerm(p) {
  const o = $("ciTermOut"); if (!o) return;
  o.innerHTML = term.lineas.join("");
  o.scrollTop = o.scrollHeight;
  const pr = $("ciTermPrompt"); if (pr) pr.textContent = `${p.sistema.usuario || "invitado"}@${term.host}:${term.cwd}$`;
  const f = $("ciTermForm"); if (f) f.hidden = !!term.listo;
  const l = $("ciTermListo"); if (l) { l.hidden = !term.listo; l.textContent = term.textoListo || "Seguir en el mapa"; }
}
// La terminal del camino (niveles). Las fechorías usan la misma terminal con otras opciones (ver hackear).
function abrirTerminal(p, opc = {}) {
  if (abierto || !p?.sistema) return;
  abierto = true; teclas.clear(); sonar("abrir");
  const clave = opc.clave || `${datos.camino.tipo}-${datos.camino.nivel}`, sis = p.sistema;
  if (!term || term.clave !== clave) {
    const inicio = sis.inicio || "/";
    term = { clave, fs: sistemaFS(sis), cwd: inicio, inicio, host: sinTilde(sis.nombre.split("·")[0].trim()).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 18) || "servidor",
      lineas: [`<div class="gris">Conectado a ${esc(sis.nombre)}. Escribe <b>ayuda</b> para ver los comandos.</div>`], hist: [], hi: 0, listo: false,
      hasta: opc.segundos ? performance.now() + opc.segundos * 1000 : 0 };
  }
  term.textoListo = opc.textoListo; term.alListo = null;
  term.enviar = opc.enviar || (async (valor) => {
    const r = await avanzarCamino({ respuesta: valor });
    if (!r.ok) return { bien: false, final: false, html: `✗ ${esc(r.mensaje)}` };
    guardarDato(r.respuesta);
    return { bien: true, final: true, html: `✓ ACCESO CONCEDIDO · ${esc(p.etiqueta)}: <b>${esc(r.respuesta)}</b>`, extra: `Siguiente: ${esc(textoObjetivo(puntoActual()))}` };
  });
  const capa = $("ciCapa"); capa.hidden = false;
  capa.innerHTML = `<div class="ci-dialogo ci-term" data-c="${opc.tema || datos.camino?.tipo || "delincuente"}" role="dialog" aria-modal="true" aria-label="Terminal">
    <header><span class="ci-tienda-ico">${ICO.terminal}</span><div><small>${esc(opc.titulo || datos.camino.actual.titulo)} · Terminal</small><b>${esc(sis.nombre)}</b></div><b class="ci-term-reloj" id="ciTermReloj" hidden></b><button type="button" class="ci-x" data-cerrar aria-label="Cerrar">✕</button></header>
    ${opc.aviso ? `<p class="ci-term-aviso">${opc.aviso}</p>` : ""}
    <p class="ci-term-obj"><b>Objetivo:</b> ${esc(p.objetivo)}</p>
    <div class="ci-term-out" id="ciTermOut" aria-live="polite"></div>
    <form class="ci-term-in" id="ciTermForm" autocomplete="off"><span class="ci-term-prompt" id="ciTermPrompt"></span><input id="ciTermIn" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" aria-label="Escribe un comando">${movil() ? '<button type="submit" class="ci-enviar" aria-label="Enviar">↑</button>' : ""}</form>
    <div class="ci-term-atajos">${[["ayuda", "ayuda"], ["ls -a", "ls -a"], ["tablas", "tablas"], ["SELECT…", "SELECT * FROM "], ["pista", "pista"], ["enviar…", "enviar "]].map(([t, c]) => `<button type="button" data-cmd="${esc(c)}">${esc(t)}</button>`).join("")}</div>
    <button type="button" class="bj" id="ciTermListo" data-cerrar style="width:100%" hidden>Seguir en el mapa</button></div>`;
  {
    const grupo = document.createElement("div"); grupo.className = "ci-term-grupo";
    const out = $("ciTermOut"); out.before(grupo);
    [out, $("ciTermForm"), capa.querySelector(".ci-term-atajos")].forEach((x) => x && grupo.appendChild(x));
    bootPC(capa, grupo, { quien: sis.nombre.split("·")[0].trim(), principal: "terminal", rapido: !!term.prendido, equipo: "Equipo", auto: true });
    term.prendido = true;
  }
  pintarTerm(p);
  const inp = $("ciTermIn");
  setTimeout(() => inp?.focus(), 60);
  // la alarma: si te demoras adentro del sistema, suena sola
  clearInterval(abrirTerminal.reloj);
  if (term.hasta) abrirTerminal.reloj = setInterval(async () => {
    const r = $("ciTermReloj");
    if (!r || !term.hasta) { clearInterval(abrirTerminal.reloj); if (r) r.hidden = true; return; }
    const s = Math.max(0, Math.ceil((term.hasta - performance.now()) / 1000));
    r.hidden = false; r.textContent = `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; r.classList.toggle("poco", s <= 20);
    if (s <= 0 && !term.listo && !term.ocupado) {
      clearInterval(abrirTerminal.reloj);
      term.ocupado = true; await enviarTerm("", p); term.ocupado = false; pintarTerm(p);
    }
  }, 250);
  $("ciTermForm").onsubmit = async (e) => {
    e.preventDefault();
    const linea = inp.value; if (!linea.trim() || term.ocupado) return;
    term.hist.push(linea); term.hi = term.hist.length; inp.value = "";
    term.ocupado = true;
    await ejecutarTerm(linea, p);
    term.ocupado = false;
    pintarTerm(p);
    if (!term.listo) inp.focus();
  };
  inp.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === "ArrowUp" && term.hist.length) { e.preventDefault(); term.hi = Math.max(0, term.hi - 1); inp.value = term.hist[term.hi]; }
    if (e.key === "ArrowDown" && term.hist.length) { e.preventDefault(); term.hi = Math.min(term.hist.length, term.hi + 1); inp.value = term.hist[term.hi] || ""; }
    if (e.key === "Escape") cerrar();
  };
  capa.onclick = async (e) => {
    if (e.target.closest("#ciTermListo") && term.alListo) { const f = term.alListo; term.alListo = null; cerrar(); f(); return; }
    if (e.target.closest("[data-cerrar]")) { cerrar(); return; }
    const b2 = e.target.closest("[data-cmd]");
    if (b2) {
      const c = b2.dataset.cmd;
      if (c.endsWith(" ")) { inp.value = c; inp.focus(); return; }
      if (term.ocupado) return;
      term.ocupado = true; await ejecutarTerm(c, p); term.ocupado = false; pintarTerm(p);
    }
  };
}

// ------------------------------------------------------------ pantalla completa y celular en horizontal ----
// Se usa la pantalla completa del navegador cuando existe; en iPhone (que no la tiene para páginas) el juego igual
// ocupa toda la pantalla con CSS. En celulares se intenta girar a horizontal.
const enPantalla = () => document.body.classList.contains("ci-full");
// En celulares que no dejan bloquear la orientación (iPhone, o con el giro automático apagado), el juego se gira
// con CSS: tú solo volteas el celular. Si el celular ya está en horizontal, no se gira nada.
function ajustarGiro() {
  const girar = enPantalla() && TACTIL && innerHeight > innerWidth;
  if (document.body.classList.contains("ci-girar") !== girar) {
    document.body.classList.toggle("ci-girar", girar);
    setTimeout(() => { camPrev = ""; window.dispatchEvent(new Event("ci-medir")); }, 60);
  }
}
addEventListener("resize", ajustarGiro);
addEventListener("orientationchange", () => setTimeout(ajustarGiro, 250));
// si giras el celular a horizontal, la ciudad ocupa toda la pantalla sola
matchMedia("(orientation:landscape) and (max-height:540px)").addEventListener?.("change", (m) => { if (m.matches && TACTIL && E.ciVista?.isConnected && !enPantalla()) pantallaCompleta(true, false); });
async function pantallaCompleta(si, nativa = true) {
  const raiz = document.documentElement;
  if (si) {
    document.body.classList.add("ci-full");
    document.querySelectorAll(".aviso").forEach((x) => { if (/pantalla completa/i.test(x.textContent)) x.remove(); });
    ajustarGiro();
    if (nativa) try { if (raiz.requestFullscreen && !document.fullscreenElement) await raiz.requestFullscreen({ navigationUI: "hide" }); else if (raiz.webkitRequestFullscreen) raiz.webkitRequestFullscreen(); } catch { /* el CSS ya lo cubre */ }
    if (TACTIL && nativa) { try { await screen.orientation?.lock?.("landscape"); } catch { /* algunos celulares no dejan: el juego se gira con CSS */ } }
    setTimeout(ajustarGiro, 300);
  } else {
    document.body.classList.remove("ci-full", "ci-girar");
    try { if (document.fullscreenElement) await document.exitFullscreen(); else if (document.webkitFullscreenElement) document.webkitExitFullscreen(); } catch { /* nada */ }
    try { screen.orientation?.unlock?.(); } catch { /* nada */ }
  }
  const b2 = $("ciPantalla");
  if (b2) { b2.innerHTML = enPantalla() ? ICO.reducir : ICO.ampliar; b2.title = enPantalla() ? "Salir de pantalla completa" : "Pantalla completa"; }
  camPrev = "";
  setTimeout(() => { E.ciVista?.focus(); }, 50);
}
function conectarPantalla() {
  $("ciPantalla").onclick = () => pantallaCompleta(!enPantalla());
  $("ciRestaurar").onclick = () => { if (abierto) cerrar(); restaurarPersonaje(); $("ciVista")?.focus(); };
  $("ciManual").onclick = () => { if (abierto) cerrar(); abrirManual(); };
  try { if (!localStorage.getItem("cc-ciudad-manual")) { localStorage.setItem("cc-ciudad-manual", "1"); setTimeout(() => { if (!abierto) abrirManual(); }, 1200); } } catch { /* sin almacenamiento */ }
  const alSalir = () => { if (!document.fullscreenElement && !document.webkitFullscreenElement && enPantalla() && document.fullscreenEnabled) pantallaCompleta(false); };
  document.addEventListener("fullscreenchange", alSalir);
  document.addEventListener("webkitfullscreenchange", alSalir);
  if (TACTIL && !enPantalla()) {
    if (matchMedia("(orientation:landscape) and (max-height:540px)").matches) pantallaCompleta(true, false);
    else setTimeout(() => { if (!enPantalla()) aviso("Toca pantalla completa (arriba): la ciudad se pone en horizontal. Voltea el celular."); }, 1800);
  }
}

// -------------------------------------------------------------------------------------- controles ----
const TECLA = { ArrowUp: "arriba", KeyW: "arriba", ArrowDown: "abajo", KeyS: "abajo", ArrowLeft: "izquierda", KeyA: "izquierda", ArrowRight: "derecha", KeyD: "derecha" };
addEventListener("keydown", (e) => {
  if (abierto) { if (e.key === "Escape" && !arrestando) cerrar(); else if (e.code === "KeyM" && $("ciCapa").querySelector(".ci-mapa")) cerrar(); return; }
  if (/input|textarea|select/i.test(document.activeElement?.tagName || "")) return;
  if (!datos) return;
  if (sala && e.key === "Escape") { salirSala(); return; }
  if (TECLA[e.code]) { teclas.add(TECLA[e.code]); e.preventDefault(); }
  if (e.code === "KeyE" || e.key === "Enter" || e.code === "Space") { interactuar(); e.preventDefault(); }
  if (e.code === "KeyF") { if (!sala) subirBajar(); e.preventDefault(); }
  if (e.code === "KeyM") { if (!sala) abrirMapa(); e.preventDefault(); }
  if (e.code === "KeyH") pitar();
  if (e.code === "KeyT" || e.key === "/") { abrirChat(); e.preventDefault(); }
});
addEventListener("keyup", (e) => { if (TECLA[e.code]) teclas.delete(TECLA[e.code]); });
addEventListener("blur", () => teclas.clear());
addEventListener("pagehide", () => { guardarPos(); try { fetch("/api/ciudad/salir", { method: "POST", keepalive: true, credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRFToken": (document.cookie.match(/(?:^|; )csrftoken=([^;]+)/) || [])[1] || "" }, body: "{}" }); } catch { /* nada */ } });
// joystick táctil: empujas hacia donde quieras caminar; cuanto más lejos del centro, más rápido
const joyMover = (j, e) => {
  const r = j.getBoundingClientRect(), R = r.width / 2 * .72;
  let sx = (e.clientX - (r.left + r.width / 2)) / R, sy = (e.clientY - (r.top + r.height / 2)) / R;   // empuje en la pantalla
  const L = Math.hypot(sx, sy); if (L > 1) { sx /= L; sy /= L; }
  // Si el juego está girado 90° (celular de pie con el juego en horizontal), el mundo gira con él: la pantalla
  // (x, y) corresponde al mundo (y, -x). Así el personaje va hacia donde empujas.
  const girado = document.body.classList.contains("ci-girar");
  const x = girado ? sy : sx, y = girado ? -sx : sy;
  joy.x = Math.abs(x) < .15 ? 0 : x; joy.y = Math.abs(y) < .15 ? 0 : y;
  j.querySelector(".ci-joy-palo").style.transform = `translate(${x * R}px,${y * R}px)`;
};
caja.addEventListener("pointerdown", (e) => {
  const j = e.target.closest("#ciJoy");
  if (!j) return;
  e.preventDefault(); j.setPointerCapture?.(e.pointerId); joy.on = true; joyMover(j, e);
  const mueve = (ev) => joyMover(j, ev);
  const fin = () => {
    joy = { on: false, x: 0, y: 0 }; j.querySelector(".ci-joy-palo").style.transform = "";
    j.removeEventListener("pointermove", mueve); j.removeEventListener("pointerup", fin); j.removeEventListener("pointercancel", fin);
  };
  j.addEventListener("pointermove", mueve); j.addEventListener("pointerup", fin); j.addEventListener("pointercancel", fin);
});
caja.addEventListener("click", (e) => {
  const otro = e.target.closest("[data-otro]");
  if (otro) { fichaJugador(Number(otro.dataset.otro)); return; }
  if (e.target.closest("#ciBtnChat")) { alternarChat(); return; }
  if (e.target.closest("#ciHistChip")) { const hp = puntoActual(); if (hp?.cap.camino && hp.paso.tipo === "consola" && !abierto) abrirTerminal(hp.paso); else panelHistoria(); return; }
  if (e.target.closest("[data-salir-carrera]")) { salirCarrera(); return; }
  if (e.target.closest("#ciHablar")) interactuar();
  else if (e.target.closest("#ciSubir")) subirBajar();
  else if (e.target.closest("#ciBtnMapa")) abrirMapa();
  else if (e.target.closest("[data-cafe]")) tomarCafe();
  else if (e.target.closest("[data-cien]")) abrirCien();
  else if (e.target.closest("[data-online]")) abrirOnline();
  else if (e.target.closest(".ci-sala-cosa.cerca") || e.target.closest(".ci-entrega")) interactuar();
  else if (e.target.closest(".ci-npc.cerca,.ci-tienda.cerca,.ci-parqueado.cerca")) interactuar();
  else if (e.target.closest("#ciAuto") && !enAuto) subirBajar();
});

cargar();
