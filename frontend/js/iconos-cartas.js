// 🃏 Ilustraciones originales de las cartas del álbum (conceptos y leyendas), en el estilo de CódigoCamp:
// trazos de neón sobre fondo oscuro, sin emojis ni logos de marcas. Cada leyenda se dibuja con su proyecto más
// conocido (no con su cara). iconoCarta(clave, tam) devuelve el <svg> o null si la carta no tiene dibujo propio.
let n = 0;
const C = { cian: "#5ef2ff", lima: "#b8ff3c", rosa: "#ff5ec4", oro: "#ffd166", nar: "#ff9d1c", lila: "#a78bfa", rojo: "#ff5a6e", azul: "#60a5fa" };
const t = (x, y, s, txt, f = C.cian, w = 900) => `<text x="${x}" y="${y}" font-size="${s}" font-weight="${w}" fill="${f}" text-anchor="middle" font-family="ui-monospace,Menlo,Consolas,monospace">${txt}</text>`;

const DIBUJOS = {
  // ------------------------------------------------------------------ conceptos
  "concepto:variable": () => `<path d="M14 26l18-9 18 9v20l-18 9-18-9z" fill="#1b2b52" stroke="${C.cian}" stroke-width="2.5" stroke-linejoin="round"/><path d="M14 26l18 9 18-9M32 35v20" stroke="${C.cian}" stroke-width="2" fill="none" opacity=".7"/>
    <rect x="20" y="8" width="24" height="9" rx="3" fill="${C.lima}"/>${t(32, 15.5, 7, "edad", "#0b1220")}${t(32, 49, 9, "17", C.lima)}`,
  "concepto:condicional": () => `<path d="M32 56V34M32 34L16 16M32 34l16-18" stroke="${C.cian}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M10 18l6-4 2 7M54 18l-6-4-2 7" stroke="${C.cian}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="20" y="40" width="24" height="12" rx="6" fill="#1b2b52" stroke="${C.oro}" stroke-width="2"/>${t(32, 49, 8, "if", C.oro)}<circle cx="13" cy="12" r="3" fill="${C.lima}"/><circle cx="51" cy="12" r="3" fill="${C.rojo}"/>`,
  "concepto:bucle": () => `<path d="M46 22a16 16 0 1 0 4 14" stroke="${C.lima}" stroke-width="4.5" fill="none" stroke-linecap="round"/><path d="M44 12l3 11-11 1" stroke="${C.lima}" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${t(32, 38, 10, "for", C.cian)}`,
  "concepto:funcion": () => `<rect x="10" y="14" width="44" height="36" rx="9" fill="#1b2b52" stroke="${C.lila}" stroke-width="2.5"/>${t(32, 37, 13, "f(x)", C.lila)}<path d="M2 32h8M54 32h8" stroke="${C.cian}" stroke-width="3" stroke-linecap="round"/><circle cx="3" cy="32" r="2.5" fill="${C.cian}"/><path d="M58 28l4 4-4 4" stroke="${C.cian}" stroke-width="2.5" fill="none" stroke-linecap="round"/>`,
  "concepto:lista": () => [0, 1, 2, 3].map((k) => `<rect x="12" y="${10 + k * 12}" width="40" height="9" rx="3" fill="#1b2b52" stroke="${[C.cian, C.lima, C.oro, C.rosa][k]}" stroke-width="2"/>${t(17, 17 + k * 12, 6.5, k, [C.cian, C.lima, C.oro, C.rosa][k])}<path d="M23 ${14.5 + k * 12}h${22 - k * 4}" stroke="#fff" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"/>`).join(""),
  "concepto:diccionario": () => `<rect x="6" y="14" width="22" height="12" rx="4" fill="${C.oro}"/>${t(17, 23, 7, "id", "#0b1220")}<rect x="6" y="36" width="22" height="12" rx="4" fill="${C.oro}"/>${t(17, 45, 7, "pais", "#0b1220")}
    <path d="M30 20h8M30 42h8" stroke="${C.cian}" stroke-width="2.5"/><path d="M36 17l3 3-3 3M36 39l3 3-3 3" stroke="${C.cian}" stroke-width="2.2" fill="none"/><rect x="40" y="14" width="18" height="12" rx="4" fill="#1b2b52" stroke="${C.cian}" stroke-width="2"/>${t(49, 23, 7, "7")}
    <rect x="40" y="36" width="18" height="12" rx="4" fill="#1b2b52" stroke="${C.cian}" stroke-width="2"/>${t(49, 45, 7, "CO")}`,
  "concepto:cadena": () => `${t(11, 30, 20, "“", C.rosa)}${t(53, 46, 20, "”", C.rosa)}${[["H", 0], ["o", 1], ["l", 2], ["a", 3]].map(([l, k]) => `<rect x="${14 + k * 9.5}" y="24" width="8.5" height="14" rx="2" fill="#1b2b52" stroke="${C.cian}" stroke-width="1.5"/>${t(18.3 + k * 9.5, 34.5, 9, l)}`).join("")}<path d="M14 44q18 6 37 0" stroke="${C.cian}" stroke-opacity=".5" stroke-width="2" fill="none" stroke-dasharray="2 3"/>`,
  "concepto:booleano": () => `<rect x="8" y="12" width="48" height="18" rx="9" fill="#14321b" stroke="${C.lima}" stroke-width="2"/><circle cx="47" cy="21" r="6.5" fill="${C.lima}"/>${t(24, 24.5, 7, "true", C.lima)}
    <rect x="8" y="36" width="48" height="18" rx="9" fill="#3a1220" stroke="${C.rojo}" stroke-width="2"/><circle cx="17" cy="45" r="6.5" fill="${C.rojo}"/>${t(39, 48.5, 7, "false", C.rojo)}`,
  "concepto:comentario": () => `<path d="M10 12h44a5 5 0 0 1 5 5v22a5 5 0 0 1-5 5H28l-12 10v-10h-6a5 5 0 0 1-5-5V17a5 5 0 0 1 5-5z" fill="#1b2b52" stroke="${C.cian}" stroke-width="2.5" stroke-linejoin="round"/>${t(20, 33, 12, "//", "#94a3b8")}<path d="M30 26h18M30 33h12" stroke="#94a3b8" stroke-width="3" stroke-linecap="round"/>`,
  "concepto:error": () => `<ellipse cx="32" cy="36" rx="12" ry="15" fill="#3a1220" stroke="${C.rojo}" stroke-width="2.5"/><path d="M32 22v29" stroke="${C.rojo}" stroke-width="2"/><circle cx="32" cy="18" r="7" fill="#3a1220" stroke="${C.rojo}" stroke-width="2.5"/>
    <path d="M27 12l-4-6M37 12l4-6M20 30H10M20 40H9M22 49l-8 6M44 30h10M44 40h11M42 49l8 6" stroke="${C.rojo}" stroke-width="2.5" stroke-linecap="round"/><circle cx="29" cy="17" r="1.6" fill="${C.oro}"/><circle cx="35" cy="17" r="1.6" fill="${C.oro}"/>`,
  "concepto:terminal": () => `<rect x="6" y="10" width="52" height="44" rx="6" fill="#05080f" stroke="${C.lima}" stroke-width="2.5"/><path d="M6 20h52" stroke="${C.lima}" stroke-opacity=".4" stroke-width="2"/><circle cx="12" cy="15" r="1.8" fill="${C.rojo}"/><circle cx="18" cy="15" r="1.8" fill="${C.oro}"/><circle cx="24" cy="15" r="1.8" fill="${C.lima}"/>
    <path d="M14 30l7 6-7 6" stroke="${C.lima}" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect class="ic-cursor" x="25" y="40" width="12" height="3.5" fill="${C.lima}"/>`,
  "concepto:html_etiqueta": () => `${t(32, 42, 22, "&lt;/&gt;", C.nar)}<path d="M8 50h48" stroke="${C.nar}" stroke-opacity=".4" stroke-width="2" stroke-dasharray="3 3"/>`,
  "concepto:clase": () => `<rect x="8" y="8" width="48" height="48" rx="4" fill="#0c2448" stroke="${C.azul}" stroke-width="2"/><path d="M8 20h48M8 38h48" stroke="${C.azul}" stroke-width="1.5"/>${t(32, 17, 8, "Perro", C.azul)}
    <path d="M14 27h22M14 33h16M14 45h28M14 51h18" stroke="#93c5fd" stroke-width="2.2" stroke-linecap="round" opacity=".8"/><path d="M8 8l6 0M50 8h6M8 56h6M50 56h6" stroke="#fff" stroke-width="2"/>`,
  "concepto:objeto": () => `<path d="M32 8l20 10v24L32 54 12 42V18z" fill="#1b2b52" stroke="${C.rosa}" stroke-width="2.5" stroke-linejoin="round"/><path d="M12 18l20 10 20-10M32 28v26" stroke="${C.rosa}" stroke-width="2" fill="none"/>
    <circle cx="22" cy="34" r="3" fill="${C.cian}"/><circle cx="22" cy="43" r="3" fill="${C.lima}"/><path d="M38 34l8-4M38 42l8-4" stroke="${C.oro}" stroke-width="2.5" stroke-linecap="round"/>`,
  "concepto:api": () => `<rect x="6" y="22" width="18" height="20" rx="4" fill="#1b2b52" stroke="${C.cian}" stroke-width="2.5"/><path d="M24 28h6M24 36h6" stroke="${C.cian}" stroke-width="3" stroke-linecap="round"/>
    <rect x="40" y="22" width="18" height="20" rx="4" fill="#1b2b52" stroke="${C.lima}" stroke-width="2.5"/><path d="M34 28h6M34 36h6" stroke="${C.lima}" stroke-width="3" stroke-linecap="round"/><path class="ic-chispa" d="M32 22l-3 8h5l-3 8" stroke="${C.oro}" stroke-width="2.5" fill="none" stroke-linejoin="round"/>`,
  "concepto:json": () => `${t(13, 44, 30, "{", C.oro)}${t(51, 44, 30, "}", C.oro)}<path d="M22 24h8M22 32h14M22 40h10" stroke="${C.cian}" stroke-width="3" stroke-linecap="round"/><path d="M33 24h9M39 32h4M35 40h7" stroke="${C.lima}" stroke-width="3" stroke-linecap="round"/>`,
  "concepto:sql": () => `<ellipse cx="32" cy="14" rx="20" ry="7" fill="#1b2b52" stroke="${C.cian}" stroke-width="2.5"/><path d="M12 14v34c0 4 9 7 20 7s20-3 20-7V14" fill="#1b2b52" stroke="${C.cian}" stroke-width="2.5"/>
    <path d="M12 26c0 4 9 7 20 7s20-3 20-7M12 38c0 4 9 7 20 7s20-3 20-7" stroke="${C.cian}" stroke-opacity=".6" stroke-width="2" fill="none"/>${t(32, 31, 7, "SELECT", C.lima)}`,
  "concepto:commit": () => `<path d="M4 32h56" stroke="${C.lila}" stroke-width="3"/><circle cx="14" cy="32" r="5" fill="#1b2b52" stroke="${C.lila}" stroke-width="2.5"/><circle cx="50" cy="32" r="5" fill="#1b2b52" stroke="${C.lila}" stroke-width="2.5"/>
    <circle cx="32" cy="32" r="10" fill="${C.lima}" stroke="#0b1220" stroke-width="2"/><path d="M27 32l3.5 3.5L37 28" stroke="#0b1220" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${t(32, 54, 7, "a1f3c9", "#94a3b8", 700)}`,
  "concepto:rama": () => `<path d="M18 56V8" stroke="${C.cian}" stroke-width="3.5"/><path d="M18 40c0-14 26-10 26-24" stroke="${C.lima}" stroke-width="3.5" fill="none"/><circle cx="18" cy="52" r="5" fill="#1b2b52" stroke="${C.cian}" stroke-width="2.5"/>
    <circle cx="18" cy="12" r="5" fill="#1b2b52" stroke="${C.cian}" stroke-width="2.5"/><circle cx="44" cy="14" r="5" fill="#1b2b52" stroke="${C.lima}" stroke-width="2.5"/>${t(48, 34, 6.5, "nueva", C.lima, 700)}`,
  "concepto:recursion": () => [0, 1, 2, 3].map((k) => `<rect x="${6 + k * 7}" y="${6 + k * 7}" width="${52 - k * 14}" height="${52 - k * 14}" rx="${8 - k}" fill="none" stroke="${[C.cian, C.lila, C.rosa, C.oro][k]}" stroke-width="2.5"/>`).join("") + t(32, 35.5, 7, "f()", C.oro),
  "concepto:compilador": () => `<g class="ic-gira"><circle cx="32" cy="32" r="11" fill="#1b2b52" stroke="${C.oro}" stroke-width="2.5"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<rect x="29.5" y="16" width="5" height="6" rx="1.2" fill="${C.oro}" transform="rotate(${a} 32 32)"/>`).join("")}<circle cx="32" cy="32" r="4" fill="${C.oro}"/></g>
    ${t(8, 15, 8, "if", C.cian)}${t(56, 58, 7, "0101", C.lima)}<path d="M6 22q4 10 12 10M46 32q10 0 12 14" stroke="#94a3b8" stroke-width="2" fill="none" stroke-dasharray="2 3"/>`,
  "concepto:asincronia": () => `<path d="M18 8h28M18 56h28" stroke="${C.lila}" stroke-width="4" stroke-linecap="round"/><path d="M21 10c0 14 22 14 22 22s-22 8-22 22M43 10c0 14-22 14-22 22s22 8 22 22" fill="#1b2b52" stroke="${C.lila}" stroke-width="2.5"/>
    <path d="M26 20h12l-6 6z" fill="${C.oro}"/><path d="M24 52q8-8 16 0z" fill="${C.oro}"/><circle cx="54" cy="20" r="4" fill="${C.lima}"/><path d="M52 20l1.5 1.5 3-3" stroke="#0b1220" stroke-width="1.5" fill="none"/>`,
  "concepto:pull_request": () => `<circle cx="16" cy="12" r="5" fill="#1b2b52" stroke="${C.cian}" stroke-width="2.5"/><circle cx="16" cy="52" r="5" fill="#1b2b52" stroke="${C.cian}" stroke-width="2.5"/><path d="M16 17v30" stroke="${C.cian}" stroke-width="3"/>
    <circle cx="48" cy="52" r="5" fill="#1b2b52" stroke="${C.lima}" stroke-width="2.5"/><path d="M48 47V24a8 8 0 0 0-8-8H30" stroke="${C.lima}" stroke-width="3" fill="none"/><path d="M35 10l-6 6 6 6" stroke="${C.lima}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  "concepto:big_o": () => `<path d="M8 8v48h48" stroke="#94a3b8" stroke-width="2.5" fill="none"/><path d="M8 54h46" stroke="${C.lima}" stroke-width="2.5"/><path d="M8 54L54 20" stroke="${C.oro}" stroke-width="2.5"/><path d="M8 54c22 0 34-10 38-46" stroke="${C.rojo}" stroke-width="2.5" fill="none"/>${t(40, 50, 7, "O(1)", C.lima)}${t(50, 30, 7, "O(n)", C.oro)}${t(32, 14, 7, "O(n²)", C.rojo)}`,
  // ------------------------------------------------------------------ leyendas (su proyecto más conocido)
  "leyenda:ada_lovelace": () => `<path d="M12 6h36l6 6v46H12z" fill="#f6ecd2" stroke="${C.oro}" stroke-width="2"/><path d="M48 6v6h6" fill="none" stroke="${C.oro}" stroke-width="2"/>${t(32, 22, 9, "Nota G", "#7c4a1e", 800)}
    <path d="M18 30h28M18 36h22M18 42h26" stroke="#9a6b3f" stroke-width="2" stroke-linecap="round" opacity=".6"/>${t(26, 54, 10, "Σ B", "#7c4a1e")}<g class="ic-gira" transform-origin="46 48"><circle cx="46" cy="48" r="6" fill="none" stroke="${C.oro}" stroke-width="2.5" stroke-dasharray="3 2"/></g>`,
  "leyenda:alan_turing": () => `${[0, 1, 2, 3, 4].map((k) => `<rect x="${4 + k * 11.2}" y="34" width="11" height="14" fill="#1b2b52" stroke="${C.cian}" stroke-width="1.5"/>${t(9.6 + k * 11.2, 44.5, 8, "10110"[k], C.cian)}`).join("")}
    <path d="M26 14h12v10l-6 8-6-8z" fill="${C.lima}" stroke="#0b1220" stroke-width="1.5"/>${t(32, 22, 7, "q₀", "#0b1220")}<path d="M10 56h44" stroke="#94a3b8" stroke-width="2" stroke-dasharray="2 3"/><path d="M48 52l6 4-6 4" stroke="#94a3b8" stroke-width="2" fill="none"/>`,
  "leyenda:grace_hopper": () => `<rect x="6" y="38" width="52" height="18" rx="3" fill="#1b2b52" stroke="${C.cian}" stroke-width="2"/>${t(32, 50.5, 8, "COBOL", C.cian)}
    <path d="M32 14v18" stroke="${C.oro}" stroke-width="2.5"/><path d="M32 20c-8-12-22-8-18 2 3 6 12 4 18-2zM32 20c8-12 22-8 18 2-3 6-12 4-18-2z" fill="#3b2f1a" stroke="${C.oro}" stroke-width="2"/><path d="M30 12l-4-6M34 12l4-6" stroke="${C.oro}" stroke-width="2" stroke-linecap="round"/>`,
  "leyenda:margaret_hamilton": () => `<g class="ic-sube"><path d="M44 6c8 4 10 14 6 22l-8 8-8-8c-4-8 2-18 10-22z" fill="#e2e8f0" stroke="${C.cian}" stroke-width="2"/><circle cx="44" cy="18" r="4" fill="#1b2b52" stroke="${C.cian}" stroke-width="2"/><path d="M38 34l-4 8 6-3 4 5 4-5" fill="${C.nar}"/></g>
    ${[0, 1, 2, 3].map((k) => `<rect x="6" y="${36 + k * 5}" width="${30 - k * 2}" height="4.2" rx="1" fill="${["#f6ecd2", "#e9dcb8", "#f6ecd2", "#e9dcb8"][k]}" stroke="#9a6b3f" stroke-width=".8"/>`).join("")}${t(20, 34, 6.5, "AGC", C.lima, 800)}`,
  "leyenda:katherine_johnson": () => `<circle cx="32" cy="36" r="11" fill="#1d4ed8" stroke="${C.azul}" stroke-width="2"/><path d="M24 32q8-4 14 2M26 42q6 2 10-2" stroke="#86efac" stroke-width="2" fill="none"/>
    <ellipse cx="32" cy="34" rx="27" ry="12" fill="none" stroke="${C.oro}" stroke-width="2" stroke-dasharray="3 3" transform="rotate(-18 32 34)"/><g class="ic-orbita"><path d="M54 18l5 3-3 5-5-3z" fill="#e2e8f0" stroke="${C.cian}" stroke-width="1.5"/></g>${t(14, 12, 7, "x=v·t", C.oro, 700)}`,
  "leyenda:tim_berners_lee": () => `<circle cx="32" cy="32" r="22" fill="#0c2448" stroke="${C.cian}" stroke-width="2.5"/><path d="M10 32h44M32 10c-10 12-10 32 0 44M32 10c10 12 10 32 0 44" stroke="${C.cian}" stroke-opacity=".6" stroke-width="2" fill="none"/>
    <path d="M18 20L46 26 26 46 42 44" stroke="${C.lima}" stroke-width="2" fill="none"/>${[[18, 20], [46, 26], [26, 46], [42, 44]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="${C.lima}"/>`).join("")}${t(32, 62, 7, "www", C.cian)}`,
  "leyenda:dennis_ritchie": () => `<rect x="6" y="8" width="52" height="48" rx="6" fill="#05080f" stroke="${C.azul}" stroke-width="2.5"/>${t(28, 42, 28, "C", C.azul)}<rect class="ic-cursor" x="40" y="38" width="10" height="4" fill="${C.lima}"/>${t(32, 52, 6, "main()", "#94a3b8", 700)}`,
  "leyenda:linus_torvalds": () => `<circle cx="32" cy="30" r="22" fill="none" stroke="${C.lila}" stroke-width="2" stroke-dasharray="4 3"/><circle cx="32" cy="30" r="14" fill="none" stroke="${C.cian}" stroke-width="2"/><circle cx="32" cy="30" r="7" fill="${C.oro}"/>${t(32, 33, 6, "core", "#0b1220")}
    <path d="M10 58h18M18 58v-8c0-4 8-4 8-8" stroke="${C.lima}" stroke-width="2.5" fill="none"/><circle cx="10" cy="58" r="2.5" fill="${C.lima}"/><circle cx="28" cy="58" r="2.5" fill="${C.lima}"/>`,
  "leyenda:guido_van_rossum": () => `<rect x="6" y="10" width="52" height="44" rx="8" fill="#05080f" stroke="${C.lima}" stroke-width="2.5"/>${t(20, 27, 9, "&gt;&gt;&gt;", C.lima)}<path d="M30 24h20" stroke="${C.cian}" stroke-width="3" stroke-linecap="round"/>
    <path d="M14 42c6-8 10 8 16 0s10 8 16 0" stroke="${C.lila}" stroke-width="3.5" fill="none" stroke-linecap="round"/><circle cx="47" cy="41" r="2" fill="${C.lila}"/><rect class="ic-cursor" x="14" y="48" width="8" height="3" fill="${C.lima}"/>`,
  "leyenda:brendan_eich": () => `<rect x="6" y="10" width="52" height="44" rx="6" fill="#1b2b52" stroke="${C.oro}" stroke-width="2.5"/><path d="M6 20h52" stroke="${C.oro}" stroke-opacity=".5" stroke-width="2"/><rect x="14" y="13" width="30" height="4" rx="2" fill="#0b1220"/>
    <path class="ic-chispa" d="M34 24l-8 14h8l-4 12 12-16h-8l4-10z" fill="${C.oro}"/>${t(18, 48, 8, "JS", C.oro)}`,
  "leyenda:james_gosling": () => `<path d="M14 26h32v16a12 12 0 0 1-12 12h-8a12 12 0 0 1-12-12z" fill="#1b2b52" stroke="${C.nar}" stroke-width="2.5"/><path d="M46 30h4a5 5 0 0 1 0 10h-4" stroke="${C.nar}" stroke-width="2.5" fill="none"/><path d="M10 58h44" stroke="${C.nar}" stroke-width="2.5" stroke-linecap="round"/>
    <g class="ic-vapor" fill="none" stroke="#e2e8f0" stroke-width="2" stroke-linecap="round">${t(24, 20, 11, "{", "#e2e8f0")}${t(36, 16, 11, "}", "#e2e8f0")}</g>${t(30, 44, 7, "JVM", C.nar)}`,
  "leyenda:bjarne_stroustrup": () => `<rect x="22" y="6" width="20" height="12" rx="3" fill="#1b2b52" stroke="${C.azul}" stroke-width="2"/><rect x="6" y="30" width="20" height="12" rx="3" fill="#1b2b52" stroke="${C.azul}" stroke-width="2"/><rect x="38" y="30" width="20" height="12" rx="3" fill="#1b2b52" stroke="${C.azul}" stroke-width="2"/>
    <path d="M32 18v6H16v6M32 24h16v6" stroke="${C.azul}" stroke-width="2" fill="none"/>${t(32, 58, 13, "C++", C.cian)}`,
};

const CSS = `.ic-carta{overflow:visible}.ic-carta .ic-gira{transform-box:fill-box;transform-origin:center;animation:icGira 8s linear infinite}
.ic-carta .ic-cursor{animation:icParpa 1s steps(1) infinite}.ic-carta .ic-chispa{animation:icParpa 1.4s ease-in-out infinite}
.ic-carta .ic-sube{animation:icSube 2.6s ease-in-out infinite}.ic-carta .ic-orbita{transform-box:view-box;transform-origin:32px 34px;animation:icGira 9s linear infinite}
.ic-carta .ic-vapor{animation:icVapor 2.4s ease-in-out infinite}
@keyframes icGira{to{transform:rotate(360deg)}}@keyframes icParpa{50%{opacity:.25}}@keyframes icSube{50%{transform:translateY(-3px)}}@keyframes icVapor{0%,100%{opacity:.4;transform:translateY(2px)}50%{opacity:1;transform:translateY(-2px)}}
@media (prefers-reduced-motion:reduce){.ic-carta *{animation:none!important}}`;
let css = false;

/** El dibujo original de una carta (o null si no tiene). */
export function iconoCarta(clave, tam = 64) {
  const d = DIBUJOS[clave];
  if (!d) return null;
  if (!css && typeof document !== "undefined") { css = true; const st = document.createElement("style"); st.textContent = CSS; document.head.append(st); }
  n++;
  return `<svg class="ic-carta" viewBox="0 0 64 64" width="${tam}" height="${tam}" aria-hidden="true">${d()}</svg>`;
}
export const TIENE_ICONO = (clave) => Boolean(DIBUJOS[clave]);
