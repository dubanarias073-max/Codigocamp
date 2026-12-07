import { escenaArticulo } from "/js/escenas-tienda.js";
import { escenaTemporada } from "/js/escenas-temporada.js";
import { FONDOS_CON_MOVIMIENTO, movimientoFondo, paisaje } from "/js/escenas-fondos.js";
import { ACCESORIOS_CODI, codiSVG, ponerAccesorioCodi, redibujarCodis } from "/js/codi.js";
// Cosméticos de la tienda y los cofres: cómo se ve cada fondo, puntero, tema, marco, efecto y rastro, y cómo se aplican
// en todas las páginas. Todo es original (CSS, SVG y canvas), sin imágenes externas.
const svg = (cuerpo, w = 32, h = 32) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 32 32">${cuerpo}</svg>`)}`;
const reducido = () => { try { if (localStorage.getItem("cc_menos_mov") === "1") return true; } catch { /* nada */ } return matchMedia("(prefers-reduced-motion: reduce)").matches; };

// ------------------------------------------------------------------------------------ punteros ----
// Cada puntero es un juego de 3, como los del sistema: normal (flecha), mano (enlaces y botones) y texto (para escribir).
// La mano y la barra de texto se pintan con los colores del puntero y llevan su emblema.
const FLECHA = (r, b, extra = "") => `<path d="M3 3l20 8.5-8.4 2.6L12 23z" fill="${r}" stroke="${b}" stroke-width="1.8" stroke-linejoin="round"/>${extra}`;
export const CURSORES = {
  // ---- nuevos (diciembre 2026)
  cursor_pinguino: { x: 3, y: 3, c: ["#111827", "#f8fafc", '<ellipse cx="27" cy="27" rx="4" ry="4.6" fill="#111827"/><ellipse cx="27" cy="28" rx="2.4" ry="3" fill="#fff"/><path d="M25.7 25.3h2.6l-1.3 1.2z" fill="#facc15"/>'], svg: '<ellipse cx="16" cy="19" rx="10" ry="11.5" fill="#111827"/><ellipse cx="16" cy="21.5" rx="6.5" ry="8.5" fill="#f8fafc"/><ellipse cx="16" cy="9" rx="7" ry="7.5" fill="#111827"/><circle cx="13.3" cy="8.5" r="2" fill="#fff"/><circle cx="18.7" cy="8.5" r="2" fill="#fff"/><circle cx="13.6" cy="9" r="1" fill="#111827"/><circle cx="18.4" cy="9" r="1" fill="#111827"/><path d="M13.5 12.5h5L16 15z" fill="#facc15"/><path d="M8 30c1.5-3 4.5-3 6-1M24 30c-1.5-3-4.5-3-6-1" stroke="#facc15" stroke-width="2.4" stroke-linecap="round"/>' },
  cursor_taza: { x: 3, y: 3, c: ["#fef3c7", "#78350f", '<path d="M24 25h6v4a3 3 0 0 1-6 0z" fill="#fef3c7" stroke="#78350f" stroke-width="1.2"/>'], svg: '<path d="M6 12h16v10a7 7 0 0 1-7 7h-2a7 7 0 0 1-7-7z" fill="#fef3c7" stroke="#78350f" stroke-width="1.8"/><path d="M22 15h2.5a3.5 3.5 0 0 1 0 7H22" fill="none" stroke="#78350f" stroke-width="1.8"/><path d="M7 13h14v3H7z" fill="#92400e"/><path d="M11 4c-1.5 2 1.5 3 0 5M16 3c-1.5 2 1.5 3 0 5" stroke="#a8a29e" stroke-width="1.4" stroke-linecap="round" fill="none"/><path d="M3 3l6 2.5-2.5.8L5.6 9z" fill="#78350f"/>' },
  cursor_cristal: { x: 3, y: 3, c: ["#a5f3fc", "#0e7490", '<path d="M27 23l3 4-3 5-3-5z" fill="#cffafe" stroke="#0e7490" stroke-width="1"/>'], svg: '<path d="M3 3l20 8.5-8.4 2.6L12 23z" fill="#a5f3fc" stroke="#0e7490" stroke-width="1.8" stroke-linejoin="round"/><path d="M5.5 5.5l13 5.5-5.6 1.7z" fill="#ecfeff" opacity=".85"/><path d="M22 20l5 6-5 6-5-6z" fill="#e879f9" stroke="#701a75" stroke-width="1.2"/><path d="M22 20l2 6h-4z" fill="#fae8ff"/>' },
  cursor_cometa: { x: 3, y: 3, c: ["#fde047", "#7c2d12", '<circle cx="28" cy="28" r="3" fill="#fde047"/>'], svg: '<path d="M30 30L12 12" stroke="#f97316" stroke-width="7" stroke-linecap="round" opacity=".35"/><path d="M28 28L13 13" stroke="#fde047" stroke-width="3.5" stroke-linecap="round" opacity=".8"/><path d="M3 3l20 8.5-8.4 2.6L12 23z" fill="#fef08a" stroke="#7c2d12" stroke-width="1.8" stroke-linejoin="round"/><circle cx="9" cy="9" r="2" fill="#fff"/>' },
  cursor_cohete: { x: 3, y: 3, c: ["#e5e7eb", "#1f2937", '<path d="M24 25l2 5 2-2-1-3z" fill="#f97316"/>'], svg: '<path d="M4 4l9 3 10 10-4 4L9 11z" fill="#e5e7eb" stroke="#1f2937" stroke-width="1.5" stroke-linejoin="round"/><circle cx="14" cy="13" r="2.2" fill="#38bdf8" stroke="#1f2937"/><path d="M19 21l3 6 3-3-2-5M21 17l6 3-3 3-5-2" fill="#f97316" stroke="#1f2937" stroke-linejoin="round"/>' },
  cursor_nave: { x: 16, y: 2, c: ["#e2e8f0", "#0f172a", '<path d="M26 26h4v4h-4z" fill="#f97316"/>'], svg: '<g shape-rendering="crispEdges"><path d="M14 2h4v4h2v8h4v4h4v6h-4v-2h-4v4h-2v2h-8v-2h-2v-4H4v2H0v-6h4v-4h4V6h2V4h4z" fill="#e2e8f0" stroke="#0f172a" stroke-width="1"/><path d="M14 8h4v4h-4z" fill="#22d3ee"/><path d="M12 26h2v4h-2zM18 26h2v4h-2z" fill="#f97316"/></g>' },
  cursor_mando: { x: 4, y: 4, c: ["#6366f1", "#1e1b4b", ""], svg: '<rect x="2" y="9" width="28" height="15" rx="7" fill="#6366f1" stroke="#1e1b4b" stroke-width="1.6"/><path d="M9 13v7M5.5 16.5h7" stroke="#e0e7ff" stroke-width="2.2" stroke-linecap="round"/><circle cx="22" cy="14.5" r="2" fill="#f43f5e"/><circle cx="25.5" cy="18" r="2" fill="#22c55e"/><path d="M2 2l6 2-3 1 2 3-1 1-2-3-1 3z" fill="#fff" stroke="#1e1b4b"/>' },
  cursor_baculo: { x: 4, y: 4, c: ["#a16207", "#1c1917", ""], svg: '<path d="M8 8l20 20" stroke="#1c1917" stroke-width="5" stroke-linecap="round"/><path d="M8 8l20 20" stroke="#a16207" stroke-width="3" stroke-linecap="round"/><circle cx="7" cy="7" r="6" fill="#a855f7" stroke="#1c1917" stroke-width="1.5"/><circle cx="5" cy="5" r="2" fill="#f5d0fe"/>' },
  cursor_sable_cian: { x: 3, y: 3, c: ["#67e8f9", "#0c4a6e", '<circle cx="28" cy="28" r="3" fill="#a5f3fc"/>'], svg: '<path d="M4 4l17 17" stroke="#22d3ee" stroke-width="7" stroke-linecap="round" opacity=".35"/><path d="M4 4l17 17" stroke="#ecfeff" stroke-width="3" stroke-linecap="round"/><path d="M20 20l6 6" stroke="#334155" stroke-width="5" stroke-linecap="round"/><path d="M19 23l4-4" stroke="#facc15" stroke-width="2.5" stroke-linecap="round"/>' },
  cursor_pico: { x: 2, y: 14, c: ["#c084fc", "#2e1065", '<path d="M27 21l3 3.5-3 5.5-3-5.5z" fill="#c084fc" stroke="#2e1065" stroke-width=".9" stroke-linejoin="round"/><path d="M27 21l1.2 3.5h-2.4z" fill="#f5d0fe"/>'], svg: '<path d="M15 11l13 18" stroke="#2e1065" stroke-width="6" stroke-linecap="round"/><path d="M15 11l13 18" stroke="#b45309" stroke-width="3.4" stroke-linecap="round"/><path d="M16.5 13l11 15.5" stroke="#f59e0b" stroke-width="1" stroke-linecap="round" opacity=".8"/><path d="M14.5 13.5l3.6-2.4M16.3 16l3.6-2.4" stroke="#2e1065" stroke-width="1.2"/><path d="M2 14C7 5 22 2 30 9c-7-2-12-1-15 2-4-1-9 0-13 3z" fill="#a855f7" stroke="#2e1065" stroke-width="1.5" stroke-linejoin="round"/><path d="M5 11.5C10 6 19 4.5 26 7.2" stroke="#f5d0fe" stroke-width="1.3" fill="none" stroke-linecap="round"/><path d="M15 6l2.4 2.6L15 11l-2.4-2.4z" fill="#e9d5ff" stroke="#2e1065" stroke-width=".9" stroke-linejoin="round"/><path d="M2 14l3-1-1 3z" fill="#f5d0fe"/>' },
  cursor_espada: { x: 2, y: 2, c: ["#cbd5e1", "#0f172a", '<path d="M25 25h4v4h-4z" fill="#facc15" stroke="#0f172a"/>'], svg: '<path d="M2 2h4v2h2v2h2v2h2v2h2v2h2v2h-2v2h-2v-2h-2v-2H10v-2H8v-2H6V8H4V6H2z" fill="#cbd5e1" stroke="#0f172a" stroke-width="1"/><path d="M16 18h2v-2h2v2h2v2h-2v2h-2v-2h-2z" fill="#a16207" stroke="#0f172a"/><path d="M22 22h4v4h-4z" fill="#facc15" stroke="#0f172a"/>' },
  cursor_varita: { x: 4, y: 4, c: ["#ddd6fe", "#5b21b6", '<path d="M27 22l1 2 2 1-2 1-1 2-1-2-2-1 2-1z" fill="#fde047" stroke="#a16207" stroke-width=".6"/>'], svg: '<path d="M10 10l17 17" stroke="#1f2937" stroke-width="5" stroke-linecap="round"/><path d="M10 10l17 17" stroke="#7c3aed" stroke-width="3" stroke-linecap="round"/><path d="M6 1l1.6 3.4L11 6 7.6 7.6 6 11 4.4 7.6 1 6l3.4-1.6z" fill="#fde047" stroke="#a16207"/>' },
  cursor_lapiz: { x: 2, y: 29, c: ["#fde68a", "#78350f", '<path d="M25 30l1-4 4-4 1 1-4 4z" fill="#f472b6"/>'], svg: '<path d="M3 29l2-7L22 5l5 5L10 27z" fill="#fbbf24" stroke="#1f2937" stroke-width="1.5" stroke-linejoin="round"/><path d="M3 29l2-7 5 5z" fill="#fde68a" stroke="#1f2937" stroke-linejoin="round"/><path d="M19 8l5 5" stroke="#1f2937"/><path d="M22 5l5 5 2-2-5-5z" fill="#f472b6" stroke="#1f2937"/>' },
  cursor_neon: { x: 2, y: 2, c: ["#0e7490", "#22d3ee", ""], svg: '<path d="M3 3l22 9-9 3-3 9z" fill="#0e7490" stroke="#22d3ee" stroke-width="2" stroke-linejoin="round"/><path d="M3 3l22 9-9 3-3 9z" fill="none" stroke="#a5f3fc" stroke-width=".8" stroke-linejoin="round"/>' },
  cursor_gato: { x: 16, y: 16, manoX: 12, c: ["#fda4af", "#9f1239", '<circle cx="27" cy="27" r="2.5" fill="#fda4af" stroke="#9f1239"/>'], svg: '<ellipse cx="16" cy="20" rx="7" ry="6" fill="#fda4af" stroke="#9f1239" stroke-width="1.4"/><circle cx="8" cy="11" r="3" fill="#fda4af" stroke="#9f1239" stroke-width="1.4"/><circle cx="14" cy="7" r="3" fill="#fda4af" stroke="#9f1239" stroke-width="1.4"/><circle cx="20" cy="7" r="3" fill="#fda4af" stroke="#9f1239" stroke-width="1.4"/><circle cx="25" cy="11" r="3" fill="#fda4af" stroke="#9f1239" stroke-width="1.4"/>' },
  cursor_estrella: { x: 4, y: 4, c: ["#fde047", "#a16207", '<path d="M27 22l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.3 1.3.4-2.6-1.9-1.8 2.6-.4z" fill="#fff7"/>'], svg: '<path d="M30 30L11 11" stroke="#fde047" stroke-width="3" stroke-linecap="round" opacity=".5"/><path d="M8 1l2.2 4.6 5 .7-3.6 3.5.9 5L8 12.4 3.5 14.8l.9-5L.8 6.3l5-.7z" fill="#facc15" stroke="#a16207"/>' },
  cursor_corona: { x: 3, y: 3, c: ["#fde68a", "#92400e", '<path d="M22 26l2-4 2 3 2-4 2 5z" fill="#facc15" stroke="#92400e" stroke-width=".8"/>'], svg: '<path d="M3 3l7 18h3z" fill="#e5e7eb" stroke="#1f2937" stroke-width="1.2"/><path d="M13 18l3-8 4 5 3-7 3 7 4-5 1 8z" fill="#facc15" stroke="#92400e" stroke-width="1.2" stroke-linejoin="round"/><rect x="13" y="18" width="17" height="4" rx="1" fill="#f59e0b" stroke="#92400e"/><circle cx="21.5" cy="20" r="1.2" fill="#ef4444"/>' },
  cursor_rayo: { x: 14, y: 2, c: ["#fde047", "#a16207", '<path d="M28 20l-4 5h3l-2 5 5-6h-3l2-4z" fill="#fde047" stroke="#a16207" stroke-width=".6"/>'], svg: '<path d="M18 1L6 18h8l-4 13 16-19h-9l5-11z" fill="#fde047" stroke="#a16207" stroke-width="1.5" stroke-linejoin="round"/><path d="M17 4l-7 11h6" fill="none" stroke="#fff" stroke-width="1.2" opacity=".8"/>' },
  cursor_sable: { x: 2, y: 2, c: ["#a5f3fc", "#0e7490", '<path d="M24 24l6 6" stroke="#22d3ee" stroke-width="3" stroke-linecap="round" opacity=".7"/>'], svg: '<path d="M3 3l17 17" stroke="#22d3ee" stroke-width="6" stroke-linecap="round" opacity=".35"/><path d="M3 3l17 17" stroke="#a5f3fc" stroke-width="3" stroke-linecap="round"/><path d="M3 3l17 17" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/><path d="M19 22l3-3 6 6-3 3z" fill="#64748b" stroke="#0f172a" stroke-width="1.2"/><path d="M20 18l4 4" stroke="#0f172a" stroke-width="2"/>' },
  cursor_diamante: { x: 3, y: 3, c: ["#a5f3fc", "#0e7490", '<circle cx="27" cy="24" r="1.4" fill="#fff"/><circle cx="29" cy="28" r="1" fill="#fff"/>'], svg: '<path d="M3 3l22 10-9 3-3 10z" fill="#a5f3fc" stroke="#0e7490" stroke-width="1.6" stroke-linejoin="round"/><path d="M3 3l13 13M25 13l-9 3M13 26l3-10" stroke="#ecfeff" stroke-width="1" opacity=".9"/><path d="M8 8l4 1-1 4" fill="#fff" opacity=".7"/><circle cx="24" cy="5" r="1.6" fill="#fff"/><circle cx="27" cy="9" r="1" fill="#fff"/>' },
  // nuevos
  cursor_pixel: { x: 2, y: 2, c: ["#f8fafc", "#0f172a", ""], svg: '<path d="M2 2h2v2h2v2h2v2h2v2h2v2h2v2h2v2h-6v2h2v2h2v2h-2v2h-2v-2h-2v-2H8v2H6v2H4v-2H2z" fill="#f8fafc" stroke="#0f172a" stroke-width="1.4" stroke-linejoin="miter"/>' },
  cursor_hoja: { x: 3, y: 3, c: ["#bbf7d0", "#166534", '<path d="M24 30c0-5 2-7 6-8-1 4-3 7-6 8z" fill="#4ade80" stroke="#166534" stroke-width=".8"/>'], svg: '<path d="M3 3c14 0 24 6 24 17-11 2-21-4-24-17z" fill="#4ade80" stroke="#166534" stroke-width="1.6" stroke-linejoin="round"/><path d="M3 3c8 6 13 11 20 16" stroke="#166534" stroke-width="1.2" fill="none"/>' },
  cursor_terminal: { x: 3, y: 3, c: ["#052e16", "#22c55e", '<path d="M22 24l3 2-3 2M26 29h4" stroke="#22c55e" stroke-width="1.4" fill="none"/>'], svg: FLECHA("#052e16", "#22c55e", '<path d="M16 22l4 3-4 3M21 29h7" stroke="#4ade80" stroke-width="2" fill="none" stroke-linecap="round"/>') },
  cursor_fuego: { x: 3, y: 3, c: ["#fdba74", "#9a3412", '<path d="M27 30c-3 0-4-2-3-4 1 1 1 1 2 0 0-2 1-3 2-4 0 2 2 3 2 5s-1 3-3 3z" fill="#f97316"/>'], svg: FLECHA("#fb923c", "#7c2d12", '<path d="M15 30c-4 0-6-3-4-6 1 2 2 2 3 1 0-3 2-5 4-6-1 3 3 4 3 7 0 2-2 4-6 4z" fill="#facc15" stroke="#c2410c" stroke-width="1"/>') },
  cursor_hielo: { x: 3, y: 3, c: ["#e0f2fe", "#0369a1", '<path d="M27 22v8M23.5 24l7 4M30.5 24l-7 4" stroke="#38bdf8" stroke-width="1.2"/>'], svg: FLECHA("#bae6fd", "#0369a1", '<path d="M8 8l5 2M10 13l2-4" stroke="#fff" stroke-width="1.2"/><path d="M22 21v9M18 23l8 5M26 23l-8 5" stroke="#7dd3fc" stroke-width="1.5"/>') },
  cursor_pluma: { x: 2, y: 30, c: ["#f5f5f4", "#44403c", '<circle cx="27" cy="28" r="2" fill="#1e3a8a"/>'], svg: '<path d="M2 30c4-10 10-20 26-28-3 13-13 21-23 24z" fill="#f5f5f4" stroke="#44403c" stroke-width="1.5" stroke-linejoin="round"/><path d="M2 30L22 8" stroke="#44403c" stroke-width="1.2"/><path d="M8 22l4-1M12 17l5-1M16 12l5 0" stroke="#a8a29e" stroke-width="1"/><circle cx="3" cy="29" r="1.6" fill="#1e3a8a"/>' },
  cursor_robot: { x: 3, y: 3, c: ["#cbd5e1", "#334155", '<rect x="23" y="23" width="7" height="7" rx="1.5" fill="#94a3b8" stroke="#334155"/><circle cx="26.5" cy="26.5" r="1.3" fill="#22d3ee"/>'], svg: '<path d="M3 3l9 4-2 2 4 4 2-2 9 9-5 5-9-9 2-2-4-4-2 2z" fill="#cbd5e1" stroke="#334155" stroke-width="1.5" stroke-linejoin="round"/><circle cx="18" cy="18" r="2" fill="#22d3ee" stroke="#334155"/><rect x="21" y="23" width="9" height="7" rx="2" fill="#94a3b8" stroke="#334155" stroke-width="1.3"/>' },
  cursor_arcoiris: { x: 3, y: 3, c: ["url(#ccArco)", "#1f2937", ""], def: '<defs><linearGradient id="ccArco" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f43f5e"/><stop offset=".25" stop-color="#f59e0b"/><stop offset=".5" stop-color="#4ade80"/><stop offset=".75" stop-color="#22d3ee"/><stop offset="1" stop-color="#a855f7"/></linearGradient></defs>', svg: FLECHA("url(#ccArco)", "#1f2937") },
  cursor_galaxia: { x: 3, y: 3, c: ["url(#ccGal)", "#c4b5fd", '<circle cx="27" cy="25" r="1" fill="#fff"/><circle cx="29" cy="29" r=".8" fill="#fff"/><circle cx="25" cy="29" r=".6" fill="#fff"/>'], def: '<defs><radialGradient id="ccGal" cx=".35" cy=".35" r=".8"><stop offset="0" stop-color="#f0abfc"/><stop offset=".45" stop-color="#7c3aed"/><stop offset="1" stop-color="#1e1b4b"/></radialGradient></defs>', svg: FLECHA("url(#ccGal)", "#c4b5fd", '<circle cx="9" cy="8" r=".9" fill="#fff"/><circle cx="14" cy="11" r=".7" fill="#fff"/><circle cx="11" cy="15" r="1" fill="#fff"/><circle cx="17" cy="10" r=".6" fill="#fff"/>') },
  cursor_dragon: { x: 3, y: 3, c: ["#fde68a", "#7f1d1d", '<path d="M24 30l2-6 2 6M27 30l2-5 1 5" fill="#dc2626" stroke="#7f1d1d" stroke-width=".7"/>'], svg: '<path d="M3 3c6 4 14 5 22 3-3 4-4 8-2 12-5-3-9-2-12 2-1-6-4-11-8-17z" fill="#dc2626" stroke="#7f1d1d" stroke-width="1.6" stroke-linejoin="round"/><path d="M3 3l7 7M8 6l3 3M6 9l3 2" stroke="#fde68a" stroke-width="1.3" stroke-linecap="round"/><path d="M14 19l-3 6 4-3 1 6 2-6 3 3-1-6" fill="#facc15" stroke="#a16207" stroke-width="1" stroke-linejoin="round"/>' },
  cursor_shuriken: { x: 16, y: 16, c: ["#cbd5e1", "#1e293b", '<circle cx="27" cy="27" r="2" fill="#94a3b8" stroke="#1e293b"/>'], svg: '<path d="M16 1l3 12 12 3-12 3-3 12-3-12-12-3 12-3z" fill="#cbd5e1" stroke="#1e293b" stroke-width="1.4" stroke-linejoin="round"/><circle cx="16" cy="16" r="3" fill="#1e293b"/><circle cx="16" cy="16" r="1.2" fill="#e2e8f0"/>' },
  cursor_pizza: { x: 3, y: 3, c: ["#fcd34d", "#92400e", '<circle cx="27" cy="26" r="2.2" fill="#dc2626"/>'], svg: '<path d="M3 3l26 9-17 17z" fill="#fcd34d" stroke="#92400e" stroke-width="1.6" stroke-linejoin="round"/><path d="M29 12l-17 17" stroke="#b45309" stroke-width="4" stroke-linecap="round"/><circle cx="12" cy="10" r="2.4" fill="#dc2626"/><circle cx="17" cy="16" r="2.2" fill="#dc2626"/><circle cx="10" cy="18" r="1.8" fill="#dc2626"/><path d="M14 7l1 1M19 12l1 1M8 14l1 1" stroke="#16a34a" stroke-width="1.4"/>' },
  cursor_bug: { x: 3, y: 3, c: ["#86efac", "#14532d", '<circle cx="27" cy="27" r="2.6" fill="#4ade80" stroke="#14532d"/>'], svg: FLECHA("#bbf7d0", "#14532d", '<ellipse cx="22" cy="23" rx="5" ry="6" fill="#4ade80" stroke="#14532d" stroke-width="1.3"/><path d="M22 17v12M17 21l-3-1M17 25l-3 1M27 21l3-1M27 25l3 1M20 17l-2-3M24 17l2-3" stroke="#14532d" stroke-width="1.2" stroke-linecap="round"/><circle cx="20.5" cy="21" r=".9" fill="#14532d"/><circle cx="23.5" cy="21" r=".9" fill="#14532d"/>') },
  cursor_llave: { x: 3, y: 3, c: ["#fde68a", "#92400e", '<circle cx="26" cy="26" r="3" fill="none" stroke="#d97706" stroke-width="2"/>'], svg: '<circle cx="8" cy="8" r="6" fill="#fcd34d" stroke="#92400e" stroke-width="1.6"/><circle cx="8" cy="8" r="2.2" fill="#fff8" stroke="#92400e"/><path d="M12 12l16 16M21 21l3-3M24 24l3-3" stroke="#92400e" stroke-width="4.5" stroke-linecap="round"/><path d="M12 12l16 16M21 21l3-3M24 24l3-3" stroke="#fcd34d" stroke-width="2.4" stroke-linecap="round"/><circle cx="5.5" cy="5.5" r="1.2" fill="#fff"/>' },
  cursor_planeta: { x: 4, y: 4, c: ["#fdba74", "#7c2d12", '<ellipse cx="27" cy="27" rx="4" ry="1.4" fill="none" stroke="#fde68a" stroke-width="1.2"/>'], svg: '<path d="M2 2l9 3-6 6z" fill="#fdba74" stroke="#7c2d12" stroke-width="1.2" stroke-linejoin="round"/><circle cx="19" cy="19" r="8" fill="#fb923c" stroke="#7c2d12" stroke-width="1.4"/><path d="M13 16c3 1 8 1 12 0M12 21c4 1 9 1 13 0" stroke="#fed7aa" stroke-width="1.2" fill="none"/><ellipse cx="19" cy="19" rx="13" ry="4" fill="none" stroke="#fde68a" stroke-width="2" transform="rotate(-20 19 19)"/>' },
  cursor_oro: { x: 3, y: 3, c: ["url(#ccOro)", "#78350f", '<path d="M27 21l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z" fill="#fff"/>'], def: '<defs><linearGradient id="ccOro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fef3c7"/><stop offset=".35" stop-color="#fbbf24"/><stop offset=".6" stop-color="#b45309"/><stop offset=".8" stop-color="#fde68a"/><stop offset="1" stop-color="#92400e"/></linearGradient></defs>', svg: FLECHA("url(#ccOro)", "#78350f", '<path d="M7 7l5 2-2 1z" fill="#fff" opacity=".85"/><path d="M24 4l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z" fill="#fff"/>') },
  cursor_sabio: { x: 3, y: 3, c: ["#fef3c7", "#78350f", '<path d="M24 29h7M27.5 25.5v7" stroke="#7c3aed" stroke-width="1.6"/>'], svg: '<path d="M3 3l20 8.5-8.4 2.6L12 23z" fill="#7c3aed" stroke="#2e1065" stroke-width="1.6" stroke-linejoin="round"/><rect x="15" y="18" width="15" height="11" rx="2" fill="#fef3c7" stroke="#78350f" stroke-width="1.2"/><path d="M18 21.5h9M18 24h9M18 26.5h6" stroke="#a16207" stroke-width="1"/><circle cx="8" cy="7" r="1.2" fill="#fde68a"/>' },
};
const MANO = (r, b, extra) => `<path d="M11.5 3.2c0-1.6 3-1.6 3 0v9.3l1.2-.2V10c0-1.6 2.8-1.6 2.8 0v2.6l1.1-.1v-1.6c0-1.5 2.8-1.5 2.8 0v2l1-.1V12c0-1.5 2.7-1.5 2.7 0v6.4c0 6-3.3 10.3-9.2 10.3-4 0-6-1.8-8-5L4.2 17.6c-.9-1.5 1.3-3 2.4-1.6l4.9 5.4z" fill="${r}" stroke="${b}" stroke-width="1.6" stroke-linejoin="round"/><path d="M14.5 13v5M18.5 13v5M22.4 13.5v4.5" stroke="${b}" stroke-width="1" opacity=".5"/>${extra}`;
const TEXTO = (r, b, extra) => `<path d="M11 3.5h3l2 1.5 2-1.5h3M16 5v22M11 28.5h3l2-1.5 2 1.5h3M13 16h6" fill="none" stroke="${b}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M11 3.5h3l2 1.5 2-1.5h3M16 5v22M11 28.5h3l2-1.5 2 1.5h3M13 16h6" fill="none" stroke="${r}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>${extra}`;
/** Las 3 versiones de un puntero: { normal, mano, texto }, cada una con { url, x, y }. */
export function juegoCursor(clave) {
  const k = CURSORES[clave];
  if (!k) return null;
  const [r, b, extra] = k.c;
  if (k.partes) return k.partes;   // diseñado en el panel: cada parte por separado (null = la del sistema)
  if (k.img) return { normal: { url: k.img, x: k.x, y: k.y }, mano: { url: k.img, x: k.x, y: k.y }, texto: { url: svg(TEXTO(r, b, "")), x: 16, y: 16 } };
  const def = k.def ?? "";
  return {
    normal: { url: svg(def + k.svg), x: k.x, y: k.y },
    mano: { url: svg(def + MANO(r, b, extra)), x: 12, y: 3 },
    texto: { url: svg(def + TEXTO(r, b, extra)), x: 16, y: 16 },
  };
}
export const urlCursor = (clave) => juegoCursor(clave)?.normal.url ?? null;

