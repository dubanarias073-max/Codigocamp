// 🐞 Depurador de Python para Trabajo: puntos de parada (clic junto al número de línea o F9), paso a paso hacia adelante
// y hacia atrás, variables, pila de llamadas y la salida hasta ese momento.
//
// Cómo funciona: el programa corre una vez en Pyodide con sys.settrace y se guarda una «foto» de cada línea que se
// ejecuta (línea, función, variables y cuánta salida había). Luego te mueves por esas fotos como en un video: por eso
// también puedes retroceder. Tope: 4000 pasos (si hay un bucle infinito, se detiene ahí).
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const MAX_PASOS = 4000;

const TRAZADOR = `
import sys, io, json, builtins, types
def __cc_depurar(codigo, nombre, entradas):
    pasos, salida = [], io.StringIO()
    tope = ${MAX_PASOS}
    viejo_out, viejo_err, viejo_input = sys.stdout, sys.stderr, builtins.input
    lineas_entrada = list(entradas)
    def leer(prompt=""):
        salida.write(str(prompt))
        v = lineas_entrada.pop(0) if lineas_entrada else ""
        salida.write(v + "\\n")
        return v
    def rep(v):
        try:
            r = repr(v)
        except Exception:
            r = "<?>"
        return r if len(r) <= 160 else r[:157] + "…"
    def tipo(v):
        return type(v).__name__
    def vars_de(f):
        out = {}
        for k, v in list(f.f_locals.items()):
            if k.startswith("__") or isinstance(v, (types.ModuleType, types.FunctionType, type)):
                continue
            out[k] = [rep(v), tipo(v)]
        return out
    def pila(f):
        p = []
        while f is not None:
            if f.f_code.co_filename == nombre:
                p.append([f.f_code.co_name if f.f_code.co_name != "<module>" else "(programa)", f.f_lineno])
            f = f.f_back
        return p
    def traza(f, evento, arg):
        if f.f_code.co_filename != nombre:
            return traza
        if evento in ("line", "return", "exception"):
            if len(pasos) >= tope:
                raise RuntimeError("__cc_tope__")
            paso = {"l": f.f_lineno, "e": evento, "fn": f.f_code.co_name, "v": vars_de(f), "p": pila(f), "o": len(salida.getvalue())}
            if f.f_code.co_name != "<module>":
                paso["g"] = {k: [rep(v), tipo(v)] for k, v in list(f.f_globals.items())
                             if not k.startswith("__") and not isinstance(v, (types.ModuleType, types.FunctionType, type))}
            if evento == "return":
                paso["r"] = rep(arg)
            if evento == "exception":
                paso["x"] = f"{arg[0].__name__}: {arg[1]}"
            pasos.append(paso)
        return traza
    error, tope_alcanzado = None, False
    sys.stdout = sys.stderr = salida
    builtins.input = leer
    try:
        comp = compile(codigo, nombre, "exec")
        g = {"__name__": "__main__", "__file__": nombre}
        sys.settrace(traza)
        try:
            exec(comp, g)
        finally:
            sys.settrace(None)
    except RuntimeError as e:
        if str(e) == "__cc_tope__":
            tope_alcanzado = True
        else:
            error = f"RuntimeError: {e}"
    except SyntaxError as e:
        error = f"SyntaxError (línea {e.lineno}): {e.msg}"
    except BaseException as e:
        error = f"{type(e).__name__}: {e}"
    finally:
        sys.stdout, sys.stderr, builtins.input = viejo_out, viejo_err, viejo_input
    return json.dumps({"pasos": pasos, "salida": salida.getvalue(), "error": error, "tope": tope_alcanzado})
`;

/** Corre el programa con el trazador y devuelve { pasos, salida, error, tope }. */
export async function trazarPython(pyodide, codigo, ruta, entradas = []) {
  if (!pyodide.globals.has?.("__cc_depurar")) pyodide.runPython(TRAZADOR);
  const fn = pyodide.globals.get("__cc_depurar");
  const nombre = `/workspace/${ruta}`;
  const entradasPy = pyodide.toPy(entradas);
  try {
    const texto = fn(codigo, nombre, entradasPy);
    return JSON.parse(texto);
  } finally { entradasPy.destroy?.(); fn.destroy?.(); }
}

