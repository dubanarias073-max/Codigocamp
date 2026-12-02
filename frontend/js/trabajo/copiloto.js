// Copiloto de Trabajo (como en un editor profesional): la IA ve tu proyecto y, si lo permites, propone cambios en tus
// archivos. Nada se aplica solo: ves las diferencias de cada archivo y aceptas o rechazas uno por uno (o todos).
import * as FS from "./fs.js";
import { esMarcador } from "./archivos.js";

export const MAX_CAMBIOS = 40;
const MAX_CONTENIDO = 1024 * 1024;
const PRESUPUESTO = 70_000; // caracteres de proyecto que se mandan completos (lo demás va como resumen: responde más rápido)
const RESUMEN_MAX = 12_000;   // resumen (funciones, clases, rutas) de los archivos que no caben completos

/** Las líneas importantes de un archivo (imports, funciones, clases, rutas, ids): para que la IA sepa qué hay sin leerlo todo. */
function esqueleto(t) {
  const lineas = t.split("\n");
  const clave = /^\s*(import |from |export |def |class |async def |function |const \w+ = (async )?\(|@app\.|@bp\.|router\.|app\.(get|post|put|delete|use)|public |private |func |fn |interface |type |CREATE TABLE|<(form|section|main|nav|header|script|link)\b|#\w|\.[\w-]+\s*\{)/i;
  const out = lineas.filter((l) => clave.test(l)).slice(0, 40).map((l) => l.trim().slice(0, 140));
  return `${out.join("\n")}${lineas.length > 40 ? `\n… (${lineas.length} líneas)` : ""}`;
}

/** Separa la respuesta de la IA del bloque ```cc-cambios```. Devuelve { texto, cambios, resumen, error }. */
export function extraerCambios(respuesta) {
  const m = /```cc-cambios\s*\n([\s\S]*?)\n```/.exec(respuesta || "");
  if (!m) return { texto: respuesta, cambios: null };
  const texto = (respuesta.slice(0, m.index) + respuesta.slice(m.index + m[0].length)).trim();
  let datos;
  try { datos = JSON.parse(m[1]); } catch (e) { return { texto, cambios: null, error: "La IA propuso cambios pero en un formato que no se pudo leer. Pídele que lo intente otra vez." }; }
  const lista = Array.isArray(datos) ? datos : datos?.cambios;
  if (!Array.isArray(lista)) return { texto, cambios: null, error: "La propuesta de cambios no tiene archivos." };
  return { texto, cambios: lista, resumen: typeof datos?.resumen === "string" ? datos.resumen.slice(0, 300) : "" };
}

/**
 * Aplica ediciones precisas {buscar, reemplazar} sobre el texto actual (la IA solo toca lo pedido; el resto queda igual).
 * «buscar» debe estar UNA vez. Si no aparece idéntico, se prueba ignorando los espacios al inicio/fin de cada línea
 * (la IA a veces cambia la indentación) y se conserva la indentación original del archivo.
 * Devuelve { texto } o { error }.
 */
export function aplicarEdiciones(original, ediciones) {
  if (!Array.isArray(ediciones) || !ediciones.length) return { error: "no trae ediciones" };
  let texto = original;
  const nl = original.includes("\r\n") ? "\r\n" : "\n";
  for (const [n, ed] of ediciones.entries()) {
    const buscar = typeof ed?.buscar === "string" ? ed.buscar.replace(/\r\n/g, "\n") : "";
    const reemplazar = typeof ed?.reemplazar === "string" ? ed.reemplazar.replace(/\r\n/g, "\n") : null;
    if (!buscar.trim() || reemplazar === null) return { error: `la edición ${n + 1} está incompleta` };
    const base = texto.replace(/\r\n/g, "\n");
    const veces = base.split(buscar).length - 1;
    if (veces === 1) { texto = base.replace(buscar, () => reemplazar).replace(/\n/g, nl); continue; }
    if (veces > 1) return { error: `la edición ${n + 1} coincide en ${veces} lugares (no se sabe cuál cambiar)` };
    // Sin coincidencia exacta: comparar línea por línea sin los espacios de los bordes
    const lineas = base.split("\n"), buscadas = buscar.split("\n");
    while (buscadas.length && !buscadas[buscadas.length - 1].trim()) buscadas.pop();
    while (buscadas.length && !buscadas[0].trim()) buscadas.shift();
    const limpia = buscadas.map((l) => l.trim());
    const halladas = [];
    for (let i = 0; i + limpia.length <= lineas.length; i++) {
      if (limpia.every((l, k) => lineas[i + k].trim() === l)) halladas.push(i);
    }
    if (halladas.length !== 1) return { error: halladas.length ? `la edición ${n + 1} coincide en ${halladas.length} lugares` : `no se encontró en el archivo el texto de la edición ${n + 1} (¿la IA lo copió mal?)` };
    const i = halladas[0];
    // Re-indentar: la diferencia de sangría entre lo que la IA escribió y lo que hay en el archivo se aplica al reemplazo
    const sangria = (l) => l.match(/^[ \t]*/)[0];
    const real = sangria(lineas[i]), ia = sangria(buscadas[0]);
    const nuevas = reemplazar.split("\n").map((l) => (l.trim() && l.startsWith(ia) ? real + l.slice(ia.length) : l));
    lineas.splice(i, limpia.length, ...nuevas);
    texto = lineas.join(nl);
  }
  return { texto };
}

/** Cuántas líneas cambian entre dos textos (aproximado: líneas que ya no están o que son nuevas), para avisar si la IA reescribió de más. */
export function lineasCambiadas(a, b) {
  const x = a.split(/\r?\n/), y = b.split(/\r?\n/);
  const cuenta = (lista) => { const m = new Map(); for (const l of lista) m.set(l, (m.get(l) || 0) + 1); return m; };
  const mx = cuenta(x), my = cuenta(y);
  let quitadas = 0, nuevas = 0;
  for (const [l, n] of mx) quitadas += Math.max(0, n - (my.get(l) || 0));
  for (const [l, n] of my) nuevas += Math.max(0, n - (mx.get(l) || 0));
  return { cambiadas: Math.max(quitadas, nuevas), total: Math.max(x.length, y.length) };
}

/** Valida los cambios contra el proyecto. Devuelve { validos: [{accion, ruta, contenido, antes, nuevo}], errores: [texto] } */
export function validarCambios(cambios, py) {
  const validos = [], errores = [];
  const vistos = new Set();
  for (const c of (cambios || []).slice(0, MAX_CAMBIOS)) {
    const cruda = typeof c?.ruta === "string" ? c.ruta.replace(/^\/?workspace\//, "").replace(/^\.\//, "") : "";
    const ruta = cruda && !cruda.split("/").includes("..") ? FS.resolver("", cruda) : null;
    if (!ruta || ruta.split("/").includes(".git")) { errores.push(`Ruta no válida: ${String(c?.ruta).slice(0, 80)}`); continue; }
    if (vistos.has(ruta)) { errores.push(`${ruta} aparece dos veces`); continue; }
    vistos.add(ruta);
    const antes = py.files[ruta];
    if (c.accion === "borrar") {
      if (antes === undefined) { errores.push(`${ruta} no existe (no hace falta borrarlo)`); continue; }
      validos.push({ accion: "borrar", ruta, antes, nuevo: false });
    } else if (c.accion === "editar" || ((c.accion === "modificar" || c.accion === "escribir") && Array.isArray(c.ediciones))) {
      if (antes === undefined) { errores.push(`${ruta} no existe (para crearlo hay que usar «crear»)`); continue; }
      if (esMarcador(antes)) { errores.push(`${ruta} es un archivo binario (imagen, video…); la IA no puede editarlo`); continue; }
      const r = aplicarEdiciones(antes, c.ediciones);
      if (r.error) { errores.push(`${ruta}: ${r.error}. Pídele a la IA que lo intente otra vez.`); continue; }
      if (r.texto === antes) continue;
      validos.push({ accion: "escribir", ruta, contenido: r.texto, antes, nuevo: false, ediciones: c.ediciones.length });
    } else if (c.accion === "escribir" || c.accion === "crear" || c.accion === "modificar") {
      if (typeof c.contenido !== "string") { errores.push(`${ruta}: falta el contenido`); continue; }
      if (c.contenido.length > MAX_CONTENIDO) { errores.push(`${ruta}: el contenido es demasiado grande`); continue; }
      if (esMarcador(antes)) { errores.push(`${ruta} es un archivo binario (imagen, video…); la IA no puede reescribirlo`); continue; }
      if (FS.esCarpeta(py, ruta)) { errores.push(`${ruta} es una carpeta`); continue; }
      if (antes === c.contenido) continue;
      // Reescribir un archivo existente entero: se marca para avisar si cambia mucho más de lo esperable
      const dif = antes !== undefined ? lineasCambiadas(antes, c.contenido) : null;
      const reescritura = !!dif && dif.total >= 10 && dif.cambiadas / dif.total > 0.4;
      validos.push({ accion: "escribir", ruta, contenido: c.contenido, antes: antes ?? null, nuevo: antes === undefined, reescritura });
    } else errores.push(`${ruta}: acción desconocida «${String(c?.accion).slice(0, 20)}»`);
  }
  if ((cambios || []).length > MAX_CAMBIOS) errores.push(`Solo se revisan los primeros ${MAX_CAMBIOS} archivos.`);
  return { validos, errores };
}

/** Aplica un cambio validado. Devuelve { ok, error, deshacer() } */
export function aplicarCambio(py, c) {
  if (c.accion === "borrar") {
    const antes = py.files[c.ruta];
    const r = FS.borrar ? FS.borrar(py, c.ruta) : (delete py.files[c.ruta], { ok: true });
    return { ...r, deshacer: () => { if (antes !== undefined) FS.crearArchivo(py, c.ruta, antes, { padres: FS.carpetaDe(c.ruta) !== "" }); } };
  }
  const antes = py.files[c.ruta];
  const r = antes !== undefined ? FS.escribirArchivo(py, c.ruta, c.contenido) : FS.crearArchivo(py, c.ruta, c.contenido, { padres: FS.carpetaDe(c.ruta) !== "" });
  return { ...r, deshacer: () => { if (antes === undefined) delete py.files[c.ruta]; else FS.escribirArchivo(py, c.ruta, antes); } };
}

/**
 * Contexto del proyecto para la IA: el archivo abierto, la selección, la lista de archivos y (en modo copiloto) el
 * contenido de los archivos de texto más relevantes, hasta un presupuesto.
 */
export function contextoProyecto(py, { abierto = null, abiertos = [], seleccion = "", problemas = [], terminal = "", copiloto = false, pregunta = "" } = {}) {
  const textos = Object.entries(py.files).filter(([r, t]) => !esMarcador(t) && !/(^|\/)(node_modules|\.git|dist|build|__pycache__)\//.test(r) && !/package-lock\.json$|\.min\.(js|css)$|\.map$/.test(r));
  const ctx = {
    pagina: "Trabajo (el editor de código de CódigoCamp)",
    archivos: Object.keys(py.files).filter((r) => !/(^|\/)(node_modules|\.git)\//.test(r)).sort().slice(0, 500),
    copiloto,
  };
  if (abierto && py.files[abierto] !== undefined) ctx.archivo = { ruta: abierto, contenido: esMarcador(py.files[abierto]) ? "(archivo binario: imagen, video, PDF…)" : py.files[abierto].slice(0, 80_000) };
  if (seleccion) ctx.seleccion = seleccion.slice(0, 20_000);
  if (problemas.length) ctx.problemas = problemas.slice(0, 40);
  if (terminal) ctx.terminal = terminal.slice(-6000);
  if (copiloto) {
    let usado = ctx.archivo?.contenido.length ?? 0;
    const carpeta = abierto ? FS.carpetaDe(abierto) : "";
    // Los archivos que nombra la pregunta van primero (por nombre o por palabras: «el login», «app.py», «estilos»)
    const palabras = String(pregunta || "").toLowerCase().match(/[a-z0-9_.-]{3,}/g) || [];
    const nombrado = (r) => { const n = r.toLowerCase(); const base = n.split("/").pop(); return palabras.some((p) => base === p || base.startsWith(p.replace(/\.\w+$/, "")) || n.includes(`/${p}`)); };
    const prioridad = (r) => (nombrado(r) ? -1 : abiertos.includes(r) ? 0 : carpeta && FS.carpetaDe(r) === carpeta ? 1 : /(^|\/)(package\.json|vite\.config\.[jt]s|index\.html|requirements\.txt|README\.md|app\.py|main\.\w+|server\.\w+)$/i.test(r) ? 2 : 3);
    ctx.extra = [];
    const fuera = [];
    for (const [r, t] of textos.filter(([r]) => r !== abierto).sort((a, b) => prioridad(a[0]) - prioridad(b[0]) || a[1].length - b[1].length)) {
      if (usado + t.length > PRESUPUESTO || ctx.extra.length >= 20) { fuera.push([r, t]); continue; }
      ctx.extra.push({ ruta: r, contenido: t });
      usado += t.length;
    }
    // Lo que no cabe completo va como resumen (qué funciones, clases y rutas tiene): la IA sabe dónde está cada cosa
    let resumen = 0;
    for (const [r, t] of fuera) {
      if (resumen > RESUMEN_MAX || ctx.extra.length >= 45) break;
      const e = esqueleto(t);
      if (!e.trim()) continue;
      ctx.extra.push({ ruta: `${r} (resumen: solo sus líneas principales)`, contenido: e });
      resumen += e.length;
    }
  }
  return ctx;
}