// --------------------------------------------------------------------------------------- temas ----
const TEMAS_LEGENDARIOS = new Set(["tema_galaxia", "tema_synthwave", "tema_esmeralda", "tema_aurora", "tema_mito", "tema_eclipse"]);
export const TEMAS = {
  tema_volcan: { acc: "#fb7185", acc2: "#9f1239", cy: "#fdba74" },
  tema_mar_profundo: { acc: "#2dd4bf", acc2: "#115e59", cy: "#60a5fa" },
  tema_bambu: { acc: "#a3e635", acc2: "#3f6212", cy: "#bef264" },
  tema_algodon: { acc: "#f9a8d4", acc2: "#be185d", cy: "#c4b5fd" },
  tema_retro8: { acc: "#facc15", acc2: "#1d4ed8", cy: "#f87171" },
  tema_eclipse: { acc: "#fde68a", acc2: "#1e1b4b", cy: "#f97316" },
  tema_oceano: { acc: "#38bdf8", acc2: "#0284c7", cy: "#22d3ee" },
  tema_neon: { acc: "#e879f9", acc2: "#a21caf", cy: "#818cf8" },
  tema_bosque: { acc: "#86efac", acc2: "#15803d", cy: "#5eead4" },
  tema_atardecer: { acc: "#fb923c", acc2: "#c2410c", cy: "#f472b6" },
  tema_oro: { acc: "#fcd34d", acc2: "#b45309", cy: "#fde68a" },
  tema_cyberpunk: { acc: "#fde047", acc2: "#db2777", cy: "#f0abfc" },
  tema_hielo: { acc: "#bae6fd", acc2: "#0369a1", cy: "#e0f2fe" },
  tema_lava: { acc: "#f87171", acc2: "#b91c1c", cy: "#fdba74" },
  tema_galaxia: { acc: "#c084fc", acc2: "#7e22ce", cy: "#67e8f9" },
  tema_menta: { acc: "#6ee7b7", acc2: "#047857", cy: "#99f6e4" },
  tema_cereza: { acc: "#fb7185", acc2: "#be123c", cy: "#fda4af" },
  tema_lavanda: { acc: "#c4b5fd", acc2: "#6d28d9", cy: "#ddd6fe" },
  tema_cafe: { acc: "#d6a77a", acc2: "#7c4a21", cy: "#f5deb3" },
  tema_sakura: { acc: "#f9a8d4", acc2: "#db2777", cy: "#fbcfe8" },
  tema_matrix: { acc: "#4ade80", acc2: "#15803d", cy: "#86efac" },
  tema_vaporwave: { acc: "#f472b6", acc2: "#0d9488", cy: "#5eead4" },
  tema_esmeralda: { acc: "#34d399", acc2: "#065f46", cy: "#fcd34d" },
  tema_coral: { acc: "#fb7185", acc2: "#e11d48", cy: "#2dd4bf" },
  tema_limon: { acc: "#facc15", acc2: "#a16207", cy: "#86efac" },
  tema_turquesa: { acc: "#2dd4bf", acc2: "#0f766e", cy: "#38bdf8" },
  tema_rubi: { acc: "#f43f5e", acc2: "#9f1239", cy: "#f9a8d4" },
  tema_noche_polar: { acc: "#7dd3fc", acc2: "#1e40af", cy: "#6ee7b7" },
  tema_aurora: { acc: "#4ade80", acc2: "#7c3aed", cy: "#22d3ee" },
  tema_aprendiz: { acc: "#a3e635", acc2: "#3f6212", cy: "#fde047" },
  tema_mito: { acc: "#f0abfc", acc2: "#a16207", cy: "#fde68a" },
  tema_synthwave: { acc: "#f472b6", acc2: "#7c3aed", cy: "#22d3ee" },
  tema_mazmorra: { acc: "#f97316", acc2: "#44403c", cy: "#fbbf24" },
  tema_portatil: { acc: "#9bbc0f", acc2: "#306230", cy: "#8bac0f" },
  tema_arcade: { acc: "#facc15", acc2: "#7c3aed", cy: "#f43f5e" },
  tema_uva: { acc: "#c084fc", acc2: "#6b21a8", cy: "#a5b4fc" },
  tema_naranja: { acc: "#fb923c", acc2: "#c2410c", cy: "#fde047" },
  tema_chicle: { acc: "#f472b6", acc2: "#be185d", cy: "#7dd3fc" },
  tema_jade: { acc: "#34d399", acc2: "#047857", cy: "#fcd34d" },
  tema_medianoche: { acc: "#93c5fd", acc2: "#1e3a8a", cy: "#e2e8f0" },
};

// -------------------------------------------------------------------------------------- fondos ----
const CIRCUITO = svg('<g fill="none" stroke="#22d3ee" stroke-opacity=".35" stroke-width="1"><path d="M0 8h10l4 4h18M8 0v6M22 12v10l4 4h6M0 24h8l3-3"/><circle cx="8" cy="7" r="1.5"/><circle cx="22" cy="22" r="1.5"/><circle cx="11" cy="21" r="1.5"/></g>', 32, 32);
const OLAS = (c, o) => svg(`<path d="M0 20 Q8 14 16 20 T32 20 V32 H0z" fill="${c}" fill-opacity="${o}"/>`, 32, 32);
/** «Guarida del jefe»: rocas que flotan sin parar (de lado y de arriba abajo) sobre un río de lava que fluye. */
function guaridaJefe() {
  const url = (w, h, cuerpo) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${cuerpo}</svg>`)}")`;
  // roca pixel: cuerpo oscuro, borde de luz y grietas de lava (x, y = esquina; e = tamaño del pixel)
  const roca = (x, y, e, ancho = 12) => {
    const P = (cx, cy, w, h, c) => `<rect x="${x + cx * e}" y="${y + cy * e}" width="${w * e}" height="${h * e}" fill="${c}"/>`;
    const m = Math.round(ancho / 2);
    return P(2, 0, ancho - 4, 1, "#57534e") + P(1, 1, ancho - 2, 1, "#44403c") + P(0, 2, ancho, 3, "#292524") + P(1, 5, ancho - 2, 1, "#1c1917") + P(3, 6, ancho - 6, 1, "#1c1917")
      + P(2, 1, 3, 1, "#78716c") + P(m, 2, 1, 2, "#f97316") + P(m + 1, 3, 2, 1, "#fb923c") + P(2, 4, 2, 1, "#ea580c") + P(m - 1, 4, 1, 1, "#fde047")
      + P(4, 7, 1, 1, "#f97316") + P(ancho - 5, 7, 1, 2, "#fb923c");   // gotas de lava que caen
  };
  const capaA = url(320, 200, roca(24, 40, 4, 14) + roca(190, 120, 3, 12) + roca(250, 20, 2, 10));
  const capaB = url(420, 240, roca(80, 150, 2, 12) + roca(300, 70, 3, 9) + roca(170, 20, 2, 8));
  const brasas = url(160, 160, '<rect x="20" y="30" width="2" height="2" fill="#fdba74"/><rect x="90" y="110" width="2" height="2" fill="#fde047"/><rect x="130" y="60" width="2" height="2" fill="#f97316"/><rect x="50" y="140" width="2" height="2" fill="#fb923c"/>');
  const lava = url(64, 44, '<path d="M0 12h8v-4h8v4h8v-6h8v6h8v-4h8v4h8v-2h8v34H0z" fill="#ea580c"/><path d="M0 20h12v-4h8v4h16v-4h12v4h16v24H0z" fill="#f97316"/><path d="M0 30h6v-2h10v2h14v-4h10v4h24v14H0z" fill="#facc15"/><rect x="18" y="34" width="4" height="2" fill="#fef9c3"/><rect x="44" y="38" width="6" height="2" fill="#fef9c3"/>');
  return `background:${capaA} 0 0/320px 200px repeat,${capaB} 0 0/420px 240px repeat,${brasas} 0 0/160px 160px repeat,${lava} 0 100%/64px 44px repeat-x,`
    + "radial-gradient(ellipse 120% 60% at 50% 110%,rgba(249,115,22,.55),transparent 70%),linear-gradient(#0c0403,#1c0a05 60%,#2a0d04);"
    + "animation:cc-guarida 24s linear infinite,cc-late-fondo 3s ease-in-out infinite";
}
/** Movimiento continuo de la guarida: la capa A va a la izquierda, la B a la derecha (con vaivén vertical) y las brasas suben. */
function cuadrosGuarida() {
  const pasos = 12;
  let k = "";
  for (let i = 0; i <= pasos; i++) {
    const t = i / pasos, onda = Math.sin(t * Math.PI * 4);
    const ax = (-320 * t).toFixed(1), ay = (onda * 12).toFixed(1);
    const bx = (420 * t).toFixed(1), by = (-onda * 9 + Math.sin(t * Math.PI * 2) * 6).toFixed(1);
    k += `${(t * 100).toFixed(2)}%{background-position:${ax}px ${ay}px,${bx}px ${by}px,${(40 * Math.sin(t * Math.PI * 2)).toFixed(1)}px ${(-320 * t).toFixed(1)}px,${(-256 * t).toFixed(1)}px 100%,0 0,0 0}`;
  }
  return `@keyframes cc-guarida{${k}}`;
}
export const FONDOS = {
  // ---- nuevos: CSS puro y UNA sola animación cada uno (no traban el celular)
  fondo_cielo_nubes: { css: "background:radial-gradient(90px 36px at 18% 22%,#fff 60%,transparent 62%),radial-gradient(120px 44px at 64% 14%,#fff 60%,transparent 62%),radial-gradient(100px 38px at 86% 46%,#fff 60%,transparent 62%),radial-gradient(80px 30px at 34% 62%,rgba(255,255,255,.85) 60%,transparent 62%),linear-gradient(#7dd3fc,#bae6fd 60%,#e0f2fe)" },
  fondo_amanecer: { css: "background:radial-gradient(circle at 50% 78%,#fef08a 0,#fdba74 10%,transparent 32%),linear-gradient(#1e3a8a 0%,#7c3aed 30%,#f472b6 58%,#fdba74 78%,#fef3c7)" },
  fondo_cafe_lluvia: { css: "background:repeating-linear-gradient(105deg,rgba(186,230,253,.22) 0 1px,transparent 1px 22px) 0 0/220px 220px,radial-gradient(ellipse at 30% 110%,rgba(251,191,36,.28),transparent 55%),linear-gradient(#1c1917,#292524 60%,#44403c);animation:cc-lluvia-cafe 1.1s linear infinite", oscuro: true },
  fondo_mar_estrellas: { css: "background:radial-gradient(1.4px 1.4px at 12% 18%,#fff,transparent),radial-gradient(1px 1px at 42% 30%,#e0f2fe,transparent),radial-gradient(1.6px 1.6px at 72% 12%,#fff,transparent),radial-gradient(1px 1px at 88% 36%,#fff,transparent),radial-gradient(ellipse 120% 40% at 50% 100%,rgba(56,189,248,.45),transparent 70%),linear-gradient(#020617,#0c1a3d 55%,#0e3a5f);background-size:260px 260px,320px 320px,280px 280px,360px 360px,100% 100%,100% 100%;animation:cc-titilar 7s ease-in-out infinite alternate", oscuro: true },
  fondo_ciudad_neon: { css: "background:linear-gradient(transparent 62%,#0b0420 62%),repeating-linear-gradient(90deg,#1e1b4b 0 38px,#312e81 38px 46px,#1e1b4b 46px 70px,transparent 70px 84px) 0 100%/100% 46% no-repeat,radial-gradient(circle at 75% 30%,rgba(236,72,153,.55),transparent 30%),radial-gradient(circle at 20% 40%,rgba(34,211,238,.45),transparent 32%),linear-gradient(#0f0524,#3b0764 60%,#831843);animation:cc-neon-latido 4s ease-in-out infinite", oscuro: true },
  fondo_selva_neon: { css: "background:radial-gradient(40% 30% at 20% 80%,rgba(163,230,53,.45),transparent 70%),radial-gradient(35% 28% at 80% 70%,rgba(34,211,238,.4),transparent 70%),repeating-radial-gradient(circle at 50% 120%,rgba(74,222,128,.18) 0 6px,transparent 6px 26px),linear-gradient(#022c22,#052e16 60%,#011d12);background-size:200% 200%,200% 200%,100% 100%,100% 100%;animation:cc-aurora 14s ease-in-out infinite alternate", oscuro: true },
  fondo_tormenta: { css: "background:radial-gradient(ellipse at 50% 0,rgba(148,163,184,.55),transparent 60%),repeating-linear-gradient(100deg,rgba(203,213,225,.14) 0 1px,transparent 1px 18px) 0 0/180px 180px,linear-gradient(#0f172a,#1e293b 60%,#334155);animation:cc-relampago 6s linear infinite,cc-lluvia-cafe .8s linear infinite", oscuro: true },
  fondo_galaxia_espiral: { css: "background:radial-gradient(circle at 50% 50%,#fef3c7 0,#f0abfc 3%,transparent 12%),repeating-conic-gradient(from 0deg at 50% 50%,rgba(192,132,252,.38) 0 10deg,transparent 10deg 30deg),radial-gradient(1.2px 1.2px at 20% 30%,#fff,transparent) 0 0/180px 180px,radial-gradient(1px 1px at 70% 60%,#fff,transparent) 0 0/240px 240px,radial-gradient(circle at 50% 50%,#3b0764,#0b0118 70%);animation:cc-espiral 40s linear infinite", oscuro: true },
  fondo_aurora: { css: "background:radial-gradient(60% 50% at 20% 20%,rgba(74,222,128,.35),transparent 70%),radial-gradient(50% 45% at 80% 30%,rgba(56,189,248,.32),transparent 70%),radial-gradient(60% 50% at 50% 85%,rgba(192,132,252,.3),transparent 70%),#020617;background-size:200% 200%;animation:cc-aurora 18s ease-in-out infinite alternate", oscuro: true },
  fondo_galaxia: { css: "background:radial-gradient(1px 1px at 10% 20%,#fff,transparent),radial-gradient(1px 1px at 30% 70%,#fff,transparent),radial-gradient(1.5px 1.5px at 55% 35%,#fff,transparent),radial-gradient(1px 1px at 75% 80%,#fff,transparent),radial-gradient(1.5px 1.5px at 90% 15%,#fff,transparent),radial-gradient(1px 1px at 45% 90%,#fff,transparent),radial-gradient(ellipse at 70% 40%,rgba(147,51,234,.45),transparent 60%),radial-gradient(ellipse at 20% 80%,rgba(37,99,235,.4),transparent 55%),#05010f;background-size:220px 220px,300px 300px,260px 260px,340px 340px,280px 280px,200px 200px,100% 100%,100% 100%,100% 100%;animation:cc-titilar 6s ease-in-out infinite alternate", oscuro: true },
  fondo_matrix: { canvas: "matrix", css: "background:#010a04", oscuro: true },
  fondo_synthwave: { css: "background:linear-gradient(transparent 58%,rgba(236,72,153,.0) 58%),repeating-linear-gradient(90deg,rgba(236,72,153,.55) 0 2px,transparent 2px 60px) 0 62%/100% 38% no-repeat,repeating-linear-gradient(0deg,rgba(236,72,153,.55) 0 2px,transparent 2px 34px) 0 100%/100% 38% no-repeat,radial-gradient(circle at 50% 58%,#fde047 0,#f97316 9%,#db2777 15%,transparent 16%),linear-gradient(#1e0b3a 0%,#4c1d95 45%,#be185d 58%,#0f0524 58%);animation:cc-grid 3s linear infinite", oscuro: true },
  fondo_oceano: { css: `background:url("${OLAS("#38bdf8", ".18")}") 0 100%/160px 120px repeat-x,url("${OLAS("#0ea5e9", ".22")}") 40px 100%/220px 160px repeat-x,linear-gradient(#0c4a6e,#082f49 60%,#031525);animation:cc-olas 14s linear infinite`, oscuro: true },
  fondo_circuito: { css: `background:url("${CIRCUITO}") 0 0/64px 64px,radial-gradient(ellipse at 50% 0,#0f3b3a,#031413 70%)`, oscuro: true },
  fondo_atardecer: { css: "background:linear-gradient(160deg,#fde68a 0%,#fb923c 35%,#f43f5e 70%,#7c3aed 100%)" },
  fondo_bosque: { css: "background:radial-gradient(ellipse at 20% 0,rgba(187,247,208,.9),transparent 60%),linear-gradient(170deg,#dcfce7,#86efac 45%,#166534)" },
  fondo_cuadricula: { css: "background:linear-gradient(rgba(34,211,238,.25) 1px,transparent 1px) 0 0/40px 40px,linear-gradient(90deg,rgba(34,211,238,.25) 1px,transparent 1px) 0 0/40px 40px,radial-gradient(ellipse at 50% 30%,#0b2545,#020617 70%);animation:cc-cuadricula 8s linear infinite", oscuro: true },
  fondo_nieve: { canvas: "nieve", css: "background:radial-gradient(ellipse at 50% 120%,#1e3a8a,transparent 60%),linear-gradient(#020617,#0f172a 55%,#1e293b)", oscuro: true },
  fondo_luciernagas: { canvas: "luciernagas", css: "background:radial-gradient(ellipse at 50% 100%,#14532d,transparent 65%),linear-gradient(#020a05,#052e16 70%,#022c22)", oscuro: true },
  fondo_ciudad: { css: `background:url("${svg('<g fill="#0b0221"><rect x="0" y="14" width="5" height="18"/><rect x="6" y="8" width="6" height="24"/><rect x="13" y="17" width="4" height="15"/><rect x="18" y="5" width="7" height="27"/><rect x="26" y="12" width="6" height="20"/></g><g fill="#facc15" opacity=".8"><rect x="7.5" y="11" width="1" height="1"/><rect x="9.5" y="15" width="1" height="1"/><rect x="20" y="8" width="1" height="1"/><rect x="22" y="13" width="1" height="1"/><rect x="20" y="19" width="1" height="1"/><rect x="28" y="16" width="1" height="1"/><rect x="1.5" y="18" width="1" height="1"/><rect x="14" y="21" width="1" height="1"/></g><g fill="#f0abfc" opacity=".7"><rect x="23" y="24" width="1" height="1"/><rect x="8" y="22" width="1" height="1"/><rect x="29" y="25" width="1" height="1"/></g>', 32, 32)}") 0 100%/220px 220px repeat-x,radial-gradient(circle at 75% 30%,rgba(244,114,182,.55),transparent 25%),linear-gradient(#1e0b3b,#4c1d95 55%,#be185d)`, oscuro: true },
  fondo_hiperespacio: { canvas: "hiper", css: "background:radial-gradient(circle at 50% 50%,#1e1b4b,#020617 70%)", oscuro: true },
  fondo_agujero_negro: { canvas: "agujero", css: "background:radial-gradient(circle at 50% 50%,#000 6%,#7c2d12 12%,#f59e0b 15%,#4c1d95 30%,#020617 65%)", oscuro: true },
  fondo_cuaderno: { css: "background:linear-gradient(90deg,transparent 58px,rgba(239,68,68,.55) 58px 60px,transparent 60px),repeating-linear-gradient(#fffdf5 0 27px,rgba(59,130,246,.35) 27px 28px),#fffdf5" },
  fondo_plano: { css: "background:linear-gradient(rgba(255,255,255,.22) 1px,transparent 1px) 0 0/100px 100px,linear-gradient(90deg,rgba(255,255,255,.22) 1px,transparent 1px) 0 0/100px 100px,linear-gradient(rgba(255,255,255,.1) 1px,transparent 1px) 0 0/20px 20px,linear-gradient(90deg,rgba(255,255,255,.1) 1px,transparent 1px) 0 0/20px 20px,#1d4ed8", oscuro: true },
  fondo_pixel: { css: `background:url("${svg('<g shape-rendering="crispEdges"><rect x="4" y="6" width="8" height="2" fill="#fff"/><rect x="2" y="8" width="12" height="2" fill="#fff"/><rect x="20" y="3" width="6" height="2" fill="#fff"/><rect x="18" y="5" width="10" height="2" fill="#fff"/></g>', 32, 32)}") 0 0/192px 192px,linear-gradient(transparent 82%,#4ade80 82% 86%,#16a34a 86% 90%,#a16207 90%),#60a5fa;image-rendering:pixelated` },
  fondo_terminal: { css: "background:repeating-linear-gradient(rgba(0,0,0,.25) 0 1px,transparent 1px 3px),radial-gradient(ellipse at 50% 45%,#064e3b,#022c22 60%,#010b08);animation:cc-titilar 4s ease-in-out infinite alternate", oscuro: true },
  fondo_vaporwave: { css: "background:repeating-linear-gradient(90deg,rgba(94,234,212,.45) 0 2px,transparent 2px 64px) 0 100%/100% 42% no-repeat,repeating-linear-gradient(0deg,rgba(94,234,212,.45) 0 2px,transparent 2px 30px) 0 100%/100% 42% no-repeat,radial-gradient(circle at 50% 56%,#fde68a 0,#f472b6 11%,transparent 12%),linear-gradient(#2e1065,#be185d 56%,#1e0a3c 58%);animation:cc-grid 4s linear infinite", oscuro: true },
  fondo_lluvia: { canvas: "lluvia", css: "background:radial-gradient(ellipse at 50% 120%,#1e3a8a,transparent 60%),linear-gradient(#020617,#0f172a 60%,#111827)", oscuro: true },
  fondo_burbujas: { canvas: "burbujas", css: "background:radial-gradient(ellipse at 50% -10%,rgba(125,211,252,.4),transparent 60%),linear-gradient(#0369a1,#0c4a6e 55%,#082f49)", oscuro: true },
  fondo_fugaces: { canvas: "fugaces", css: "background:radial-gradient(1px 1px at 12% 18%,#fff,transparent),radial-gradient(1px 1px at 38% 62%,#fff,transparent),radial-gradient(1.5px 1.5px at 64% 28%,#fff,transparent),radial-gradient(1px 1px at 82% 74%,#fff,transparent),radial-gradient(1px 1px at 52% 88%,#fff,transparent),linear-gradient(#020617,#0b1440 70%,#1e1b4b);background-size:240px 240px,300px 300px,270px 270px,330px 330px,210px 210px,100% 100%", oscuro: true },
  fondo_sakura: { canvas: "sakura", css: "background:radial-gradient(ellipse at 20% 0,rgba(251,207,232,.9),transparent 55%),linear-gradient(170deg,#fdf2f8,#fbcfe8 50%,#f9a8d4)" },
  fondo_nebulosa: { canvas: "nebulosa", css: "background:#03010d", oscuro: true },
  fondo_dragon: { canvas: "brasas", css: "background:radial-gradient(ellipse at 50% 110%,rgba(249,115,22,.55),transparent 60%),radial-gradient(ellipse at 80% 20%,rgba(220,38,38,.35),transparent 50%),linear-gradient(#1c0505,#3b0a0a 60%,#120202)", oscuro: true },
  fondo_sol_retro: { css: "background:linear-gradient(transparent 62%,rgba(236,72,153,.0) 62%),repeating-linear-gradient(90deg,transparent 0 58px,rgba(236,72,153,.55) 58px 60px),repeating-linear-gradient(0deg,transparent 0 38px,rgba(236,72,153,.55) 38px 40px),radial-gradient(circle at 50% 62%,#fde047 0 9%,#fb923c 9.5% 13%,transparent 13.5%),linear-gradient(#1e1036 0%,#4c1d95 45%,#be185d 62%,#0f0524 62.2%);background-size:100% 100%,100% 38%,100% 38%,100% 100%,100% 100%;background-position:0 0,0 100%,0 100%,0 0,0 0;background-repeat:no-repeat;animation:cc-grid 2.4s linear infinite", oscuro: true },
  fondo_noche_campo: { css: "background:radial-gradient(3px 3px at 12% 30%,#fde047,transparent),radial-gradient(2px 2px at 30% 60%,#fef08a,transparent),radial-gradient(3px 3px at 52% 22%,#fde047,transparent),radial-gradient(2px 2px at 70% 70%,#fef08a,transparent),radial-gradient(3px 3px at 86% 40%,#fde047,transparent),radial-gradient(2px 2px at 44% 82%,#fde047,transparent),linear-gradient(180deg,#020617 0%,#052e16 70%,#022c22 100%);background-size:240px 240px,310px 310px,270px 270px,330px 330px,290px 290px,260px 260px,100% 100%;animation:cc-titilar 3.5s ease-in-out infinite alternate", oscuro: true },
  fondo_papel_cuadros: { css: "background:linear-gradient(rgba(59,130,246,.22) 1px,transparent 1px) 0 0/22px 22px,linear-gradient(90deg,rgba(59,130,246,.22) 1px,transparent 1px) 0 0/22px 22px,#fbfdff" },
  fondo_crt: { css: "background:repeating-linear-gradient(0deg,rgba(0,0,0,.35) 0 1px,transparent 1px 3px),radial-gradient(ellipse at center,#064e3b 0%,#022c22 70%,#000 100%);animation:cc-titilar 4s ease-in-out infinite alternate", oscuro: true },
  fondo_nebulosa_rosa: { css: "background:radial-gradient(1px 1px at 15% 25%,#fff,transparent),radial-gradient(1.5px 1.5px at 65% 15%,#fff,transparent),radial-gradient(1px 1px at 80% 75%,#fff,transparent),radial-gradient(1px 1px at 35% 85%,#fff,transparent),radial-gradient(45% 40% at 30% 40%,rgba(236,72,153,.55),transparent 70%),radial-gradient(40% 45% at 70% 60%,rgba(139,92,246,.55),transparent 70%),radial-gradient(35% 30% at 55% 30%,rgba(56,189,248,.35),transparent 70%),#0b0418;background-size:250px 250px,320px 320px,280px 280px,300px 300px,200% 200%,200% 200%,200% 200%,100% 100%;animation:cc-aurora 22s ease-in-out infinite alternate", oscuro: true },
  fondo_oceano_profundo: { css: "background:radial-gradient(4px 4px at 20% 80%,rgba(255,255,255,.5),transparent),radial-gradient(3px 3px at 60% 90%,rgba(255,255,255,.4),transparent),radial-gradient(5px 5px at 80% 70%,rgba(255,255,255,.35),transparent),repeating-linear-gradient(100deg,transparent 0 80px,rgba(125,211,252,.08) 80px 120px),linear-gradient(180deg,#0e7490 0%,#0c4a6e 35%,#082f49 70%,#020617 100%);background-size:200px 300px,260px 360px,300px 420px,200% 100%,100% 100%;animation:cc-olas 14s linear infinite", oscuro: true },
  fondo_mazmorra: { css: `background:url("${svg('<g shape-rendering="crispEdges"><rect width="32" height="32" fill="#292524"/><g fill="#44403c"><rect x="1" y="1" width="14" height="6"/><rect x="17" y="1" width="14" height="6"/><rect x="9" y="9" width="14" height="6"/><rect x="-7" y="9" width="14" height="6"/><rect x="25" y="9" width="14" height="6"/><rect x="1" y="17" width="14" height="6"/><rect x="17" y="17" width="14" height="6"/><rect x="9" y="25" width="14" height="6"/><rect x="-7" y="25" width="14" height="6"/><rect x="25" y="25" width="14" height="6"/></g></g>', 32, 32)}") 0 0/96px 96px,#1c1917;background-blend-mode:normal`, oscuro: true },
  fondo_espacial: { css: `background:url("${svg('<g shape-rendering="crispEdges"><path d="M6 10h2v2h2v4H4v-4h2z" fill="#22d3ee"/><path d="M6 16h2v2H6z" fill="#f97316"/><path d="M24 22h2v2h2v2h-6v-2h2z" fill="#f472b6"/><rect x="14" y="4" width="1" height="1" fill="#fff"/><rect x="28" y="12" width="1" height="1" fill="#fff"/><rect x="18" y="28" width="1" height="1" fill="#fff"/><rect x="2" y="26" width="1" height="1" fill="#fde047"/></g>', 32, 32)}") 0 0/120px 120px,radial-gradient(ellipse at 50% 0,#1e1b4b,#020617 70%);animation:cc-olas 30s linear infinite`, oscuro: true },
  fondo_pista: { css: "background:repeating-conic-gradient(#0f172a 0 25%,#f8fafc 0 50%) 0 0/24px 24px,#111;background:linear-gradient(90deg,transparent 46%,#facc15 46% 47%,transparent 47% 53%,#facc15 53% 54%,transparent 54%),repeating-linear-gradient(#475569 0 40px,#334155 40px 80px),repeating-conic-gradient(#0f172a 0 25%,#f8fafc 0 50%) 0 0/24px 24px", oscuro: true },
  fondo_lava_jefe: { css: guaridaJefe(), oscuro: true },
  fondo_salto_luz: { css: "background:repeating-conic-gradient(from 0deg at 50% 50%,transparent 0 4deg,rgba(147,197,253,.28) 4deg 4.4deg,transparent 4.4deg 9deg,rgba(244,114,182,.22) 9deg 9.3deg),radial-gradient(circle at 50% 50%,#fff 0 1%,#93c5fd 2%,#1e3a8a 14%,#020617 60%);animation:cc-late-fondo 2.4s ease-in-out infinite", oscuro: true },
  fondo_jungla: { css: `background:url("${svg('<g shape-rendering="crispEdges"><path d="M4 0h2v12H4zM22 0h2v8h-2z" fill="#166534"/><path d="M2 12h6v3H2zM20 8h6v3h-6zM12 22h8v3h-8z" fill="#22c55e"/><path d="M3 15h4v2H3zM21 11h4v2h-4z" fill="#15803d"/><rect x="14" y="4" width="2" height="2" fill="#fde047" fill-opacity=".6"/><rect x="28" y="20" width="2" height="2" fill="#fde047" fill-opacity=".5"/></g>', 32, 32)}") 0 0/112px 112px,radial-gradient(ellipse at 50% 0,rgba(253,224,71,.25),transparent 55%),linear-gradient(#14532d,#052e16 70%,#022c22)`, oscuro: true },
  fondo_pista_arcoiris: { css: "background:radial-gradient(120% 60% at 50% 120%,transparent 54%,#f43f5e 54.5% 55.5%,#f59e0b 56% 57%,#facc15 57.5% 58.5%,#22c55e 59% 60%,#22d3ee 60.5% 61.5%,#a855f7 62% 63%,transparent 63.5%),radial-gradient(2px 2px at 15% 20%,#fff,transparent),radial-gradient(2px 2px at 80% 15%,#fff,transparent),radial-gradient(1.5px 1.5px at 55% 35%,#fff,transparent),radial-gradient(1.5px 1.5px at 35% 10%,#fde047,transparent),linear-gradient(#0b0221,#1e0b4b 60%,#3b0764);animation:cc-olas 18s ease-in-out infinite alternate", oscuro: true },
  fondo_castillo: { css: `background:url("${svg('<g shape-rendering="crispEdges" fill="#0f172a"><path d="M4 32V18h2v-2h2v2h2v-6h2v-2h2v2h2v6h2v-2h2v2h2v14z"/><rect x="11" y="6" width="2" height="4"/></g><g fill="#fde047"><rect x="12" y="14" width="1" height="2"/><rect x="7" y="22" width="1" height="2"/><rect x="18" y="22" width="1" height="2"/></g>', 32, 32)}") 50% 100%/360px 360px no-repeat,radial-gradient(circle at 78% 22%,#fef9c3 0 4%,rgba(254,249,195,.25) 5%,transparent 14%),radial-gradient(1.5px 1.5px at 20% 30%,#fff,transparent),radial-gradient(1.5px 1.5px at 40% 12%,#fff,transparent),radial-gradient(1.5px 1.5px at 62% 40%,#fff,transparent),linear-gradient(#1e1b4b,#4c1d95 65%,#7e22ce)`, oscuro: true },
  fondo_portatil: { css: "background:radial-gradient(circle,rgba(15,56,15,.35) 1px,transparent 1.5px) 0 0/5px 5px,linear-gradient(#9bbc0f,#8bac0f)" },
  fondo_arcade: { css: "background:repeating-linear-gradient(0deg,rgba(0,0,0,.25) 0 2px,transparent 2px 4px),repeating-linear-gradient(90deg,rgba(244,63,94,.5) 0 2px,transparent 2px 56px) 0 100%/100% 40% no-repeat,repeating-linear-gradient(0deg,rgba(250,204,21,.45) 0 2px,transparent 2px 28px) 0 100%/100% 40% no-repeat,radial-gradient(2px 2px at 20% 18%,#fff,transparent),radial-gradient(2px 2px at 70% 12%,#fff,transparent),radial-gradient(2px 2px at 45% 30%,#facc15,transparent),linear-gradient(#0f0524,#3b0764 58%,#1e0336)", oscuro: true },
  fondo_islas: { css: `background:url("${svg('<g shape-rendering="crispEdges"><rect x="4" y="18" width="14" height="3" fill="#a855f7"/><rect x="6" y="21" width="10" height="3" fill="#6d28d9"/><rect x="9" y="24" width="4" height="3" fill="#4c1d95"/><rect x="11" y="13" width="2" height="5" fill="#f472b6"/><rect x="9" y="11" width="6" height="3" fill="#f9a8d4"/><rect x="22" y="6" width="6" height="2" fill="#fff" fill-opacity=".7"/><rect x="20" y="8" width="10" height="2" fill="#fff" fill-opacity=".7"/></g>', 32, 32)}") 0 0/160px 160px,linear-gradient(#38bdf8,#a5b4fc 55%,#f0abfc)` },
  fondo_cueva: { css: `background:url("${svg('<g shape-rendering="crispEdges"><path d="M6 26h2v-6h2v-4h2v4h2v6h2z" fill="#22d3ee" fill-opacity=".7"/><path d="M10 16h2v4h-2z" fill="#ecfeff"/><path d="M22 28h2v-4h2v-3h2v3h2v4z" fill="#c084fc" fill-opacity=".7"/><rect x="2" y="4" width="3" height="2" fill="#334155"/><rect x="18" y="10" width="2" height="2" fill="#334155"/></g>', 32, 32)}") 0 0/128px 128px,radial-gradient(ellipse at 50% 100%,rgba(34,211,238,.25),transparent 60%),linear-gradient(#020617,#111827 60%,#0b1120)`, oscuro: true },
  fondo_caramelo: { css: "background:repeating-linear-gradient(135deg,#fce7f3 0 28px,#fbcfe8 28px 56px,#fff 56px 70px)" },
  fondo_desierto: { css: "background:radial-gradient(circle at 72% 30%,#fef3c7 0 7%,#fde68a 8%,transparent 22%),radial-gradient(120% 40% at 30% 100%,#b45309 40%,transparent 41%),radial-gradient(110% 45% at 85% 100%,#d97706 45%,transparent 46%),linear-gradient(#fdba74,#fcd34d 55%,#f59e0b)" },
  fondo_binario: { css: `background:url("${svg('<g font-family="monospace" font-size="7" font-weight="700" fill="#22c55e" fill-opacity=".45"><text x="1" y="8">10</text><text x="17" y="15">01</text><text x="4" y="24">0</text><text x="21" y="30">1</text></g>', 32, 32)}") 0 0/64px 64px,radial-gradient(ellipse at 50% 30%,#052e16,#020617 70%)`, oscuro: true },
  fondo_arrecife: { css: "background:radial-gradient(5px 5px at 18% 70%,rgba(255,255,255,.55),transparent),radial-gradient(4px 4px at 42% 82%,rgba(255,255,255,.45),transparent),radial-gradient(6px 6px at 76% 64%,rgba(255,255,255,.5),transparent),radial-gradient(60% 30% at 20% 100%,#f472b6 40%,transparent 41%),radial-gradient(50% 25% at 80% 100%,#fb923c 40%,transparent 41%),linear-gradient(#5eead4,#0891b2 55%,#155e75)", oscuro: true },
  fondo_marte: { css: "background:radial-gradient(circle at 80% 18%,#fecaca 0 2%,transparent 2.5%),radial-gradient(circle at 70% 26%,#fde68a 0 1.2%,transparent 1.6%),radial-gradient(1px 1px at 20% 20%,#fff,transparent),radial-gradient(1px 1px at 40% 10%,#fff,transparent),radial-gradient(1px 1px at 60% 35%,#fff,transparent),radial-gradient(140% 50% at 50% 115%,#c2410c 45%,#7c2d12 60%,transparent 61%),linear-gradient(#1c0a05,#431407 60%,#7c2d12)", oscuro: true },
  fondo_aurora_polar: { css: "background:radial-gradient(70% 40% at 30% 25%,rgba(52,211,153,.55),transparent 70%),radial-gradient(60% 35% at 70% 20%,rgba(34,211,238,.45),transparent 70%),radial-gradient(50% 30% at 50% 35%,rgba(167,139,250,.4),transparent 70%),linear-gradient(180deg,#020617 0%,#0f172a 60%,#e2e8f0 60.3%,#cbd5e1 100%);background-size:200% 200%,200% 200%,200% 200%,100% 100%;animation:cc-aurora 12s ease-in-out infinite alternate", oscuro: true },
};
// Los fondos de paisaje se dibujan como ilustraciones por capas (js/escenas-fondos.js), no como manchas de degradado.
// Misma clave y mismo precio: quien ya los tenía los ve mejorados sin hacer nada.
for (const [clave, id] of Object.entries({ fondo_aurora: "aurora", fondo_aurora_polar: "aurora_polar", fondo_atardecer: "atardecer", fondo_bosque: "bosque",
  fondo_desierto: "desierto", fondo_marte: "marte", fondo_arrecife: "arrecife", fondo_oceano: "oceano", fondo_noche_campo: "noche_campo",
  fondo_galaxia: "galaxia", fondo_nebulosa: "nebulosa", fondo_nebulosa_rosa: "nebulosa_rosa", fondo_salto_luz: "salto_luz" })) {
  if (!FONDOS[clave]) continue;
  // se dibuja la primera vez que se usa (no en cada página que carga cosmeticos.js)
  let hecho = null;
  Object.defineProperty(FONDOS, clave, { enumerable: true, configurable: true, get: () => (hecho ||= (() => { const p = paisaje(id); return { css: p.css, capas: p.capas, oscuro: Boolean(p.oscuro) }; })()) });
}
// Los épicos y legendarios se mueven como un GIF: a los que eran quietos se les pone una capa animada encima
for (const clave of FONDOS_CON_MOVIMIENTO) {
  const f = FONDOS[clave];
  if (!f || f.capas) continue;
  let capas = null;
  Object.defineProperty(f, "capas", { enumerable: true, configurable: true, get: () => (capas ||= movimientoFondo(clave)) });
}

