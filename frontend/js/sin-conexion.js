// Modo sin conexión: lecciones descargadas en este dispositivo, corrección sin internet y cola de lo hecho
// (se guarda en tu cuenta en cuanto vuelve la conexión). Lo usan reto.js, sin-conexion.html, Aprende y Configuración.
import { api } from "/js/auth.js";

const PAQ = "cc_offline_paquete";
const COLA = "cc_offline_cola";
const CACHE = "cc-sin-conexion-v1";
// Lo necesario para abrir una lección sin internet (páginas, estilos y módulos de reto.html)
export const ARCHIVOS = ["/pages/reto.html", "/pages/sin-conexion.html", "/offline.html", "/js/offline.js", "/css/app.css", "/css/reto.css", "/css/cofres.css", "/css/tema.css",
  "/js/reto.js", "/js/sin-conexion.js", "/js/sin-conexion-pagina.js", "/js/app.js", "/js/appnativa.js", "/js/auth.js", "/js/carga.js", "/js/codi.js", "/js/cofres.js",
  "/js/cosmeticos.js", "/js/enlaces.js", "/js/escenas-tienda.js", "/js/i18n.js", "/js/iconos-ilustrados.js", "/js/iconos.js", "/js/logos.js", "/js/mascota.js",
  "/js/medallas.js", "/js/privacidad.js", "/js/pwa.js", "/js/retos-motor.js", "/js/sonidos.js", "/js/teclado-cc.js", "/js/tema.js", "/js/temporada.js",
  "/js/terminos.js", "/js/trabajo/cuenta.js", "/img/favicon.png", "/img/logo-icon.png", "/manifest.webmanifest"];

const COMPLETO = "cc-completo-v1";
const ESTADO_COMPLETO = "cc_offline_completo";
const leer = (k, def) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? def; } catch { return def; } };
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

export const paquete = () => leer(PAQ, null);
export const cola = () => leer(COLA, []);
export const pendientes = () => cola().length;

/** Descarga las próximas lecciones y deja lista la página de retos para abrirla sin internet. */
export async function descargar(cantidad = 15) {
  const p = await api(`/api/sin-conexion/paquete?cantidad=${cantidad}`);
  if (!p.lecciones.length) throw new Error("No hay lecciones nuevas para descargar en tu curso (¿lo terminaste? 🎉).");
  const hechas = new Set(cola().map((c) => c.nivel_id));
  p.lecciones = p.lecciones.map((l) => ({ ...l, hecha: hechas.has(l.nivel.id) }));
  if (!guardar(PAQ, p)) throw new Error("No hay espacio en este navegador para guardar las lecciones.");
  try { localStorage.setItem("cc_offline_usuario", String(p.usuario)); } catch { /* nada */ }
  if (typeof caches !== "undefined") {
    const c = await caches.open(CACHE);
    await Promise.all(ARCHIVOS.map((u) => fetch(u, { cache: "reload" }).then((r) => (r.ok ? c.put(u, r) : null)).catch(() => null)));
  }
  return p;
}

export function borrar() {
  try { localStorage.removeItem(PAQ); } catch { /* nada */ }
  if (typeof caches !== "undefined") caches.delete(CACHE).catch(() => {});
}

export function leccion(nivelId) {
  return paquete()?.lecciones.find((l) => l.nivel.id === Number(nivelId)) || null;
}

/** La lección terminada sin internet entra a la cola (y se marca hecha en el paquete). */
export function anotarHecha(nivel, respuestas, fallos) {
  const c = cola().filter((x) => x.nivel_id !== nivel.id);
  c.push({ id: `${nivel.id}-${Date.now()}`, nivel_id: nivel.id, titulo: nivel.titulo, respuestas, fallos, hecho: new Date().toISOString() });
  guardar(COLA, c);
  const p = paquete();
  if (p) { p.lecciones = p.lecciones.map((l) => (l.nivel.id === nivel.id ? { ...l, hecha: true } : l)); guardar(PAQ, p); }
}