// ------------------------------------------------------------------------------------- puntos de parada ----
const puntos = new Map();   // ruta → Set(línea)
const oyentesPuntos = new Map();
export const puntosDe = (ruta) => { if (!puntos.has(ruta)) puntos.set(ruta, new Set()); return puntos.get(ruta); };
export function suscribirPuntos(ruta, oyente) {
  if (!oyentesPuntos.has(ruta)) oyentesPuntos.set(ruta, new Set());
  const grupo = oyentesPuntos.get(ruta);
  grupo.add(oyente);
  return () => { grupo.delete(oyente); if (!grupo.size) oyentesPuntos.delete(ruta); };
}
export function alternarPunto(ruta, linea) {
  const s = puntosDe(ruta);
  if (s.has(linea)) s.delete(linea); else s.add(linea);
  for (const oyente of oyentesPuntos.get(ruta) || []) oyente(new Set(s));
  return s.has(linea);
}

/** Activa los puntos de parada en un editor Monaco (clic en el margen) y los dibuja. Devuelve una función para redibujar. */
export function conectarEditor(monaco, editor, ruta) {
  editor.updateOptions({ glyphMargin: true });
  let decoraciones = [];
  let actual = [];
  const dibujar = (lineaActual = null) => {
    decoraciones = editor.deltaDecorations(decoraciones, [...puntosDe(ruta)].map((l) => ({
      range: new monaco.Range(l, 1, l, 1), options: { glyphMarginClassName: "dbg-punto", glyphMarginHoverMessage: { value: "Punto de parada (clic para quitar)" } },
    })));
    actual = editor.deltaDecorations(actual, lineaActual ? [{
      range: new monaco.Range(lineaActual, 1, lineaActual, 1),
      options: { isWholeLine: true, className: "dbg-linea-actual", glyphMarginClassName: puntosDe(ruta).has(lineaActual) ? "dbg-punto dbg-aqui" : "dbg-aqui" },
    }] : []);
    if (lineaActual) editor.revealLineInCenterIfOutsideViewport(lineaActual);
  };
  editor.onMouseDown((e) => {
    const t = e.target?.type;
    if (t !== monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN && t !== monaco.editor.MouseTargetType.GUTTER_LINE_NUMBERS) return;
    if (t === monaco.editor.MouseTargetType.GUTTER_LINE_NUMBERS && !e.event.altKey && !editor.__ccDepurando) return;   // en los números: solo con Alt o depurando
    const l = e.target.position?.lineNumber;
    if (l) { alternarPunto(ruta, l); dibujar(editor.__ccLineaActual || null); }
  });
  editor.addCommand(monaco.KeyCode.F9, () => {
    const l = editor.getPosition()?.lineNumber;
    if (l) { alternarPunto(ruta, l); dibujar(editor.__ccLineaActual || null); }
  });
  dibujar();
  return dibujar;
}

// ------------------------------------------------------------------------------------------- el panel ----
/**
 * Abre el panel del depurador para una traza ya hecha.
 * @param {HTMLElement} caja  donde se pinta el panel
 * @param {{pasos, salida, error, tope}} t
 * @param {{ruta, dibujar:(linea)=>void, editor, alCerrar}} o
 */
