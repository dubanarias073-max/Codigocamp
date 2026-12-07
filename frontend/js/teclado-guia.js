// ⌨️ Teclado guía para las carreras (como Mecanet): dibuja TU teclado físico —con la distribución que de verdad tiene
// tu equipo (español latinoamericano, de España o inglés; Windows o Mac)—, ilumina la próxima tecla con el color del
// dedo que debe pulsarla (y el Shift o la tilde si hacen falta) y muestra las manos con ese dedo marcado.
// En el celular no se muestra: ahí se usa el teclado del propio dispositivo.

const FILAS = [
  ["Backquote", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0", "Minus", "Equal", "Backspace"],
  ["Tab", "KeyQ", "KeyW", "KeyE", "KeyR", "KeyT", "KeyY", "KeyU", "KeyI", "KeyO", "KeyP", "BracketLeft", "BracketRight", "Enter"],
  ["CapsLock", "KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Semicolon", "Quote", "Backslash"],
  ["ShiftLeft", "IntlBackslash", "KeyZ", "KeyX", "KeyC", "KeyV", "KeyB", "KeyN", "KeyM", "Comma", "Period", "Slash", "ShiftRight"],
  ["Mods1", "Mods2", "Mods3", "Space", "Mods4", "Mods5"],
];
const ANCHO = { Backspace: 2, Tab: 1.5, Enter: 1.5, CapsLock: 1.8, Backslash: 1.2, ShiftLeft: 1.3, ShiftRight: 2.5, Space: 6.4, Mods1: 1.4, Mods2: 1.3, Mods3: 1.4, Mods4: 1.4, Mods5: 1.4 };
// Letras: igual en todas. Lo demás depende de la distribución: [normal, con Shift, con AltGr/Option]
const LETRAS = "qwertyuiopasdfghjklzxcvbnm";
const DIST = {
  latam: { nombre: "Español (Latinoamérica)", teclas: {
    Backquote: ["|", "°", "¬"], Digit1: ["1", "!"], Digit2: ["2", "\""], Digit3: ["3", "#"], Digit4: ["4", "$"], Digit5: ["5", "%"], Digit6: ["6", "&"], Digit7: ["7", "/"],
    Digit8: ["8", "("], Digit9: ["9", ")"], Digit0: ["0", "="], Minus: ["'", "?", "\\"], Equal: ["¿", "¡"], BracketLeft: ["´", "¨"], BracketRight: ["+", "*", "~"],
    Semicolon: ["ñ", "Ñ"], Quote: ["{", "[", "^"], Backslash: ["}", "]", "`"], IntlBackslash: ["<", ">"], Comma: [",", ";"], Period: [".", ":"], Slash: ["-", "_"], KeyQ: ["q", "Q", "@"],
  }, muertas: { "´": "BracketLeft", "¨": "BracketLeft+" } },
  es: { nombre: "Español (España)", teclas: {
    Backquote: ["º", "ª", "\\"], Digit1: ["1", "!", "|"], Digit2: ["2", "\"", "@"], Digit3: ["3", "·", "#"], Digit4: ["4", "$", "~"], Digit5: ["5", "%"], Digit6: ["6", "&", "¬"], Digit7: ["7", "/"],
    Digit8: ["8", "("], Digit9: ["9", ")"], Digit0: ["0", "="], Minus: ["'", "?"], Equal: ["¡", "¿"], BracketLeft: ["`", "^", "["], BracketRight: ["+", "*", "]"],
    Semicolon: ["ñ", "Ñ"], Quote: ["´", "¨", "{"], Backslash: ["ç", "Ç", "}"], IntlBackslash: ["<", ">"], Comma: [",", ";"], Period: [".", ":"], Slash: ["-", "_"], KeyE: ["e", "E", "€"],
  }, muertas: { "´": "Quote", "¨": "Quote+" } },
  us: { nombre: "Inglés (EE. UU.)", teclas: {
    Backquote: ["`", "~"], Digit1: ["1", "!"], Digit2: ["2", "@"], Digit3: ["3", "#"], Digit4: ["4", "$"], Digit5: ["5", "%"], Digit6: ["6", "^"], Digit7: ["7", "&"], Digit8: ["8", "*"],
    Digit9: ["9", "("], Digit0: ["0", ")"], Minus: ["-", "_"], Equal: ["=", "+"], BracketLeft: ["[", "{"], BracketRight: ["]", "}"], Semicolon: [";", ":"], Quote: ["'", "\""],
    Backslash: ["\\", "|"], Comma: [",", "<"], Period: [".", ">"], Slash: ["/", "?"],
  }, muertas: {}, sinIso: true },
};
// Dedo de cada tecla (como en Mecanet): 0-3 mano izquierda (meñique→índice), 4-7 derecha (índice→meñique), 8 pulgares
const DEDO = {};
[["Backquote Digit1 Tab KeyQ CapsLock KeyA ShiftLeft IntlBackslash KeyZ", 0], ["Digit2 KeyW KeyS KeyX", 1], ["Digit3 KeyE KeyD KeyC", 2],
  ["Digit4 Digit5 KeyR KeyT KeyF KeyG KeyV KeyB", 3], ["Digit6 Digit7 KeyY KeyU KeyH KeyJ KeyN KeyM", 4], ["Digit8 KeyI KeyK Comma", 5], ["Digit9 KeyO KeyL Period", 6],
  ["Digit0 Minus Equal Backspace KeyP BracketLeft BracketRight Semicolon Quote Backslash Enter Slash ShiftRight", 7], ["Space", 8]]
  .forEach(([ks, d]) => ks.split(" ").forEach((k) => { DEDO[k] = d; }));
const COLOR_DEDO = ["#f472b6", "#fb923c", "#facc15", "#4ade80", "#22d3ee", "#60a5fa", "#a78bfa", "#e879f9", "#f87171"];
const NOMBRE_DEDO = ["meñique izquierdo", "anular izquierdo", "medio izquierdo", "índice izquierdo", "índice derecho", "medio derecho", "anular derecho", "meñique derecho", "pulgar"];
const BASE = new Set(["KeyF", "KeyJ"]);   // las teclas con relieve

const esMac = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
/** ¿Hay que mostrarlo? Solo con teclado físico (computador o tableta con teclado). */
export const conTecladoFisico = () => !matchMedia("(pointer: coarse)").matches || matchMedia("(any-pointer: fine)").matches;

/** Distribución real del teclado: la API del navegador si existe; si no, según el idioma del equipo. */
async function detectar() {
  const idioma = (navigator.languages?.[0] || navigator.language || "es").toLowerCase();
  let clave = idioma.startsWith("es-es") ? "es" : idioma.startsWith("es") ? "latam" : "us";
  let mapa = null;
  try {
    mapa = await navigator.keyboard?.getLayoutMap?.();
    if (mapa?.size) {
      if (mapa.get("Semicolon") === "ñ") clave = mapa.get("Quote") === "{" || mapa.get("Backquote") === "|" ? "latam" : "es";
      else if (mapa.get("Semicolon") === ";") clave = "us";
    }
  } catch { /* el navegador no deja leerla: nos quedamos con el idioma */ }
  return { clave, mapa };
}

function construir(dist, mapa) {
  const etiquetas = {}, alcance = {};
  for (const f of FILAS) for (const code of f) {
    if (code.startsWith("Key")) {
      const l = mapa?.get(code) || code.slice(3).toLowerCase();
      etiquetas[code] = [l, l.toUpperCase(), dist.teclas[code]?.[2]];
    } else if (dist.teclas[code]) {
      const t = [...dist.teclas[code]];
      if (mapa?.get(code) && !"´`¨^".includes(mapa.get(code))) t[0] = mapa.get(code);
      etiquetas[code] = t;
    }
  }
  // de qué tecla sale cada carácter: { code, shift, altgr, muerta }
  for (const [code, [n, s, a]] of Object.entries(etiquetas)) {
    if (n && !alcance[n]) alcance[n] = { code };
    if (s && !alcance[s]) alcance[s] = { code, shift: true };
    if (a && !alcance[a]) alcance[a] = { code, altgr: true };
  }
  alcance[" "] = { code: "Space" }; alcance["\n"] = { code: "Enter" };
  // vocales con tilde: primero la tecla de la tilde y luego la vocal
  const tilde = dist.muertas["´"], dieresis = dist.muertas["¨"];
  for (const v of "aeiouAEIOU") {
    const t = "áéíóúÁÉÍÓÚ"["aeiouAEIOU".indexOf(v)];
    if (tilde && !alcance[t]) alcance[t] = { ...alcance[v], muerta: { code: tilde.replace("+", ""), shift: tilde.endsWith("+") } };
  }
  if (dieresis && !alcance["ü"]) alcance["ü"] = { ...alcance.u, muerta: { code: dieresis.replace("+", ""), shift: dieresis.endsWith("+") } };
  return { etiquetas, alcance };
}

function manos() {
  // dos manos sencillas: 4 dedos y el pulgar; se ilumina el que toca
  const dedo = (x, y, h, d) => `<rect class="tg-dedo" data-d="${d}" x="${x}" y="${y}" width="13" height="${h}" rx="6.5"/>`;
  const izq = [[6, 22, 30, 0], [22, 10, 40, 1], [38, 4, 46, 2], [54, 10, 40, 3]].map(([x, y, h, d]) => dedo(x, y, h, d)).join("");
  const der = [[94, 10, 40, 4], [110, 4, 46, 5], [126, 10, 40, 6], [142, 22, 30, 7]].map(([x, y, h, d]) => dedo(x, y, h, d)).join("");
  return `<svg class="tg-manos" viewBox="0 0 162 84" aria-hidden="true"><path class="tg-palma" d="M4 44h64v26a14 14 0 0 1-14 14H18A14 14 0 0 1 4 70z"/><path class="tg-palma" d="M92 44h64v26a14 14 0 0 1-14 14h-36a14 14 0 0 1-14-14z"/>
    ${izq}${der}<rect class="tg-dedo" data-d="8" x="66" y="46" width="12" height="28" rx="6" transform="rotate(-30 72 60)"/><rect class="tg-dedo" data-d="8" x="84" y="46" width="12" height="28" rx="6" transform="rotate(30 90 60)"/></svg>`;
}

const CSS = `.tg{margin:10px auto 0;max-width:820px;user-select:none}
.tg-info{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:6px;font-size:13px;color:var(--sub,#64748b)}
.tg-info b{color:inherit}.tg-dedo-txt{display:inline-flex;align-items:center;gap:6px;font-weight:800}.tg-dedo-txt i{width:12px;height:12px;border-radius:50%;display:inline-block}
.tg-cuerpo{display:grid;grid-template-columns:1fr 150px;gap:12px;align-items:center}
.tg-teclado{background:linear-gradient(180deg,#d6dae1,#c3c8d1);border-radius:14px;padding:8px;box-shadow:inset 0 1px 0 #fff,0 6px 18px rgba(15,23,42,.18);display:grid;gap:5px}
html[data-tema=oscuro] .tg-teclado{background:linear-gradient(180deg,#2a2f3a,#1d212a);box-shadow:inset 0 1px 0 rgba(255,255,255,.06),0 6px 18px rgba(0,0,0,.4)}
.tg-fila{display:flex;gap:5px}
.tg-k{flex:var(--w,1) 1 0;min-width:0;height:38px;border-radius:7px;background:#fdfdfe;color:#1f2937;box-shadow:0 2px 0 #9aa1ad;display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;
  padding:3px 5px;font:600 12px/1 system-ui,-apple-system,"Segoe UI",sans-serif;position:relative;transition:transform .05s,background .12s,box-shadow .12s;border-bottom:3px solid var(--dc,transparent)}
html[data-tema=oscuro] .tg-k{background:#3a404c;color:#e5e7eb;box-shadow:0 2px 0 #111318}
.tg-k .s{font-size:9.5px;opacity:.6}.tg-k .a{position:absolute;right:4px;bottom:3px;font-size:9px;opacity:.5}.tg-k .n{font-size:13px}
.tg-k.letra{align-items:center;justify-content:center;font-size:14px;text-transform:uppercase}
.tg-k.mod{font-size:10.5px;color:#4b5563;background:#eceef2;justify-content:flex-end}html[data-tema=oscuro] .tg-k.mod{background:#2f3540;color:#aab1bd}
.tg-k.base::after{content:"";position:absolute;bottom:5px;left:50%;width:9px;height:2px;margin-left:-4.5px;border-radius:2px;background:currentColor;opacity:.5}
.tg-k.toca{background:var(--dc);color:#0b1220;box-shadow:0 0 0 3px color-mix(in srgb,var(--dc) 45%,transparent),0 2px 0 rgba(0,0,0,.25);animation:tgLate 1s ease-in-out infinite}
.tg-k.toca .s,.tg-k.toca .a{opacity:.8}
.tg-k.antes{background:color-mix(in srgb,var(--dc) 55%,#fff);color:#0b1220;outline:2px dashed var(--dc);outline-offset:1px}
.tg-k.pulsa{transform:translateY(2px);box-shadow:0 0 0 #9aa1ad}.tg-k.mal{background:#fecaca!important;color:#991b1b!important;animation:tgMal .25s}
@keyframes tgLate{50%{filter:brightness(1.12)}}@keyframes tgMal{25%{transform:translateX(-2px)}75%{transform:translateX(2px)}}
.tg-manos{width:150px}.tg-palma{fill:#e2e8f0;stroke:#94a3b8;stroke-width:1.5}html[data-tema=oscuro] .tg-palma{fill:#2f3540;stroke:#4b5563}
.tg-dedo{fill:#f1f5f9;stroke:#94a3b8;stroke-width:1.5;transition:fill .15s}html[data-tema=oscuro] .tg-dedo{fill:#3a404c;stroke:#4b5563}
.tg-dedo.on{fill:var(--dc);stroke:#0b1220}
@media (max-width:720px){.tg-cuerpo{grid-template-columns:1fr}.tg-manos{display:none}.tg-k{height:32px;font-size:10px;padding:2px 3px}}`;
let cssPuesto = false;

/** Crea la guía dentro de `caja`. Devuelve { siguiente(caracter), pulsar(code, bien), destruir() }. */
export async function crearGuia(caja, { dedos = true } = {}) {
  if (!cssPuesto) { cssPuesto = true; const st = document.createElement("style"); st.textContent = CSS; document.head.append(st); }
  const { clave, mapa } = await detectar();
  const dist = DIST[clave];
  const { etiquetas, alcance } = construir(dist, mapa);
  const mac = esMac();
  const MODS = mac ? ["fn", "⌃ control", "⌥ option", "⌘ command", "⌥ option"] : ["Ctrl", "⊞", "Alt", "AltGr", "Ctrl"];
  const ESP = { Backspace: "⌫", Tab: "⇥ Tab", Enter: "↵ Enter", CapsLock: mac ? "⇪ caps" : "Bloq Mayús", ShiftLeft: "⇧ Shift", ShiftRight: "⇧ Shift", Space: "" };
  const tecla = (code) => {
    if (code === "IntlBackslash" && dist.sinIso) return "";
    const d = DEDO[code];
    const st = `style="--w:${ANCHO[code] || 1};${d !== undefined ? `--dc:${COLOR_DEDO[d]}` : ""}"`;
    if (code.startsWith("Mods")) return `<span class="tg-k mod" ${st}>${MODS[Number(code.slice(4)) - 1]}</span>`;
    if (ESP[code] !== undefined) return `<span class="tg-k mod" data-c="${code}" ${st}>${ESP[code]}</span>`;
    const [n, s, a] = etiquetas[code] || ["", ""];
    const esc = (x) => String(x ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
    if (code.startsWith("Key")) return `<span class="tg-k letra${BASE.has(code) ? " base" : ""}" data-c="${code}" ${st}>${esc(n)}${a ? `<span class="a">${esc(a)}</span>` : ""}</span>`;
    return `<span class="tg-k" data-c="${code}" ${st}><span class="s">${esc(s)}</span><span class="n">${esc(n)}</span>${a ? `<span class="a">${esc(a)}</span>` : ""}</span>`;
  };
  caja.innerHTML = `<div class="tg"><div class="tg-info"><span class="tg-dedo-txt" id="tgDedo"></span><small>⌨️ ${dist.nombre} · ${mac ? "Mac" : "Windows / Linux"}</small></div>
    <div class="tg-cuerpo"><div class="tg-teclado">${FILAS.map((f) => `<div class="tg-fila">${f.map(tecla).join("")}</div>`).join("")}</div>${dedos ? manos() : ""}</div></div>`;
  const $k = (code) => caja.querySelector(`.tg-k[data-c="${code}"]`);
  return {
    distribucion: clave,
    /** Ilumina lo que hay que pulsar para escribir `c` (y el Shift o la tilde antes). */
    siguiente(c) {
      caja.querySelectorAll(".tg-k.toca,.tg-k.antes").forEach((k) => k.classList.remove("toca", "antes"));
      caja.querySelectorAll(".tg-dedo.on").forEach((k) => k.classList.remove("on"));
      const info = caja.querySelector("#tgDedo");
      const a = c == null ? null : alcance[c] || alcance[c.toLowerCase()];
      if (!a) { if (info) info.innerHTML = c ? `Escribe <b>${c === " " ? "espacio" : c}</b>` : ""; return; }
      const d = DEDO[a.code];
      $k(a.code)?.classList.add("toca");
      if (a.shift) $k(d <= 3 ? "ShiftRight" : "ShiftLeft")?.classList.add("antes");
      if (a.muerta) $k(a.muerta.code)?.classList.add("antes");
      if (a.muerta?.shift) $k(DEDO[a.muerta.code] <= 3 ? "ShiftRight" : "ShiftLeft")?.classList.add("antes");
      caja.querySelectorAll(`.tg-dedo[data-d="${d}"]`).forEach((x) => { x.classList.add("on"); x.style.setProperty("--dc", COLOR_DEDO[d]); });
      if (info) {
        const pasos = [a.muerta ? "primero la tilde" : "", a.shift ? "con Shift" : "", a.altgr ? (mac ? "con Option" : "con AltGr") : ""].filter(Boolean).join(", ");
        info.innerHTML = `<i style="background:${COLOR_DEDO[d]}"></i>Usa el <b>${NOMBRE_DEDO[d]}</b>${pasos ? ` · ${pasos}` : ""}`;
      }
    },
    /** Hunde la tecla que pulsaste (roja si no era la correcta). */
    pulsar(code, bien = true) {
      const k = $k(code); if (!k) return;
      k.classList.remove("mal"); void k.offsetWidth;
      k.classList.add("pulsa"); if (!bien) k.classList.add("mal");
      setTimeout(() => k.classList.remove("pulsa"), 110);
    },
    destruir() { caja.innerHTML = ""; },
  };
}

/** Qué dedo escribe un carácter (con la distribución latinoamericana; sirve para el informe de errores). */
let alcanceBase = null;
export function dedoDeCaracter(c) {
  alcanceBase = alcanceBase || construir(DIST.latam, null).alcance;
  const a = alcanceBase[c] || alcanceBase[String(c).toLowerCase()] || alcanceBase[String(c).normalize("NFD")[0]?.toLowerCase()];
  return a ? { dedo: DEDO[a.code], nombre: NOMBRE_DEDO[DEDO[a.code]], color: COLOR_DEDO[DEDO[a.code]] } : null;
}
