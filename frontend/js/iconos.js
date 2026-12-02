import { codiSVG } from "/js/codi.js";
import { ILUSTRADOS } from "/js/iconos-ilustrados.js";
let nIlus = 0;
// Iconos propios del menú principal (estilo duotono de CódigoCamp): un relleno suave (.duo) + trazo redondeado y un
// detalle de acento (.acento) que toma el color de cada sección. Todos en 24×24, trazo 1.8, para que se vean como familia.
const MENU = {
  premium: '<path class="duo" d="M4 8l4 3.5L12 5l4 6.5L20 8l-1.6 10H5.6z"/><path d="M4 8l4 3.5L12 5l4 6.5L20 8l-1.6 10H5.6z"/><path d="M6 21h12"/><circle class="acento" cx="12" cy="14" r="1.6"/>',
  album: '<path class="duo" d="M6 4h11v15H6z"/><rect x="6" y="4" width="11" height="15" rx="2"/><path d="M9 7.5h5M9 15.5h5"/><path class="acento" d="m11.5 9.5 1 2 2 .3-1.5 1.4.4 2-1.9-1-1.9 1 .4-2-1.5-1.4 2-.3z"/><path d="M17 7l2.6.8a1 1 0 0 1 .7 1.2l-3 10"/>',
  minijuegos: '<path class="duo" d="M6 8h12a4 4 0 0 1 4 4l-.5 4a3 3 0 0 1-5.3 1.5L14.5 15h-5l-1.7 2.5A3 3 0 0 1 2.5 16L2 12a4 4 0 0 1 4-4z"/><path d="M6 8h12a4 4 0 0 1 4 4l-.5 4a3 3 0 0 1-5.3 1.5L14.5 15h-5l-1.7 2.5A3 3 0 0 1 2.5 16L2 12a4 4 0 0 1 4-4z"/><path d="M7 10.5v3M5.5 12h3"/><circle class="acento" cx="16" cy="11" r="1"/><circle class="acento" cx="18" cy="13" r="1"/>',
  practica: '<path class="duo" d="M4 5h16v14H4z"/><rect x="4" y="5" width="16" height="14" rx="2"/><path d="m9 10-2 2 2 2M15 10l2 2-2 2"/><path class="acento" d="m13 9-2 6"/>',
  liga: '<path class="duo" d="M6 4h12v5a6 6 0 0 1-12 0z"/><path d="M6 4h12v5a6 6 0 0 1-12 0z"/><path d="M6 6H3.5v1.5A3.5 3.5 0 0 0 7 11M18 6h2.5v1.5A3.5 3.5 0 0 1 17 11"/><path d="M12 15v3M8.5 21h7M9.5 18h5"/><path class="acento" d="m12 6.3.8 1.6 1.7.3-1.2 1.2.3 1.7-1.6-.8-1.6.8.3-1.7-1.2-1.2 1.7-.3z"/>',
  inicio: '<path class="duo" d="M4.5 10.2 12 4.4l7.5 5.8V20H4.5z"/><path d="M3 11.2 12 4.2l9 7"/><path d="M5 9.8V20h14V9.8"/><path d="M10 20v-4.6a2 2 0 0 1 4 0V20"/><path class="acento" d="M16.2 6.4V4.2h1.9v3.7"/>',
  recompensas: '<path class="duo" d="M4.5 10.5h15V20h-15z"/><rect x="3.2" y="7.2" width="17.6" height="3.6" rx="1"/><path d="M4.6 10.8V20h14.8v-9.2M12 7.2V20"/><path d="M12 7.2c-1.6-3.2-5.6-3.6-5.6-1.3 0 1.2 1.5 1.3 5.6 1.3zM12 7.2c1.6-3.2 5.6-3.6 5.6-1.3 0 1.2-1.5 1.3-5.6 1.3z"/><path class="acento" d="m20.2 1.6.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z"/>',
  chats: '<path class="duo" d="M9.5 8.5h10a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5H18v2.6l-3.2-2.6H9.5A1.5 1.5 0 0 1 8 17v-7a1.5 1.5 0 0 1 1.5-1.5z"/><path d="M15.5 6V4.5A1.5 1.5 0 0 0 14 3H4.5A1.5 1.5 0 0 0 3 4.5v7A1.5 1.5 0 0 0 4.5 13H6v2.6"/><path d="M9.5 8.5h10a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5H18v2.6l-3.2-2.6H9.5A1.5 1.5 0 0 1 8 17v-7a1.5 1.5 0 0 1 1.5-1.5z"/><g class="acento"><circle cx="11.8" cy="13.5" r=".9"/><circle cx="14.5" cy="13.5" r=".9"/><circle cx="17.2" cy="13.5" r=".9"/></g>',
  aprende: '<path class="duo" d="M12 6.4c-2.6-1.7-5.6-2-8.6-1.2v13.4c3-.8 6-.5 8.6 1.2 2.6-1.7 5.6-2 8.6-1.2V5.2c-3-.8-6-.5-8.6 1.2z"/><path d="M12 6.4c-2.6-1.7-5.6-2-8.6-1.2v13.4c3-.8 6-.5 8.6 1.2 2.6-1.7 5.6-2 8.6-1.2V5.2c-3-.8-6-.5-8.6 1.2zM12 6.4v13.4"/><path d="M6 9.2c1.3-.2 2.6 0 3.6.5M6 12.2c1.3-.2 2.6 0 3.6.5"/><path class="acento" d="M15 4.9v6l1.4-1.1 1.4 1.1V4.6"/>',
  trabajo: '<rect class="duo" x="3" y="4" width="18" height="12.5" rx="2"/><rect x="3" y="4" width="18" height="12.5" rx="2"/><path d="M8.5 20.5h7M12 16.5v4"/><path class="acento" d="m9.2 8.4-2.4 2 2.4 2m5.6-4 2.4 2-2.4 2M13 7.6l-2 5.6"/>',
  ia: '<path class="duo" d="M5 5.5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-5.5L9 21v-3.5H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z"/><path d="M5 5.5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-5.5L9 21v-3.5H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z"/><path d="M9 10.2v1.6M15 10.2v1.6M9.8 14.2c1.3.8 3.1.8 4.4 0"/><path class="acento" d="m19.6 1.4.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6z"/>',
  tienda: '<path class="duo" d="M4.5 10.5h15V20h-15z"/><path d="M3.2 6.8 4.6 3.5h14.8l1.4 3.3"/><path d="M3.2 6.8h17.6v1.4a2.9 2.9 0 0 1-4.4 2.5 2.9 2.9 0 0 1-4.4 0 2.9 2.9 0 0 1-4.4 0 2.9 2.9 0 0 1-4.4-2.5z"/><path d="M4.6 10.6V20h14.8v-9.4M3 20h18"/><path class="acento" d="M9.5 20v-4.2a1.2 1.2 0 0 1 1.2-1.2h2.6a1.2 1.2 0 0 1 1.2 1.2V20"/>',
  perfil: '<circle class="duo" cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3.2"/><path d="M6.3 18.6c1.2-2.4 3.3-3.6 5.7-3.6s4.5 1.2 5.7 3.6"/><path class="acento" d="m18.6 2.6.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5z"/>',
  configuracion: '<path class="duo" d="M18.75 10.13 L21.10 10.61 L21.10 13.39 L18.75 13.87 L18.09 15.45 L19.41 17.45 L17.45 19.41 L15.45 18.09 L13.87 18.75 L13.39 21.10 L10.61 21.10 L10.13 18.75 L8.55 18.09 L6.55 19.41 L4.59 17.45 L5.91 15.45 L5.25 13.87 L2.90 13.39 L2.90 10.61 L5.25 10.13 L5.91 8.55 L4.59 6.55 L6.55 4.59 L8.55 5.91 L10.13 5.25 L10.61 2.90 L13.39 2.90 L13.87 5.25 L15.45 5.91 L17.45 4.59 L19.41 6.55 L18.09 8.55Z"/><path d="M18.75 10.13 L21.10 10.61 L21.10 13.39 L18.75 13.87 L18.09 15.45 L19.41 17.45 L17.45 19.41 L15.45 18.09 L13.87 18.75 L13.39 21.10 L10.61 21.10 L10.13 18.75 L8.55 18.09 L6.55 19.41 L4.59 17.45 L5.91 15.45 L5.25 13.87 L2.90 13.39 L2.90 10.61 L5.25 10.13 L5.91 8.55 L4.59 6.55 L6.55 4.59 L8.55 5.91 L10.13 5.25 L10.61 2.90 L13.39 2.90 L13.87 5.25 L15.45 5.91 L17.45 4.59 L19.41 6.55 L18.09 8.55Z"/><circle class="acento" cx="12" cy="12" r="3.1"/>',
};