// -------------------------------------------------------------------------------------- marcos ----
/* ===== Diseños del Teclado de CódigoCamp en el celular (teclado completo, barra de símbolos y teclas de la terminal) =====
 * bg/fg/borde: colores de las teclas · anim: animación de los épicos y legendarios. */
export const TECLADOS = {
  teclado_menta: { bg: "linear-gradient(180deg,#ecfdf5,#d1fae5)", fg: "#065f46", borde: "#6ee7b7", enter: "#10b981",
    fondo: "radial-gradient(30px 14px at 20% 30%,#a7f3d0 60%,transparent 62%),radial-gradient(26px 12px at 76% 70%,#a7f3d0 60%,transparent 62%),linear-gradient(180deg,#d1fae5,#99f6e4)" },
  teclado_cafe: { bg: "linear-gradient(180deg,#fef3c7,#fde68a)", fg: "#451a03", borde: "#92400e", enter: "#78350f", sombra: "0 3px 0 #78350f",
    fondo: "radial-gradient(circle at 20% 30%,rgba(120,53,15,.25) 0 10px,transparent 11px),radial-gradient(circle at 80% 60%,rgba(120,53,15,.2) 0 14px,transparent 15px),linear-gradient(180deg,#d6a26b,#a16207)" },
  teclado_cosmos: { bg: "rgba(30,27,75,.85)", fg: "#f5d0fe", borde: "#a855f7", enter: "#c084fc", sombra: "0 0 10px rgba(192,132,252,.45)", chispa: ["#f0abfc", "#a5f3fc", "#fde68a"],
    fondo: "radial-gradient(1.5px 1.5px at 15% 25%,#fff,transparent),radial-gradient(1px 1px at 45% 70%,#e9d5ff,transparent),radial-gradient(1.5px 1.5px at 78% 30%,#fff,transparent),radial-gradient(ellipse at 70% 60%,rgba(168,85,247,.45),transparent 60%),linear-gradient(180deg,#0b0118,#1e1b4b)", anim: "galaxia" },
  // fondo: el fondo del teclado (arte en CSS) · chispa: color de las chispas al tocar (épicos y legendarios)
  teclado_pastel: { bg: "linear-gradient(160deg,#fff1f8,#ede9fe)", fg: "#7e22ce", borde: "#f5d0fe", enter: "#c084fc",
    fondo: "radial-gradient(60px 26px at 15% 30%,#fff 60%,transparent 62%),radial-gradient(80px 30px at 70% 18%,#fff 60%,transparent 62%),radial-gradient(70px 26px at 88% 80%,#fff 60%,transparent 62%),linear-gradient(180deg,#fbcfe8,#c4b5fd)" },
  teclado_madera: { bg: "linear-gradient(180deg,#fef3c7,#fde68a)", fg: "#78350f", borde: "#b45309", enter: "#92400e", sombra: "0 3px 0 #92400e",
    fondo: "repeating-linear-gradient(90deg,rgba(0,0,0,.08) 0 2px,transparent 2px 90px),repeating-linear-gradient(178deg,#a16207 0 3px,#92400e 3px 7px,#a16207 7px 12px,#854d0e 12px 15px)" },
  teclado_noche: { bg: "#1e293b", fg: "#e2e8f0", borde: "#334155", enter: "#6366f1",
    fondo: "radial-gradient(1.5px 1.5px at 10% 20%,#fff,transparent),radial-gradient(1px 1px at 30% 70%,#cbd5e1,transparent),radial-gradient(1.5px 1.5px at 60% 30%,#fff,transparent),radial-gradient(1px 1px at 85% 60%,#e2e8f0,transparent),radial-gradient(22px 22px at 88% 18%,#fef9c3 45%,transparent 50%),linear-gradient(180deg,#020617,#1e1b4b)" },
  teclado_hacker: { bg: "rgba(0,20,6,.85)", fg: "#4ade80", borde: "#166534", enter: "#16a34a", sombra: "0 0 8px rgba(74,222,128,.35)",
    fondo: "repeating-linear-gradient(0deg,rgba(74,222,128,.07) 0 1px,transparent 1px 4px),repeating-linear-gradient(90deg,rgba(74,222,128,.12) 0 2px,transparent 2px 22px),#000", anim: "lluvia" },
  teclado_hielo: { bg: "linear-gradient(160deg,rgba(255,255,255,.95),rgba(186,230,253,.8))", fg: "#075985", borde: "#7dd3fc", enter: "#0ea5e9", sombra: "inset 0 1px 0 #fff,0 2px 6px rgba(14,165,233,.25)",
    fondo: "conic-gradient(from 30deg at 20% 30%,transparent 0 80deg,rgba(255,255,255,.5) 80deg 84deg,transparent 84deg),conic-gradient(from 200deg at 75% 60%,transparent 0 60deg,rgba(255,255,255,.45) 60deg 64deg,transparent 64deg),linear-gradient(180deg,#e0f2fe,#7dd3fc)" },
  teclado_retro: { bg: "#efe6cf", fg: "#7c2d12", borde: "#c2410c", enter: "#ea580c", sombra: "inset 0 -4px 0 #cbbd9a",
    fondo: "linear-gradient(180deg,transparent 0 70%,#ea580c 70% 74%,transparent 74% 78%,#f59e0b 78% 82%,transparent 82% 86%,#facc15 86% 90%,transparent 90%),#d6c8a4" },
  teclado_sakura: { bg: "linear-gradient(160deg,#fff,#ffe4ef)", fg: "#be185d", borde: "#f9a8d4", enter: "#ec4899", sombra: "0 2px 0 #f9a8d4",
    fondo: "radial-gradient(7px 5px at 12% 22%,#fbcfe8 70%,transparent 75%),radial-gradient(6px 4px at 34% 70%,#f9a8d4 70%,transparent 75%),radial-gradient(8px 5px at 58% 18%,#fce7f3 70%,transparent 75%),radial-gradient(6px 4px at 80% 62%,#fbcfe8 70%,transparent 75%),radial-gradient(7px 5px at 93% 28%,#f9a8d4 70%,transparent 75%),linear-gradient(180deg,#fdf2f8,#f9a8d4)" },
  teclado_oceano: { bg: "linear-gradient(180deg,rgba(255,255,255,.85),rgba(165,243,252,.75))", fg: "#155e75", borde: "#67e8f9", enter: "#0891b2", sombra: "inset 0 1px 0 #fff,0 2px 4px rgba(8,145,178,.3)",
    fondo: "radial-gradient(5px 5px at 15% 30%,rgba(255,255,255,.7) 40%,transparent 60%),radial-gradient(4px 4px at 45% 75%,rgba(255,255,255,.6) 40%,transparent 60%),radial-gradient(6px 6px at 78% 40%,rgba(255,255,255,.6) 40%,transparent 60%),repeating-radial-gradient(120% 40% at 50% 120%,#0e7490 0 12px,#0891b2 12px 24px),#0c4a6e" },
  teclado_neon: { bg: "rgba(15,7,32,.85)", fg: "#67e8f9", borde: "#f0abfc", enter: "#d946ef", chispa: ["#22d3ee", "#f0abfc", "#a78bfa"], anim: "neon",
    fondo: "linear-gradient(180deg,transparent 55%,rgba(217,70,239,.35)),repeating-linear-gradient(90deg,rgba(34,211,238,.35) 0 1px,transparent 1px 34px),repeating-linear-gradient(0deg,rgba(217,70,239,.3) 0 1px,transparent 1px 26px),radial-gradient(120% 60% at 50% 110%,#7e22ce,#0b0418)", fondoAnim: "grid" },
  teclado_lava: { bg: "linear-gradient(120deg,#7f1d1d,#ea580c,#facc15,#ea580c,#7f1d1d)", fg: "#fff7ed", borde: "#450a0a", enter: "#facc15", chispa: ["#facc15", "#f97316", "#ef4444"], anim: "flujo",
    fondo: "radial-gradient(40px 30px at 20% 80%,#f97316,transparent 70%),radial-gradient(60px 40px at 70% 90%,#facc15,transparent 70%),radial-gradient(50px 30px at 90% 30%,#ef4444,transparent 70%),linear-gradient(180deg,#1c0a05,#450a0a)", fondoAnim: "lava" },
  teclado_dragon: { bg: "linear-gradient(135deg,#064e3b,#059669 40%,#f97316 60%,#064e3b)", fg: "#ecfdf5", borde: "#fbbf24", enter: "#f97316", chispa: ["#f97316", "#fbbf24", "#34d399"], anim: "flujo",
    fondo: "radial-gradient(18px 10px at 10% 20%,rgba(16,185,129,.5),transparent 70%),radial-gradient(18px 10px at 30% 20%,rgba(16,185,129,.5),transparent 70%),radial-gradient(60px 40px at 25% 95%,#f97316,transparent 70%),radial-gradient(70px 40px at 80% 100%,#facc15,transparent 70%),repeating-radial-gradient(circle at 50% 0,#022c22 0 10px,#064e3b 10px 20px)", fondoAnim: "lava" },
  teclado_arcoiris: { bg: "linear-gradient(90deg,#ef4444,#f97316,#facc15,#22c55e,#06b6d4,#6366f1,#d946ef,#ef4444)", fg: "#fff", borde: "rgba(255,255,255,.7)", enter: "#fff", chispa: ["#ef4444", "#facc15", "#22c55e", "#06b6d4", "#d946ef"], anim: "arcoiris",
    fondo: "linear-gradient(115deg,rgba(239,68,68,.55),rgba(250,204,21,.5),rgba(34,197,94,.5),rgba(6,182,212,.55),rgba(99,102,241,.55),rgba(217,70,239,.55),rgba(239,68,68,.55)),#111", fondoAnim: "aurora" },
  teclado_galaxia: { bg: "radial-gradient(circle at 30% 30%,#a78bfa,#4c1d95 45%,#0f0a2a)", fg: "#f5f3ff", borde: "#c4b5fd", enter: "#f0abfc", chispa: ["#fff", "#c4b5fd", "#f0abfc", "#67e8f9"], anim: "galaxia",
    fondo: "radial-gradient(1.5px 1.5px at 8% 20%,#fff,transparent),radial-gradient(1px 1px at 22% 65%,#e9d5ff,transparent),radial-gradient(2px 2px at 41% 32%,#fff,transparent),radial-gradient(1px 1px at 57% 80%,#c4b5fd,transparent),radial-gradient(1.5px 1.5px at 73% 15%,#fff,transparent),radial-gradient(1px 1px at 92% 55%,#f0abfc,transparent),radial-gradient(70% 90% at 25% 40%,rgba(168,85,247,.55),transparent 70%),radial-gradient(60% 80% at 80% 70%,rgba(34,211,238,.35),transparent 70%),#07041a", fondoAnim: "nebulosa" },
  teclado_aurora: { bg: "linear-gradient(160deg,rgba(255,255,255,.22),rgba(255,255,255,.06))", fg: "#ecfeff", borde: "rgba(167,243,208,.8)", enter: "#34d399", sombra: "inset 0 1px 0 rgba(255,255,255,.5),0 0 10px rgba(52,211,153,.35)", chispa: ["#34d399", "#22d3ee", "#a78bfa", "#fff"], anim: "galaxia",
    fondo: "radial-gradient(1.5px 1.5px at 10% 15%,#fff,transparent),radial-gradient(1px 1px at 55% 10%,#fff,transparent),radial-gradient(1.5px 1.5px at 88% 22%,#fff,transparent),linear-gradient(100deg,transparent 10%,rgba(52,211,153,.6) 30%,rgba(34,211,238,.45) 45%,transparent 55%,rgba(167,139,250,.55) 75%,transparent 90%),linear-gradient(180deg,#020617,#0f172a 60%,#064e3b)", fondoAnim: "aurora" },
  teclado_oro: { bg: "linear-gradient(135deg,#78350f,#f59e0b 30%,#fde68a 50%,#d97706 70%,#78350f)", fg: "#451a03", borde: "#fde68a", enter: "#fef3c7", chispa: ["#fde68a", "#facc15", "#fff7ed"], anim: "oro",
    fondo: "radial-gradient(1.5px 1.5px at 12% 30%,#fff7ed,transparent),radial-gradient(2px 2px at 48% 70%,#fde68a,transparent),radial-gradient(1.5px 1.5px at 82% 25%,#fff,transparent),linear-gradient(120deg,transparent 35%,rgba(255,255,255,.35) 50%,transparent 65%),linear-gradient(180deg,#1c1204,#422006)", fondoAnim: "destello" },
};
const SEL_TECLAS = ".ed-tactil button,.term-teclas button,.cc-mini-teclado i,.cc-teclado .cct-fila button,.cc-teclado .cct-flechas button";
export function cssTeclado(clave, ambito = "html[data-teclado]") {
  const t = TECLADOS[clave];
  if (!t) return "";
  const sel = SEL_TECLAS.split(",").map((x) => `${ambito} ${x}`).join(",");
  const caja = `${ambito} :is(.ed-tactil,.term-teclas,.cc-mini-teclado,.cc-teclado)`;
  let css = `${sel}{background:${t.bg}!important;color:${t.fg}!important;border:1.5px solid ${t.borde}!important;box-shadow:${t.sombra || "0 2px 0 rgba(0,0,0,.25)"}!important;text-shadow:none}
${caja}{background:${t.fondo}!important;background-size:cover!important;--tk-chispa:${(t.chispa || [t.borde])[0]};--tk-enter:${t.enter || t.borde}}
${ambito} :is(.cc-teclado .cct-fila button[data-k="⏎"],.cc-mini-teclado i.ent){background:${t.enter || t.borde}!important;color:${t.enter && /^#f|^#e|#fff/i.test(t.enter) ? "#111" : "#fff"}!important}
${ambito} :is(.ed-tactil,.term-teclas) button small{color:inherit!important;opacity:.85}
${sel.split(",").map((x) => `${x}:active`).join(",")}{filter:brightness(1.25);transform:scale(.92)}`;
  const anim = {
    neon: `${sel}{animation:cc-tk-neon 2.4s ease-in-out infinite;text-shadow:0 0 6px #22d3ee!important}`,
    flujo: `${sel}{background-size:300% 100%!important;animation:cc-tk-flujo 5s linear infinite}`,
    arcoiris: `${sel}{background-size:800% 100%!important;animation:cc-tk-arco 6s linear infinite;text-shadow:0 1px 2px rgba(0,0,0,.45)!important}`,
    galaxia: `${sel}{background-size:180% 180%!important;animation:cc-tk-galaxia 7s ease-in-out infinite}`,
    oro: `${sel}{background-size:250% 100%!important;animation:cc-tk-oro 3.2s ease-in-out infinite}`,
    lluvia: "",
  }[t.anim] || "";
  // El fondo del teclado también se mueve en los épicos y legendarios
  const fondoAnim = {
    grid: `${caja}{background-size:100% 100%,34px 100%,100% 26px,100% 100%!important;animation:cc-tkf-grid 2.5s linear infinite}`,
    lava: `${caja}{background-size:200% 200%!important;animation:cc-tkf-lava 6s ease-in-out infinite alternate}`,
    aurora: `${caja}{background-size:400% 100%!important;animation:cc-tkf-aurora 9s linear infinite}`,
    nebulosa: `${caja}{background-size:100% 100%,100% 100%,100% 100%,100% 100%,100% 100%,100% 100%,180% 180%,180% 180%,100% 100%!important;animation:cc-tkf-nebulosa 12s ease-in-out infinite alternate}`,
    destello: `${caja}{background-size:100% 100%,100% 100%,100% 100%,300% 100%,100% 100%!important;animation:cc-tkf-destello 4s ease-in-out infinite}`,
  }[t.fondoAnim] || (t.anim === "lluvia" ? `${caja}{background-size:100% 4px,22px 100%,100% 100%!important;animation:cc-tkf-lluvia 1.2s linear infinite}` : "");
  // Cada tecla empieza su animación un poco después que la anterior: parece una ola
  const ola = t.anim ? Array.from({ length: 14 }, (_, i) => `${ambito} :is(.ed-tactil,.term-teclas,.cc-mini-teclado,.cc-teclado .cct-fila) :is(button,i):nth-child(14n+${i + 1}){animation-delay:-${(i * 0.18).toFixed(2)}s}`).join("\n") : "";
  return `${css}\n${anim}\n${fondoAnim}\n${ola}
@keyframes cc-tk-neon{0%,100%{box-shadow:0 0 4px #22d3ee,0 0 0 #f0abfc}50%{box-shadow:0 0 12px #f0abfc,0 0 4px #22d3ee}}
@keyframes cc-tk-flujo{to{background-position:300% 0}}@keyframes cc-tk-arco{to{background-position:800% 0}}
@keyframes cc-tk-galaxia{0%,100%{background-position:0 0}50%{background-position:100% 100%}}
@keyframes cc-tk-oro{0%,100%{background-position:0 0}50%{background-position:100% 0}}
@keyframes cc-tkf-grid{to{background-position:0 0,0 0,0 26px,0 0}}@keyframes cc-tkf-lava{to{background-position:100% 100%}}
@keyframes cc-tkf-aurora{to{background-position:400% 0}}@keyframes cc-tkf-nebulosa{to{background-position:0 0,0 0,0 0,0 0,0 0,0 0,100% 60%,0 40%,0 0}}
@keyframes cc-tkf-destello{0%,100%{background-position:0 0,0 0,0 0,150% 0,0 0}50%{background-position:0 0,0 0,0 0,-50% 0,0 0}}
@keyframes cc-tkf-lluvia{to{background-position:0 4px,0 0,0 0}}
@media (prefers-reduced-motion:reduce){${sel},${caja}{animation:none!important}}`;
}
/** Colores de las chispas al tocar una tecla (solo épicos y legendarios) o null. */
export const chispasTeclado = (clave) => TECLADOS[clave]?.chispa || null;

