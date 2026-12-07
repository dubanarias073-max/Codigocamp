// Terminal «Mi equipo»: los comandos se ejecutan DE VERDAD en tu computador o celular, a través del Conector de
// CódigoCamp (frontend/descargas/codigocamp-conector.py) que abres tú en ese equipo. Ver backend/rutas/conector.py.
// La salida llega en vivo; lo que escribes mientras un programa corre va a su entrada (input(), Scanner, readline…)
// y Ctrl+C lo detiene. Sin el Conector abierto, nada de esto funciona: tú decides cuándo está conectado.
import { api } from "/js/app.js";
import { ErrorEquipo, base64ABytes, bytesABase64 } from "./equipo.js";

const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

/** Une una ruta relativa a la carpeta del equipo (siempre con «/», sin salirse de ella). */
export function unirRuta(cwd, destino) {
  const partes = (destino.startsWith("/") || destino.startsWith("~") ? [] : String(cwd || "").split("/")).filter(Boolean);
  for (const p of String(destino).replace(/\\/g, "/").replace(/^~\/?/, "").split("/")) {
    if (!p || p === ".") continue;
    if (p === "..") partes.pop(); else partes.push(p);
  }
  return partes.join("/");
}

export class ShellRemoto {
  /** @param {{id:number, equipo:string, sistema:string, carpeta:string}} equipo */
  constructor(equipo) {
    this.equipo = equipo;
    this.usuario = equipo.equipo;
    this.remoto = true;
    this.windows = /windows/i.test(equipo.sistema || "");
  }

  nuevaSesion(extra = {}) {
    return { cwd: "", anterior: "", historial: [], vars: { "?": 0 }, columnas: 100, senal: undefined,
      out: () => {}, err: () => {}, leerLinea: async () => null, limpiar: () => {}, cerrar: () => {}, ...extra };
  }

  incompleta() { return false; }
  completar() { return { desde: 0, opciones: [] }; }

  /** Texto del prompt: equipo ➜ carpeta $ */
  prompt(sesion) {
    const base = (this.equipo.carpeta || "").replace(/\\/g, "/").split("/").filter(Boolean).pop() || "carpeta";
    return `\x1b[35m🖥 ${this.equipo.equipo} \x1b[0m➜ \x1b[1;34m${base}${sesion.cwd ? "/" + sesion.cwd : ""}\x1b[0m ${this.windows ? ">" : "$"} `;
  }