export function abrirPanel(caja, t, { ruta, dibujar, editor, alCerrar }) {
  let i = 0;
  const n = t.pasos.length;
  const pp = () => puntosDe(ruta);
  const irA = (k) => { i = Math.max(0, Math.min(n - 1, k)); pintar(); };
  const siguientePunto = (dir) => {
    for (let k = i + dir; k >= 0 && k < n; k += dir) if (pp().has(t.pasos[k].l) && t.pasos[k].e === "line") return irA(k);
    irA(dir > 0 ? n - 1 : 0);
  };
  const pasoSobre = (dir) => {   // avanza sin entrar en funciones: hasta la siguiente línea con la misma profundidad o menos
    const prof = t.pasos[i].p.length;
    for (let k = i + dir; k >= 0 && k < n; k += dir) if (t.pasos[k].p.length <= prof && t.pasos[k].e === "line") return irA(k);
    irA(dir > 0 ? n - 1 : 0);
  };
  const tabla = (vars, cambiaron) => Object.keys(vars).length
    ? `<table class="dbg-vars">${Object.entries(vars).map(([k, [v, ty]]) => `<tr class="${cambiaron.has(k) ? "cambio" : ""}"><td>${esc(k)}</td><td><code>${esc(v)}</code></td><td>${esc(ty)}</td></tr>`).join("")}</table>`
    : '<p class="dbg-nada">Sin variables todavía.</p>';
  function pintar() {
    if (!n) {
      caja.innerHTML = `<div class="dbg"><div class="dbg-cab"><b>🐞 Depurador</b><button type="button" data-d="cerrar">✕</button></div>
        <p class="dbg-error">${esc(t.error || "El programa no ejecutó ninguna línea.")}</p><pre class="dbg-salida">${esc(t.salida)}</pre></div>`;
      caja.querySelector("[data-d=cerrar]").onclick = cerrar;
      return;
    }
    const p = t.pasos[i];
    const antes = i > 0 ? t.pasos[i - 1].v : {};
    const cambiaron = new Set(Object.keys(p.v).filter((k) => !antes[k] || antes[k][0] !== p.v[k][0]));
    dibujar(p.l);
    editor && (editor.__ccLineaActual = p.l);
    const ultimo = i === n - 1;
    caja.innerHTML = `<div class="dbg">
      <div class="dbg-cab"><b>🐞 Depurador</b><span class="dbg-pos">Paso ${i + 1} de ${n} · línea ${p.l}${p.fn !== "<module>" ? ` · en ${esc(p.fn)}()` : ""}</span><button type="button" data-d="cerrar" title="Cerrar el depurador">✕</button></div>
      <div class="dbg-botones">
        <button type="button" data-d="inicio" title="Al principio">⏮</button>
        <button type="button" data-d="puntoAtras" title="Punto de parada anterior">⏪</button>
        <button type="button" data-d="atras" title="Paso atrás (Shift+F11)">◀ Paso</button>
        <button type="button" data-d="sobre" title="Saltar la función (F10)">↷ Saltar</button>
        <button type="button" data-d="adelante" title="Paso adelante (F11)">Paso ▶</button>
        <button type="button" class="pri" data-d="punto" title="Continuar hasta el siguiente punto de parada (F5)">▶▶ Continuar</button>
        <button type="button" data-d="fin" title="Al final">⏭</button>
      </div>
      <input type="range" class="dbg-barra" min="0" max="${n - 1}" value="${i}" aria-label="Línea de tiempo de la ejecución">
      ${p.e === "return" ? `<p class="dbg-info">↩️ ${esc(p.fn)}() devuelve <code>${esc(p.r)}</code></p>` : ""}
      ${p.e === "exception" ? `<p class="dbg-error">💥 ${esc(p.x)}</p>` : ""}
      ${ultimo && t.error ? `<p class="dbg-error">El programa terminó con error: ${esc(t.error)}</p>` : ""}
      ${ultimo && t.tope ? `<p class="dbg-error">Se detuvo en ${n} pasos (¿un bucle infinito?).</p>` : ""}
      <div class="dbg-cols">
        <section><h4>Variables ${p.fn !== "<module>" ? `de ${esc(p.fn)}()` : ""}</h4>${tabla(p.v, cambiaron)}${p.g ? `<h4>Globales</h4>${tabla(p.g, new Set())}` : ""}</section>
        <section><h4>Pila de llamadas</h4><ol class="dbg-pila">${p.p.map(([f, l]) => `<li>${esc(f)} <small>línea ${l}</small></li>`).join("")}</ol>
          <h4>Salida hasta aquí</h4><pre class="dbg-salida">${esc(t.salida.slice(0, p.o)) || "<span class='dbg-nada'>(nada todavía)</span>"}</pre>
          <p class="dbg-ayuda">Puntos de parada: clic en el margen del editor o F9. ${pp().size ? `Tienes ${pp().size}.` : ""}</p></section>
      </div></div>`;
    const acc = { cerrar, inicio: () => irA(0), fin: () => irA(n - 1), atras: () => irA(i - 1), adelante: () => irA(i + 1), sobre: () => pasoSobre(1), punto: () => siguientePunto(1), puntoAtras: () => siguientePunto(-1) };
    caja.querySelectorAll("[data-d]").forEach((b) => { b.onclick = acc[b.dataset.d]; });
    caja.querySelector(".dbg-barra").oninput = (e) => irA(Number(e.target.value));
  }
  const teclas = (e) => {
    if (!caja.isConnected || caja.hidden) return;
    if (e.key === "F10") { e.preventDefault(); e.stopPropagation(); pasoSobre(1); }
    else if (e.key === "F11") { e.preventDefault(); e.stopPropagation(); irA(i + (e.shiftKey ? -1 : 1)); }
    else if (e.key === "F5" && !e.ctrlKey) { e.preventDefault(); e.stopPropagation(); siguientePunto(1); }
  };
  addEventListener("keydown", teclas, true);
  function cerrar() {
    removeEventListener("keydown", teclas, true);
    dibujar(null);
    if (editor) { editor.__ccLineaActual = null; editor.__ccDepurando = false; }
    caja.hidden = true; caja.innerHTML = "";
    alCerrar?.();
  }
  if (editor) editor.__ccDepurando = true;
  caja.hidden = false;
  // empieza en el primer punto de parada (si hay) o en la primera línea
  const primero = t.pasos.findIndex((x) => pp().has(x.l) && x.e === "line");
  irA(primero >= 0 ? primero : 0);
}