export const MARCOS = {
  marco_bambu: "background:repeating-linear-gradient(90deg,#65a30d 0 9px,#3f6212 9px 11px,#84cc16 11px 20px);box-shadow:0 0 8px rgba(132,204,22,.5)",
  marco_corazones: "background:repeating-conic-gradient(#fb7185 0 18deg,#fecdd3 18deg 36deg);box-shadow:0 0 12px rgba(251,113,133,.7);animation:cc-rot 10s linear infinite",
  marco_pixel_arcoiris: "background:repeating-conic-gradient(#ef4444 0 30deg,#f59e0b 30deg 60deg,#facc15 60deg 90deg,#22c55e 90deg 120deg,#3b82f6 120deg 150deg,#a855f7 150deg 180deg);box-shadow:0 0 10px rgba(168,85,247,.5);animation:cc-rot 6s steps(12) infinite",
  marco_tormenta: "background:conic-gradient(#0f172a,#64748b,#e2e8f0,#38bdf8,#0f172a);box-shadow:0 0 18px rgba(56,189,248,.8);animation:cc-rot 2.4s linear infinite,cc-relampago 4s linear infinite",
  marco_cometa: "background:conic-gradient(from 0deg,transparent 0 60%,#fde047 80%,#fff 90%,#f97316 100%);box-shadow:0 0 14px rgba(253,224,71,.7);animation:cc-rot 1.8s linear infinite",
  marco_holograma: "background:conic-gradient(#a5f3fc,#f0abfc,#fde68a,#86efac,#a5f3fc);filter:saturate(1.4) brightness(1.1);box-shadow:0 0 22px 5px rgba(240,171,252,.75),inset 0 0 8px #fff;animation:cc-rot 2.6s linear infinite,cc-holo 3s ease-in-out infinite",
  marco_neon: "box-shadow:0 0 0 3px #22d3ee,0 0 14px 4px rgba(34,211,238,.7)",
  marco_arcoiris: "background:conic-gradient(#f43f5e,#f59e0b,#84cc16,#22d3ee,#6366f1,#d946ef,#f43f5e) ;animation:cc-rot 4s linear infinite",
  marco_oro: "background:linear-gradient(135deg,#fde68a,#b45309 30%,#fef3c7 45%,#92400e 60%,#fde68a 75%,#b45309) 0 0/300% 300%;box-shadow:0 0 12px rgba(251,191,36,.6);animation:cc-oro 3.5s linear infinite",
  marco_fuego: "background:conic-gradient(from 0deg,#7f1d1d,#ef4444,#f97316,#fde047,#f97316,#ef4444,#7f1d1d);box-shadow:0 0 16px rgba(249,115,22,.8);animation:cc-rot 2.2s linear infinite",
  marco_codigo: "background:repeating-conic-gradient(#22c55e 0 12deg,transparent 12deg 24deg);box-shadow:0 0 10px rgba(34,197,94,.6);animation:cc-rot 8s steps(30) infinite",
  marco_hielo: "background:conic-gradient(#e0f2fe,#7dd3fc,#f0f9ff,#38bdf8,#e0f2fe);box-shadow:0 0 14px rgba(125,211,252,.8),inset 0 0 6px #fff;animation:cc-rot 9s linear infinite",
  marco_plasma: "background:conic-gradient(#f0abfc,#6366f1,#22d3ee,#a3e635,#f0abfc);filter:saturate(1.6);box-shadow:0 0 22px 6px rgba(99,102,241,.7);animation:cc-rot 1.6s linear infinite",
  marco_diamante: "background:conic-gradient(#ecfeff,#67e8f9 10%,#fff 20%,#a5f3fc 35%,#e0f2fe 50%,#22d3ee 65%,#fff 80%,#ecfeff);box-shadow:0 0 26px 6px rgba(165,243,252,.85),0 0 4px 1px #fff;animation:cc-rot 5s linear infinite",
  marco_legendario: "background:conic-gradient(#facc15,#a855f7,#22d3ee,#facc15);box-shadow:0 0 20px 4px rgba(168,85,247,.7),0 0 6px 2px rgba(250,204,21,.9);animation:cc-rot 3s linear infinite",
  marco_menta: "background:#6ee7b7;box-shadow:0 0 0 2px #047857",
  marco_cereza: "background:#fb7185;box-shadow:0 0 0 2px #9f1239",
  marco_pixel: "background:repeating-conic-gradient(#f43f5e 0 30deg,#facc15 30deg 60deg,#22d3ee 60deg 90deg,#4ade80 90deg 120deg);animation:cc-rot 6s steps(12) infinite",
  marco_oceano: "background:conic-gradient(#0c4a6e,#38bdf8,#e0f2fe,#0ea5e9,#0c4a6e);box-shadow:0 0 10px rgba(56,189,248,.6);animation:cc-rot 6s linear infinite",
  marco_rayo: "background:repeating-conic-gradient(#fde047 0 14deg,#1f2937 14deg 22deg);box-shadow:0 0 14px rgba(253,224,71,.8);animation:cc-rot 1.2s steps(6) infinite",
  marco_sakura: "background:conic-gradient(#fdf2f8,#f9a8d4,#fff,#f472b6,#fdf2f8);box-shadow:0 0 12px rgba(244,114,182,.6);animation:cc-rot 7s linear infinite",
  marco_galaxia: "background:conic-gradient(from 90deg,#1e1b4b,#7c3aed,#f0abfc,#22d3ee,#1e1b4b);box-shadow:0 0 22px 5px rgba(124,58,237,.65);animation:cc-rot 3.5s linear infinite",
  marco_sol: "background:conic-gradient(#fef3c7,#f59e0b,#fde047,#ea580c,#fef3c7);box-shadow:0 0 26px 8px rgba(245,158,11,.75),0 0 6px 2px #fff7;animation:cc-rot 2.5s linear infinite",
  marco_retro8: "background:conic-gradient(#f43f5e 0 25%,#facc15 0 50%,#4ade80 0 75%,#22d3ee 0);animation:cc-rot 6s steps(8) infinite",
  marco_petalos: "background:repeating-conic-gradient(#f9a8d4 0 20deg,#fdf2f8 20deg 30deg,#f472b6 30deg 45deg);box-shadow:0 0 10px rgba(244,114,182,.55);animation:cc-rot 10s linear infinite",
  marco_cyber: "background:repeating-conic-gradient(#f0abfc 0 8deg,transparent 8deg 16deg,#fde047 16deg 22deg,transparent 22deg 40deg);box-shadow:0 0 12px rgba(240,171,252,.7);animation:cc-rot 3s steps(12) infinite",
  marco_esmeralda: "background:conic-gradient(#064e3b,#34d399,#ecfdf5,#10b981,#065f46,#6ee7b7,#064e3b);box-shadow:0 0 12px rgba(16,185,129,.6),inset 0 0 4px #fff;animation:cc-rot 7s linear infinite",
  marco_lava: "background:conic-gradient(#1c1917,#dc2626,#1c1917,#f97316,#1c1917,#facc15,#1c1917);box-shadow:0 0 16px rgba(220,38,38,.75);animation:cc-rot 5s linear infinite",
  marco_aurora: "background:conic-gradient(#4ade80,#22d3ee,#a78bfa,#f0abfc,#22d3ee,#4ade80);box-shadow:0 0 18px rgba(74,222,128,.55),0 0 30px rgba(167,139,250,.35);animation:cc-rot 6s linear infinite",
  marco_estelar: "background:radial-gradient(circle at 20% 20%,#fff 0 6%,transparent 7%),radial-gradient(circle at 80% 30%,#fff 0 5%,transparent 6%),radial-gradient(circle at 40% 85%,#fff 0 5%,transparent 6%),conic-gradient(#1e1b4b,#6366f1,#1e1b4b,#a855f7,#1e1b4b);box-shadow:0 0 14px rgba(129,140,248,.7);animation:cc-rot 9s linear infinite",
  marco_estrella: "background:conic-gradient(#f43f5e,#f59e0b,#facc15,#22c55e,#22d3ee,#6366f1,#a855f7,#f43f5e);box-shadow:0 0 22px 6px rgba(168,85,247,.55),0 0 0 2px #fff;animation:cc-rot 1.6s linear infinite",
  marco_fuego_azul: "background:conic-gradient(#0ea5e9,#e0f2fe,#2563eb,#67e8f9,#1d4ed8,#0ea5e9);box-shadow:0 0 18px 6px rgba(14,165,233,.7),0 0 34px 10px rgba(37,99,235,.35);animation:cc-rot 1.2s linear infinite",
  marco_jefe: "background:conic-gradient(#450a0a,#dc2626,#000,#7f1d1d,#f43f5e,#000,#450a0a);box-shadow:0 0 18px rgba(220,38,38,.8);animation:cc-rot 1.4s linear infinite",
  marco_vida: "background:repeating-conic-gradient(#ef4444 0 26deg,#1f2937 26deg 30deg);box-shadow:0 0 10px rgba(239,68,68,.6)",
  marco_nivel_up: "background:conic-gradient(#fde047,#22d3ee,#fff,#a3e635,#fde047);box-shadow:0 0 20px 5px rgba(253,224,71,.7);animation:cc-rot 2.4s linear infinite",
  marco_arcade: "background:repeating-conic-gradient(#facc15 0 15deg,#7c3aed 15deg 30deg,#f43f5e 30deg 45deg,#22d3ee 45deg 60deg);box-shadow:0 0 14px rgba(250,204,21,.7);animation:cc-rot 2s steps(8) infinite",
  marco_caramelo: "background:repeating-conic-gradient(#ef4444 0 20deg,#fff 20deg 40deg);animation:cc-rot 6s linear infinite",
  marco_binario: "background:repeating-conic-gradient(#22c55e 0 6deg,#052e16 6deg 10deg,#4ade80 10deg 13deg,#052e16 13deg 20deg);box-shadow:0 0 12px rgba(34,197,94,.6);animation:cc-rot 4s steps(18) infinite",
  marco_uva: "background:#a855f7;box-shadow:0 0 0 2px #581c87",
  marco_zafiro: "background:conic-gradient(#1e3a8a,#3b82f6,#dbeafe,#1d4ed8,#93c5fd,#1e3a8a);box-shadow:0 0 16px rgba(59,130,246,.75),inset 0 0 5px #fff;animation:cc-rot 5s linear infinite",
  marco_trofeo: "background:conic-gradient(#fef3c7,#f59e0b,#16a34a,#fde047,#b45309,#22c55e,#fef3c7);box-shadow:0 0 22px 6px rgba(245,158,11,.75),0 0 0 2px #fde68a;animation:cc-rot 3s linear infinite",
  marco_cristal: "background:conic-gradient(#ecfeff,#a5f3fc,#f0abfc,#ecfeff,#bae6fd,#fde68a,#ecfeff);box-shadow:0 0 16px rgba(165,243,252,.9),inset 0 0 6px #fff;animation:cc-rot 4s linear infinite",
};

const CSS_BASE = `
@keyframes cc-lluvia-cafe{to{background-position:-40px 220px,0 0,0 0}}
@keyframes cc-neon-latido{0%,100%{filter:brightness(1)}50%{filter:brightness(1.18) saturate(1.2)}}
@keyframes cc-relampago{0%,7%,11%,100%{filter:brightness(1)}8%,10%{filter:brightness(1.9)}}
@keyframes cc-espiral{to{background-position:0 0,0 0,180px 180px,-240px 240px,0 0;filter:hue-rotate(40deg)}}
@keyframes cc-holo{0%,100%{filter:saturate(1.4) brightness(1.1) hue-rotate(0)}50%{filter:saturate(1.6) brightness(1.25) hue-rotate(60deg)}}
@keyframes cc-aurora{0%{background-position:0% 0%}100%{background-position:100% 100%}}
@keyframes cc-titilar{0%{filter:brightness(.85)}100%{filter:brightness(1.15)}}
@keyframes cc-grid{to{background-position:0 0,0 62%,0 calc(100% + 34px),0 0,0 0}}
@keyframes cc-olas{to{background-position:160px 100%,-180px 100%,0 0}}
@keyframes cc-oro{to{background-position:300% 300%}}
@keyframes cc-cuadricula{to{background-position:0 40px,40px 0,0 0}}
@keyframes cc-rot{to{transform:rotate(360deg)}}
@keyframes cc-late-fondo{50%{filter:brightness(1.3) saturate(1.25)}}
${cuadrosGuarida()}
@keyframes cc-tono{to{filter:hue-rotate(360deg)}}
#cc-fondo{position:fixed;inset:0;z-index:-1;pointer-events:none}
#cc-fondo canvas{width:100%;height:100%;display:block}
html.cc-con-fondo body{background:transparent!important}
#cc-fondo::after{content:"";position:absolute;inset:0;background:var(--cc-velo,transparent)}
html.cc-con-fondo .c-menu,html.cc-con-fondo .cm-menu{background:var(--cc-panel-solido)!important}
html.cc-con-fondo main :is(h1,h2,h3,legend,.titulo-pag,.pr-sub,.lg-nota,.c-saludo,.nota,.pr-vacio,.en-vacio)
  ,html.cc-con-fondo main > p,html.cc-con-fondo main section > p{filter:drop-shadow(0 0 2px var(--cc-bg-solido)) drop-shadow(0 0 6px var(--cc-bg-solido))}
html.cc-con-fondo :is(.area-editor,.editores,.editor-dividido,.ed-monaco,.monaco-editor,.cliente-http,.vhttp,.vbd,.aula .ed-monaco,.aula #ed){background:var(--cc-panel-solido)!important}
html.cc-con-fondo .pantalla-reto{background-color:transparent}
html.cc-con-fondo .trabajo-pagina :is(.panel-inf,#terminalPanel,.explorador,.asistente,.editor-tarjeta,.ide-estado,.term,.problemas,.puertos){background-color:color-mix(in srgb,var(--cc-panel-solido) 95%,transparent)!important}
html.cc-con-fondo .r-pie{background:color-mix(in srgb,var(--cc-bg-solido) 62%,transparent)!important;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
html.cc-con-fondo .r-pie.bien{background:color-mix(in srgb,var(--acc) 28%,color-mix(in srgb,var(--cc-bg-solido) 55%,transparent))!important}
html.cc-con-fondo .r-pie.mal{background:color-mix(in srgb,var(--rojo,#ef4444) 26%,color-mix(in srgb,var(--cc-bg-solido) 55%,transparent))!important}
html.cc-con-fondo .r-enunciado h1,html.cc-con-fondo .pantalla-reto .tarjeta{-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
html.cc-con-fondo :is(.tarjeta,.lado,.inf,.cab,header,nav,aside,.ruta,.teoria,.explorador,.asistente,.editor-tarjeta,.ide-barra,.ide-estado,.lab,.panel,.chat,.pe-cab,.r-pie){-webkit-backdrop-filter:blur(10px) saturate(1.3);backdrop-filter:blur(10px) saturate(1.3)}
@media (pointer:coarse){html.cc-con-fondo :is(.tarjeta,.lado,.inf,.cab,header,nav,aside,.ruta,.teoria,.explorador,.asistente,.editor-tarjeta,.ide-barra,.ide-estado,.lab,.panel,.chat,.pe-cab,.r-pie,.r-enunciado h1){-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
html.cc-con-fondo :is(.tarjeta,.lado,.inf,.cab,aside,.ruta,.teoria,.lab,.panel,.chat,.pe-cab){background-color:color-mix(in srgb,var(--cc-panel-solido) 86%,transparent)!important}}
html.cc-con-fondo :is(dialog,[role=dialog],[role=menu],[role=listbox],.c-menu,.cm-menu,.c-emojis,.ide-dialogo,.ide-menu,.ide-avisos,.ide-aviso,.modal,.menu,.toast,.aviso,select option){--panel:var(--cc-panel-solido)!important;--panel2:var(--cc-panel2-solido)!important;--surf:var(--cc-surf-solido)!important;--bg:var(--cc-bg-solido)!important}
.cc-marco{position:relative;display:inline-grid;place-items:center;border-radius:50%;padding:4px;isolation:isolate}
.cc-marco::before{content:"";position:absolute;inset:0;border-radius:50%;z-index:-1}
.cc-marco>*{border-radius:50%}
${Object.entries(MARCOS).map(([k, v]) => `.cc-marco[data-marco="${k}"]::before{${v}}`).join("\n")}
.cc-prev-inicial{display:grid;place-items:center;width:52px;height:52px;border-radius:50%;background:linear-gradient(135deg,#0d9488,#4d7c0f);color:#fff;font:800 24px/1 system-ui,sans-serif}
.cc-particula-txt{border-radius:0;white-space:nowrap}
.cc-particula{position:fixed;z-index:9999;pointer-events:none;border-radius:50%;will-change:transform,opacity}
.cc-prev-cursores{display:flex!important;align-items:center;justify-content:center;gap:10px}
.cc-prev-cur{display:grid;justify-items:center;gap:2px;padding:6px 8px;border-radius:10px;background:rgba(255,255,255,.08)}
.cc-prev-cur small{font-size:10.5px;font-weight:700;opacity:.75}
@media (prefers-reduced-motion:reduce){#cc-fondo,#cc-fondo *{animation:none!important}}
`;

function estilo(id, css) {
  let s = document.getElementById(id);
  if (!s) { s = document.createElement("style"); s.id = id; document.head.appendChild(s); }
  s.textContent = css;
}