const DIBUJOS = {
  inicio: '<path d="m3 11 9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/><path d="m2 12 10-8 10 8"/>',
  recompensas: '<path d="M5 8h14l-1 13H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2m-3 4v5m-2-2 2 2 2-2"/>',
  chats: '<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9h8m-8 4h5"/>',
  aprende: '<path d="M3 5.5C6 4 9 4.5 12 6v14c-3-1.5-6-2-9-.5v-14Zm18 0C18 4 15 4.5 12 6v14c3-1.5 6-2 9-.5v-14Z"/><path d="M6 9h3m-3 3h3m6-3h3m-3 3h3"/>',
  ia: '<path d="M12 3v3m0 12v3M3 12h3m12 0h3"/><rect x="6" y="7" width="12" height="10" rx="3"/><circle cx="10" cy="12" r="1"/><circle cx="14" cy="12" r="1"/><path d="M9 15h6"/>',
  tienda: '<path d="M4 9h16l-1 12H5L4 9Z"/><path d="M8 9V6a4 4 0 0 1 8 0v3m-8 5h8"/>',
  perfil: '<circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2H5Z"/>',
  configuracion: '<path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1m0-12.8-2.1 2.1m-8.6 8.6-2.1 2.1"/><circle cx="12" cy="12" r="4"/>',
  trabajo: '<path d="M3 7h7l2 2h9v10H3V7Z"/><path d="M3 10h18m-12 3h6m-6 3h4"/>',
  archivo: '<path d="M6 3h8l4 4v14H6V3Z"/><path d="M14 3v5h5m-9 4h4m-4 4h4"/>',
  instalar: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M12 7v7m-3-3 3 3 3-3M10 18.5h4"/>',
  carpeta: '<path d="M3 6h7l2 2h9v11H3V6Z"/><path d="M3 10h18"/>',
  calendario: '<rect x="4" y="6" width="16" height="15" rx="2"/><path d="M8 3v6m8-6v6M4 11h16m-11 4h2m3 0h2m-7 3h2"/>',
  diamante: '<path d="m12 2 8 8-8 12L4 10l8-8Z"/><path d="M4 10h16M8 3l4 7 4-7"/>',
  impulso_xp: '<path d="m13 2-9 12h7l-1 8 10-13h-7l1-7Z"/>',
  moneda_xp: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5c-.7-.8-1.8-1.2-3.1-1.2-1.6 0-2.7.8-2.7 2 0 3 5.2 1.4 5.2 4.2 0 1.2-1.1 2.2-2.9 2.2-1.4 0-2.7-.5-3.5-1.5M12 5.5v13"/>',
  racha: '<path d="M13 2c1 4-2 5-1 8 1.4-1 2-2.2 2-4 4 3 6 6.1 5 10a7 7 0 0 1-14 0c0-3.2 1.8-5.8 5-8-.3 2.7.2 4.2 1.4 5.2C13 10.5 14 7 13 2Z"/><path d="M12 14c2 1.5 2.3 3.8 0 5-2.3-1.2-2-3.5 0-5Z"/>',
  vidas: '<path d="M20.5 8.8c0 5-8.5 10.2-8.5 10.2S3.5 13.8 3.5 8.8A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8.5 1.8Z"/><path d="M7.5 12h3l1.5-2.5 2 5 1.3-2.5h2.2"/>',
  mega_vidas: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M10 7h4m-2-2v4m-2 4h4m-2-2v4"/>',
  cofre_misterioso: '<path d="M3 9h18v11H3zM2 6h20v4H2z"/><path d="M10 10v3h4v-3m-2-7v3"/>',
  cofre_legendario: '<path d="M3 9h18v11H3zM2 6h20v4H2z"/><path d="M10 10v3h4v-3m-2-8 1.2 2.4L16 5l-2.8 1.2L12 9l-1.2-2.8L8 5l2.8-.6L12 2Z"/>',
  gafas_pro: '<path d="M3 12h3l2 5h4l2-5h3l2 5h2l2-8h-5l-2 2H8l-2-2H2l1 3Z"/>',
  marco_dorado: '<rect x="4" y="3" width="16" height="18" rx="1"/><rect x="7" y="6" width="10" height="12" rx="1"/>',
  estela_cohete: '<path d="M12 15 9 18H6v-3l3-3m3 3c3-1 6-4 7-11-7 1-10 4-11 7l4 4Z"/><path d="m6 18-3 3m6-4-1 4"/>',
  aura_neon: '<circle cx="12" cy="12" r="8"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2"/>',
  corona_campeon: '<path d="m3 7 5 4 4-7 4 7 5-4-2 13H5L3 7Z"/><path d="M7 17h10"/>',
  mascota_dragon: '<path d="M4 18c1-5 3-9 8-11l2-4 2 4 4 2-3 2 2 3-4 1-3-2-4 1-4 4Z"/><circle cx="15" cy="9" r="1"/>',
  titulo_leyenda: '<path d="m12 2 2.6 6.1L21 9l-4.8 4.2 1.3 6.5-5.5-3.3-5.5 3.3 1.3-6.5L3 9l6.4-.9L12 2Z"/>',
  xp15: '<circle cx="12" cy="12" r="9"/><path d="M14 7H9v5h4a2.5 2.5 0 1 1 0 5H8m4-13v16"/>',
  xp30: '<path d="m12 2 2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2L12 2Z"/><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/>',
  xp60: '<circle cx="12" cy="12" r="9"/><path d="M16 7H9v4h5a3 3 0 1 1 0 6H8m4-14v2m0 14v2"/>',
  niveles2: '<path d="m12 2 9 5v10l-9 5-9-5V7l9-5Z"/><path d="M8 12h8m-4-4v8"/>',
  niveles4: '<path d="m12 2 9 5v10l-9 5-9-5V7l9-5Z"/><path d="m8 12 2.5 2.5L16 9"/>',
  fondo: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m3 16 5-5 4 4 3-3 6 6"/><circle cx="16" cy="9" r="1.6"/>',
  cursor: '<path d="M5 3l13 7-6 1.5L9 18z"/><path d="m12 11.5 5 6"/>',
  tema: '<path d="M12 3a9 9 0 1 0 0 18c1.3 0 2-1 2-2s-1-1.6-1-2.6S14 15 15 15h2a4 4 0 0 0 4-4c0-4.4-4-8-9-8Z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7.2" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>',
  marco: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5"/><path d="M12 1.5v3m0 15v3M1.5 12h3m15 0h3"/>',
  efecto: '<path d="M12 3v4m0 10v4M3 12h4m10 0h4M5.6 5.6l2.8 2.8m7.2 7.2 2.8 2.8m0-12.8-2.8 2.8m-7.2 7.2-2.8 2.8"/>',
  potenciador: '<path d="m13 2-9 12h7l-1 8 10-13h-7l1-7Z"/>',
  dedo: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M10 18h4"/><path d="M9 10c1.5-2 4.5-2 6 0M8 7c2.5-3 5.5-3 8 0"/>',
  avatar: '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1"/><circle cx="15" cy="10" r="1"/><path d="M8.5 14.5c2 2 5 2 7 0M6 5 4 2m14 3 2-3"/>',
  coleccion: '<path d="M4 8h16v12H4z"/><path d="M8 8V5a4 4 0 0 1 8 0v3M4 12h16"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  cofre: '<path d="M3 10h18v10H3zM3 10a9 6 0 0 1 18 0"/><path d="M10 10v4h4v-4"/>',
  teclado: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M6 13.5h.01M18 13.5h.01M9 14.5h6"/>',
  salvarrachas: '<path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Z"/><path d="M12 7v9M8.2 9.3l7.6 4.4M15.8 9.3l-7.6 4.4"/>',
  candado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  camara: '<path d="M4 8h3l2-3h6l2 3h3v12H4z"/><circle cx="12" cy="13.5" r="3.5"/>',
  lapiz: '<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="m14 7 3 3"/>',
  engranaje: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M4.9 4.9l2.1 2.1m10 10 2.1 2.1m0-14.2-2.1 2.1M7 17l-2.1 2.1"/>',
  lupa: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5M8.5 11h5M11 8.5v5"/>',
  perfecto: '<path d="m5 12 4 4L19 6"/>',
  perfectos3: '<path d="m5 12 4 4L19 6"/><path d="M3 3v4m-2-2h4M19 17v4m-2-2h4"/>',
};

