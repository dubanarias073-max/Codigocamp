const MAX_FRAME = 2 * 1024 * 1024;
const MAX_BUFFER = 4 * 1024 * 1024;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function codificarPaqueteDAP(mensaje) {
  const cuerpo = encoder.encode(JSON.stringify(mensaje));
  if (!cuerpo.length || cuerpo.length > MAX_FRAME) throw new Error("El mensaje DAP supera 2 MB.");
  const cabecera = encoder.encode(`Content-Length: ${cuerpo.length}\r\n\r\n`);
  const paquete = new Uint8Array(cabecera.length + cuerpo.length);
  paquete.set(cabecera);
  paquete.set(cuerpo, cabecera.length);
  return paquete;
}

export class ParserDAP {
  constructor(alMensaje) {
    this.alMensaje = alMensaje;
    this.buffer = new Uint8Array();
  }

  recibir(bytes) {
    if (!(bytes instanceof Uint8Array)) throw new TypeError("El paquete DAP debe ser Uint8Array.");
    if (this.buffer.length + bytes.length > MAX_BUFFER) throw new Error("El búfer DAP superó 4 MB.");
    const combinado = new Uint8Array(this.buffer.length + bytes.length);
    combinado.set(this.buffer);
    combinado.set(bytes, this.buffer.length);
    this.buffer = combinado;
    while (true) {
      const finCabecera = buscarSeparador(this.buffer);
      if (finCabecera < 0) {
        if (this.buffer.length > 1024) throw new Error("La cabecera DAP es demasiado grande.");
        return;
      }
      const cabecera = decoder.decode(this.buffer.subarray(0, finCabecera));
      const longitud = cabecera.split("\r\n").map((linea) => /^content-length:\s*(\d+)$/i.exec(linea.trim()))
        .find(Boolean)?.[1];
      if (!longitud) throw new Error("El adaptador envió una cabecera DAP sin Content-Length.");
      const n = Number(longitud);
      if (!Number.isSafeInteger(n) || n < 1 || n > MAX_FRAME) throw new Error("El tamaño del mensaje DAP no es válido.");
      const inicio = finCabecera + 4;
      if (this.buffer.length < inicio + n) return;
      let mensaje;
      try { mensaje = JSON.parse(decoder.decode(this.buffer.subarray(inicio, inicio + n))); }
      catch { throw new Error("El adaptador envió un mensaje DAP que no es JSON válido."); }
      this.buffer = this.buffer.slice(inicio + n);
      this.alMensaje(mensaje);
    }
  }
}

function buscarSeparador(bytes) {
  for (let i = 0; i <= bytes.length - 4; i++) {
    if (bytes[i] === 13 && bytes[i + 1] === 10 && bytes[i + 2] === 13 && bytes[i + 3] === 10) return i;
  }
  return -1;
}

function aBase64(bytes) {
  let binario = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binario);
}