let sincronizando = null;
/** Envía la cola a tu cuenta (en el orden en que las hiciste). Devuelve el resultado o null si no había nada. */
export function sincronizar() {
  sincronizando ??= (async () => {
    const lista = cola();
    if (!lista.length) return null;
    // Otra pestaña ya está guardando: no se envía dos veces
    try { const t = Number(localStorage.getItem("cc_offline_enviando") || 0); if (Date.now() - t < 20000) return null; localStorage.setItem("cc_offline_enviando", String(Date.now())); } catch { /* nada */ }
    const r = await api("/api/sin-conexion/sincronizar", { lecciones: lista });
    const listos = new Set(r.resultados.map((x) => x.id));   // revisadas por el servidor (bien o no): salen de la cola
    guardar(COLA, cola().filter((x) => !listos.has(x.id)));
    r.resultados = r.resultados.filter((x) => x.estado !== "repetida");
    return r;
  })().finally(() => { sincronizando = null; try { localStorage.removeItem("cc_offline_enviando"); } catch { /* nada */ } });
  return sincronizando;
}

/** Al abrir cualquier página con internet: si hay lecciones hechas sin conexión, se guardan y se avisa. */
export async function sincronizarSiHay() {
  actualizarCompletoSiToca();
  if (!pendientes() || !navigator.onLine) return;
  try {
    const r = await sincronizar();
    if (!r || !r.resultados.length) return;
    const ok = r.resultados.filter((x) => x.estado === "ok").length;
    const mal = r.resultados.length - ok;
    const d = document.createElement("div");
    d.className = "aviso";
    d.textContent = ok ? `📥 Se guardaron ${ok} lección${ok === 1 ? "" : "es"} que hiciste sin conexión: +${r.xp} XP${r.diamantes ? ` y ${r.diamantes} 💎` : ""}.${mal ? ` (${mal} no se pudo guardar)` : ""}`
      : "📥 Las lecciones sin conexión no se pudieron guardar (estaban incompletas o bloqueadas).";
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 7000);
  } catch { /* sin red: se intenta la próxima vez */ }
}
if (typeof window !== "undefined") addEventListener("online", () => { sincronizarSiHay(); });

// ------------------------------------------------------------------------------------- corregir sin red ----
const normal = (v) => String(v ?? "").toLowerCase().replace(/\s+/g, "");
function fnv1a(texto) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(texto)) h = Math.imul(h ^ b, 0x01000193) >>> 0;
  return h.toString(16).padStart(8, "0");
}
function clave(q) {
  try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(q.clave || ""), (c) => c.charCodeAt(0)))); } catch { return { r: null, c: "", e: "" }; }
}

/** Igual que evaluar_respuesta del servidor: { correcto, correcta, explicacion }. */
export function evaluar(q, cuerpo) {
  const k = clave(q);
  const dada = cuerpo.respuesta;
  let ok = false;
  if (q.tipo === "opcion") ok = String(dada ?? "") === String(k.r);
  else if (q.tipo === "completar") ok = (k.r || []).map(normal).includes(normal(dada));
  else if (q.tipo === "error") ok = String(dada ?? "").trim() === String(k.r);
  else if (q.tipo === "ordenar") ok = Array.isArray(dada) && JSON.stringify(dada.map(String)) === JSON.stringify(k.r || []);
  else if (q.tipo === "armar") { const junto = (l) => l.map((x) => String(x).replace(/\s+/g, "")).join(""); ok = Array.isArray(dada) && dada.length <= 40 && junto(dada) === junto(k.r || []); }
  else if (q.tipo === "parejas") {
    const pares = Array.isArray(dada?.pares) ? dada.pares : [];
    const sellos = new Set(q.sellos || []);
    ok = pares.length === (q.izq || []).length && pares.every(([i, d]) => sellos.has(fnv1a(`${q.sal}|${i}|${d}`))) && Number(dada?.fallos || 0) <= (q.tolerancia ?? 0);
  } else ok = Boolean(cuerpo.correcto);
  return { correcto: ok, correcta: k.c || "", explicacion: k.e || "" };
}

// ------------------------------------------------------------- todo CódigoCamp sin conexión (Premium + app) ----
export const appInstalada = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true || !!window.CodigoCampApp
  || matchMedia("(display-mode: window-controls-overlay)").matches;
export const estadoCompleto = () => leer(ESTADO_COMPLETO, null);

/** Guarda en el dispositivo toda la interfaz (páginas, editor, Python, librerías) y tus datos para usar la app sin
 *  internet. Solo baja lo que cambió desde la última vez. alProgreso(hechos, total). */