// ---- animaciones con canvas (fondo de código y brasas)
let pararCanvas = null;
function animarCanvas(tipo, caja) {
  pararCanvas?.();
  const c = document.createElement("canvas");
  caja.appendChild(c);
  const ctx = c.getContext("2d");
  let ancho, alto, cols, gotas, brasas, copos, estrellas, meteoros = [], giro = 0, vivo = true, ultimo = 0;
  // Resolución del lienzo: en celulares la pantalla es 3x y dibujar a 3x en cada cuadro los trababa. Un fondo animado se ve
  // igual a 1x-1.5x (el lienzo se estira con CSS) y cuesta hasta 9 veces menos. También menos partículas en celulares.
  const tactil = matchMedia("(pointer: coarse)").matches;
  const devicePixelRatio = Math.min(globalThis.devicePixelRatio || 1, tactil ? 1 : 1.5);   // eslint-disable-line no-shadow
  const dpr = devicePixelRatio;
  const n = (k) => Math.round(k * (tactil ? 0.55 : 1));
  c.style.cssText += ";width:100%;height:100%";
  let anchoPrevio = 0, altoPrevio = 0;
  const tamano = () => {
    // En el celular la barra del navegador aparece/desaparece al hacer scroll (cambia el alto): no se reinicia todo por eso
    if (anchoPrevio === innerWidth && Math.abs(altoPrevio - innerHeight) < 160 && ancho) return;
    anchoPrevio = innerWidth; altoPrevio = innerHeight;
    ancho = c.width = Math.round(innerWidth * devicePixelRatio); alto = c.height = Math.round(innerHeight * devicePixelRatio);
    cols = Math.ceil(ancho / (16 * devicePixelRatio)); gotas = Array.from({ length: cols }, () => Math.random() * -alto / 16);
    copos = Array.from({ length: n(140) }, () => ({ x: Math.random() * ancho, y: Math.random() * alto, r: (1 + Math.random() * 3) * devicePixelRatio, v: (.3 + Math.random() * 1.1) * devicePixelRatio, f: Math.random() * 6 }));
    estrellas = Array.from({ length: n(260) }, () => ({ x: (Math.random() - .5) * ancho, y: (Math.random() - .5) * alto, z: Math.random() * ancho }));
    brasas = Array.from({ length: n(70) }, () => ({ x: Math.random() * ancho, y: alto + Math.random() * alto, v: .4 + Math.random() * 1.4, r: (1 + Math.random() * 2.5) * devicePixelRatio, f: Math.random() * 6 }));
  };
  tamano();
  let esperaTamano = 0;
  const alCambiar = () => { clearTimeout(esperaTamano); esperaTamano = setTimeout(tamano, 200); };
  addEventListener("resize", alCambiar);
  // En el celular el fondo se queda quieto MIENTRAS desplazas la página (y sigue al soltar): así el scroll va fluido.
  let quietoHasta = 0;
  const desplazando = () => { quietoHasta = performance.now() + 220; };
  if (tactil) addEventListener("scroll", desplazando, { passive: true, capture: true });
  const letras = "01<>/{}[]=+;:()アイウエオカキクケコ$#&*";
  const paso = (t) => {
    if (!vivo) return;
    requestAnimationFrame(paso);
    if (t - ultimo < (tipo === "matrix" ? 60 : tactil ? 40 : 33) || document.hidden || t < quietoHasta) return;
    ultimo = t;
    if (tipo === "matrix") {
      const fs = 16 * devicePixelRatio;
      ctx.fillStyle = "rgba(1,10,4,.12)"; ctx.fillRect(0, 0, ancho, alto);
      ctx.font = `${fs}px ui-monospace,Consolas,monospace`;
      for (let i = 0; i < cols; i++) {
        const y = gotas[i] * fs;
        ctx.fillStyle = Math.random() < .04 ? "#d1fae5" : "#22c55e";
        ctx.fillText(letras[(Math.random() * letras.length) | 0], i * fs, y);
        if (y > alto && Math.random() > .975) gotas[i] = 0; else gotas[i] += 1;
      }
    } else if (tipo === "nieve" || tipo === "luciernagas") {
      ctx.clearRect(0, 0, ancho, alto);
      const luz = tipo === "luciernagas";
      for (const c of copos.slice(0, luz ? 70 : 140)) {
        c.f += .03;
        if (luz) { c.x += Math.cos(c.f) * .7 * devicePixelRatio; c.y += Math.sin(c.f * .7) * .5 * devicePixelRatio; }
        else { c.y += c.v; c.x += Math.sin(c.f) * .5; if (c.y > alto + 5) { c.y = -5; c.x = Math.random() * ancho; } }
        const a = luz ? .35 + .65 * Math.abs(Math.sin(c.f * 1.7)) : .85;
        if (luz) { const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r * 5); g.addColorStop(0, `rgba(253,224,71,${a})`); g.addColorStop(1, "rgba(253,224,71,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, c.r * 5, 0, 7); ctx.fill(); }
        else { ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 7); ctx.fill(); }
      }
    } else if (tipo === "hiper") {
      ctx.fillStyle = "rgba(2,6,23,.35)"; ctx.fillRect(0, 0, ancho, alto);
      const cx = ancho / 2, cy = alto / 2;
      for (const e of estrellas) {
        const pz = e.z; e.z -= 14 * devicePixelRatio;
        if (e.z < 1) { e.x = (Math.random() - .5) * ancho; e.y = (Math.random() - .5) * alto; e.z = ancho; continue; }
        const k = 260 * devicePixelRatio, x1 = cx + e.x / pz * k, y1 = cy + e.y / pz * k, x2 = cx + e.x / e.z * k, y2 = cy + e.y / e.z * k;
        ctx.strokeStyle = `rgba(${180 + (1 - e.z / ancho) * 75 | 0},${200 + (1 - e.z / ancho) * 55 | 0},255,${1 - e.z / ancho})`;
        ctx.lineWidth = (1 - e.z / ancho) * 2.5 * devicePixelRatio; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
    } else if (tipo === "lluvia") {
      ctx.clearRect(0, 0, ancho, alto);
      ctx.strokeStyle = "rgba(186,230,253,.5)"; ctx.lineWidth = 1.2 * dpr;
      ctx.beginPath();
      for (const c of copos) {
        c.y += c.v * 9; c.x -= c.v * 1.4;
        if (c.y > alto) { c.y = -20 * dpr; c.x = Math.random() * ancho * 1.2; }
        ctx.moveTo(c.x, c.y); ctx.lineTo(c.x - 2 * dpr, c.y + 10 * dpr + c.r * 3);
      }
      ctx.stroke();
    } else if (tipo === "burbujas") {
      ctx.clearRect(0, 0, ancho, alto);
      for (const c of copos.slice(0, 60)) {
        c.y -= c.v * 1.1; c.f += .02; c.x += Math.sin(c.f) * .6 * dpr;
        if (c.y < -20 * dpr) { c.y = alto + 20 * dpr; c.x = Math.random() * ancho; }
        ctx.strokeStyle = "rgba(224,242,254,.55)"; ctx.lineWidth = 1.2 * dpr;
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r * 2.6, 0, 7); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.beginPath(); ctx.arc(c.x - c.r, c.y - c.r, c.r * .6, 0, 7); ctx.fill();
      }
    } else if (tipo === "sakura") {
      ctx.clearRect(0, 0, ancho, alto);
      for (const c of copos.slice(0, 70)) {
        c.y += c.v * .9; c.f += .03; c.x += Math.sin(c.f) * 1.1 * dpr;
        if (c.y > alto + 10 * dpr) { c.y = -10 * dpr; c.x = Math.random() * ancho; }
        ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.f);
        ctx.fillStyle = c.r > 2.5 * dpr ? "rgba(244,114,182,.85)" : "rgba(251,207,232,.95)";
        ctx.beginPath(); ctx.ellipse(0, 0, c.r * 2.2, c.r * 1.3, 0, 0, 7); ctx.fill(); ctx.restore();
      }
    } else if (tipo === "fugaces") {
      ctx.clearRect(0, 0, ancho, alto);
      if (Math.random() < .035 && meteoros.length < 4) meteoros.push({ x: Math.random() * ancho, y: Math.random() * alto * .45, vx: -(9 + Math.random() * 7) * dpr, vy: (4 + Math.random() * 3) * dpr, vida: 1 });
      for (const m of meteoros) {
        m.x += m.vx; m.y += m.vy; m.vida -= .018;
        const g = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 9, m.y - m.vy * 9);
        g.addColorStop(0, `rgba(255,255,255,${m.vida})`); g.addColorStop(1, "rgba(165,243,252,0)");
        ctx.strokeStyle = g; ctx.lineWidth = 2 * dpr; ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x - m.vx * 9, m.y - m.vy * 9); ctx.stroke();
      }
      meteoros = meteoros.filter((m) => m.vida > 0 && m.x > -100);
      for (const e of estrellas.slice(0, 90)) { e.z -= 3; if (e.z < 0) e.z = ancho; const a = .3 + .7 * Math.abs(Math.sin(e.z / 90)); ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillRect(ancho / 2 + e.x, alto / 2 + e.y, 1.4 * dpr, 1.4 * dpr); }
    } else if (tipo === "nebulosa") {
      giro += .004;
      ctx.fillStyle = "rgba(3,1,13,.18)"; ctx.fillRect(0, 0, ancho, alto);
      const nubes = [["168,85,247", .3, .35], ["34,211,238", .7, .4], ["244,114,182", .5, .7], ["99,102,241", .2, .75], ["250,204,21", .8, .8]];
      nubes.forEach(([col, px, py], k) => {
        const x = ancho * (px + Math.sin(giro + k) * .06), y = alto * (py + Math.cos(giro * 1.3 + k) * .05), r = Math.max(ancho, alto) * (.28 + .05 * Math.sin(giro * 2 + k));
        const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},.10)`); g.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, ancho, alto);
      });
      for (const e of estrellas.slice(0, 160)) { const a = .4 + .6 * Math.abs(Math.sin(giro * 6 + e.z)); ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillRect(ancho / 2 + e.x, alto / 2 + e.y, 1.2 * dpr, 1.2 * dpr); }
    } else if (tipo === "agujero") {
      ctx.fillStyle = "rgba(2,6,23,.25)"; ctx.fillRect(0, 0, ancho, alto);
      const cx = ancho / 2, cy = alto / 2; giro += .012;
      for (let i = 0; i < 160; i++) {
        const r = (60 + (i * 7 % 480)) * devicePixelRatio, a = giro * (900 / (r / devicePixelRatio + 40)) + i * 2.4;
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * .42;
        const t = Math.min(1, 140 * devicePixelRatio / r);
        ctx.fillStyle = `rgba(${250},${150 + 90 * t | 0},${60 + 160 * (1 - t) | 0},${.25 + .6 * t})`; ctx.beginPath(); ctx.arc(x, y, (1 + 2.5 * t) * devicePixelRatio, 0, 7); ctx.fill();
      }
      ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(cx, cy, 52 * devicePixelRatio, 0, 7); ctx.fill();
    } else {
      ctx.clearRect(0, 0, ancho, alto);
      for (const b of brasas) {
        b.y -= b.v * devicePixelRatio; b.x += Math.sin((b.y / 40) + b.f) * .6;
        if (b.y < -10) { b.y = alto + 10; b.x = Math.random() * ancho; }
        const a = Math.max(0, Math.min(1, b.y / alto));
        ctx.fillStyle = `rgba(${250},${120 + 100 * a | 0},${30},${.25 + .6 * a})`;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
      }
    }
  };
  if (!reducido()) requestAnimationFrame(paso);
  pararCanvas = () => { vivo = false; clearTimeout(esperaTamano); removeEventListener("resize", alCambiar); removeEventListener("scroll", desplazando, { capture: true }); c.remove(); pararCanvas = null; };
}

// ---- efectos al hacer clic / mover el mouse
let quitarEfecto = null;
function particula(x, y, { color, tam, dx, dy, dur, forma }) {
  const p = document.createElement("span");
  p.className = "cc-particula";
  p.style.cssText = `left:${x}px;top:${y}px;width:${tam}px;height:${tam}px;${forma === "estrella" ? `background:none;color:${color};font-size:${tam * 1.6}px;line-height:1` : forma === "burbuja" ? `border:2px solid ${color};background:rgba(255,255,255,.15)` : forma === "cuadro" ? `background:${color};border-radius:2px` : forma === "pixel" ? `background:${color};border-radius:0;box-shadow:none` : `background:${color};box-shadow:0 0 6px ${color}`}`;
  if (forma === "estrella") p.textContent = "✦";
  if (forma === "corazon") { p.textContent = "♥"; p.style.background = "none"; p.style.color = color; p.style.fontSize = `${tam * 1.5}px`; p.style.lineHeight = "1"; }
  if (forma === "moneda") { p.style.background = `radial-gradient(circle at 35% 30%,#fef3c7,${color} 45%,#b45309)`; p.style.border = "1px solid #92400e"; }
  document.body.appendChild(p);
  p.animate([{ transform: "translate(-50%,-50%) scale(1)", opacity: 1 }, { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(${forma === "burbuja" ? 1.6 : .4}) rotate(${forma === "cuadro" ? 540 : 0}deg)`, opacity: 0 }], { duration: dur, easing: "cubic-bezier(.2,.7,.3,1)" }).onfinish = () => p.remove();
}
export const EFECTOS = {
  efecto_bits: (x, y) => { for (let i = 0; i < 10; i++) texto(x, y, i % 2 ? "1" : "0", { color: i % 3 ? "#4ade80" : "#22d3ee", tam: 13 + Math.random() * 6, dx: (Math.random() - .5) * 120, dy: -40 - Math.random() * 80, dur: 900 }); },
  efecto_petalos: (x, y) => { for (let i = 0; i < 8; i++) texto(x, y, "🌸", { color: "transparent", tam: 14 + Math.random() * 8, dx: (Math.random() - .5) * 120, dy: 30 + Math.random() * 70, dur: 1300, emoji: true }); },
  efecto_galaxia: (x, y) => { for (let i = 0; i < 14; i++) { const a = i * 0.9, d = 12 + i * 6; particula(x, y, { color: ["#c084fc", "#67e8f9", "#fde68a"][i % 3], tam: 4 + (i % 3), dx: Math.cos(a) * d, dy: Math.sin(a) * d, dur: 700 + i * 30, forma: i % 4 ? "punto" : "estrella" }); } },
  efecto_explosion: (x, y) => { onda(x, y, "#fde047", 4.5); setTimeout(() => onda(x, y, "#f97316", 6), 90); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; particula(x, y, { color: ["#fde047", "#f97316", "#ef4444", "#fff7ed"][i % 4], tam: 5 + Math.random() * 4, dx: Math.cos(a) * (60 + Math.random() * 40), dy: Math.sin(a) * (60 + Math.random() * 40), dur: 650, forma: i % 3 ? "punto" : "estrella" }); } },
  efecto_burbujas: (x, y) => { for (let i = 0; i < 6; i++) particula(x, y, { color: "#7dd3fc", tam: 8 + Math.random() * 12, dx: (Math.random() - .5) * 60, dy: -40 - Math.random() * 70, dur: 900 + Math.random() * 500, forma: "burbuja" }); },
  efecto_confeti: (x, y) => { const c = ["#f43f5e", "#f59e0b", "#84cc16", "#22d3ee", "#a855f7"]; for (let i = 0; i < 14; i++) particula(x, y, { color: c[i % 5], tam: 6 + Math.random() * 5, dx: (Math.random() - .5) * 180, dy: (Math.random() - .7) * 160, dur: 900 + Math.random() * 400, forma: "cuadro" }); },
  efecto_chispas: (x, y) => { for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; particula(x, y, { color: "#fde047", tam: 4, dx: Math.cos(a) * 50, dy: Math.sin(a) * 50, dur: 500, forma: "punto" }); } },
  efecto_estela: null, // se maneja con el movimiento del mouse
  efecto_corazones: (x, y) => { for (let i = 0; i < 7; i++) particula(x, y, { color: ["#f43f5e", "#ec4899", "#fb7185"][i % 3], tam: 11 + Math.random() * 8, dx: (Math.random() - .5) * 90, dy: -50 - Math.random() * 80, dur: 1000 + Math.random() * 400, forma: "corazon" }); },
  efecto_monedas: (x, y) => { for (let i = 0; i < 9; i++) particula(x, y, { color: "#fbbf24", tam: 12, dx: (Math.random() - .5) * 140, dy: -60 - Math.random() * 90, dur: 900 + Math.random() * 300, forma: "moneda" }); },
  efecto_rayos: (x, y) => { for (let i = 0; i < 12; i++) { const a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 60; particula(x, y, { color: i % 2 ? "#a5f3fc" : "#fde047", tam: 3 + Math.random() * 3, dx: Math.cos(a) * d, dy: Math.sin(a) * d, dur: 260 + Math.random() * 200, forma: "punto" }); } },
  efecto_estrellas: (x, y) => { for (let i = 0; i < 8; i++) particula(x, y, { color: i % 2 ? "#facc15" : "#fde68a", tam: 8 + Math.random() * 5, dx: (Math.random() - .5) * 90, dy: (Math.random() - .5) * 90, dur: 800, forma: "estrella" }); },
  efecto_nieve: (x, y) => { for (let i = 0; i < 7; i++) texto(x, y, "❄", { color: i % 2 ? "#e0f2fe" : "#7dd3fc", tam: 12 + Math.random() * 10, dx: (Math.random() - .5) * 90, dy: 30 + Math.random() * 60, dur: 1300 }); },
  efecto_codigo: (x, y) => { const t = ["{ }", "</>", "01", ";", "=>", "()", "[ ]", "#"]; for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; texto(x, y, t[i % t.length], { color: ["#4ade80", "#22d3ee", "#facc15"][i % 3], tam: 13, dx: Math.cos(a) * 70, dy: Math.sin(a) * 70, dur: 800 }); } },
  efecto_ondas: (x, y) => { [0, 140, 280].forEach((d, k) => setTimeout(() => onda(x, y, ["#38bdf8", "#7dd3fc", "#bae6fd"][k], 3.6 + k), d)); },
  efecto_emojis: (x, y) => { const e = ["🎉", "✨", "🔥", "🚀", "💯", "⭐"]; for (let i = 0; i < 7; i++) texto(x, y, e[(Math.random() * e.length) | 0], { color: "transparent", tam: 18 + Math.random() * 8, dx: (Math.random() - .5) * 140, dy: -50 - Math.random() * 90, dur: 1100, emoji: true }); },
  efecto_rayo: (x, y) => { texto(x, y, "⚡", { color: "#fde047", tam: 34, dx: 0, dy: -20, dur: 500 }); particula(x, y, { color: "#fde047", tam: 46, dx: 0, dy: 0, dur: 450, forma: "burbuja" }); particula(x, y, { color: "#38bdf8", tam: 28, dx: 0, dy: 0, dur: 600, forma: "burbuja" }); for (let i = 0; i < 14; i++) { const a = Math.random() * Math.PI * 2, r = 50 + Math.random() * 50; particula(x, y, { color: i % 2 ? "#fde047" : "#e0f2fe", tam: 5, dx: Math.cos(a) * r, dy: Math.sin(a) * r, dur: 420, forma: "pixel" }); } },
  efecto_powerup: (x, y) => { texto(x, y, "¡POWER UP!", { color: `hsl(${Math.random() * 360} 95% 60%)`, tam: 19, dx: 0, dy: -60, dur: 900 }); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; particula(x, y, { color: `hsl(${i * 22} 95% 60%)`, tam: 9, dx: Math.cos(a) * 80, dy: Math.sin(a) * 80, dur: 700, forma: "estrella" }); } },
  efecto_critico: (x, y) => { texto(x, y, "¡CRÍTICO!", { color: "#ef4444", tam: 20, dx: 0, dy: -55, dur: 850 }); for (let i = 0; i < 10; i++) { const a = Math.random() * Math.PI * 2; particula(x, y, { color: ["#ef4444", "#fde047"][i % 2], tam: 6, dx: Math.cos(a) * 60, dy: Math.sin(a) * 60, dur: 500, forma: "pixel" }); } },
  efecto_xp: (x, y) => { for (let i = 0; i < 8; i++) particula(x, y, { color: ["#a3e635", "#4ade80", "#fde047"][i % 3], tam: 7 + Math.random() * 6, dx: (Math.random() - .5) * 60, dy: -50 - Math.random() * 60, dur: 900 + Math.random() * 400, forma: "punto" }); texto(x, y, "+XP", { color: "#a3e635", tam: 15, dx: 0, dy: -45, dur: 800 }); },
  efecto_teletransporte: (x, y) => { particula(x, y, { color: "#22d3ee", tam: 30, dx: 0, dy: 0, dur: 600, forma: "burbuja" }); particula(x, y, { color: "#a855f7", tam: 16, dx: 0, dy: 0, dur: 700, forma: "burbuja" }); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; particula(x + Math.cos(a) * 40, y + Math.sin(a) * 40, { color: "#67e8f9", tam: 5, dx: -Math.cos(a) * 40, dy: -Math.sin(a) * 40, dur: 500, forma: "pixel" }); } },
  efecto_bloques: (x, y) => { const c = ["#78716c", "#a8a29e", "#57534e", "#d6d3d1"]; for (let i = 0; i < 12; i++) { const a = -Math.PI * Math.random(); particula(x, y, { color: c[i % c.length], tam: 7 + Math.random() * 7, dx: Math.cos(a) * (20 + Math.random() * 60), dy: 40 + Math.random() * 70, dur: 650 + Math.random() * 300, forma: "pixel" }); } },
  efecto_combo: (x, y) => { const t = ["+100", "COMBO!", "x2", "NICE!", "+1UP"][Math.floor(Math.random() * 5)]; texto(x, y, t, { color: ["#facc15", "#22d3ee", "#f472b6", "#4ade80"][Math.floor(Math.random() * 4)], tam: 18, dx: (Math.random() - .5) * 30, dy: -60, dur: 900 }); for (let i = 0; i < 6; i++) particula(x, y, { color: "#facc15", tam: 8, dx: (Math.random() - .5) * 70, dy: -20 - Math.random() * 50, dur: 600, forma: "estrella" }); },
  efecto_pixeles: (x, y) => { const c = ["#f43f5e", "#facc15", "#4ade80", "#22d3ee", "#a855f7", "#fb923c"]; for (let i = 0; i < 20; i++) { const a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 80; particula(x, y, { color: c[i % c.length], tam: 6, dx: Math.cos(a) * d, dy: Math.sin(a) * d + 20, dur: 700 + Math.random() * 300, forma: "pixel" }); } },
  efecto_supernova: (x, y) => { onda(x, y, "#fde68a", 6); setTimeout(() => onda(x, y, "#c084fc", 8), 90); for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; particula(x, y, { color: i % 2 ? "#fff" : "#f0abfc", tam: i % 3 ? 4 : 9, dx: Math.cos(a) * 110, dy: Math.sin(a) * 110, dur: 1000, forma: i % 3 ? "punto" : "estrella" }); } },
  efecto_fuegos: (x, y) => { const c = ["#f43f5e", "#facc15", "#22d3ee", "#a855f7", "#4ade80", "#fb923c"]; const base = c[(Math.random() * c.length) | 0]; for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, d = 70 + Math.random() * 50; particula(x, y, { color: i % 3 ? base : "#fff", tam: 4 + Math.random() * 3, dx: Math.cos(a) * d, dy: Math.sin(a) * d + 20, dur: 900 + Math.random() * 500, forma: "punto" }); } },
  efecto_globos: (x, y) => { const c = ["#f43f5e", "#facc15", "#4ade80", "#38bdf8", "#a855f7"]; for (let i = 0; i < 5; i++) particula(x, y, { color: c[i], tam: 18 + Math.random() * 8, dx: (Math.random() - .5) * 120, dy: -120 - Math.random() * 80, dur: 1600 + Math.random() * 400, forma: "burbuja" }); },
  efecto_notas: (x, y) => { const n = ["♪", "♫", "♬", "♩", "𝄞"]; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; texto(x, y, n[i % n.length], { color: ["#a855f7", "#22d3ee", "#f472b6", "#facc15"][i % 4], tam: 16 + Math.random() * 6, dx: Math.cos(a) * 70, dy: Math.sin(a) * 70 - 20, dur: 1000, girar: 30 }); } },
  efecto_hojas: (x, y) => { for (let i = 0; i < 9; i++) texto(x, y, ["🍂", "🍁"][i % 2], { color: "transparent", tam: 16 + Math.random() * 8, dx: 40 + Math.random() * 110, dy: -30 + Math.random() * 90, dur: 1300, girar: 300, emoji: true }); },
  efecto_tinta: (x, y) => { const c = ["#2563eb", "#db2777", "#16a34a", "#f59e0b"][(Math.random() * 4) | 0]; particula(x, y, { color: c, tam: 26, dx: 0, dy: 0, dur: 700, forma: "punto" }); for (let i = 0; i < 12; i++) { const a = Math.random() * Math.PI * 2, d = 20 + Math.random() * 50; particula(x, y, { color: c, tam: 4 + Math.random() * 7, dx: Math.cos(a) * d, dy: Math.sin(a) * d, dur: 650, forma: "punto" }); } },
  efecto_portal: (x, y) => { onda(x, y, "#a855f7", 4); setTimeout(() => onda(x, y, "#22d3ee", 3), 120); setTimeout(() => onda(x, y, "#f0abfc", 2), 240); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; particula(x + Math.cos(a) * 60, y + Math.sin(a) * 60, { color: i % 2 ? "#a855f7" : "#22d3ee", tam: 5, dx: -Math.cos(a) * 60, dy: -Math.sin(a) * 60, dur: 600, forma: "punto" }); } },
  efecto_meteoro: (x, y) => { for (let k = 0; k < 4; k++) setTimeout(() => { const ox = x - 160 - Math.random() * 60, oy = y - 160 - Math.random() * 60; for (let i = 0; i < 8; i++) particula(ox + i * 20, oy + i * 20, { color: i > 5 ? "#fff" : "#fb923c", tam: 3 + i, dx: 160 - i * 20, dy: 160 - i * 20, dur: 420, forma: "punto" }); setTimeout(() => { onda(x + (k - 1.5) * 30, y, "#fdba74", 2.5); for (let i = 0; i < 10; i++) { const a = Math.random() * Math.PI * 2; particula(x + (k - 1.5) * 30, y, { color: ["#facc15", "#fb923c", "#fff"][i % 3], tam: 4, dx: Math.cos(a) * 45, dy: Math.sin(a) * 45, dur: 500, forma: "punto" }); } }, 400); }, k * 110); },
};

// ---- rastros: siguen el mouse (computador) y el dedo (celular, también al desplazar)
const ARCOIRIS = ["#f43f5e", "#f59e0b", "#facc15", "#4ade80", "#22d3ee", "#6366f1", "#d946ef"];
function texto(x, y, ch, { color, tam, dx, dy, dur, emoji = false, girar = 0 }) {
  const p = document.createElement("span");
  p.className = "cc-particula cc-particula-txt";
  p.textContent = ch;
  p.style.cssText = emoji ? `left:${x}px;top:${y}px;font:${tam}px/1 system-ui,"Segoe UI Emoji","Apple Color Emoji",sans-serif` : `left:${x}px;top:${y}px;color:${color};font:800 ${tam}px/1 ui-monospace,Consolas,monospace;text-shadow:0 0 6px ${color}`;
  if (girar) { document.body.appendChild(p); p.animate([{ transform: "translate(-50%,-50%) rotate(0)", opacity: 1 }, { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) rotate(${girar}deg)`, opacity: 0 }], { duration: dur, easing: "ease-out" }).onfinish = () => p.remove(); return; }
  document.body.appendChild(p);
  p.animate([{ transform: "translate(-50%,-50%)", opacity: 1 }, { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`, opacity: 0 }], { duration: dur, easing: "ease-out" }).onfinish = () => p.remove();
}
/** Cada estela: mover(x, y, i) se llama mientras el dedo se desliza; tocar(x, y) al apoyar el dedo. */
export const DEDOS = {
  dedo_bits: { mover: (x, y, i) => { if (i % 2 === 0) texto(x, y, i % 4 ? "1" : "0", { color: "#4ade80", tam: 12, dx: (Math.random() - .5) * 14, dy: 24 + Math.random() * 20, dur: 800 }); } },
  dedo_petalos: { mover: (x, y, i) => { if (i % 3 === 0) texto(x, y, "🌸", { color: "transparent", tam: 13, dx: (Math.random() - .5) * 30, dy: 30 + Math.random() * 30, dur: 1100, emoji: true }); } },
  dedo_aurora: { mover: (x, y, i) => particula(x, y, { color: `hsl(${150 + Math.sin(i / 6) * 60} 90% 62%)`, tam: 11, dx: 0, dy: -6, dur: 700, forma: "punto" }) },
  dedo_cola_cometa: { mover: (x, y, i) => { particula(x, y, { color: "#e0f2fe", tam: 10, dx: 0, dy: 0, dur: 380, forma: "punto" }); if (i % 2 === 0) particula(x, y, { color: ["#38bdf8", "#a78bfa", "#fde047"][i % 3], tam: 5, dx: (Math.random() - .5) * 30, dy: (Math.random() - .5) * 30, dur: 700, forma: "estrella" }); } },
  dedo_estela_arcoiris: { mover: (x, y, i) => particula(x, y, { color: `hsl(${(i * 18) % 360} 95% 60%)`, tam: 9, dx: 0, dy: 0, dur: 650, forma: "pixel" }) },
  dedo_turbo: { mover: (x, y) => particula(x, y, { color: ["#f97316", "#fde047", "#ef4444"][Math.floor(Math.random() * 3)], tam: 6 + Math.random() * 4, dx: (Math.random() - .5) * 10, dy: 8 + Math.random() * 14, dur: 500, forma: "pixel" }) },
  dedo_orbes: { mover: (x, y, i) => { if (i % 2 === 0) particula(x, y, { color: ["#a3e635", "#4ade80"][i % 4 ? 0 : 1], tam: 8, dx: (Math.random() - .5) * 16, dy: -18 - Math.random() * 16, dur: 800, forma: "punto" }); } },
  dedo_tinta: { mover: (x, y) => particula(x, y, { color: "#3b82f6", tam: 7 + Math.random() * 6, dx: (Math.random() - .5) * 6, dy: 10 + Math.random() * 10, dur: 700, forma: "punto" }) },
  dedo_burbujas: { mover: (x, y, i) => { if (i % 2) particula(x, y, { color: "#7dd3fc", tam: 8 + Math.random() * 12, dx: (Math.random() - .5) * 30, dy: -40 - Math.random() * 50, dur: 1000, forma: "burbuja" }); } },
  dedo_neon: { mover: (x, y) => particula(x, y, { color: "#22d3ee", tam: 9, dx: 0, dy: 0, dur: 520, forma: "punto" }) },
  dedo_codigo: { mover: (x, y, i) => { if (i % 2 === 0) texto(x, y, ["{", "}", "<", "/>", "0", "1", ";", "()", "=>"][(Math.random() * 9) | 0], { color: i % 4 ? "#4ade80" : "#a3e635", tam: 13 + Math.random() * 5, dx: (Math.random() - .5) * 20, dy: 30 + Math.random() * 30, dur: 900 }); } },
  dedo_arcoiris: { mover: (x, y, i) => particula(x, y, { color: ARCOIRIS[i % ARCOIRIS.length], tam: 12, dx: 0, dy: 4, dur: 650, forma: "punto" }) },
  dedo_fuego: { mover: (x, y) => { for (let k = 0; k < 2; k++) particula(x + (Math.random() - .5) * 8, y, { color: ["#f97316", "#facc15", "#ef4444"][(Math.random() * 3) | 0], tam: 6 + Math.random() * 7, dx: (Math.random() - .5) * 18, dy: -30 - Math.random() * 40, dur: 600 + Math.random() * 300, forma: "punto" }); } },
  dedo_galaxia: {
    mover: (x, y, i) => { particula(x, y, { color: ["#c084fc", "#67e8f9", "#f0abfc", "#fde68a"][i % 4], tam: 4 + Math.random() * 4, dx: (Math.random() - .5) * 26, dy: (Math.random() - .5) * 26, dur: 800, forma: "punto" }); if (i % 3 === 0) particula(x, y, { color: "#fff", tam: 9, dx: (Math.random() - .5) * 30, dy: (Math.random() - .5) * 30, dur: 900, forma: "estrella" }); },
    tocar: (x, y) => { for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; particula(x, y, { color: k % 2 ? "#c084fc" : "#67e8f9", tam: 4, dx: Math.cos(a) * 40, dy: Math.sin(a) * 40, dur: 600, forma: "punto" }); } },
  },
  dedo_estrellas: { mover: (x, y, i) => { if (i % 2 === 0) particula(x, y, { color: i % 4 ? "#facc15" : "#fde68a", tam: 8 + Math.random() * 5, dx: (Math.random() - .5) * 20, dy: 20 + Math.random() * 25, dur: 800, forma: "estrella" }); } },
  dedo_nieve: { mover: (x, y, i) => { if (i % 3 === 0) texto(x, y, "❄", { color: "#e0f2fe", tam: 11 + Math.random() * 9, dx: (Math.random() - .5) * 26, dy: 30 + Math.random() * 30, dur: 1400, girar: 180 }); } },
  dedo_corazones: { mover: (x, y, i) => { if (i % 3 === 0) particula(x, y, { color: ["#f43f5e", "#ec4899", "#fb7185"][i % 3], tam: 10 + Math.random() * 6, dx: (Math.random() - .5) * 24, dy: -30 - Math.random() * 30, dur: 1000, forma: "corazon" }); } },
  dedo_pixeles: { mover: (x, y, i) => particula(x + (Math.random() - .5) * 10, y + (Math.random() - .5) * 10, { color: ["#f43f5e", "#facc15", "#4ade80", "#22d3ee", "#a855f7"][i % 5], tam: 7, dx: 0, dy: 12, dur: 600, forma: "pixel" }) },
  dedo_rayo: { mover: (x, y, i) => { particula(x, y, { color: "#fde047", tam: 5, dx: 0, dy: 0, dur: 300, forma: "punto" }); if (i % 2 === 0) { const a = Math.random() * Math.PI * 2; particula(x, y, { color: i % 4 ? "#a5f3fc" : "#fde047", tam: 3, dx: Math.cos(a) * 30, dy: Math.sin(a) * 30, dur: 300, forma: "punto" }); } } },
  dedo_sakura: { mover: (x, y, i) => { if (i % 2 === 0) texto(x, y, "❀", { color: i % 4 ? "#f9a8d4" : "#f472b6", tam: 13 + Math.random() * 7, dx: (Math.random() - .5) * 40, dy: 30 + Math.random() * 40, dur: 1300, girar: 240 }); } },
  dedo_cometa: {
    mover: (x, y, i) => { particula(x, y, { color: "#e0f2fe", tam: 14, dx: 0, dy: 0, dur: 420, forma: "punto" }); particula(x, y, { color: "#38bdf8", tam: 8, dx: (Math.random() - .5) * 8, dy: (Math.random() - .5) * 8, dur: 700, forma: "punto" }); if (i % 3 === 0) particula(x, y, { color: "#fff", tam: 8, dx: (Math.random() - .5) * 50, dy: (Math.random() - .5) * 50, dur: 700, forma: "estrella" }); },
    tocar: (x, y) => onda(x, y, "#7dd3fc", 3),
  },
  dedo_hojas: { mover: (x, y, i) => { if (i % 3 === 0) texto(x, y, ["🍂", "🍁"][i % 2], { color: "transparent", tam: 14 + Math.random() * 6, dx: (Math.random() - .3) * 40, dy: 40 + Math.random() * 40, dur: 1400, girar: 260, emoji: true }); } },
  dedo_notas: { mover: (x, y, i) => { if (i % 3 === 0) texto(x, y, ["♪", "♫", "♬", "♩"][i % 4], { color: ["#a855f7", "#22d3ee", "#f472b6"][i % 3], tam: 15 + Math.random() * 6, dx: (Math.random() - .5) * 30, dy: -30 - Math.random() * 30, dur: 1100, girar: 25 }); } },
  dedo_confeti: { mover: (x, y, i) => particula(x, y, { color: ["#f43f5e", "#facc15", "#4ade80", "#38bdf8", "#a855f7"][i % 5], tam: 5 + Math.random() * 4, dx: (Math.random() - .5) * 40, dy: 30 + Math.random() * 40, dur: 900, forma: "cuadro" }) },
  dedo_luciernagas: { mover: (x, y, i) => { if (i % 2 === 0) particula(x + (Math.random() - .5) * 20, y + (Math.random() - .5) * 20, { color: "#fde047", tam: 4 + Math.random() * 3, dx: (Math.random() - .5) * 40, dy: (Math.random() - .5) * 40, dur: 1600 + Math.random() * 600, forma: "punto" }); } },
  dedo_humo: { mover: (x, y, i) => { if (i % 2 === 0) particula(x, y, { color: ["rgba(244,114,182,.45)", "rgba(56,189,248,.45)", "rgba(167,139,250,.45)"][i % 3], tam: 18 + Math.random() * 14, dx: (Math.random() - .5) * 30, dy: -25 - Math.random() * 20, dur: 1300, forma: "punto" }); } },
  dedo_dragon: {
    mover: (x, y, i) => { for (let k = 0; k < 2; k++) particula(x + (Math.random() - .5) * 10, y, { color: ["#dc2626", "#f97316", "#facc15"][(Math.random() * 3) | 0], tam: 7 + Math.random() * 8, dx: (Math.random() - .5) * 26, dy: -36 - Math.random() * 40, dur: 650 + Math.random() * 300, forma: "punto" }); if (i % 3 === 0) particula(x, y, { color: "#fde68a", tam: 9, dx: (Math.random() - .5) * 50, dy: (Math.random() - .5) * 50, dur: 800, forma: "estrella" }); },
    tocar: (x, y) => { onda(x, y, "#f97316", 3.2); for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; particula(x, y, { color: k % 2 ? "#facc15" : "#dc2626", tam: 6, dx: Math.cos(a) * 50, dy: Math.sin(a) * 50, dur: 600, forma: "punto" }); } },
  },
  dedo_mito: {
    mover: (x, y, i) => { particula(x, y, { color: ARCOIRIS[i % ARCOIRIS.length], tam: 10, dx: 0, dy: 0, dur: 600, forma: "punto" }); if (i % 2 === 0) particula(x, y, { color: "#fff", tam: 8 + Math.random() * 5, dx: (Math.random() - .5) * 50, dy: (Math.random() - .5) * 50, dur: 900, forma: "estrella" }); if (i % 5 === 0) texto(x, y, "✦", { color: "#fde68a", tam: 18, dx: 0, dy: -40, dur: 1000, girar: 180 }); },
    tocar: (x, y) => { onda(x, y, "#f0abfc", 3.5); setTimeout(() => onda(x, y, "#fde68a", 2.5), 120); },
  },
};
function onda(x, y, color, escala = 2.6) {
  const p = document.createElement("span");
  p.className = "cc-particula";
  p.style.cssText = `left:${x}px;top:${y}px;width:18px;height:18px;border:2px solid ${color};background:none`;
  document.body.appendChild(p);
  p.animate([{ transform: "translate(-50%,-50%) scale(.4)", opacity: .9 }, { transform: `translate(-50%,-50%) scale(${escala})`, opacity: 0 }], { duration: 450, easing: "ease-out" }).onfinish = () => p.remove();
}
const COLOR_DEDO = { dedo_cola_cometa: "#38bdf8", dedo_estela_arcoiris: "#a855f7", dedo_turbo: "#f97316", dedo_orbes: "#a3e635", dedo_tinta: "#3b82f6", dedo_burbujas: "#7dd3fc", dedo_neon: "#22d3ee", dedo_codigo: "#4ade80", dedo_arcoiris: "#f59e0b", dedo_fuego: "#f97316", dedo_galaxia: "#c084fc",
  dedo_estrellas: "#facc15", dedo_nieve: "#bae6fd", dedo_corazones: "#f43f5e", dedo_pixeles: "#a855f7", dedo_rayo: "#fde047", dedo_sakura: "#f472b6", dedo_cometa: "#38bdf8",
  dedo_hojas: "#f97316", dedo_notas: "#a855f7", dedo_confeti: "#f43f5e", dedo_luciernagas: "#fde047", dedo_humo: "#a78bfa", dedo_dragon: "#f97316", dedo_mito: "#f0abfc" };

/**
 * Rastro: sigue al mouse (en el computador, solo con moverlo) y al dedo (en el celular, también mientras desplazas
 * la pantalla). zona: window en las páginas, o la tarjeta de la tienda para probarlo.
 * Con el dedo se usan eventos táctiles (touchstart/touchmove), no pointer: al desplazar, el navegador cancela el
 * «pointer» (pointercancel) y antes el rastro se cortaba; touchmove sigue llegando mientras la página se mueve.
 */
export function seguirDedo(zona, clave) {
  const e = DEDOS[clave];
  if (!e) return () => {};
  const enZona = zona !== window;
  let tocando = false, i = 0, ultimo = 0, ux = null, uy = null, tMouse = 0;
  const pintar = (x, y, max) => {
    if (ux === null) { ux = x; uy = y; e.mover(x, y, i++); return; }
    const pasos = Math.min(max, Math.max(1, Math.round(Math.hypot(x - ux, y - uy) / 14)));
    for (let k = 1; k <= pasos; k++) e.mover(ux + (x - ux) * k / pasos, uy + (y - uy) * k / pasos, i++);
    ux = x; uy = y;
  };
  const viva = () => { if (enZona && !zona.isConnected) { quitar(); return false; } return true; };
  // ---- mouse (y lápiz): basta con mover
  const mouse = (ev) => {
    if (ev.pointerType === "touch" || !viva()) return;
    const t = performance.now();
    if (t - ultimo < 22) return;
    if (t - tMouse > 160) ux = null;          // volvió a mover después de un rato: empieza de nuevo (sin línea larga)
    ultimo = tMouse = t;
    pintar(ev.clientX, ev.clientY, 3);
  };
  const salir = () => { ux = null; };
  // ---- dedo
  // Mientras la pantalla se desplaza, Chrome en Android manda touchmove solo cada ~200 ms (el rastro se veía
  // cortado). El desplazamiento sí llega en cada cuadro: el dedo está donde estaba MENOS lo que se movió el contenido.
  let fx = 0, fy = 0;
  const marcas = new Map();   // elemento que se desplaza -> [scrollTop, scrollLeft] cuando se vio el dedo
  const pos = (el) => (el === document || el === document.scrollingElement || el === document.documentElement ? [scrollY, scrollX] : [el.scrollTop, el.scrollLeft]);
  const marcar = (desde) => {
    marcas.clear();
    marcas.set(document, pos(document));
    for (let el = desde; el && el !== document.body && el.nodeType === 1; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) marcas.set(el, pos(el));
    }
  };
  const inicio = (ev) => {
    if (!viva()) return;
    const p = ev.touches[0];
    tocando = true; ux = fx = p.clientX; uy = fy = p.clientY;
    marcar(ev.target);
    onda(ux, uy, COLOR_DEDO[clave]); e.tocar?.(ux, uy);
  };
  const movido = (ev) => {
    if (!tocando || !viva()) return;
    const p = ev.touches[0];
    if (!p) return;
    fx = p.clientX; fy = p.clientY;
    for (const el of marcas.keys()) marcas.set(el, pos(el));
    const t = performance.now();
    if (t - ultimo < 16) return;
    ultimo = t;
    pintar(fx, fy, 4);
  };
  const desplazado = (ev) => {
    if (!tocando || ux === null || !viva()) return;
    const el = ev.target === document || ev.target === window ? document : ev.target;
    const antes = marcas.get(el);
    const ahora = pos(el);
    marcas.set(el, ahora);
    if (!antes) return;
    const dy = ahora[0] - antes[0], dx = ahora[1] - antes[1];
    if (!dx && !dy) return;
    fx = Math.max(0, Math.min(innerWidth, fx - dx));
    fy = Math.max(0, Math.min(innerHeight, fy - dy));
    const t = performance.now();
    if (t - ultimo < 16) return;
    ultimo = t;
    pintar(fx, fy, 4);
  };
  const fin = (ev) => { if (!ev.touches?.length) { tocando = false; ux = null; marcas.clear(); } };
  zona.addEventListener("pointermove", mouse, { passive: true });
  if (enZona) zona.addEventListener("pointerleave", salir, { passive: true });
  zona.addEventListener("touchstart", inicio, { passive: true });
  addEventListener("touchmove", movido, { passive: true });
  addEventListener("touchend", fin, { passive: true });
  addEventListener("touchcancel", fin, { passive: true });
  document.addEventListener("scroll", desplazado, { capture: true, passive: true });
  const quitar = () => {
    document.removeEventListener("scroll", desplazado, { capture: true });
    zona.removeEventListener("pointermove", mouse); zona.removeEventListener("pointerleave", salir); zona.removeEventListener("touchstart", inicio);
    removeEventListener("touchmove", movido); removeEventListener("touchend", fin); removeEventListener("touchcancel", fin);
  };
  return quitar;
}
let quitarDedo = null;
let dedoActual = null;
function activarDedo(clave) {
  quitarDedo?.();
  quitarDedo = null;
  DEDOS[dedoActual]?.quitar?.();
  dedoActual = clave;
  // El rastro lo eligió la persona: se muestra aunque el celular tenga «quitar animaciones» (eso apagaba el rastro sin
  // explicación). Solo se apaga con «Menos movimiento» de Configuración de CódigoCamp.
  let menos = false;
  try { menos = localStorage.getItem("cc_menos_mov") === "1"; } catch { /* nada */ }
  if (!clave || menos) return;
  quitarDedo = seguirDedo(window, clave);
}

function activarEfecto(clave) {
  quitarEfecto?.();
  quitarEfecto = null;
  if (!clave || reducido()) return;
  if (clave === "efecto_estela") {
    let ultimo = 0;
    const mover = (e) => { const t = performance.now(); if (t - ultimo < 35) return; ultimo = t; particula(e.clientX, e.clientY, { color: ["#facc15", "#a855f7", "#22d3ee"][(t / 35 | 0) % 3], tam: 9, dx: (Math.random() - .5) * 20, dy: 14 + Math.random() * 16, dur: 700, forma: "estrella" }); };
    addEventListener("pointermove", mover, { passive: true });
    quitarEfecto = () => removeEventListener("pointermove", mover);
    return;
  }
  const fn = EFECTOS[clave];
  if (!fn) return;
  const clic = (e) => { if (e.button === 0) fn(e.clientX, e.clientY); };
  addEventListener("pointerdown", clic, { passive: true });
  quitarEfecto = () => removeEventListener("pointerdown", clic);
}

/** HTML de una foto o avatar con su marco: <span class="cc-marco" data-marco="…">contenido</span> */
export const conMarco = (contenido, marco) => (marco && MARCOS[marco] ? `<span class="cc-marco" data-marco="${marco}">${contenido}${insigniaHTML(marco)}</span>` : contenido);

/** Aplica en la página lo que la persona tiene puesto. opciones.fondo=false para no tocar el fondo (p. ej. en Trabajo). */
let ultimoEquipo = null, ultimasOpciones = {};
/** Tu propio fondo de pantalla (Premium): «propio:/fondo-propio/<id>/<archivo>|<oscurecer 0-80>». */
export function fondoPropio(clave) {
  const m = /^propio:(\/fondo-propio\/\d+\/[a-f0-9]+\.webp)\|(\d{1,2})$/.exec(String(clave || ""));
  if (!m) return null;
  const o = (Math.min(80, Number(m[2])) / 100).toFixed(2);
  return { css: `background:linear-gradient(rgba(2,6,23,${o}),rgba(2,6,23,${o})),url("${m[1]}") center/cover no-repeat,#0b1020`, oscuro: Number(m[2]) >= 25 };
}

export function aplicarCosmeticos(eq = {}, { fondo = true } = {}) {
  ultimoEquipo = eq; ultimasOpciones = { fondo };
  estilo("cc-cosmeticos-base", CSS_BASE);
  const html = document.documentElement;
  try { localStorage.setItem("cc_cosm", JSON.stringify(eq)); } catch { /* sin almacenamiento */ }
  ponerAccesorioCodi(eq.codi);   // Codi se pone (o se quita) su accesorio en toda la página
  // Tema de color
  const t = TEMAS[eq.tema];
  estilo("cc-cosm-tema", t ? `:root,:root body,:root[data-tema] body{--acc:${t.acc}!important;--acc2:${t.acc2}!important;--cy:${t.cy}!important}${extraTema(t)}` : "");
  // Temas legendarios: los botones principales y las barras de progreso llevan un degradado que se mueve
  const leg = TEMAS_LEGENDARIOS.has(eq.tema);
  document.documentElement.classList.toggle("cc-tema-legendario", leg);
  estilo("cc-cosm-tema-leg", leg ? `html.cc-tema-legendario :is(.bj,.btn.pri,.ide-boton.pri):not(:disabled){background-image:linear-gradient(110deg,${t.acc},${t.cy},${t.acc2},${t.acc})!important;background-size:300% 100%!important;animation:cc-tema-flujo 4s linear infinite}
html.cc-tema-legendario :is(#prog,.barra-xp>span,.progreso>span,.barra>i,.r-barra i){background-image:linear-gradient(90deg,${t.acc},${t.cy},${t.acc2},${t.acc})!important;background-size:300% 100%!important;animation:cc-tema-flujo 3s linear infinite}
html.cc-tema-legendario :is(.nav a.on,.menu a.on,.lateral a[aria-current])::before{animation:cc-tema-pulso 2.4s ease-in-out infinite}
@keyframes cc-tema-flujo{to{background-position:300% 0}}@keyframes cc-tema-pulso{50%{opacity:.55}}
@media (prefers-reduced-motion:reduce){html.cc-tema-legendario *{animation:none!important}}` : "");
  // Puntero: solo en PC (con mouse). En celulares y tabletas no hay puntero, así que ni se prepara.
  const conMouse = matchMedia("(any-pointer: fine)").matches;
  const j = conMouse ? juegoCursor(eq.cursor) : null;
  const c = (v, respaldo) => (v ? `url("${v.url}") ${v.x} ${v.y},${respaldo}!important` : null);
  const regla = (sel, v, respaldo) => (c(v, respaldo) ? `${sel}{cursor:${c(v, respaldo)}}` : "");
  estilo("cc-cosm-cursor", j ? [regla("html,body", j.normal, "auto"),
    regla("a,a *,button,button *,[role=button],[role=tab],[role=menuitem],label,select,summary,.bj,.nav-i,.inf-i,[onclick],[data-t],input[type=checkbox],input[type=radio],input[type=submit],input[type=button]", j.mano, "pointer"),
    regla('input:not([type=checkbox]):not([type=radio]):not([type=submit]):not([type=button]):not([type=range]):not([type=color]),textarea,[contenteditable=true],[contenteditable=""],.monaco-editor .view-lines,.monaco-editor .view-line,.ed-ta,.xterm', j.texto, "text")].join("\n") : "");
  // Fondo
  pararCanvas?.();
  document.getElementById("cc-fondo")?.remove();
  html.classList.remove("cc-con-fondo", "cc-fondo-oscuro");
  const f = fondo && (FONDOS[eq.fondo] || fondoPropio(eq.fondo));
  if (f) {
    const caja = document.createElement("div");
    caja.id = "cc-fondo";
    caja.setAttribute("aria-hidden", "true");
    caja.style.cssText = f.css;
    if (f.capas) caja.innerHTML = f.capas;   // imagen/GIF que se mueve, stickers animados y velo (fondos del panel)
    document.body.prepend(caja);
    html.classList.add("cc-con-fondo");
    if (f.oscuro) html.classList.add("cc-fondo-oscuro");
    veloFondo();
    if (f.canvas) animarCanvas(f.canvas, caja);
    if (reducido()) caja.style.animation = "none";
  }
  // Teclado de código del celular (Trabajo)
  if (TECLADOS[eq.teclado]) html.dataset.teclado = eq.teclado; else delete html.dataset.teclado;
  estilo("cc-cosm-teclado", cssTeclado(eq.teclado));
  // Efecto (clic) y estela del dedo (celular)
  activarEfecto(eq.efecto);
  activarDedo(eq.dedo);
  // Decoración de temporada (Navidad, Halloween…): automática y sin tocar tus cosméticos
  import("/js/temporada.js").then((m) => m.aplicarTemporada()).catch(() => {});
}

/* Con un fondo comprado los paneles se vuelven translúcidos (se ve el fondo) pero conservan
   suficiente color para leer bien. Menús, diálogos, editor y terminal siguen opacos. */
// (más opacos que antes: con fotos y fondos muy llamativos la letra se perdía)
const ALFA = { panel: 66, panel2: 70, surf: 64, surf2: 64, surf3: 64, "lado-bg": 58, bg: 22, "chip-bg": 72, "campo-bg": 82,
  "unidad-bg": 58, "sec-bg": 68, "inf-bg": 66, "pie-bg": 72, "guia-bg": 68, "pieza-bg": 74, "nodo-bg": 76, "caja-bg": 64,
  "mix-a": 62, "mix-b": 62, "mes-b-bg": 68, "lab-top": 74, "onb-form-bg": 78 };
const PRIMER_COLOR = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)|color\([^)]*\)/i;
let observadorTema = null;
function luminancia(color) {
  const c = document.createElement("canvas").getContext("2d");
  if (!c) return 0;
  c.fillStyle = "#000"; c.fillStyle = color; c.fillRect(0, 0, 1, 1);
  const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}
function veloFondo() {
  const html = document.documentElement;
  estilo("cc-cosm-velo", "");
  if (!html.classList.contains("cc-con-fondo")) return;
  const cs = getComputedStyle(document.body);
  const v = (n) => cs.getPropertyValue("--" + n).trim();
  const base = v("panel") || "#0d1b1a";
  const solido = { panel: base, panel2: v("panel2") || base, surf: v("surf") || base, bg: v("bg") || base };
  const reglas = [];
  for (const [n, a] of Object.entries(ALFA)) {
    let val = v(n);
    if (!val) continue;
    if (/gradient\(/.test(val)) val = (val.replace(/radial-gradient\([^()]*(\([^()]*\)[^()]*)*\),?/g, "").match(PRIMER_COLOR) || [base])[0];
    reglas.push(`--${n}:color-mix(in srgb,${val} ${a}%,transparent)!important`);
  }
  for (const [n, val] of Object.entries(solido)) reglas.push(`--cc-${n}-solido:${val}`);
  // tarjetas con texto (retos, ligas, chats…): casi sólidas para que la letra se lea sobre cualquier fondo
  reglas.push(`--tarjeta:color-mix(in srgb,${base} 90%,transparent)!important`);
  reglas.push("--body-img:none!important");
  // Tema claro + fondo oscuro (o al revés): el texto que va directo sobre el fondo no se leería → velo más fuerte.
  const temaOscuro = luminancia(solido.bg) < 0.4;
  const fondoOscuro = html.classList.contains("cc-fondo-oscuro");
  reglas.push(`--cc-velo:color-mix(in srgb,${solido.bg} ${temaOscuro === fondoOscuro ? 4 : 30}%,transparent)`);
  estilo("cc-cosm-velo", `html.cc-con-fondo body,html.cc-con-fondo .trabajo-app{${reglas.join(";")}}`);
  if (!observadorTema) {
    observadorTema = new MutationObserver(() => veloFondo());
    observadorTema.observe(html, { attributes: true, attributeFilter: ["data-tema"] });
    matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => veloFondo());
  }
}

/** Lo último que se aplicó (para pintarlo al instante mientras carga la página). */
export function cosmeticosGuardados() { try { return JSON.parse(localStorage.getItem("cc_cosm") || "{}"); } catch { return {}; } }

/** Vista previa de un cosmético dentro de un elemento (tarjetas de la tienda). */
export function vistaPrevia(el, clave, tipo) {
  if (tipo === "fondo" && FONDOS[clave]) {
    el.style.cssText += `;${FONDOS[clave].css}`;
    if (FONDOS[clave].capas) { el.style.position = "relative"; el.style.overflow = "hidden"; el.insertAdjacentHTML("afterbegin", FONDOS[clave].capas); }
    if (FONDOS[clave].canvas === "matrix") el.style.backgroundImage = `repeating-linear-gradient(90deg,transparent 0 10px,rgba(34,197,94,.0) 10px 12px),linear-gradient(rgba(34,197,94,.0),rgba(34,197,94,.0))`;
    if (FONDOS[clave].canvas) el.classList.add(`cc-prev-${FONDOS[clave].canvas}`);
  } else if (tipo === "cursor" && CURSORES[clave]) {
    // Los 3 del juego: pasa el mouse por cada uno para probarlo
    const j = juegoCursor(clave);
    el.classList.add("cc-prev-cursores");
    if (!el.dataset.ccEsperaCursor) {
      el.dataset.ccEsperaCursor = "1";
      const rehacer = (e) => { if (e.detail !== clave) return; if (!el.isConnected) { document.removeEventListener("cc-cursor-listo", rehacer); return; } vistaPrevia(el, clave, tipo); };
      document.addEventListener("cc-cursor-listo", rehacer);
    }
    el.innerHTML = [["normal", "Normal", "auto"], ["mano", "Enlaces", "pointer"], ["texto", "Texto", "text"]].map(([k, t, sis]) => (j[k]
      ? `<span class="cc-prev-cur" data-k="${k}" style="cursor:url('${j[k].url}') ${j[k].x} ${j[k].y},${sis}"><img src="${j[k].url}" alt="" width="${Math.min(80, CURSORES[clave].tam || 40)}" height="${Math.min(80, CURSORES[clave].tam || 40)}" style="object-fit:contain"><small>${t}</small></span>`
      : `<span class="cc-prev-cur" data-k="${k}" style="cursor:${sis}"><span style="display:grid;place-items:center;width:40px;height:40px;font-size:20px;opacity:.75" title="La normal del equipo">💻</span><small>${t}</small></span>`)).join("");
  } else if (tipo === "tema" && TEMAS[clave]) {
    const t = TEMAS[clave];
    const escena = escenaArticulo(clave, "tema", { tema: t });
    if (escena) { el.innerHTML = escena + `<span class="cc-prev-paleta"><i style="background:${t.acc}"></i><i style="background:${t.acc2}"></i><i style="background:${t.cy}"></i></span>`; el.classList.add("cc-prev-escena"); }
    else { el.innerHTML = `<span style="background:${t.acc}"></span><span style="background:${t.acc2}"></span><span style="background:${t.cy}"></span>`; el.classList.add("cc-prev-tema"); }
  } else if (tipo === "marco" && MARCOS[clave]) {
    estilo("cc-cosmeticos-base", CSS_BASE);
    el.innerHTML = `<span class="cc-marco" data-marco="${clave}"><span class="cc-prev-cara cc-prev-inicial">A</span>${insigniaHTML(clave)}</span>`;
  } else if (tipo === "dedo" && DEDOS[clave]) {
    el.innerHTML = `${escenaArticulo(clave, "dedo") || ""}<span class="cc-prev-efecto">${matchMedia("(pointer: coarse)").matches ? "Toca y desliza el dedo aquí" : "Mueve el mouse aquí"}</span>`;
    el.classList.add("cc-prev-escena");
    // Deslizar de lado dibuja; hacia arriba o abajo mueve la página (antes la página se «trababa» al pasar el dedo por
    // encima de una tarjeta de rastros). El rastro se sigue dibujando mientras la página se desplaza.
    el.style.touchAction = "pan-y";
    el.__quitarDedo?.();
    el.__quitarDedo = seguirDedo(el, clave);
  } else if (tipo === "teclado" && TECLADOS[clave]) {
    // Mini teclado de código: se prueba tocando las teclas
    const id = `tk-${clave}`;
    estilo(`cc-prev-${id}`, cssTeclado(clave, `#${id}`));
    el.id = id;
    el.classList.add("cc-prev-teclado");
    el.innerHTML = `<span class="cc-mini-teclado">${["q", "w", "e", "r", "t", "y", "a", "s", "d", "f", "g", "h", "{ }", "z", "x", "c", "v", "⌫"].map((k) => `<i>${k}</i>`).join("")}<i class="esp">CódigoCamp</i><i class="ent">⏎</i></span><small class="cc-prev-efecto">🔊 Toca para escucharlo</small>`;
    el.onpointerdown = (e) => { const k = e.target.closest("i"); if (!k) return; k.style.transform = "scale(.85)"; setTimeout(() => { k.style.transform = ""; }, 140); import("/js/sonidos.js").then((m) => m.sonarTecla(k.classList.contains("esp") ? "espacio" : k.classList.contains("ent") ? "enter" : k.textContent === "⌫" ? "borrar" : "letra", clave)).catch(() => {}); };
  } else if (tipo === "codi" && ACCESORIOS_CODI[clave]) {
    el.classList.add("cc-prev-codi");
    // Se prueba en TU mascota (la que elegiste en tu perfil), no solo en Codi
    const pet = (() => { try { return localStorage.getItem("cc_companero") || "codi"; } catch { return "codi"; } })();
    if (pet === "codi") el.innerHTML = codiSVG("saludo", { tam: 118, accesorio: clave }).replace("<svg ", "<svg data-fijo ");
    else {
      el.innerHTML = codiSVG("saludo", { tam: 118, accesorio: clave }).replace("<svg ", "<svg data-fijo ");
      import("/js/corredores.js").then((m) => { if (el.isConnected) el.innerHTML = m.corredorSVG(pet, 118, { animo: "saludo", accesorio: clave }); }).catch(() => {});
    }
  } else if (tipo === "efecto") {
    el.innerHTML = `${escenaArticulo(clave, "efecto") || ""}<span class="cc-prev-efecto">Haz clic aquí</span>`;
    el.classList.add("cc-prev-escena");
    el.onpointerdown = (e) => { const fn = EFECTOS[clave]; if (fn) fn(e.clientX, e.clientY); else for (let i = 0; i < 6; i++) particula(e.clientX, e.clientY, { color: "#facc15", tam: 9, dx: (Math.random() - .5) * 40, dy: 20 + Math.random() * 20, dur: 700, forma: "estrella" }); };
  }
}

/* ===================== Cosméticos diseñados en el panel de administrador =====================
 * El panel guarda un «diseño» (colores, estilo, imagen, animación, emoji…) y aquí se convierte en el mismo formato que
 * usan los de fábrica (FONDOS, TEMAS, MARCOS, CURSORES, EFECTOS, DEDOS, TECLADOS). Así todo lo demás (tienda, perfil,
 * vistas previas, aplicar) funciona igual. El servidor ya filtró el diseño (solo colores #hex y valores conocidos). */
const DE_PANEL = new Set();
const hexA = (c, a) => `${c}${Math.round(a * 255).toString(16).padStart(2, "0")}`;
const escXml = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;");
// Capas que se ponen encima del fondo: [imagen, tamaño, repetir]
const CAPAS = {
  vineta: () => [["radial-gradient(ellipse at center,transparent 50%,rgba(0,0,0,.6))", "100% 100%", "no-repeat"]],
  rejilla: (c) => [[`linear-gradient(${hexA(c, .16)} 1px,transparent 1px)`, "34px 34px", "repeat"], [`linear-gradient(90deg,${hexA(c, .16)} 1px,transparent 1px)`, "34px 34px", "repeat"]],
  estrellas: () => [["radial-gradient(1.5px 1.5px at 20px 30px,#fff,transparent),radial-gradient(1px 1px at 80px 70px,#fff,transparent),radial-gradient(1.5px 1.5px at 50px 112px,#e0f2fe,transparent),radial-gradient(1px 1px at 112px 18px,#fff,transparent)", "130px 130px", "repeat"]],
  escaneo: () => [["repeating-linear-gradient(0deg,rgba(0,0,0,.2) 0 1px,transparent 1px 3px)", "100% 100%", "repeat"]],
  brillo: (c) => [[`radial-gradient(70% 45% at 50% 0,${hexA(c, .55)},transparent 70%)`, "100% 100%", "no-repeat"]],
};
function cssFondoPanel(d) {
  const c = d.colores?.length ? d.colores : ["#0f172a", "#1e3a8a"];
  const anima = d.animacion === "aurora" || d.estilo === "aurora";
  let base;
  if (d.estilo === "imagen" && d.imagen) base = [[`url("${d.imagen}")`, "cover", "no-repeat"]];
  else if (d.estilo === "radial") base = [[`radial-gradient(circle at 50% 30%,${c.join(",")})`, anima ? "200% 200%" : "100% 100%", "no-repeat"]];
  else if (d.estilo === "diagonal") base = [[`linear-gradient(135deg,${c.join(",")})`, anima ? "200% 200%" : "100% 100%", "no-repeat"]];
  else if (d.estilo === "aurora") base = c.slice(1).map((x, i) => [`radial-gradient(60% 50% at ${[20, 80, 50][i % 3]}% ${[20, 30, 85][i % 3]}%,${hexA(x, .45)},transparent 70%)`, "200% 200%", "no-repeat"]);
  else base = [[`linear-gradient(180deg,${c.join(",")})`, anima ? "200% 200%" : "100% 100%", "no-repeat"]];
  const capas = [...(CAPAS[d.capa]?.(c.at(-1) || "#ffffff") || [])];
  if (d.oscurecer > 0) capas.push([`linear-gradient(rgba(0,0,0,${(d.oscurecer / 100).toFixed(2)}),rgba(0,0,0,${(d.oscurecer / 100).toFixed(2)}))`, "100% 100%", "no-repeat"]);
  const todas = [...capas, ...base];
  let css = `background-color:${c[0]};background-image:${todas.map((x) => x[0]).join(",")};background-size:${todas.map((x) => x[1]).join(",")};background-repeat:${todas.map((x) => x[2]).join(",")};background-position:center`;
  if (anima) css += ";animation:cc-aurora 18s ease-in-out infinite alternate";
  return css;
}
/** Fondos del panel con imagen/GIF o stickers: se dibujan como capas dentro del fondo (imagen que se mueve, stickers
 * animados y encima el velo de las capas decorativas). Devuelve { css, html } (html vacío si no hace falta). */
const urlOk = (u) => /^\/api\/admin-img\/[a-f0-9]{16,64}\.(?:png|jpe?g|webp|gif)$/.test(u || "");
function fondoPanel(d) {
  const conImagen = d.estilo === "imagen" && urlOk(d.imagen);
  const stickers = (d.stickers || []).filter((x) => urlOk(x.imagen));
  const lluvia = d.lluvia && d.lluvia !== "ninguna" && String(d.lluvia_emojis || "").trim();
  if (!conImagen && !stickers.length && !lluvia) return { css: cssFondoPanel(d), html: "" };
  const c = d.colores?.length ? d.colores : ["#0f172a"];
  const base = conImagen ? `background:${c[0]}` : cssFondoPanel({ ...d, capa: "ninguna", oscurecer: 0 });
  let html = "";
  if (conImagen) {
    const modo = d.modo === "mosaico" ? `0 0/${d.mosaico || 160}px auto repeat` : d.modo === "centrar" ? "center/contain no-repeat" : "center/cover no-repeat";
    const borde = d.desenfoque ? -d.desenfoque * 2 : 0;
    // En el celular la imagen LLENA la pantalla (nítida, como un fondo de pantalla). Solo si en el panel se eligió
    // «verla completa» se achica y los bordes se rellenan con la misma imagen difuminada.
    const completa = d.modo !== "mosaico" && d.movil === "ver_completa";
    if (completa) html += `<div class="ccf ccf-relleno" style="background:url('${d.imagen}') center/cover no-repeat"></div>`;
    html += `<div class="ccf ccf-img ccf-m-${d.movimiento || "ninguno"}${completa ? " ccf-mov-completa" : ""}" style="inset:${borde}px;background:url('${d.imagen}') ${modo};${d.desenfoque ? `filter:blur(${d.desenfoque}px);` : ""}"></div>`;
  }
  html += stickers.map((x, i) => `<img class="ccf-sticker ccf-a-${x.anim || "ninguna"}" src="${x.imagen}" alt="" draggable="false" style="left:${x.x}%;top:${x.y}%;width:${x.tam}%;--tam-m:${Math.min(90, Math.round(x.tam * 1.6))};opacity:${(x.opacidad ?? 100) / 100};--g:${x.girar || 0}deg;animation-delay:-${(i * 0.7).toFixed(1)}s">`).join("");
  if (lluvia) {   // emojis o palabras que caen, suben, flotan o giran en remolino (posiciones fijas por semilla: no salta al recargar)
    const lista = String(d.lluvia_emojis).trim().split(/\s+/).slice(0, 8);
    let semilla = 7;
    const azar = () => { semilla = (semilla * 9301 + 49297) % 233280; return semilla / 233280; };
    html += `<div class="ccf ccf-lluvia ccf-ll-${d.lluvia}">${Array.from({ length: d.lluvia_cantidad || 18 }, (_, i) => {
      const t = lista[i % lista.length];
      return `<span style="left:${(azar() * 100).toFixed(1)}%;top:${(azar() * 100).toFixed(1)}%;font-size:${(20 + azar() * 30).toFixed(0)}px;animation-duration:${(7 + azar() * 9).toFixed(1)}s;animation-delay:-${(azar() * 14).toFixed(1)}s">${escXml(t).replace(/"/g, "")}</span>`;
    }).join("")}</div>`;
  }
  const capas = [...(CAPAS[d.capa]?.(c.at(-1) || "#ffffff") || [])];
  if (d.oscurecer > 0) capas.push([`linear-gradient(rgba(0,0,0,${(d.oscurecer / 100).toFixed(2)}),rgba(0,0,0,${(d.oscurecer / 100).toFixed(2)}))`, "100% 100%", "no-repeat"]);
  if (capas.length) html += `<div class="ccf" style="background-image:${capas.map((x) => x[0]).join(",")};background-size:${capas.map((x) => x[1]).join(",")};background-repeat:${capas.map((x) => x[2]).join(",")}"></div>`;
  return { css: base, html: `<div class="ccf-caja">${html}</div>` };
}
/** Insignias de los marcos (imagen o GIF pegada al aro: corona, mascota, emblema…). */
export const INSIGNIAS = {};
const insigniaHTML = (marco) => { const i = INSIGNIAS[marco]; return i ? `<img class="cc-marco-insignia cc-ins-${i.pos} ccf-a-${i.anim || "ninguna"}" src="${i.imagen}" alt="" draggable="false" style="width:${i.tam}%">` : ""; };
/** Aro de foto diseñado en el panel: estilos aro, neón, holográfico, fuego o imagen (+ grosor, órbita y latido). */
function cssMarcoPanel(k, d) {
  const c = d.colores?.length > 1 ? d.colores : ["#22d3ee", "#a855f7"];
  const giro = `cc-rot ${(12 - (d.velocidad || 4)).toFixed(1)}s linear infinite`;
  const anims = [];
  let fondo;
  if (d.estilo === "neon") { fondo = `background:${c[0]};box-shadow:0 0 4px #fff,0 0 10px ${c[0]},0 0 24px ${hexA(c[0], .85)},0 0 44px ${hexA(c[1], .6)}`; anims.push("cc-pm-pulso 1.8s ease-in-out infinite"); }
  else if (d.estilo === "holo") { fondo = `background:conic-gradient(${[...c, "#ffffff", c[0]].join(",")});box-shadow:0 0 18px ${hexA(c[0], .7)}`; anims.push(giro, "cc-pm-holo 4s linear infinite"); }
  else if (d.estilo === "fuego") { fondo = `background:radial-gradient(circle at 50% 110%,#fff7 0 18%,transparent 40%),conic-gradient(from 180deg,${[c[0], c[1], c[2] || c[0], c[1], c[0]].join(",")});box-shadow:0 -6px 20px ${hexA(c[0], .8)},0 0 30px ${hexA(c[1], .5)}`; anims.push("cc-pm-llama .9s ease-in-out infinite alternate"); }
  else if (d.estilo === "imagen" && d.imagen) { fondo = `background:url("${d.imagen}") center/cover;${d.brillo ? `box-shadow:0 0 18px ${hexA(c[0], .7)}` : ""}`; if (d.gira) anims.push(giro); }
  else { fondo = (d.gira ? `background:conic-gradient(${[...c, c[0]].join(",")})` : `background:linear-gradient(135deg,${c.join(",")})`) + (d.brillo ? `;box-shadow:0 0 16px ${hexA(c[0], .7)}` : ""); if (d.gira) anims.push(giro); }
  if (d.pulso && d.estilo !== "neon") anims.push("cc-pm-pulso 2s ease-in-out infinite");
  const antes = `${fondo}${anims.length ? `;animation:${anims.join(",")}` : ""}`;
  const sel = `.cc-marco[data-marco="${k}"]`;
  let css = `${sel}::before{${antes}}\n${sel}{padding:${d.grosor || 4}px}`;
  if (d.orbita) css += `\n${sel}::after{content:"";position:absolute;inset:-5px;border-radius:50%;pointer-events:none;z-index:1;background:radial-gradient(circle at 50% 4px,#fff 0 1.6px,${c[0]} 2.6px,transparent 4.5px),radial-gradient(circle at 50% calc(100% - 4px),#fff 0 1.2px,${c[1]} 2.2px,transparent 4px),radial-gradient(circle at 4px 50%,${c[2] || c[0]} 0 1.6px,transparent 3px);filter:drop-shadow(0 0 3px ${c[0]});animation:cc-rot 2.6s linear infinite}`;
  return css;
}
const CSS_MARCO_PANEL = `@keyframes cc-pm-pulso{0%,100%{filter:brightness(1)}50%{filter:brightness(1.55) saturate(1.3)}}
@keyframes cc-pm-holo{to{filter:hue-rotate(360deg)}}
@keyframes cc-pm-llama{from{transform:scale(1);filter:brightness(1)}to{transform:scale(1.07);filter:brightness(1.3)}}
@media (prefers-reduced-motion:reduce){.cc-marco::before,.cc-marco::after{animation:none!important}}
.ccf{position:absolute;inset:0;pointer-events:none}
.ccf-caja{position:absolute;inset:0;overflow:hidden;container-type:size;pointer-events:none}
.ccf-relleno{display:none;inset:-40px!important;filter:blur(22px) saturate(1.1)}
@container (max-aspect-ratio: 4/5){
  .ccf-relleno{display:block}
  .ccf-mov-completa{background-size:contain!important;background-position:center!important}
  .ccf-mov-completa.ccf-m-paneo{inset:0!important;animation:ccf-zoom 24s ease-in-out infinite alternate}
  .ccf-sticker{width:calc(var(--tam-m,18) * 1cqw)!important}
}
.ccf-img{will-change:transform}
.ccf-m-zoom{animation:ccf-zoom 24s ease-in-out infinite alternate}.ccf-m-paneo{inset:0 -12%!important;animation:ccf-paneo 30s ease-in-out infinite alternate}
.ccf-m-flotar{inset:-3%!important;animation:ccf-flota 9s ease-in-out infinite}.ccf-m-latido{animation:ccf-late 2.4s ease-in-out infinite}
.ccf-sticker{position:absolute;height:auto;transform:translate(-50%,-50%) rotate(var(--g,0deg));pointer-events:none;user-select:none;max-width:none}
.ccf-a-flotar{animation:ccf-s-flota 4s ease-in-out infinite}.ccf-a-girar{animation:ccf-s-gira 8s linear infinite}
.ccf-a-latido{animation:ccf-s-late 1.6s ease-in-out infinite}.ccf-a-rebotar{animation:ccf-s-rebota 1.4s cubic-bezier(.3,0,.5,1) infinite}
.ccf-a-balanceo{animation:ccf-s-balanceo 3s ease-in-out infinite}.ccf-a-parpadeo{animation:ccf-s-parpadeo 2.2s ease-in-out infinite}
.ccf-a-cruzar{animation:ccf-s-cruza 18s linear infinite}
@keyframes ccf-zoom{to{transform:scale(1.18)}}@keyframes ccf-paneo{to{transform:translateX(-18%)}}
@keyframes ccf-flota{50%{transform:translate(1.5%,-2%) scale(1.03)}}@keyframes ccf-late{50%{transform:scale(1.04);filter:brightness(1.15)}}
@keyframes ccf-s-flota{50%{transform:translate(-50%,calc(-50% - 14px)) rotate(var(--g,0deg))}}
@keyframes ccf-s-gira{to{transform:translate(-50%,-50%) rotate(calc(var(--g,0deg) + 360deg))}}
@keyframes ccf-s-late{50%{transform:translate(-50%,-50%) rotate(var(--g,0deg)) scale(1.15)}}
@keyframes ccf-s-rebota{0%,100%{transform:translate(-50%,-50%) rotate(var(--g,0deg))}50%{transform:translate(-50%,calc(-50% - 28px)) rotate(var(--g,0deg))}}
@keyframes ccf-s-balanceo{0%,100%{transform:translate(-50%,-50%) rotate(calc(var(--g,0deg) - 10deg))}50%{transform:translate(-50%,-50%) rotate(calc(var(--g,0deg) + 10deg))}}
@keyframes ccf-s-parpadeo{50%{opacity:.25}}
@keyframes ccf-s-cruza{from{left:-20%}to{left:120%}}
.cc-marco>.cc-marco-insignia{position:absolute;z-index:3;height:auto;border-radius:0!important;pointer-events:none;max-width:none}
.cc-ins-arriba{left:50%;top:0;translate:-50% -58%}.cc-ins-abajo{left:50%;bottom:0;translate:-50% 52%}
.cc-ins-derecha{right:0;top:50%;translate:45% -50%}.cc-ins-izquierda{left:0;top:50%;translate:-45% -50%}
.cc-marco>.cc-marco-insignia.ccf-a-flotar{animation:cc-ins-flota 3s ease-in-out infinite}.cc-marco>.cc-marco-insignia.ccf-a-girar{animation:cc-ins-gira 6s linear infinite}
.cc-marco>.cc-marco-insignia.ccf-a-latido{animation:cc-ins-late 1.6s ease-in-out infinite}.cc-marco>.cc-marco-insignia:is(.ccf-a-rebotar,.ccf-a-balanceo,.ccf-a-parpadeo,.ccf-a-cruzar){animation:cc-ins-flota 2s ease-in-out infinite}
@keyframes cc-ins-flota{50%{transform:translateY(-5px)}}@keyframes cc-ins-gira{to{transform:rotate(360deg)}}@keyframes cc-ins-late{50%{transform:scale(1.15)}}
.cdx-img{transform-box:fill-box;transform-origin:center}
.cdx-img.ccf-a-flotar{animation:cdx-i-flota 3s ease-in-out infinite}.cdx-img.ccf-a-girar{animation:cdx-i-gira 6s linear infinite}
.cdx-img.ccf-a-latido{animation:cdx-i-late 1.6s ease-in-out infinite}.cdx-img.ccf-a-balanceo{animation:cdx-i-balanceo 3s ease-in-out infinite}
.cdx-img.ccf-a-rebotar{animation:cdx-i-rebota 1.4s ease-in-out infinite}.cdx-img.ccf-a-parpadeo{animation:ccf-s-parpadeo 2.2s ease-in-out infinite}
@keyframes cdx-i-flota{50%{transform:translateY(-6px)}}@keyframes cdx-i-gira{to{transform:rotate(360deg)}}@keyframes cdx-i-late{50%{transform:scale(1.12)}}
@keyframes cdx-i-balanceo{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(8deg)}}@keyframes cdx-i-rebota{50%{transform:translateY(-12px)}}
.ccf-lluvia span{position:absolute;line-height:1;font-family:system-ui,"Segoe UI Emoji","Apple Color Emoji",sans-serif;font-weight:800;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.35);will-change:transform;user-select:none}
.ccf-ll-cae span{top:-10%!important;animation:ccf-ll-cae linear infinite}.ccf-ll-sube span{top:105%!important;animation:ccf-ll-sube linear infinite}
.ccf-ll-flota span{animation:ccf-ll-flota ease-in-out infinite alternate}.ccf-ll-remolino span{animation:ccf-ll-remolino linear infinite}
@keyframes ccf-ll-cae{from{transform:translateY(0) rotate(0)}to{transform:translateY(115vh) rotate(360deg)}}
@keyframes ccf-ll-sube{from{transform:translateY(0) scale(.8);opacity:0}10%{opacity:1}to{transform:translateY(-115vh) scale(1.15);opacity:.2}}
@keyframes ccf-ll-flota{from{transform:translate(0,0) rotate(-8deg)}to{transform:translate(18px,-26px) rotate(8deg)}}
@keyframes ccf-ll-remolino{from{transform:rotate(0) translateX(40px) rotate(0)}to{transform:rotate(360deg) translateX(40px) rotate(-360deg)}}
.ccf-a-caer{animation:ccf-s-cae 9s linear infinite}.ccf-a-orbitar{animation:ccf-s-orbita 10s linear infinite}
@keyframes ccf-s-cae{from{top:-25%}to{top:125%}}
@keyframes ccf-s-orbita{from{transform:translate(-50%,-50%) rotate(0) translateX(70px) rotate(0) rotate(var(--g,0deg))}to{transform:translate(-50%,-50%) rotate(360deg) translateX(70px) rotate(-360deg) rotate(var(--g,0deg))}}
.cc-onda{position:fixed;z-index:2147483000;pointer-events:none;border-radius:50%;border:3px solid currentColor;translate:-50% -50%}
.cc-mascota{position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none;height:auto;will-change:transform;transition:opacity .3s}
@media (prefers-reduced-motion:reduce){.ccf,.ccf-sticker,.cc-marco-insignia,.cdx-img{animation:none!important}}`;
/** Partícula con una imagen subida en el panel. */
function particulaImg(x, y, url, { tam, dx, dy, dur }) {
  const p = document.createElement("img");
  p.src = url; p.alt = ""; p.className = "cc-particula";
  p.style.cssText = `left:${x}px;top:${y}px;width:${tam}px;height:${tam}px;background:none;box-shadow:none;border-radius:0;object-fit:contain`;
  document.body.appendChild(p);
  p.animate([{ transform: "translate(-50%,-50%) scale(1) rotate(0)", opacity: 1 }, { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.5) rotate(${(Math.random() - .5) * 120}deg)`, opacity: 0 }], { duration: dur, easing: "cubic-bezier(.2,.7,.3,1)" }).onfinish = () => p.remove();
}
// Temas del panel: tipo de letra y brillo neón en botones y títulos
const FUENTES_TEMA = {
  redondeada: '"Nunito","Varela Round","Quicksand","Arial Rounded MT Bold",system-ui,sans-serif',
  mono: 'ui-monospace,"Cascadia Code","JetBrains Mono",Consolas,monospace',
  manuscrita: '"Comic Neue","Segoe Print","Bradley Hand","Comic Sans MS",cursive',
  pixel: '"Press Start 2P","VT323","Courier New",monospace',
  elegante: 'Georgia,"Palatino Linotype","Book Antiqua",serif',
};
function extraTema(t) {
  let css = "";
  if (FUENTES_TEMA[t.fuente]) css += `\nbody,body :is(h1,h2,h3,h4,button,input,select,textarea,.bj,.btn,a){font-family:${FUENTES_TEMA[t.fuente]}!important}\n:is(code,pre,.monaco-editor,.monaco-editor *,.xterm,.xterm *,kbd){font-family:ui-monospace,Consolas,monospace!important}`;
  if (t.fuente === "pixel") css += "\nbody{letter-spacing:.02em}";
  if (t.neon) css += `\n:is(.bj,.btn.pri,.ide-boton.pri):not(:disabled){box-shadow:0 0 12px ${t.acc},0 0 28px color-mix(in srgb,${t.cy} 55%,transparent)!important}\n:is(h1,h2){text-shadow:0 0 14px color-mix(in srgb,${t.acc} 70%,transparent)}`;
  return css;
}
/** Una parte del puntero del panel → { url, x, y } (o null = la del sistema). tam: 24 a 64 px. */
const FORMAS_PUNTERO = {
  circulo: (r, b) => `<circle cx="16" cy="16" r="9" fill="${r}" stroke="${b}" stroke-width="2"/><circle cx="13" cy="13" r="2.5" fill="#fff" opacity=".7"/>`,
  mira: (r, b) => `<circle cx="16" cy="16" r="10" fill="none" stroke="${b}" stroke-width="4"/><circle cx="16" cy="16" r="10" fill="none" stroke="${r}" stroke-width="2"/><path d="M16 2v8M16 22v8M2 16h8M22 16h8" stroke="${b}" stroke-width="4" stroke-linecap="round"/><path d="M16 2v8M16 22v8M2 16h8M22 16h8" stroke="${r}" stroke-width="2" stroke-linecap="round"/><circle cx="16" cy="16" r="2" fill="${r}"/>`,
  estrella: (r, b) => `<path d="M16 2l4 9 10 1-7.5 6.6 2.3 9.8L16 23l-8.8 5.4 2.3-9.8L2 12l10-1z" fill="${r}" stroke="${b}" stroke-width="1.8" stroke-linejoin="round"/>`,
  corazon: (r, b) => `<path d="M16 28S3 20 3 11a6.5 6.5 0 0113-2 6.5 6.5 0 0113 2c0 9-13 17-13 17z" fill="${r}" stroke="${b}" stroke-width="1.8" stroke-linejoin="round"/><circle cx="10" cy="10" r="2" fill="#fff" opacity=".6"/>`,
  rombo: (r, b) => `<path d="M16 2l12 14-12 14L4 16z" fill="${r}" stroke="${b}" stroke-width="1.8" stroke-linejoin="round"/><path d="M16 6l7 10-7 3z" fill="#fff" opacity=".35"/>`,
  punto: (r, b) => `<circle cx="16" cy="16" r="6" fill="${r}" stroke="${b}" stroke-width="2"/><circle cx="16" cy="16" r="12" fill="none" stroke="${r}" stroke-width="1.5" opacity=".5"/>`,
  rayo: (r, b) => `<path d="M19 2L6 18h8l-3 12 15-17h-9z" fill="${r}" stroke="${b}" stroke-width="1.8" stroke-linejoin="round"/>`,
};
/** La imagen de un puntero al tamaño elegido (los navegadores usan el tamaño original de la imagen). */
const cacheCursor = new Map();
function imagenDeCursor(url, tam, centro) {
  const clave = `${url}|${tam}|${centro}`;
  if (!cacheCursor.has(clave)) {
    cacheCursor.set(clave, new Promise((listo) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        try {
          const lienzo = document.createElement("canvas");
          lienzo.width = lienzo.height = tam;
          const esc = Math.min(tam / (img.naturalWidth || tam), tam / (img.naturalHeight || tam));
          const w = Math.max(1, Math.round((img.naturalWidth || tam) * esc)), h = Math.max(1, Math.round((img.naturalHeight || tam) * esc));
          const ox = centro ? Math.round((tam - w) / 2) : 0, oy = centro ? Math.round((tam - h) / 2) : 0;
          lienzo.getContext("2d").drawImage(img, ox, oy, w, h);
          listo({ url: lienzo.toDataURL("image/png"), x: centro ? Math.round(tam / 2) : 1, y: centro ? Math.round(tam / 2) : 1 });
        } catch { listo(null); }
      };
      img.onerror = () => listo(null);
      img.src = url;
    }));
  }
  return cacheCursor.get(clave);
}

function parteCursor(p, tam, def) {
  const r = p.c1 || "#ffffff", b = p.c2 || "#0f172a";
  const esc = tam / 32;
  const centro = p.punta === "centro";
  const punto = (x, y) => (centro ? [Math.round(tam / 2), Math.round(tam / 2)] : [Math.round(x * esc), Math.round(y * esc)]);
  let cuerpo;
  switch (p.tipo || def) {
    case "sistema": return null;
    case "imagen": if (urlOk(p.imagen)) { const [x, y] = centro ? [24, 24] : [3, 3]; return { url: p.imagen, x, y }; } cuerpo = FLECHA(r, b); break;
    case "emoji": cuerpo = `<text x="16" y="25" font-size="24" text-anchor="middle">${escXml(p.emoji || "⭐")}</text>`; break;
    case "flecha_emoji": cuerpo = `<path d="M2 2l10 4-4.2 1.4L6 12z" fill="${r}" stroke="${b}" stroke-width="1.4" stroke-linejoin="round"/><text x="20" y="26" font-size="17" text-anchor="middle">${escXml(p.emoji || "⭐")}</text>`; break;
    case "forma": cuerpo = (FORMAS_PUNTERO[p.forma] || FORMAS_PUNTERO.estrella)(r, b); break;
    case "mano": cuerpo = MANO(r, b, ""); { const [x, y] = centro ? punto() : [Math.round(12 * esc), Math.round(3 * esc)]; return { url: svg(cuerpo, tam, tam), x, y }; }
    case "barra": cuerpo = TEXTO(r, b, ""); { const [x, y] = [Math.round(tam / 2), Math.round(tam / 2)]; return { url: svg(cuerpo, tam, tam), x, y }; }
    default: cuerpo = FLECHA(r, b);
  }
  const [x, y] = p.tipo === "emoji" || p.tipo === "forma" ? (p.punta === "esquina" ? [Math.round(4 * esc), Math.round(4 * esc)] : [Math.round(tam / 2), Math.round(tam / 2)]) : punto(3, 3);
  return { url: svg(cuerpo, tam, tam), x, y };
}
/** Rastro «mascota»: una imagen o GIF que persigue al mouse o al dedo con un poco de retraso (como un compañero). */
function mascotaQueSigue(d) {
  let el = null, x = 0, y = 0, tx = 0, ty = 0, cuadro = 0, chao = 0;
  const tam = d.tam || 48;
  const paso = () => {
    x += (tx - x) * 0.14; y += (ty - y) * 0.14;
    if (el) el.style.transform = `translate(${x + 14}px,${y + 14}px) scaleX(${tx < x - 1 ? -1 : 1})`;
    cuadro = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(paso) : 0;
  };
  const mover = (px, py) => {
    if (!el) {
      el = document.createElement("img"); el.className = "cc-mascota"; el.src = d.imagen; el.alt = ""; el.style.width = `${tam}px`;
      document.body.appendChild(el); x = tx = px; y = ty = py;
    }
    el.style.opacity = "1";
    tx = px; ty = py;
    clearTimeout(chao); chao = setTimeout(() => { if (el && matchMedia("(pointer: coarse)").matches) el.style.opacity = "0"; }, 1500);
    if (!cuadro) cuadro = requestAnimationFrame(paso);
  };
  return { mover: (px, py) => mover(px, py), tocar: (px, py) => mover(px, py), quitar: () => { cancelAnimationFrame(cuadro); el?.remove(); el = null; } };
}
/** Cómo se presenta cada cosmético del panel en la tienda (movimiento 3D, aura, brillo, destellos). */
export const VITRINA = {};
function particulaPanel(d, x, y, i, { suave = false } = {}) {
  const col = d.colores[(i ?? Math.floor(Math.random() * 99)) % d.colores.length];
  const dx = (Math.random() - .5) * (suave ? 24 : 120), dy = suave ? 10 + Math.random() * 14 : -40 - Math.random() * 90;
  if (d.forma === "texto") {
    const ps = String(d.palabras || "+1").trim().split(/\s+/);
    if (!suave && i % 3) return;   // al hacer clic salen pocas palabras (no 10 encima)
    const w = ps[Math.floor(Math.random() * ps.length)];
    texto(x, y, w, { color: col, tam: suave ? 13 : 18 + Math.random() * 8, dx: dx * .6, dy: suave ? dy : -50 - Math.random() * 60, dur: suave ? 700 : 1100, emoji: /\p{Extended_Pictographic}/u.test(w) });
    return;
  }
  if (d.forma === "onda") {
    if (!suave && i > 2) return;
    const o = document.createElement("span"); o.className = "cc-onda"; o.style.cssText = `left:${x}px;top:${y}px;color:${col};width:10px;height:10px`;
    document.body.appendChild(o);
    o.animate([{ width: "10px", height: "10px", opacity: 1, borderWidth: "4px" }, { width: `${suave ? 50 : 110 + i * 40}px`, height: `${suave ? 50 : 110 + i * 40}px`, opacity: 0, borderWidth: "1px" }], { duration: suave ? 500 : 650 + i * 120, easing: "cubic-bezier(.2,.7,.3,1)" }).onfinish = () => o.remove();
    return;
  }
  if (d.forma === "emoji" && String(d.emojis || "").trim()) {
    const es = String(d.emojis).trim().split(/\s+/);
    texto(x, y, es[(i ?? 0) % es.length], { tam: 16 + Math.random() * 10, dx, dy, dur: 900 + Math.random() * 300, emoji: true, girar: (Math.random() - .5) * 120 });
    return;
  }
  if (d.forma === "imagen" && d.imagen) particulaImg(x, y, d.imagen, { tam: (d.tam || 24) * (suave ? .8 : .8 + Math.random() * .5), dx, dy, dur: (suave ? 650 : 950) + Math.random() * 300 });
  else if (d.forma === "emoji") texto(x, y, d.emoji || "✨", { tam: 16 + Math.random() * 8, dx, dy, dur: 900 + Math.random() * 300, emoji: true });
  else particula(x, y, { color: col, tam: d.forma === "corazon" ? 12 : d.forma === "moneda" ? 12 : 6 + Math.random() * 6, dx, dy, dur: (suave ? 600 : 900) + Math.random() * 300, forma: d.forma });
}
let ultimosDisenos = [];
/** Estilos base de las vistas previas (para páginas que no aplican cosméticos, como el panel de administrador). */
export function prepararVistas() { estilo("cc-cosmeticos-base", CSS_BASE); }
/** Panel de administrador: prueba un diseño en vivo sin guardarlo. */
export function probarDiseno(item) { const resto = ultimosDisenos.filter((x) => x.clave !== item.clave); registrarDisenos([...resto, item]); ultimosDisenos = resto; }
/* Rediseños de cosméticos de fábrica: en el panel se puede rediseñar, por ejemplo, «Aurora boreal» (diseno.reemplaza).
   Quien ya lo tiene lo ve con el diseño nuevo. Se guarda el original para poder volver a él (apagando el rediseño). */
const ORIGINALES = new Map();
const mapasCos = () => [FONDOS, TEMAS, MARCOS, CURSORES, EFECTOS, DEDOS, TECLADOS, ACCESORIOS_CODI, INSIGNIAS, VITRINA, COLOR_DEDO];
function restaurarOriginales() {
  for (const [llave, desc] of ORIGINALES) {
    const [i, k] = llave.split("|"); const mapa = mapasCos()[Number(i)];
    if (desc) Object.defineProperty(mapa, k, desc); else delete mapa[k];
    if (Number(i) === 1) TEMAS_LEGENDARIOS.delete(k);
  }
  for (const k of ORIGINALES_LEG) TEMAS_LEGENDARIOS.add(k);
  ORIGINALES.clear(); ORIGINALES_LEG.clear();
}
const ORIGINALES_LEG = new Set();
function aplicarRediseno(desde, hacia) {
  mapasCos().forEach((mapa, i) => {
    const llave = `${i}|${hacia}`;
    if (!ORIGINALES.has(llave)) ORIGINALES.set(llave, Object.getOwnPropertyDescriptor(mapa, hacia));
    if (desde in mapa) Object.defineProperty(mapa, hacia, { value: mapa[desde], writable: true, configurable: true, enumerable: true });
  });
  if (TEMAS_LEGENDARIOS.has(hacia)) ORIGINALES_LEG.add(hacia);
  TEMAS_LEGENDARIOS.delete(hacia);
  if (TEMAS_LEGENDARIOS.has(desde)) TEMAS_LEGENDARIOS.add(hacia);
}

export function registrarDisenos(lista = []) {
  ultimosDisenos = lista;
  restaurarOriginales();
  for (const k of DE_PANEL) { delete FONDOS[k]; delete TEMAS[k]; delete MARCOS[k]; delete CURSORES[k]; delete EFECTOS[k]; delete DEDOS[k]; delete TECLADOS[k]; delete VITRINA[k]; delete INSIGNIAS[k]; TEMAS_LEGENDARIOS.delete(k); if (ACCESORIOS_CODI[k]?.panel) delete ACCESORIOS_CODI[k]; }
  DE_PANEL.clear();
  const cssMarcos = [];
  for (const { clave, tipo, diseno: d = {} } of lista) {
    if (!/^(a|ev)_[a-z0-9_]+$/.test(clave || "")) continue;   // a_: creados en el panel · ev_: fondos de los eventos
    DE_PANEL.add(clave);
    if (d.vitrina) VITRINA[clave] = d.vitrina;
    if (tipo === "fondo" && d.escena && escenaTemporada(d.escena)) {   // fondos legendarios de las etapas del año (animados)
      const e = escenaTemporada(d.escena);
      FONDOS[clave] = { css: e.css, capas: e.html, oscuro: d.oscuro !== false };
    }
    else if (tipo === "fondo") { const f = fondoPanel(d); FONDOS[clave] = { css: f.css, capas: f.html, oscuro: d.oscuro !== false, ...(d.animacion && !["ninguna", "aurora"].includes(d.animacion) ? { canvas: d.animacion } : {}) }; }
    else if (tipo === "codi" && urlOk(d.imagen)) {
      const t = d.tam || 90;
      ACCESORIOS_CODI[clave] = { capa: d.capa || "cabeza", sinAntena: Boolean(d.sinAntena), panel: true,
        svg: `<g transform="rotate(${d.girar || 0} ${d.x ?? 100} ${d.y ?? 40})"><image class="cdx-img ccf-a-${d.anim || "ninguna"}" href="${d.imagen}" x="${(d.x ?? 100) - t / 2}" y="${(d.y ?? 40) - t / 2}" width="${t}" height="${t}" preserveAspectRatio="xMidYMid meet"/></g>` };
    }
    else if (tipo === "tema") { TEMAS[clave] = { acc: d.acc, acc2: d.acc2, cy: d.cy, fuente: d.fuente, neon: d.neon }; if (d.fluir) TEMAS_LEGENDARIOS.add(clave); }
    else if (tipo === "marco") {
      MARCOS[clave] = "background:transparent";   // el estilo real va en cssMarcoPanel (necesita ::after y padding)
      cssMarcos.push(cssMarcoPanel(clave, d));
      if (d.insignia && urlOk(d.insignia.imagen)) INSIGNIAS[clave] = d.insignia;
    } else if (tipo === "cursor") {
      const partes = d.partes || { normal: { tipo: d.imagen ? "imagen" : "flecha_emoji", c1: d.c1, c2: d.c2, emoji: d.emoji, imagen: d.imagen, punta: d.centro ? "centro" : "esquina" } };
      const juego = {};
      const tamCursor = Math.max(16, Math.min(96, Number(d.tam) || 32));
      for (const [k, def] of [["normal", "flecha"], ["mano", "mano"], ["texto", "barra"]]) {
        juego[k] = parteCursor(partes[k] || { tipo: def }, tamCursor, def);
        // Una imagen se usaba con su tamaño original: se redimensiona al tamaño elegido (y se ajusta la punta).
        const p = partes[k];
        if (p?.tipo === "imagen" && urlOk(p.imagen)) {
          void imagenDeCursor(p.imagen, tamCursor, p.punta === "centro").then((listo) => {
            if (!listo || CURSORES[clave]?.partes !== juego) return;
            juego[k] = listo;
            if (ultimoEquipo?.cursor === clave) aplicarCosmeticos(ultimoEquipo, ultimasOpciones);
            document.dispatchEvent(new CustomEvent("cc-cursor-listo", { detail: clave }));
          });
        }
      }
      CURSORES[clave] = { x: 3, y: 3, c: [partes.normal?.c1 || "#fff", partes.normal?.c2 || "#0f172a", ""], partes: juego, svg: "", tam: tamCursor };
    } else if (tipo === "efecto") EFECTOS[clave] = (x, y) => { for (let i = 0; i < (d.cantidad || 8); i++) particulaPanel(d, x, y, i); };
    else if (tipo === "dedo" && d.modo === "mascota" && urlOk(d.imagen)) { DEDOS[clave] = mascotaQueSigue(d); COLOR_DEDO[clave] = d.colores?.[0] || "#22d3ee"; }
    else if (tipo === "dedo") { DEDOS[clave] = { mover: (x, y, i) => { if (i % 2 === 0) particulaPanel(d, x, y, i, { suave: true }); } }; COLOR_DEDO[clave] = d.colores?.[0] || "#22d3ee"; }
    else if (tipo === "teclado") TECLADOS[clave] = tecladoPanel(d);
  }
  // Rediseños de cosméticos de fábrica (solo los activos)
  for (const { clave, tipo, activo, diseno: d = {} } of lista) {
    if (!d.reemplaza || activo === false || !DE_PANEL.has(clave) || d.reemplaza === clave) continue;
    aplicarRediseno(clave, d.reemplaza);
    if (tipo === "marco") cssMarcos.push(`.cc-marco[data-marco="${d.reemplaza}"]::before{animation:none;background:none;box-shadow:none;filter:none;border:0}`, cssMarcoPanel(d.reemplaza, d));
  }
  estilo("cc-marcos-panel", `${CSS_MARCO_PANEL}\n${cssMarcos.join("\n")}`);
  try { redibujarCodis(); } catch { /* aún no hay Codi en la página */ }
}
/** Teclado del panel: plano, 3D (teclas con relieve), neón, cristal o arcoíris; con imagen de fondo y chispas. */
function tecladoPanel(d) {
  const t = { bg: d.bg, fg: d.fg, borde: d.borde, enter: d.enter, fondo: d.imagen ? `url("${d.imagen}") center/cover no-repeat,${d.fondo}` : d.fondo };
  if (d.estilo === "3d") { t.bg = `linear-gradient(180deg,color-mix(in srgb,${d.bg} 72%,#fff),${d.bg} 55%,color-mix(in srgb,${d.bg} 80%,#000))`; t.sombra = `0 4px 0 color-mix(in srgb,${d.borde} 70%,#000),0 6px 10px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.35)`; }
  else if (d.estilo === "neon") { t.bg = `color-mix(in srgb,${d.bg} 85%,#000)`; t.sombra = `0 0 8px ${d.borde},0 0 2px ${d.borde},inset 0 0 8px ${hexA(d.borde, .45)}`; }
  else if (d.estilo === "cristal") { t.bg = `linear-gradient(160deg,${hexA(d.bg, .55)},${hexA(d.bg, .25)})`; t.sombra = "inset 0 1px 0 rgba(255,255,255,.45),0 4px 14px rgba(0,0,0,.25)"; }
  else if (d.estilo === "arcoiris") { t.bg = "linear-gradient(90deg,#f43f5e,#f59e0b,#84cc16,#22d3ee,#6366f1,#d946ef,#f43f5e)"; t.anim = "arcoiris"; }
  if (d.chispas) t.chispa = [d.borde, d.enter, d.fg];
  return t;
}
let cargaDisenos = null;
/** Trae los diseños del panel (y los guarda para la próxima visita). Devuelve true si cambiaron. */
export function cargarDisenos() {
  cargaDisenos ??= fetch("/api/cosmeticos/disenos/", { credentials: "same-origin" }).then((r) => (r.ok ? r.json() : null)).then((j) => {
    if (!j) return false;
    const texto_ = JSON.stringify(j.disenos || []);
    let antes = "";
    try { antes = localStorage.getItem("cc_disenos") || ""; localStorage.setItem("cc_disenos", texto_); } catch { /* sin almacenamiento */ }
    if (texto_ === antes && DE_PANEL.size) return false;
    registrarDisenos(j.disenos || []);
    return true;
  }).catch(() => false);
  return cargaDisenos;
}
// Al cargar: lo último conocido al instante (sin esperar la red) y luego se actualiza en segundo plano
if (typeof document !== "undefined" && typeof fetch === "function") {
  try { registrarDisenos(JSON.parse(localStorage.getItem("cc_disenos") || "[]")); } catch { /* nada */ }
  cargarDisenos().then((cambio) => {
    const eq = cosmeticosGuardados();
    if (cambio && Object.values(eq).some((v) => typeof v === "string" && /^(a|ev)_/.test(v))) aplicarCosmeticos(eq);
  });
}