function desdeBase64(texto) {
  const binario = atob(texto);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

export class ClienteDAP extends EventTarget {
  constructor(transporte) {
    super();
    this.transporte = transporte;
    this.parser = new ParserDAP((mensaje) => this.recibirMensaje(mensaje));
    this.solicitud = 0;
    this.pendientes = new Map();
    this.activo = false;
    this.cerrado = false;
    this.fin = false;
    this.inicializado = false;
    this.info = null;
    this.bucle = null;
  }

  async iniciar({ lenguaje, ruta, cwd = "", args = [], puntos = [], stopOnEntry = false, justMyCode = true }) {
    this.info = await this.transporte.iniciar({ lenguaje, ruta, cwd, args });
    this.activo = true;
    this.bucle = this.leerContinuamente();
    try {
      await this.solicitar("initialize", {
        clientID: "codigocamp",
        clientName: "CódigoCamp Trabajo",
        adapterID: lenguaje,
        locale: globalThis.navigator?.language || "es",
        linesStartAt1: true,
        columnsStartAt1: true,
        pathFormat: "path",
        supportsVariableType: true,
        supportsRunInTerminalRequest: false,
      });
      this.inicializado = true;
      const inicializado = this.esperarEvento("initialized", 30000);
      const lanzamiento = this.solicitar("launch", {
        program: this.info.archivo,
        cwd: this.info.cwd,
        args,
        console: "internalConsole",
        justMyCode,
        redirectOutput: true,
        stopOnEntry,
      }, 120000);
      await inicializado;
      await this.establecerPuntos(puntos);
      await this.solicitar("configurationDone", {});
      await lanzamiento;
      this.emitir("estado", { texto: "Depuración iniciada" });
      return this.info;
    } catch (error) {
      await this.cerrar();
      throw error;
    }
  }

  async establecerPuntos(puntos) {
    if (!this.info?.archivo) return;
    return this.solicitar("setBreakpoints", {
      source: { path: this.info.archivo },
      breakpoints: [...new Set(puntos)].filter((linea) => Number.isInteger(linea) && linea > 0).sort((a, b) => a - b).map((line) => ({ line })),
      sourceModified: false,
    });
  }

  async inspeccionar(threadId, frameId = null) {
    const traza = await this.solicitar("stackTrace", { threadId, levels: 40 });
    const frames = traza.stackFrames || [];
    if (!frames.length) return { frames, variables: [] };
    const marco = frames.find((x) => x.id === frameId) || frames[0];
    const ambitos = await this.solicitar("scopes", { frameId: marco.id });
    const variables = [];
    for (const ambito of ambitos.scopes || []) {
      if (!ambito.variablesReference) continue;
      const resultado = await this.solicitar("variables", { variablesReference: ambito.variablesReference, start: 0, count: 100 });
      variables.push({ nombre: ambito.name, valores: resultado.variables || [] });
    }
    return { frames, variables, frame: marco };
  }

  async continuar(threadId) {
    return this.solicitar("continue", { threadId, singleThread: false });
  }

  async paso(comando, threadId) {
    if (!["next", "stepIn", "stepOut"].includes(comando)) throw new Error("Paso DAP no válido.");
    return this.solicitar(comando, { threadId, singleThread: false });
  }

  async solicitar(comando, argumentos = {}, timeout = 30000) {
    if (!this.activo || this.cerrado) throw new Error("La sesión DAP está cerrada.");
    const seq = ++this.solicitud;
    const paquete = codificarPaqueteDAP({ seq, type: "request", command: comando, arguments: argumentos });
    let timer;
    const respuesta = new Promise((resolve, reject) => {
      timer = setTimeout(() => {
        this.pendientes.delete(seq);
        reject(new Error(`El adaptador DAP no respondió a «${comando}» a tiempo.`));
      }, timeout);
      this.pendientes.set(seq, { resolve, reject, timer, comando });
    });
    try {
      await this.transporte.enviar(paquete);
    } catch (error) {
      clearTimeout(timer);
      this.pendientes.delete(seq);
      throw error;
    }
    return respuesta;
  }

  esperarEvento(nombre, timeout) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.removeEventListener(nombre, recibir);
        reject(new Error(`El adaptador DAP no inició la sesión («${nombre}»).`));
      }, timeout);
      const recibir = (event) => {
        clearTimeout(timer);
        resolve(event.detail);
      };
      this.addEventListener(nombre, recibir, { once: true });
    });
  }

  recibirMensaje(mensaje) {
    if (mensaje.type === "response") {
      const pendiente = this.pendientes.get(mensaje.request_seq);
      if (!pendiente) return;
      clearTimeout(pendiente.timer);
      this.pendientes.delete(mensaje.request_seq);
      if (mensaje.success) pendiente.resolve(mensaje.body || {});
      else pendiente.reject(new Error(mensaje.message || `Falló la solicitud DAP «${pendiente.comando}».`));
    } else if (mensaje.type === "event") {
      this.emitir(mensaje.event, mensaje.body || {});
    } else if (mensaje.type === "request") {
      void this.responderSolicitud(mensaje);
    }
  }

  async responderSolicitud(mensaje) {
    const respuesta = {
      seq: ++this.solicitud, type: "response", request_seq: mensaje.seq,
      command: mensaje.command, success: false,
      message: "Trabajo no admite solicitudes inversas del adaptador DAP.",
    };
    try { await this.transporte.enviar(codificarPaqueteDAP(respuesta)); }
    catch (error) { this.emitir("error", { message: error.message }); }
  }

  async leerContinuamente() {
    try {
      while (!this.cerrado) {
        const lote = await this.transporte.leer();
        if (lote.datos_b64) this.parser.recibir(desdeBase64(lote.datos_b64));
        if (lote.error && lote.fin) this.emitir("error", { message: lote.error });
        if (lote.fin) {
          this.fin = true;
          this.emitir("estado", { texto: "El adaptador DAP terminó" });
          for (const pendiente of this.pendientes.values()) {
            clearTimeout(pendiente.timer);
            pendiente.reject(new Error(lote.error || "El adaptador DAP cerró la conexión."));
          }
          this.pendientes.clear();
          break;
        }
      }
    } catch (error) {
      if (!this.cerrado) {
        this.emitir("error", { message: error.message || String(error) });
        for (const pendiente of this.pendientes.values()) {
          clearTimeout(pendiente.timer);
          pendiente.reject(error);
        }
        this.pendientes.clear();
      }
      this.fin = true;
    } finally {
      this.activo = false;
    }
  }

  emitir(nombre, detalle) {
    this.dispatchEvent(new CustomEvent(nombre, { detail: detalle }));
  }

  async cerrar() {
    if (this.cerrado) return;
    if (this.activo && this.inicializado && !this.fin) {
      try {
        await this.solicitar("disconnect", { terminateDebuggee: true, suspendDebuggee: false }, 5000);
      } catch { /* el adaptador puede terminar al desconectar */ }
    }
    this.cerrado = true;
    this.activo = false;
    for (const pendiente of this.pendientes.values()) {
      clearTimeout(pendiente.timer);
      pendiente.reject(new Error("La sesión DAP se cerró."));
    }
    this.pendientes.clear();
    await this.transporte.cerrar().catch(() => {});
  }
}