  async ejecutar(linea, sesion) {
    const l = linea.trim();
    if (!l) return 0;
    if (/^(clear|cls)$/.test(l)) { sesion.limpiar(); return 0; }
    if (/^exit$/.test(l)) { sesion.cerrar(); return 0; }
    // cd: cada comando corre en su propio proceso, así que la carpeta actual la recuerda Trabajo (y se comprueba en el equipo)
    const cd = l.match(/^cd(?:\s+(?:\/d\s+)?([^&|;<>`$]+))?$/i);   // solo «cd carpeta» (lo compuesto corre tal cual en el equipo)
    if (cd) {
      const destino = (cd[1] || "").trim().replace(/^["']|["']$/g, "");
      const nueva = destino ? unirRuta(sesion.cwd, destino) : "";
      const prueba = this.windows ? `cd /d "${nueva || "."}"` : `cd "${nueva || "."}"`;
      const codigo = await this.#correr(prueba, { ...sesion, cwd: "", out: () => {} });
      if (codigo !== 0) { sesion.err(`cd: ${destino}: no existe esa carpeta\n`); return 1; }
      sesion.cwd = nueva;
      return 0;
    }
    return this.#correr(linea, sesion);
  }

  async #correr(linea, sesion) {
    let orden;
    try {
      ({ orden } = await api(`/api/conector/${this.equipo.id}/ejecutar`, { linea, cwd: sesion.cwd, columnas: sesion.columnas || 100 }));
    } catch (e) {
      sesion.err(`\x1b[31m${e.message}\x1b[0m\n`);
      return 1;
    }
    let detenido = false;
    const detener = () => { if (!detenido) { detenido = true; api(`/api/conector/orden/${orden}/detener`, {}).catch(() => {}); } };
    sesion.senal?.addEventListener("abort", detener, { once: true });
    // Lo que escribes mientras corre va a la entrada del programa
    let leyendo = true;
    (async () => {
      while (leyendo) {
        const v = await sesion.leerLinea("");
        if (!leyendo) break;
        if (v === null) { detener(); break; }
        api(`/api/conector/orden/${orden}/entrada`, { texto: v + "\n" }).catch(() => {});
      }
    })();
    let desde = 0, fallos = 0, codigo = 0;
    for (;;) {
      let r;
      try {
        r = await api(`/api/conector/orden/${orden}?desde=${desde}`);
        fallos = 0;
      } catch (e) {
        if (++fallos > 4) { sesion.err(`\n\x1b[31m${e.message}\x1b[0m\n`); codigo = 1; break; }
        await pausa(800 * fallos);
        continue;
      }
      if (r.texto) sesion.out(r.texto.replace(/\r\n/g, "\n"));
      desde = r.desde;
      if (r.fin) { codigo = r.codigo ?? 0; break; }
    }
    leyendo = false;
    sesion.cancelarLectura?.();
    return detenido && codigo !== 0 ? 130 : codigo;
  }
}

/** Equipos conectados de esta cuenta. */
/** Nombre del archivo del Conector: lleva la versión (codigocamp-conector-v3.py) para que nunca abras uno anterior que
 *  quedó en Descargas (el navegador guardaría el nuevo como «codigocamp-conector (1).py»). */
export let archivoConector = "codigocamp-conector-v5.py";
export async function listarEquipos() {
  try {
    const r = await api("/api/conector/");
    if (r.archivo) archivoConector = r.archivo;
    return r.equipos || [];
  } catch { return []; }
}

/** Espera una orden hasta que termine y devuelve { texto, codigo, datos }. */
export async function esperarOrden(orden, signal) {
  let desde = 0, texto = "";
  for (;;) {
    const r = await api(`/api/conector/orden/${orden}?desde=${desde}`, undefined, undefined, { signal });
    texto += r.texto || "";
    desde = r.desde;
    if (r.fin) return { texto, codigo: r.codigo, datos: r.datos };
  }
}

/** Copia los archivos del proyecto de Trabajo a la carpeta del equipo. */
export async function enviarProyecto(equipo, archivos) {
  const { orden } = await api(`/api/conector/${equipo.id}/enviar`, { archivos });
  return esperarOrden(orden);
}

/** Lee los archivos de la carpeta del equipo (texto o «ccb64:…» para binarios). */
export async function traerCarpeta(equipo) {
  const { orden } = await api(`/api/conector/${equipo.id}/traer`, {});
  return esperarOrden(orden);
}

// ----------------------------------------------------- carpeta del equipo abierta en Trabajo (como un editor) ----
export { DiscoConector, ErrorEquipo, leerEstadoGit, bytesABase64, base64ABytes } from "./equipo.js";

/** Una operación de archivos o Git en el equipo. Devuelve los datos que respondió el Conector. */
export async function fsEquipo(equipo, accion, datos = {}, opciones = {}) {
  let orden, resultado;
  try { ({ orden, resultado } = await api(`/api/conector/${equipo.id}/fs`, { accion, ...datos }, undefined, { signal: opciones.signal })); }
  catch (e) { throw new ErrorEquipo(e.message, { desconectado: /no está conectado|409/.test(e.message) || e.status === 409 }); }
  // El servidor ya suele traer la respuesta en la misma petición; si tardó más, se espera como antes
  const r = resultado ? { texto: resultado.texto || "", codigo: resultado.codigo, datos: resultado.datos } : await esperarOrden(orden, opciones.signal);
  if (r.codigo === 255) throw new ErrorEquipo(`«${equipo.equipo}» se desconectó. Abre el Conector otra vez.`, { desconectado: true });
  if (r.codigo !== 0) throw new ErrorEquipo(r.datos?.error || r.texto.trim() || "El equipo no pudo hacerlo.", r.datos || {});
  return r.datos || {};
}

/** WebSocket de texto/binario por el Conector; el navegador recibe una API compatible con WebSocket. */
export async function abrirWebSocketEquipo(equipo, url, protocolos = []) {
  const stream_id = crypto.randomUUID?.().replace(/-/g, "") || `${Date.now()}${Math.random().toString(36).slice(2)}`;
  const inicio = await fsEquipo(equipo, "websocket", { stream_action: "start", stream_id, url, protocolos });
  const socket = new EventTarget();
  socket.readyState = 1;
  socket.protocol = inicio.subprotocolo || "";
  socket.__ccVia = `Conexión WebSocket desde ${equipo.equipo || "tu equipo (Conector)"}`;
  socket.send = (texto) => {
    if (socket.readyState !== 1) throw new Error("La conexión WebSocket está cerrada.");
    fsEquipo(equipo, "websocket", { stream_action: "send", stream_id, texto: String(texto) }).catch((e) => {
      socket.dispatchEvent(new Event("error"));
      cerrar(e.message);
    });
  };
  let cursor = 0, cerrando = false;
  const cerrar = (razon = "") => {
    if (cerrando) return;
    cerrando = true;
    socket.readyState = 3;
    fsEquipo(equipo, "websocket", { stream_action: "close", stream_id }).catch(() => {});
    const evento = new CloseEvent("close", { code: razon ? 1006 : 1000, reason: razon, wasClean: !razon });
    socket.dispatchEvent(evento);
  };
  socket.close = (_codigo = 1000, razon = "") => cerrar(razon);
  setTimeout(() => { if (!cerrando) socket.dispatchEvent(new Event("open")); }, 0);
  void (async () => {
    try {
      while (!cerrando) {
        const lote = await fsEquipo(equipo, "websocket", { stream_action: "poll", stream_id, desde: cursor });
        cursor = lote.desde;
        for (const mensaje of lote.mensajes || []) {
          const bytes = base64ABytes(mensaje.datos_b64 || "");
          const data = mensaje.tipo === "texto" ? new TextDecoder().decode(bytes) : new Blob([bytes]);
          socket.dispatchEvent(new MessageEvent("message", { data }));
        }
        if (lote.error) socket.dispatchEvent(new Event("error"));
        if (lote.fin) { cerrar(lote.error || ""); break; }
      }
    } catch (e) {
      if (!cerrando) {
        socket.dispatchEvent(new Event("error"));
        cerrar(e.message);
      }
    }
  })();
  return socket;
}

export async function adaptadoresDAP(equipo) {
  const respuesta = await fsEquipo(equipo, "dap", { stream_action: "list" });
  return respuesta.adaptadores || [];
}

export function transporteDAP(equipo) {
  const stream_id = crypto.randomUUID?.().replace(/-/g, "") || `${Date.now()}${Math.random().toString(36).slice(2)}`;
  return {
    iniciar: (datos) => fsEquipo(equipo, "dap", { stream_action: "start", stream_id, ...datos }),
    enviar: (bytes) => fsEquipo(equipo, "dap", { stream_action: "send", stream_id, datos_b64: bytesABase64(bytes) }),
    leer: () => fsEquipo(equipo, "dap", { stream_action: "poll", stream_id }),
    cerrar: () => fsEquipo(equipo, "dap", { stream_action: "close", stream_id }),
  };
}

/** Git real del equipo (sin pasar por una shell). Devuelve { codigo, salida, error }. */
export function gitEquipo(equipo, args, cwd = "") {
  return fsEquipo(equipo, "git", { args, cwd });
}

