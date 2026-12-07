// Íconos propios de CódigoCamp en lugar de emojis.
// Los emojis de la interfaz (títulos, pestañas, botones, tarjetas, avisos…) se cambian por dibujos a todo color hechos
// para CódigoCamp (mismo estilo que js/iconos-ilustrados.js: degradados, contorno y brillo), así se ven iguales en
// cualquier celular o computador. NO se tocan los mensajes de los chats, el código, los campos de texto ni lo que
// escriben las personas.

import { ILUSTRADOS } from "/js/iconos-ilustrados.js";

const T = "#1f2937";   // contorno
const lin = (id, a, b, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const rad = (id, a, b) => `<radialGradient id="${id}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`;
const brillo = (d) => `<path d="${d}" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".7"/>`;
const chispa = (x, y, r, c = "#fff") => `<path d="M${x} ${y - r}l${r * .28} ${r * .72} ${r * .72} ${r * .28}-${r * .72} ${r * .28}-${r * .28} ${r * .72}-${r * .28}-${r * .72}-${r * .72}-${r * .28} ${r * .72}-${r * .28}z" fill="${c}"/>`;

/** Dibujos nuevos (64×64). Los que ya existen en ILUSTRADOS se reutilizan. */
const DIBUJOS = {
  pieza: (i) => `<defs>${lin(`${i}p`, "#86efac", "#16a34a")}</defs>
    <path d="M10 18h12a6 6 0 1 1 12 0h12v12a6 6 0 1 0 0 12v12H34a6 6 0 1 0-12 0H10V42a6 6 0 1 1 0-12z" fill="url(#${i}p)" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/>
    ${brillo("M14 22h6")}<path d="m23 34-4 4 4 4M33 34l4 4-4 4" stroke="#14532d" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  microfono: (i) => `<defs>${lin(`${i}m`, "#c4b5fd", "#6d28d9")}</defs>
    <rect x="22" y="5" width="20" height="32" rx="10" fill="url(#${i}m)" stroke="${T}" stroke-width="2.5"/>
    <path d="M22 18h20M22 25h20" stroke="${T}" stroke-width="1.5" opacity=".5"/>
    <path d="M14 30a18 18 0 0 0 36 0" fill="none" stroke="${T}" stroke-width="3" stroke-linecap="round"/>
    <path d="M32 48v9M22 58h20" stroke="${T}" stroke-width="3.5" stroke-linecap="round"/>${brillo("M27 11v10")}`,
  brujula: (i) => `<defs>${rad(`${i}b`, "#e0f2fe", "#38bdf8")}</defs>
    <circle cx="32" cy="33" r="25" fill="#0c4a6e" stroke="${T}" stroke-width="2.5"/><circle cx="32" cy="32" r="21" fill="url(#${i}b)" stroke="${T}" stroke-width="2"/>
    <path d="M32 14l6 18H26z" fill="#ef4444" stroke="${T}" stroke-width="1.8" stroke-linejoin="round"/><path d="M32 50l-6-18h12z" fill="#f8fafc" stroke="${T}" stroke-width="1.8" stroke-linejoin="round"/>
    <circle cx="32" cy="32" r="3" fill="${T}"/>${chispa(52, 11, 5, "#fde047")}`,
  pergamino: (i) => `<defs>${lin(`${i}g`, "#fef3c7", "#fcd34d")}</defs>
    <path d="M14 10h32a6 6 0 0 1 6 6v34a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6V14" fill="url(#${i}g)" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M12 14a4 4 0 1 1 8 0v4h-8" fill="#fde68a" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M24 22h20M24 29h20M24 36h14" stroke="#92400e" stroke-width="3" stroke-linecap="round"/>
    <circle cx="40" cy="47" r="6" fill="#ef4444" stroke="${T}" stroke-width="2"/><path d="m37 52-2 7 5-3 5 3-2-7" fill="#ef4444" stroke="${T}" stroke-width="1.8" stroke-linejoin="round"/>`,
  diana: (i) => `<circle cx="30" cy="34" r="24" fill="#ef4444" stroke="${T}" stroke-width="2.5"/><circle cx="30" cy="34" r="16.5" fill="#fff" stroke="${T}" stroke-width="2"/>
    <circle cx="30" cy="34" r="9" fill="#ef4444" stroke="${T}" stroke-width="2"/><circle cx="30" cy="34" r="3" fill="#fff"/>
    <path d="m30 34 22-22" stroke="${T}" stroke-width="3.5" stroke-linecap="round"/><path d="M47 9l5 3 3 5-6 1z" fill="#22c55e" stroke="${T}" stroke-width="2" stroke-linejoin="round"/>`,
  medalla: (i) => `<defs>${rad(`${i}o`, "#fef9c3", "#f59e0b")}</defs>
    <path d="M18 4h12l6 16H24zM46 4H34l-6 16h12z" fill="#3b82f6" stroke="${T}" stroke-width="2.3" stroke-linejoin="round"/>
    <path d="M18 4h12l6 16H24z" fill="#ef4444" stroke="${T}" stroke-width="2.3" stroke-linejoin="round"/>
    <circle cx="32" cy="40" r="19" fill="url(#${i}o)" stroke="${T}" stroke-width="2.5"/><circle cx="32" cy="40" r="13" fill="none" stroke="#b45309" stroke-width="2"/>
    <path d="m32 31 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2-4.5-4.4 6.2-.9z" fill="#fff7ed" stroke="#b45309" stroke-width="1.5" stroke-linejoin="round"/>`,
  bombilla: (i) => `<defs>${rad(`${i}l`, "#fffbeb", "#facc15")}</defs>
    <path d="M32 6a18 18 0 0 0-11 32c2.5 2 3.5 4 3.5 7h15c0-3 1-5 3.5-7A18 18 0 0 0 32 6z" fill="url(#${i}l)" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M24.5 49h15M25.5 54h13" stroke="${T}" stroke-width="3" stroke-linecap="round"/><path d="M28 59h8" stroke="${T}" stroke-width="3" stroke-linecap="round"/>
    <path d="M27 38c0-6 2-8 5-12 3 4 5 6 5 12" stroke="#b45309" stroke-width="2.2" fill="none" stroke-linecap="round"/>${brillo("M22 18a12 12 0 0 1 6-6")}`,
  reloj_arena: (i) => `<defs>${lin(`${i}a`, "#fde68a", "#f59e0b")}</defs>
    <path d="M14 6h36M14 58h36" stroke="#92400e" stroke-width="5" stroke-linecap="round"/>
    <path d="M18 8h28c0 12-8 16-12 24 4 8 12 12 12 24H18c0-12 8-16 12-24-4-8-12-12-12-24z" fill="#e0f2fe" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M22 14h20c-2 6-6 9-10 13-4-4-8-7-10-13zM22 54c1-6 5-9 10-12 5 3 9 6 10 12z" fill="url(#${i}a)"/>`,
  cohete: (i) => `<defs>${lin(`${i}c`, "#f8fafc", "#94a3b8")}</defs>
    <path d="M44 6c8 0 14 6 14 14L34 44l-14-14z" fill="url(#${i}c)" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="42" cy="22" r="5.5" fill="#38bdf8" stroke="${T}" stroke-width="2.2"/>
    <path d="M20 30l-10 2 6-12 12-2zM34 44l-2 10 12-6 2-12z" fill="#ef4444" stroke="${T}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M20 44c-6 2-9 8-10 14 6-1 12-4 14-10z" fill="#f97316" stroke="${T}" stroke-width="2" stroke-linejoin="round"/><path d="M17 49c-2 1-3 3-3 5 2 0 4-1 5-3z" fill="#fde047"/>`,
  nota: (i) => `<path d="M12 6h30l10 10v42H12z" fill="#fff" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/><path d="M42 6v10h10" fill="#e2e8f0" stroke="${T}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M19 24h22M19 32h26M19 40h18" stroke="#64748b" stroke-width="3" stroke-linecap="round"/>
    <path d="M38 50l14-14 5 5-14 14-7 2z" fill="#facc15" stroke="${T}" stroke-width="2.2" stroke-linejoin="round"/>`,
  confeti: (i) => `<defs>${lin(`${i}k`, "#fde047", "#f97316")}</defs>
    <path d="M8 58l12-36 22 22z" fill="url(#${i}k)" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/><path d="M14 40l10 10M17 31l14 14" stroke="#c2410c" stroke-width="2.5"/>
    <path d="M30 18c4-6 10-8 14-4M40 30c6-2 12 0 14 6" stroke="#22c55e" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="48" cy="10" r="3" fill="#ec4899"/><circle cx="56" cy="22" r="3" fill="#38bdf8"/><rect x="30" y="6" width="5" height="5" rx="1" fill="#a855f7" transform="rotate(20 32 8)"/>${chispa(52, 46, 5, "#facc15")}`,
  libro: (i) => `<defs>${lin(`${i}l`, "#93c5fd", "#2563eb")}</defs>
    <path d="M10 12c8-3 15-2 22 3v40c-7-5-14-6-22-3z" fill="url(#${i}l)" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M54 12c-8-3-15-2-22 3v40c7-5 14-6 22-3z" fill="#dbeafe" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M38 24c4-1 8-1 11 0M38 32c4-1 8-1 11 0M38 40c4-1 8-1 11 0" stroke="#1d4ed8" stroke-width="2.5" stroke-linecap="round"/>${brillo("M15 18c3-1 6-1 9 0")}`,
  chat: (i) => `<defs>${lin(`${i}h`, "#67e8f9", "#0891b2")}</defs>
    <path d="M10 10h44a4 4 0 0 1 4 4v26a4 4 0 0 1-4 4H30l-12 10v-10h-8a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4z" fill="url(#${i}h)" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="22" cy="27" r="3.5" fill="#fff"/><circle cx="32" cy="27" r="3.5" fill="#fff"/><circle cx="42" cy="27" r="3.5" fill="#fff"/>${brillo("M13 16h10")}`,
  engranaje: (i) => `<defs>${rad(`${i}e`, "#e2e8f0", "#64748b")}</defs>
    <path d="M28 4h8l1.5 7 5.5 2.3 6-4 5.7 5.7-4 6 2.3 5.5 7 1.5v8l-7 1.5-2.3 5.5 4 6-5.7 5.7-6-4-5.5 2.3-1.5 7h-8l-1.5-7-5.5-2.3-6 4-5.7-5.7 4-6L11 37.5 4 36v-8l7-1.5 2.3-5.5-4-6L15 9.3l6 4 5.5-2.3z" fill="url(#${i}e)" stroke="${T}" stroke-width="2.3" stroke-linejoin="round"/>
    <circle cx="32" cy="32" r="9" fill="#22d3ee" stroke="${T}" stroke-width="2.3"/>`,
  tienda: (i) => `<defs>${lin(`${i}t`, "#fca5a5", "#dc2626")}</defs>
    <path d="M10 28h44v28H10z" fill="#fef3c7" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M8 16l6-10h36l6 10v4a6 6 0 0 1-12 0 6 6 0 0 1-12 0 6 6 0 0 1-12 0 6 6 0 0 1-12 0z" fill="url(#${i}t)" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M20 16v4M32 16v4M44 16v4" stroke="#fff" stroke-width="2.5" opacity=".6"/><rect x="26" y="38" width="12" height="18" rx="2" fill="#38bdf8" stroke="${T}" stroke-width="2.2"/>`,
  perfil: (i) => `<defs>${lin(`${i}u`, "#a5b4fc", "#4f46e5")}</defs>
    <circle cx="32" cy="32" r="26" fill="url(#${i}u)" stroke="${T}" stroke-width="2.5"/>
    <circle cx="32" cy="26" r="9" fill="#fde68a" stroke="${T}" stroke-width="2.2"/><path d="M15 50c3-9 10-13 17-13s14 4 17 13" fill="#fde68a" stroke="${T}" stroke-width="2.2" stroke-linejoin="round"/>`,
  trofeo: (i) => `<defs>${lin(`${i}r`, "#fde68a", "#d97706")}</defs>
    <path d="M18 6h28v14a14 14 0 0 1-28 0z" fill="url(#${i}r)" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M18 10H9v4a10 10 0 0 0 10 10M46 10h9v4a10 10 0 0 1-10 10" fill="none" stroke="${T}" stroke-width="3" stroke-linecap="round"/>
    <path d="M28 33h8l2 10H26z" fill="#d97706" stroke="${T}" stroke-width="2.2" stroke-linejoin="round"/><rect x="18" y="43" width="28" height="12" rx="3" fill="#78350f" stroke="${T}" stroke-width="2.5"/>
    ${brillo("M24 10v9")}${chispa(52, 38, 5, "#fde047")}`,
  regalo: (i) => `<defs>${lin(`${i}g`, "#f9a8d4", "#db2777")}</defs>
    <rect x="10" y="26" width="44" height="30" rx="3" fill="url(#${i}g)" stroke="${T}" stroke-width="2.5"/><rect x="6" y="18" width="52" height="10" rx="3" fill="#ec4899" stroke="${T}" stroke-width="2.5"/>
    <path d="M32 18v38" stroke="#fde047" stroke-width="7"/><path d="M32 18v38" stroke="${T}" stroke-width="1.2" opacity=".35"/>
    <path d="M32 18c-4-10-16-12-15-5 0 4 7 5 15 5zM32 18c4-10 16-12 15-5 0 4-7 5-15 5z" fill="#fde047" stroke="${T}" stroke-width="2.2" stroke-linejoin="round"/>`,
  computador: (i) => `<defs>${lin(`${i}p`, "#1e293b", "#0f172a")}</defs>
    <rect x="6" y="8" width="52" height="36" rx="4" fill="url(#${i}p)" stroke="${T}" stroke-width="2.5"/>
    <path d="m20 20-6 6 6 6M44 20l6 6-6 6" stroke="#4ade80" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="m35 17-6 18" stroke="#22d3ee" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M24 44l-3 10h22l-3-10" fill="#94a3b8" stroke="${T}" stroke-width="2.3" stroke-linejoin="round"/><path d="M16 56h32" stroke="${T}" stroke-width="3.5" stroke-linecap="round"/>`,
  rayo: (i) => `<defs>${lin(`${i}y`, "#fef08a", "#f59e0b")}</defs><path d="M36 4 12 36h16l-4 24 26-34H34z" fill="url(#${i}y)" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/>${brillo("M30 12l-8 12")}`,
  estrella: (i) => `<defs>${lin(`${i}s`, "#fef08a", "#f59e0b")}</defs><path d="m32 5 8 17 18 2.5-13 12.5 3.3 18L32 46l-16.3 9 3.3-18L6 24.5 24 22z" fill="url(#${i}s)" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/>${brillo("M26 20l4-8")}`,
  play: (i) => `<defs>${lin(`${i}v`, "#86efac", "#16a34a")}</defs><circle cx="32" cy="32" r="26" fill="url(#${i}v)" stroke="${T}" stroke-width="2.5"/><path d="M26 20v24l20-12z" fill="#fff" stroke="${T}" stroke-width="2.2" stroke-linejoin="round"/>`,
  alerta: (i) => `<defs>${lin(`${i}w`, "#fde68a", "#f59e0b")}</defs><path d="M32 6 4 56h56z" fill="url(#${i}w)" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/><path d="M32 24v16" stroke="${T}" stroke-width="5" stroke-linecap="round"/><circle cx="32" cy="48" r="3" fill="${T}"/>`,
  cruz: (i) => `<circle cx="32" cy="32" r="26" fill="#ef4444" stroke="${T}" stroke-width="2.5"/><path d="m22 22 20 20M42 22 22 42" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`,
  carpeta: (i) => `<defs>${lin(`${i}f`, "#fde68a", "#f59e0b")}</defs><path d="M6 14h20l5 6h27v32H6z" fill="#d97706" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/><path d="M6 24h52v28H6z" fill="url(#${i}f)" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/>`,
  grafica: (i) => `<rect x="6" y="6" width="52" height="52" rx="6" fill="#f8fafc" stroke="${T}" stroke-width="2.5"/><rect x="14" y="32" width="8" height="18" rx="2" fill="#38bdf8" stroke="${T}" stroke-width="2"/><rect x="28" y="22" width="8" height="28" rx="2" fill="#a78bfa" stroke="${T}" stroke-width="2"/><rect x="42" y="14" width="8" height="36" rx="2" fill="#4ade80" stroke="${T}" stroke-width="2"/>`,
  mundo: (i) => `<defs>${rad(`${i}m`, "#bae6fd", "#0284c7")}</defs><circle cx="32" cy="32" r="26" fill="url(#${i}m)" stroke="${T}" stroke-width="2.5"/><path d="M14 22c6 2 8-4 14-2s2 8 8 8 4 8 10 6M20 46c2-6 8-4 10-10" fill="none" stroke="#16a34a" stroke-width="5" stroke-linecap="round"/>`,
  llave: (i) => `<defs>${lin(`${i}k`, "#fde68a", "#d97706")}</defs><circle cx="20" cy="22" r="13" fill="url(#${i}k)" stroke="${T}" stroke-width="2.5"/><circle cx="20" cy="22" r="4.5" fill="#fff" stroke="${T}" stroke-width="2"/><path d="M29 31l25 25M44 46l6-6M50 52l5-5" stroke="${T}" stroke-width="4.5" stroke-linecap="round"/>`,
  bicho: (i) => `<defs>${rad(`${i}b`, "#bbf7d0", "#16a34a")}</defs><ellipse cx="32" cy="36" rx="14" ry="18" fill="url(#${i}b)" stroke="${T}" stroke-width="2.5"/><circle cx="32" cy="16" r="8" fill="#15803d" stroke="${T}" stroke-width="2.5"/><path d="M18 30H8M18 40H8M18 48l-8 6M46 30h10M46 40h10M46 48l8 6M28 9l-4-5M36 9l4-5" stroke="${T}" stroke-width="3" stroke-linecap="round"/><path d="M32 22v32" stroke="${T}" stroke-width="2"/>`,
  gorro_grado: (i) => `<path d="M32 10 2 24l30 14 30-14z" fill="#1e293b" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/><path d="M14 30v12c8 8 28 8 36 0V30L32 38z" fill="#334155" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/><path d="M56 26v16" stroke="#facc15" stroke-width="3"/><circle cx="56" cy="44" r="3.5" fill="#facc15" stroke="${T}" stroke-width="1.8"/>`,
  celular: (i) => `<rect x="16" y="4" width="32" height="56" rx="7" fill="#1e293b" stroke="${T}" stroke-width="2.5"/><rect x="20" y="10" width="24" height="40" rx="2" fill="#38bdf8"/><path d="M27 55h10" stroke="#94a3b8" stroke-width="3" stroke-linecap="round"/>${brillo("M24 14v10")}`,
  correo: (i) => `<rect x="6" y="14" width="52" height="36" rx="4" fill="#f8fafc" stroke="${T}" stroke-width="2.5"/><path d="m8 16 24 18 24-18" fill="none" stroke="#ef4444" stroke-width="3" stroke-linejoin="round"/>`,
  campana: (i) => `<defs>${lin(`${i}c`, "#fde68a", "#f59e0b")}</defs><path d="M32 8a16 16 0 0 0-16 16v12l-6 8h44l-6-8V24A16 16 0 0 0 32 8z" fill="url(#${i}c)" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="32" cy="50" r="5" fill="#b45309" stroke="${T}" stroke-width="2"/>${brillo("M22 22a10 10 0 0 1 5-7")}`,
  dinero: (i) => `<defs>${lin(`${i}d`, "#bbf7d0", "#16a34a")}</defs><rect x="4" y="16" width="56" height="32" rx="4" fill="url(#${i}d)" stroke="${T}" stroke-width="2.5"/><circle cx="32" cy="32" r="9" fill="#dcfce7" stroke="${T}" stroke-width="2"/><text x="32" y="37" text-anchor="middle" font-family="system-ui,sans-serif" font-size="13" font-weight="900" fill="#166534">$</text>`,
  usuarios: (i) => `<circle cx="22" cy="22" r="8" fill="#fde68a" stroke="${T}" stroke-width="2.3"/><path d="M8 50c2-9 7-13 14-13s12 4 14 13z" fill="#60a5fa" stroke="${T}" stroke-width="2.3" stroke-linejoin="round"/><circle cx="42" cy="24" r="8" fill="#fcd34d" stroke="${T}" stroke-width="2.3"/><path d="M28 52c2-9 7-13 14-13s12 4 14 13z" fill="#a78bfa" stroke="${T}" stroke-width="2.3" stroke-linejoin="round"/>`,
  ciudad: (i) => `<defs>${lin(`${i}q`, "#93c5fd", "#2563eb")}</defs><rect x="6" y="28" width="16" height="28" rx="2" fill="#fde68a" stroke="${T}" stroke-width="2.5"/><rect x="24" y="10" width="18" height="46" rx="2" fill="url(#${i}q)" stroke="${T}" stroke-width="2.5"/><rect x="44" y="22" width="14" height="34" rx="2" fill="#86efac" stroke="${T}" stroke-width="2.5"/><path d="M29 18h8M29 26h8M29 34h8M29 42h8M10 36h8M10 44h8M48 30h6M48 38h6M48 46h6" stroke="${T}" stroke-width="2.4" stroke-linecap="round"/>`,
  basura: (i) => `<path d="M14 18h36l-3 38H17z" fill="#cbd5e1" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/><path d="M10 16h44M26 16v-5h12v5M26 26v22M38 26v22" stroke="${T}" stroke-width="3" stroke-linecap="round"/>`,
};

/** ¿Qué emoji se cambia por qué dibujo? (con y sin el selector de variante U+FE0F) */
const MAPA = {
  "🔥": "racha", "💎": "diamante", "❤️": "vidas", "❤": "vidas", "💖": "vidas", "♥": "vidas", "🛡️": "salvarrachas", "🛡": "salvarrachas",
  "🔒": "candado", "📅": "calendario", "🗓️": "calendario", "🗓": "calendario", "✅": "check", "✔️": "check", "👑": "corona_campeon",
  "🎁": "regalo", "🧰": "cofre", "⚡": "rayo", "🧩": "pieza", "🎤": "microfono", "🧭": "brujula", "📜": "pergamino", "🎯": "diana",
  "🏅": "medalla", "🎖️": "medalla", "🥇": "medalla", "💡": "bombilla", "⏳": "reloj_arena", "⌛": "reloj_arena", "🚀": "cohete", "📝": "nota",
  "🎉": "confeti", "🎊": "confeti", "🥳": "confeti", "📚": "libro", "📘": "libro", "📖": "libro", "💬": "chat", "🗨️": "chat", "⚙️": "engranaje", "⚙": "engranaje",
  "🛒": "tienda", "👤": "perfil", "🏆": "trofeo", "💻": "computador", "🖥️": "computador", "⭐": "estrella", "🌟": "estrella", "✨": "estrella",
  "▶️": "play", "▶": "play", "⚠️": "alerta", "⚠": "alerta", "❌": "cruz", "✖️": "cruz", "📁": "carpeta", "📂": "carpeta", "🗂️": "carpeta",
  "📊": "grafica", "📈": "grafica", "🌎": "mundo", "🌍": "mundo", "🌐": "mundo", "🔑": "llave", "🐛": "bicho", "🎓": "gorro_grado",
  "📱": "celular", "📲": "celular", "📧": "correo", "✉️": "correo", "🔔": "campana", "💰": "dinero", "💵": "dinero", "👥": "usuarios",
  "🏙️": "ciudad", "🏙": "ciudad", "🗑️": "basura", "🗑": "basura", "🎨": "tema", "🖼️": "fondo", "🖼": "fondo",
};
const dibujo = (clave) => DIBUJOS[clave] || ILUSTRADOS[clave];

// Cada ícono es una IMAGEN (SVG como data URL) que se arma una sola vez: la página no se llena de dibujos repetidos.
const IMAGENES = new Map();
/** La URL de la imagen del ícono de CódigoCamp (o null). */
export function urlIcono(clave) {
  if (!IMAGENES.has(clave)) {
    const f = dibujo(clave);
    IMAGENES.set(clave, f ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${f(`i${clave}`)}</svg>`)}` : null);
  }
  return IMAGENES.get(clave);
}
/** El ícono de CódigoCamp para un emoji (HTML de una imagen), o null si no hay. */
export function iconoDeEmoji(emoji, etiqueta = "") {
  const clave = MAPA[emoji] || MAPA[emoji.replace(/️/g, "")];
  const url = clave && urlIcono(clave);
  if (!url) return null;
  return `<img class="cc-emo cc-emo-${clave}" src="${url}" alt="${etiqueta || emoji}" draggable="false" decoding="async">`;
}

// ---------------------------------------------------------------- reemplazo automático en las páginas ----
const NO_TOCAR = "script,style,textarea,input,select,option,code,pre,kbd,samp,svg,canvas,iframe,[contenteditable],[contenteditable=true]," +
  ".monaco-editor,.xterm,.cm-editor,#cc-temporada,#cc-fondo,.et,.cc-sin-iconos,[data-sin-iconos]," +
  // lo que escriben las personas (chats, comunidad, comentarios, nombres, perfiles)
  ".c-msg,.c-mensajes,.msg,.mensaje,.burbuja,.co-post,.co-texto,.comentario,.so-texto,[data-usuario],.nombre-usuario";
const claves = Object.keys(MAPA).sort((a, b) => b.length - a.length).map((e) => e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
const PATRON = new RegExp(`(${claves.join("|")})️?`, "gu");
const PRUEBA = new RegExp(`(${claves.join("|")})`, "u");

function cambiarTexto(nodo) {
  const t = nodo.nodeValue;
  if (!t || !PRUEBA.test(t)) return;
  const padre = nodo.parentElement;
  if (!padre || padre.closest(NO_TOCAR)) return;
  const frag = document.createDocumentFragment();
  let ultimo = 0;
  t.replace(PATRON, (m, e, pos) => {
    const html = iconoDeEmoji(e);
    if (!html) return m;
    if (pos > ultimo) frag.append(t.slice(ultimo, pos));
    const caja = document.createElement("template");
    caja.innerHTML = html;
    frag.append(caja.content.firstChild);
    ultimo = pos + m.length;
    return m;
  });
  if (!ultimo) return;
  if (ultimo < t.length) frag.append(t.slice(ultimo));
  nodo.replaceWith(frag);
}

function recorrer(raiz) {
  if (raiz.nodeType === 3) { cambiarTexto(raiz); return; }
  if (raiz.nodeType !== 1 || raiz.closest?.(NO_TOCAR)) return;
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  const lista = [];
  for (let x = w.nextNode(); x; x = w.nextNode()) if (PRUEBA.test(x.nodeValue)) lista.push(x);
  lista.forEach(cambiarTexto);
}

const CSS = `.cc-emo{display:inline-block;width:1.2em;height:1.2em;vertical-align:-.24em;flex:none;object-fit:contain;filter:drop-shadow(0 1px 0 rgba(0,0,0,.18));user-select:none}
[role=tab] .cc-emo,.lg-pestanas a>span:first-child .cc-emo{width:24px;height:24px;vertical-align:middle}
button .cc-emo,.bj .cc-emo{vertical-align:-.22em}
h1 .cc-emo,h2 .cc-emo,.titulo-pag .cc-emo{width:1.1em;height:1.1em;vertical-align:-.16em}`;

let activo = false;
/** Empieza a cambiar los emojis de la interfaz por los íconos de CódigoCamp (también lo que se pinta después). */
export function activarIconos() {
  if (activo || typeof document === "undefined") return;
  try { if (localStorage.getItem("cc_iconos_emoji") === "off") return; } catch { /* nada */ }
  activo = true;
  const st = document.createElement("style");
  st.id = "cc-iconos-emoji";
  st.textContent = CSS;
  document.head.appendChild(st);
  recorrer(document.body);
  let pendientes = new Set(), programado = false;
  new MutationObserver((cambios) => {
    for (const c of cambios) {
      if (c.type === "characterData") pendientes.add(c.target);
      else c.addedNodes.forEach((x) => pendientes.add(x));
    }
    if (programado) return;
    programado = true;
    requestAnimationFrame(() => {
      programado = false;
      const lista = pendientes; pendientes = new Set();
      lista.forEach((x) => { if (x.isConnected) recorrer(x); });
    });
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}