export function abrirPanelDAP(caja, cliente, { ruta, dibujar, editor, alCerrar }) {
  let estado = "Conectando";
  let threadId = null;
  let detenido = false;
  let inspeccion = { frames: [], variables: [] };
  let salida = "";
  let cerrando = false;
  const normalizar = (p) => String(p || "").replace(/\\/g, "/").toLowerCase();
  const mismaRuta = (p) => normalizar(p) === normalizar(cliente.info?.archivo);
  const aviso = (texto) => { salida = `${salida}${texto}\n`.slice(-16000); pintar(); };
  const crearBoton = (texto, titulo, accion, primario = false) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = texto;
    b.title = titulo;
    b.dataset.dap = accion;
    if (primario) b.className = "pri";
    return b;
  };
  function pintar() {
    if (cerrando) return;
    const raiz = document.createElement("div");
    raiz.className = "dbg dbg-dap";
    const cab = document.createElement("div");
    cab.className = "dbg-cab";
    const titulo = document.createElement("b");
    titulo.textContent = "Depurador DAP · Python";
    const pos = document.createElement("span");
    pos.className = "dbg-pos";
    pos.textContent = estado;
    cab.append(titulo, pos, crearBoton("✕", "Cerrar y detener la depuración", "cerrar"));
    const controles = document.createElement("div");
    controles.className = "dbg-botones";
    const continuar = crearBoton("▶ Continuar", "Continuar (F5)", "continuar", true);
    continuar.disabled = !detenido || threadId === null;
    const pausar = crearBoton("Ⅱ Pausar", "Pausar el programa", "pausar");
    pausar.disabled = detenido || threadId === null;
    const sobre = crearBoton("↷ Saltar", "Paso por encima (F10)", "next");
    const dentro = crearBoton("↓ Entrar", "Entrar (F11)", "stepIn");
    const fuera = crearBoton("↑ Salir", "Salir de la función (Shift+F11)", "stepOut");
    const detener = crearBoton("■ Detener", "Detener (Shift+F5)", "cerrar");
    for (const b of [sobre, dentro, fuera]) b.disabled = !detenido || threadId === null;
    controles.append(continuar, pausar, sobre, dentro, fuera, detener);
    const columnas = document.createElement("div");
    columnas.className = "dbg-cols";
    const pila = document.createElement("section");
    const tituloPila = document.createElement("h4");
    tituloPila.textContent = "Pila de llamadas";
    const listaPila = document.createElement("ol");
    listaPila.className = "dbg-pila";
    for (const marco of inspeccion.frames) {
      const item = document.createElement("li");
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "dbg-dap-marco";
      boton.textContent = `${marco.name || "(marco)"} · ${marco.source?.name || ""}:${marco.line || 0}`;
      boton.onclick = () => void seleccionarMarco(marco);
      item.appendChild(boton);
      listaPila.appendChild(item);
    }
    pila.append(tituloPila, listaPila);
    const variables = document.createElement("section");
    const tituloVars = document.createElement("h4");
    tituloVars.textContent = "Variables";
    variables.appendChild(tituloVars);
    for (const ambito of inspeccion.variables) {
      const subtitulo = document.createElement("h4");
      subtitulo.textContent = ambito.nombre;
      variables.appendChild(subtitulo);
      if (!ambito.valores.length) {
        const vacio = document.createElement("p");
        vacio.className = "dbg-nada";
        vacio.textContent = "Sin variables.";
        variables.appendChild(vacio);
      }
      for (const variable of ambito.valores) {
        const fila = document.createElement("div");
        fila.className = "dbg-dap-variable";
        const nombre = document.createElement("b");
        nombre.textContent = variable.name;
        const valor = document.createElement("code");
        valor.textContent = variable.value ?? "";
        const tipo = document.createElement("small");
        tipo.textContent = variable.type || "";
        fila.append(nombre, valor, tipo);
        variables.appendChild(fila);
      }
    }
    columnas.append(pila, variables);
    const pre = document.createElement("pre");
    pre.className = "dbg-salida dbg-dap-salida";
    pre.setAttribute("aria-label", "Salida del programa");
    pre.textContent = salida || "La salida del programa aparecerá aquí.";
    raiz.append(cab, controles, columnas, pre);
    caja.replaceChildren(raiz);
    pre.scrollTop = pre.scrollHeight;
    controles.querySelectorAll("[data-dap]").forEach((b) => {
      b.addEventListener("click", () => void ejecutarAccion(b.dataset.dap));
    });
  }
  async function seleccionarMarco(marco) {
    try {
      const datos = await cliente.inspeccionar(threadId, marco.id);
      inspeccion = datos;
      if (mismaRuta(marco.source?.path) && marco.line) dibujar(marco.line);
      pintar();
    } catch (error) { aviso(error.message); }
  }
  async function inspeccionar() {
    if (threadId === null) return;
    try {
      inspeccion = await cliente.inspeccionar(threadId);
      const marco = inspeccion.frame;
      if (marco && mismaRuta(marco.source?.path) && marco.line) {
        editor.__ccLineaActual = marco.line;
        dibujar(marco.line);
      }
      pintar();
    } catch (error) { aviso(error.message); }
  }
  async function ejecutarAccion(accion) {
    if (accion === "cerrar") return cerrar();
    if (threadId === null) return;
    try {
      if (accion === "continuar") {
        detenido = false;
        estado = "Ejecutando";
        pintar();
        await cliente.continuar(threadId);
      } else if (accion === "pausar") {
        estado = "Pausando";
        pintar();
        await cliente.solicitar("pause", { threadId });
      } else {
        estado = accion === "next" ? "Paso por encima" : accion === "stepIn" ? "Entrando" : "Saliendo";
        pintar();
        await cliente.paso(accion, threadId);
      }
    } catch (error) { aviso(error.message); }
  }
  const teclas = (e) => {
    if (!caja.isConnected || caja.hidden || e.ctrlKey || e.altKey) return;
    if (e.key === "F5") {
      e.preventDefault(); e.stopPropagation();
      if (e.shiftKey) void ejecutarAccion("cerrar");
      else if (detenido && threadId !== null) void ejecutarAccion("continuar");
      return;
    }
    if (e.key === "F10" || e.key === "F11") {
      e.preventDefault(); e.stopPropagation();
      if (detenido && threadId !== null) void ejecutarAccion(e.key === "F10" ? "next" : e.shiftKey ? "stepOut" : "stepIn");
    }
  };
  const alParar = (e) => {
    threadId = e.detail.threadId ?? threadId;
    detenido = true;
    estado = e.detail.reason === "exception" ? "Detenido por excepción" : `Detenido: ${e.detail.reason || "punto de parada"}`;
    void inspeccionar();
  };
  const alContinuar = (e) => { detenido = false; threadId = e.detail.threadId ?? threadId; estado = "Ejecutando"; pintar(); };
  const alHilo = (e) => {
    if (e.detail.reason === "started" && threadId === null) { threadId = e.detail.threadId; pintar(); }
    else if (e.detail.reason === "exited" && threadId === e.detail.threadId) { threadId = null; detenido = false; pintar(); }
  };
  const alSalida = (e) => {
    if (e.detail.category === "telemetry") return;
    salida = `${salida}${e.detail.output || ""}`.slice(-16000);
    pintar();
  };
  const alTerminar = (e) => { estado = `Programa finalizado${Number.isInteger(e.detail.exitCode) ? ` (código ${e.detail.exitCode})` : ""}`; threadId = null; pintar(); };
  const alError = (e) => aviso(e.detail.message || "Error del adaptador DAP.");
  const quitarOyentePuntos = suscribirPuntos(ruta, (actuales) => {
    void cliente.establecerPuntos([...actuales]).catch((error) => aviso(error.message));
  });
  cliente.addEventListener("stopped", alParar);
  cliente.addEventListener("continued", alContinuar);
  cliente.addEventListener("thread", alHilo);
  cliente.addEventListener("output", alSalida);
  cliente.addEventListener("terminated", alTerminar);
  cliente.addEventListener("error", alError);
  addEventListener("keydown", teclas, true);
  editor.__ccDepurando = true;
  caja.classList.add("dap-activo");
  caja.hidden = false;
  pintar();
  function cerrar() {
    if (cerrando) return;
    cerrando = true;
    quitarOyentePuntos();
    removeEventListener("keydown", teclas, true);
    cliente.removeEventListener("stopped", alParar);
    cliente.removeEventListener("continued", alContinuar);
    cliente.removeEventListener("thread", alHilo);
    cliente.removeEventListener("output", alSalida);
    cliente.removeEventListener("terminated", alTerminar);
    cliente.removeEventListener("error", alError);
    editor.__ccLineaActual = null;
    editor.__ccDepurando = false;
    dibujar(null);
    caja.classList.remove("dap-activo");
    caja.hidden = true;
    caja.replaceChildren();
    alCerrar?.();
    void cliente.cerrar();
  }
  return cerrar;
}
