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
  try {
    const texto = fn(codigo, nombre, pyodide.toPy(entradas));
    return JSON.parse(texto);
  } finally { fn.destroy?.(); }
}

// ------------------------------------------------------------------------------------- puntos de parada ----
const puntos = new Map();   // ruta → Set(línea)
export const puntosDe = (ruta) => { if (!puntos.has(ruta)) puntos.set(ruta, new Set()); return puntos.get(ruta); };
export function alternarPunto(ruta, linea) {
  const s = puntosDe(ruta);
  if (s.has(linea)) s.delete(linea); else s.add(linea);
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
    if (e.key === "F10") { e.preventDefault(); pasoSobre(1); }
    else if (e.key === "F11") { e.preventDefault(); irA(i + (e.shiftKey ? -1 : 1)); }
    else if (e.key === "F5" && !e.ctrlKey) { e.preventDefault(); siguientePunto(1); }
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

export const CSS_DEPURADOR = `
.dbg-punto{background:#ef4444;border-radius:50%;width:10px!important;height:10px!important;margin:4px 0 0 6px}
.dbg-aqui{border-left:6px solid #facc15!important;width:8px!important;margin-left:2px}
.dbg-linea-actual{background:rgba(250,204,21,.18)}
.dbg-capa{position:fixed;right:12px;bottom:12px;z-index:60;width:min(640px,calc(100vw - 24px));max-height:min(70vh,560px);overflow:auto;border-radius:16px;
  background:var(--panel,#0f172a);color:var(--txt,#e2e8f0);border:1px solid var(--borde,#334155);box-shadow:0 18px 50px rgba(0,0,0,.45)}
.dbg{padding:12px 14px;font-size:13px;text-align:left}
.dbg-cab{display:flex;align-items:center;gap:10px;margin-bottom:8px}.dbg-cab b{font-size:14px}
.dbg-pos{flex:1;color:var(--sub,#94a3b8);font-variant-numeric:tabular-nums}
.dbg-cab button{background:none;border:0;color:inherit;font-size:16px;cursor:pointer}
.dbg-botones{display:flex;flex-wrap:wrap;gap:6px}
.dbg-botones button{padding:6px 10px;border-radius:8px;border:1px solid var(--borde,#334155);background:transparent;color:inherit;cursor:pointer;font:inherit;font-weight:700}
.dbg-botones button.pri{background:#22c55e;border-color:#22c55e;color:#04210f}
.dbg-barra{width:100%;margin:10px 0}
.dbg-cols{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.dbg h4{margin:8px 0 4px;font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--sub,#94a3b8)}
.dbg-vars{width:100%;border-collapse:collapse}.dbg-vars td{padding:3px 6px;border-bottom:1px solid var(--borde,#334155);vertical-align:top}
.dbg-vars td:first-child{font-weight:800}.dbg-vars td:last-child{color:var(--sub,#94a3b8);font-size:11px}
.dbg-vars tr.cambio td{background:rgba(250,204,21,.16)}
.dbg-vars code{white-space:pre-wrap;word-break:break-word}
.dbg-pila{margin:0;padding-left:18px}
.dbg-salida{max-height:140px;overflow:auto;margin:0;padding:8px;border-radius:8px;background:#05080f;color:#e2e8f0;white-space:pre-wrap}
.dbg-error{color:#f87171;font-weight:700;margin:6px 0}.dbg-info{margin:6px 0;color:#facc15}.dbg-nada,.dbg-ayuda{color:var(--sub,#94a3b8)}
@media (max-width:640px){.dbg-cols{grid-template-columns:1fr}}`;