export function iconoSVG(clave, clase = "") {
  // El ícono de la IA es Codi, la mascota
  if (clave === "codi") return `<span class="${clase} icono-codi" aria-hidden="true">${codiSVG("feliz", { tam: 22, animado: false })}</span>`;
  // Menú principal: el set propio duotono (la IA también; Codi sigue siendo la mascota en el resto de la app)
  if (MENU[clave] && /nav-icon|tab-svg|menu-ic/.test(clase)) return `<svg class="${clase} icono-menu icono-menu-${clave}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${MENU[clave]}</svg>`;
  if (clave === "ia") return `<span class="${clase} icono-codi" aria-hidden="true">${codiSVG("feliz", { tam: 26, animado: false })}</span>`;
  // Premios, monedas, racha, cofres y artículos: dibujos a todo color (js/iconos-ilustrados.js)
  if (ILUSTRADOS[clave]) return `<svg class="${clase} icono-ilustrado" viewBox="0 0 64 64" aria-hidden="true">${ILUSTRADOS[clave](`il${++nIlus}`)}</svg>`;
  const dibujo = DIBUJOS[clave] || '<path d="M4 4h16v16H4z"/><path d="M8 9h8m-8 4h8m-8 4h5"/>';
  return `<svg class="${clase}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${dibujo}</svg>`;
}