export async function activarCompleto(alProgreso = () => {}, { lecciones = true } = {}) {
  if (typeof caches === "undefined") throw new Error("Este navegador no permite guardar la app sin conexión.");
  const d = await api("/api/sin-conexion/app");
  try { await navigator.storage?.persist?.(); } catch { /* el navegador decide */ }
  const c = await caches.open(COMPLETO);
  const antes = estadoCompleto()?.huellas || {};
  const faltan = d.archivos.filter(([ruta, h]) => !h || antes[ruta] !== h);
  let hechos = 0, fallos = 0;
  const huellas = { ...antes };
  const cola = [...faltan];
  const trabajador = async () => {
    while (cola.length) {
      const [ruta, h] = cola.shift();
      try {
        const r = await fetch(ruta, { cache: "reload", credentials: "same-origin" });
        if (r.ok) { await c.put(ruta, r); huellas[ruta] = h; } else fallos++;
      } catch { fallos++; }
      alProgreso(++hechos, faltan.length);
    }
  };
  await Promise.all(Array.from({ length: 6 }, trabajador));
  for (const ruta of Object.keys(huellas)) if (!d.archivos.some(([r]) => r === ruta)) { delete huellas[ruta]; c.delete(ruta); }
  // Tus datos (progreso, perfil, liga, proyecto de Trabajo…) para verlos sin internet
  await Promise.all(d.datos.map((u) => fetch(u, { credentials: "same-origin" }).catch(() => null)));
  if (lecciones) await descargar(20).catch(() => null);
  try { localStorage.removeItem("cc_offline_auto_no"); } catch { /* nada */ }
  guardar(ESTADO_COMPLETO, { version: d.version, fecha: Date.now(), bytes: d.bytes, archivos: d.archivos.length, fallos, huellas });
  return { archivos: d.archivos.length, bajados: faltan.length, bytes: d.bytes, fallos };
}

export async function desactivarCompleto({ porUsuario = true } = {}) {
  try { localStorage.removeItem(ESTADO_COMPLETO); if (porUsuario) localStorage.setItem("cc_offline_auto_no", "1"); } catch { /* nada */ }
  if (typeof caches !== "undefined") { await caches.delete(COMPLETO); await caches.delete("cc-api-v1"); }
}

/** Con internet, una vez cada 12 horas: baja lo que haya cambiado en CódigoCamp (sin preguntar). */
export async function actualizarCompletoSiToca() {
  const e = estadoCompleto();
  if (!e || !navigator.onLine || Date.now() - (e.fecha || 0) < 12 * 3600 * 1000) return;
  try { await activarCompleto(() => {}, { lecciones: false }); } catch (x) { if (x.estado === 402) await desactivarCompleto({ porUsuario: false }); }
}

/** Premium con la app instalada (o la app de Android): CódigoCamp se guarda SOLO en el dispositivo la primera vez,
 *  sin tener que buscar el botón. Así al quitar el wifi la app abre igual. (Si la persona lo apaga, se respeta.) */
export async function activarAutomatico(user) {
  try {
    // Premium en la app o en el navegador (PC o celular): se guarda solo. No con «ahorro de datos» activado.
    if (!user?.premium?.tiene || user.sin_conexion || !navigator.onLine || typeof caches === "undefined" || navigator.connection?.saveData) return;
    if (estadoCompleto()) return actualizarCompletoSiToca();
    if (localStorage.getItem("cc_offline_auto_no") === "1") return;
    const t = Number(localStorage.getItem("cc_offline_auto_t") || 0);
    if (Date.now() - t < 10 * 60 * 1000) return;     // otra pestaña ya lo está guardando
    localStorage.setItem("cc_offline_auto_t", String(Date.now()));
    const r = await activarCompleto(() => {}, { lecciones: true });
    const d = document.createElement("div");
    d.className = "aviso";
    d.textContent = `📴 Listo: CódigoCamp quedó guardado en este dispositivo (${r.archivos} archivos). Ya puedes usarlo sin internet.`;
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 7000);
  } catch { /* se intenta la próxima vez */ }
  finally { try { localStorage.removeItem("cc_offline_auto_t"); } catch { /* nada */ } }
}
