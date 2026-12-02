// Explorador de archivos: árbol con crear / renombrar en línea, eliminar, mover arrastrando y menú contextual.
import { dialogo, menuContextual } from "./dialogos.js";
import * as FS from "./fs.js";
import { codigoInicial } from "./iniciales.js";
import { chevron, iconoArchivo, iconoCarpeta } from "./iconos.js";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// En pantallas táctiles no se arrastra (choca con el toque largo y con el desplazamiento).
const TACTIL = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

export class Explorador {
  /**
   * @param {object} o
   * @param {HTMLElement} o.raiz
   * @param {()=>object} o.proyecto
   * @param {Set<string>} o.expandidas   carpetas abiertas (se comparte para poder guardarlas)
   * @param {(ruta:string)=>void} o.alAbrir
   * @param {(info:object)=>void} o.alCambiar   { origen, borrado?, movido?: [de, a], creado? }
   * @param {(ruta:string, eliminado:object)=>void} o.alBorrar   para ofrecer «Deshacer»
   * @param {(ruta:string)=>void} o.alAbrirTerminalEn
   * @param {(o:{ entradas: any[], archivos: File[], destino: string })=>void} [o.alSoltarArchivos]   archivos soltados desde el computador
   * @param {(carpeta:string)=>void} [o.alSubirEn]   «Subir archivos aquí…»
   * @param {(ruta:string)=>void} [o.alDescargar]   «Descargar»
   */
  constructor({ raiz, proyecto, expandidas, alAbrir, alCambiar, alBorrar, alAbrirTerminalEn, alSoltarArchivos = null, alSubirEn = null, alDescargar = null,
    rutaCompleta = null, urlDe = null, entrarEn = null }) {
    Object.assign(this, { raiz, proyecto, expandidas, alAbrir, alCambiar, alBorrar, alAbrirTerminalEn, alSoltarArchivos, alSubirEn, alDescargar, rutaCompleta, urlDe, entrarEn });
    this.portapapeles = null;   // { rutas: [...], cortar: bool } — Copiar / Cortar / Pegar como en un editor profesional
    this.seleccion = null;
    this.activo = null;
    this.edicion = null;
    this.prob = new Map();  // ruta → { e: errores, a: advertencias } (archivos dañados en rojo, con advertencias en amarillo)
    this.git = new Map();   // ruta → M | U | A | C (como en un editor profesional)
    raiz.tabIndex = 0;
    raiz.setAttribute("role", "tree");
    raiz.setAttribute("aria-label", "Archivos del proyecto");
    raiz.addEventListener("click", (e) => this.#clic(e));
    raiz.addEventListener("contextmenu", (e) => this.#menu(e));
    // Pegar archivos copiados en el computador (Explorador de Windows, Finder, una captura de pantalla…)
    raiz.addEventListener("paste", (e) => {
      const archivos = [...(e.clipboardData?.files || [])];
      if (!archivos.length || !this.alSoltarArchivos) return;
      e.preventDefault();
      const sel = this.seleccion && FS.existe(this.proyecto(), this.seleccion) ? this.seleccion : "";
      const destino = sel && FS.esCarpeta(this.proyecto(), sel) ? sel : FS.carpetaDe(sel);
      this.alSoltarArchivos({ entradas: [], archivos, destino });
    });
    // Celular: mantener pulsado un archivo o carpeta (vibra) y luego:
    //   · soltar sin mover  -> menú (Renombrar, Mover a…, Eliminar…)
    //   · sin soltar, arrastrar el dedo -> se mueve a la carpeta donde lo sueltes (como arrastrar con el mouse)
    let toque = null;
    const terminar = () => {
      if (!toque) return;
      clearTimeout(toque.t); clearTimeout(toque.abrir); cancelAnimationFrame(toque.raf);
      toque.fila?.classList.remove("levantada");
      toque.fantasma?.remove();
      this.#limpiarDestino();
      toque = null;
    };
    raiz.addEventListener("touchstart", (e) => {
      const fila = e.target.closest(".fila[data-ruta]");
      if (!fila || this.edicion || e.touches.length > 1 || e.target.closest(".fila-mas")) return;
      const { clientX: x, clientY: y } = e.touches[0];
      terminar();
      toque = { x, y, fila, ruta: fila.dataset.ruta, listo: false, arrastrando: false };
      toque.t = setTimeout(() => { if (!toque) return; toque.listo = true; this.yaMenu = Date.now(); navigator.vibrate?.(15); fila.classList.add("levantada"); }, 450);
    }, { passive: true });
    raiz.addEventListener("touchmove", (e) => {
      if (!toque) return;
      const { clientX: x, clientY: y } = e.touches[0];
      const lejos = Math.hypot(x - toque.x, y - toque.y) > 10;
      if (!toque.listo) { if (lejos) terminar(); return; }           // movió antes de tiempo: es un scroll normal
      if (!toque.arrastrando && !lejos) return;
      e.preventDefault();                                             // arrastrando: la lista no se desplaza
      if (!toque.arrastrando) {
        toque.arrastrando = true;
        const g = document.createElement("div");
        g.className = "arrastre-fantasma";
        g.textContent = `${toque.fila.dataset.tipo === "dir" ? "📁" : "📄"} ${FS.nombreBase(toque.ruta)}`;
        document.body.append(g);
        toque.fantasma = g;
      }
      toque.fantasma.style.transform = `translate(${x + 14}px, ${y - 22}px)`;
      toque.ultimo = { x, y };
      // Carpeta bajo el dedo
      const bajo = document.elementFromPoint(x, y);
      const f = bajo?.closest?.(".fila[data-ruta]");
      this.#limpiarDestino();
      toque.destino = !raiz.contains(bajo) ? null : f ? (f.dataset.tipo === "dir" ? f.dataset.ruta : FS.carpetaDe(f.dataset.ruta)) : "";
      if (toque.destino === "") raiz.classList.add("destino-raiz");
      else if (toque.destino) (f.dataset.tipo === "dir" ? f : raiz.querySelector(`.fila[data-ruta="${CSS.escape(toque.destino)}"]`))?.classList.add("destino");
      // Una carpeta cerrada se abre si te quedas encima un momento
      if (f && f.dataset.tipo === "dir" && f.getAttribute("aria-expanded") === "false" && toque.sobre !== f.dataset.ruta) {
        clearTimeout(toque.abrir);
        toque.sobre = f.dataset.ruta;
        const r = f.dataset.ruta;
        toque.abrir = setTimeout(() => { if (toque?.arrastrando && toque.sobre === r) { this.expandidas.add(r); this.render(); } }, 700);
      }
      // Cerca del borde de la lista, se desplaza sola
      const caja = raiz.getBoundingClientRect();
      cancelAnimationFrame(toque.raf);
      const borde = y < caja.top + 40 ? -8 : y > caja.bottom - 40 ? 8 : 0;
      if (borde) { const paso = () => { if (!toque?.arrastrando) return; raiz.scrollTop += borde; toque.raf = requestAnimationFrame(paso); }; toque.raf = requestAnimationFrame(paso); }
    }, { passive: false });
    raiz.addEventListener("touchend", () => {
      if (!toque) return;
      const { listo, arrastrando, ruta, destino, x, y } = toque;
      terminar();
      if (arrastrando) { if (destino !== null && destino !== undefined) this.moverA(ruta, destino); this.yaMenu = Date.now(); }
      else if (listo) { this.yaMenu = Date.now(); this.abrirMenu(ruta, x, y); }
    });
    raiz.addEventListener("touchcancel", terminar);
    raiz.addEventListener("keydown", (e) => this.#tecla(e));
    raiz.addEventListener("dragstart", (e) => { const f = e.target.closest(".fila"); if (!f || this.edicion) return e.preventDefault(); e.dataTransfer.setData("text/plain", f.dataset.ruta); e.dataTransfer.effectAllowed = "move"; });
    raiz.addEventListener("dragover", (e) => this.#arrastrarSobre(e));
    raiz.addEventListener("dragleave", (e) => { if (!raiz.contains(e.relatedTarget)) this.#limpiarDestino(); });
    raiz.addEventListener("drop", (e) => this.#soltar(e));
  }

  // ---------------------------------------------------------------- dibujo ----
  #filas() {
    const py = this.proyecto();
    const filas = [];
    const recorrer = (carpeta, nivel) => {
      const { dirs, files } = FS.hijos(py, carpeta);
      const nuevo = this.edicion && this.edicion.modo !== "renombrar" && this.edicion.padre === carpeta ? { tipo: "edicion", nivel, ruta: "" } : null;
      if (nuevo && this.edicion.modo === "carpeta") filas.push(nuevo);
      for (const d of dirs) {
        const ruta = FS.unir(carpeta, d);
        const abierta = this.expandidas.has(ruta);
        filas.push({ tipo: "dir", nombre: d, ruta, nivel, abierta });
        if (abierta) recorrer(ruta, nivel + 1);
      }
      if (nuevo && this.edicion.modo === "archivo") filas.push(nuevo);
      for (const f of files) filas.push({ tipo: "archivo", nombre: f, ruta: FS.unir(carpeta, f), nivel });
    };
    recorrer("", 0);
    return filas;
  }

  /** Colores de Git: mapa ruta → letra (M modificado, U sin seguimiento, A agregado, C conflicto). */
  decorarGit(mapa) {
    const nuevo = mapa instanceof Map ? mapa : new Map();
    if (nuevo.size === this.git.size && [...nuevo].every(([r, l]) => this.git.get(r) === l)) return;
    this.git = nuevo;
    this.render();
  }

  /** Problemas por archivo: mapa ruta → {e, a}. El archivo y sus carpetas se pintan de rojo (errores) o amarillo. */
  decorarProblemas(mapa) {
    const nuevo = mapa instanceof Map ? mapa : new Map();
    const clave = (m) => [...m].map(([r, x]) => `${r}:${x.e}:${x.a}`).sort().join("|");
    if (clave(nuevo) === clave(this.prob)) return;
    this.prob = nuevo;
    this.render();
  }

  #problemaDe(f) {
    if (!this.prob.size) return null;
    if (f.tipo !== "dir") return this.prob.get(f.ruta) || null;
    const pref = f.ruta ? f.ruta + "/" : "";
    let e = 0, a = 0;
    for (const [r, x] of this.prob) if (r.startsWith(pref)) { e += x.e; a += x.a; }
    return e || a ? { e, a } : null;
  }

  #letraCarpeta(ruta) {
    const pref = ruta ? ruta + "/" : "";
    let letra = null;
    for (const [r, l] of this.git) {
      if (!r.startsWith(pref)) continue;
      if (l === "C") return "C";
      if (l === "M") letra = "M";
      else if (!letra) letra = l;
    }
    return letra;
  }

  render() {
    const py = this.proyecto();
    const filas = this.#filas();
    if (this.seleccion && !FS.existe(py, this.seleccion)) this.seleccion = null;
    const html = filas.map((f) => {
      if (f.tipo === "edicion") return this.#filaEdicion(f.nivel, "", this.edicion.modo === "carpeta");
      if (this.edicion?.modo === "renombrar" && this.edicion.ruta === f.ruta) return this.#filaEdicion(f.nivel, f.nombre, f.tipo === "dir");
      const letra = this.git.size ? (f.tipo === "dir" ? this.#letraCarpeta(f.ruta) : this.git.get(f.ruta)) : null;
      const pr = this.#problemaDe(f);
      const clases = ["fila", f.tipo === "dir" ? "dir" : "", f.ruta === this.seleccion ? "sel" : "", f.ruta === this.activo ? "activo" : "", letra ? `g-${letra}` : "", pr ? (pr.e ? "p-error" : "p-aviso") : ""].filter(Boolean).join(" ");
      const marcaProb = pr ? (f.tipo === "dir" ? `<span class="prob-d" aria-label="contiene problemas">●</span>` : `<span class="prob-d" title="${pr.e ? `${pr.e} error${pr.e === 1 ? "" : "es"}` : ""}${pr.e && pr.a ? ", " : ""}${pr.a ? `${pr.a} advertencia${pr.a === 1 ? "" : "s"}` : ""}">${pr.e + pr.a > 9 ? "9+" : pr.e + pr.a}</span>`) : "";
      const NOMBRE_GIT = { M: "modificado", U: "sin seguimiento (nuevo)", A: "agregado", C: "en conflicto" };
      const marca = letra ? (f.tipo === "dir" ? `<span class="git-d" aria-label="contiene cambios">●</span>` : `<span class="git-d" title="${NOMBRE_GIT[letra]}">${letra === "C" ? "!" : letra}</span>`) : "";
      const icono = f.tipo === "dir" ? `${chevron}${iconoCarpeta(f.abierta)}` : `<span class="chev-vacio"></span>${iconoArchivo(f.ruta)}`;
      return `<div class="${clases}" role="treeitem" aria-level="${f.nivel + 1}" ${f.tipo === "dir" ? `aria-expanded="${f.abierta}"` : ""} aria-selected="${f.ruta === this.seleccion}" data-ruta="${esc(f.ruta)}" data-tipo="${f.tipo}" draggable="${!TACTIL}" style="--n:${f.nivel}" title="${esc(f.ruta)}${letra ? " · " + (f.tipo === "dir" ? "contiene cambios" : NOMBRE_GIT[letra]) : ""}">${icono}<span class="nom">${esc(f.nombre)}</span>${marcaProb}${marca}<button type="button" class="fila-mas" tabindex="-1" aria-label="Acciones de ${esc(f.nombre)}" title="Renombrar, eliminar…"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="3.5" cy="8" r="1.3" fill="currentColor"/><circle cx="8" cy="8" r="1.3" fill="currentColor"/><circle cx="12.5" cy="8" r="1.3" fill="currentColor"/></svg></button></div>`;
    }).join("");
    this.raiz.innerHTML = html || '<p class="arbol-vacio">No hay archivos.<br>Usa los botones de arriba para crear uno.</p>';
    this.raiz.classList.toggle("vacio", !html);
    if (this.edicion) {
      const input = this.raiz.querySelector(".fila-input");
      if (input) {
        input.focus();
        const punto = input.value.lastIndexOf(".");
        input.setSelectionRange(0, this.edicion.modo === "renombrar" && punto > 0 ? punto : input.value.length);
      }
    }
  }

  #filaEdicion(nivel, valor, esDir) {
    const icono = esDir ? `${chevron}${iconoCarpeta(false)}` : `<span class="chev-vacio"></span>${iconoArchivo(valor || "archivo.txt")}`;
    return `<div class="fila edicion" style="--n:${nivel}">${icono}<input class="fila-input" value="${esc(valor)}" spellcheck="false" autocomplete="off" aria-label="${this.edicion.modo === "renombrar" ? "Nuevo nombre" : esDir ? "Nombre de la carpeta" : "Nombre del archivo"}"><div class="fila-error" role="alert" hidden></div></div>`;
  }

  // -------------------------------------------------------------- selección ----
  seleccionar(ruta, { desplazar = true } = {}) {
    this.seleccion = ruta;
    this.render();
    if (desplazar) this.raiz.querySelector(".fila.sel")?.scrollIntoView({ block: "nearest" });
  }

  marcarActivo(ruta) {
    this.activo = ruta;
    if (ruta) {
      // Abre las carpetas que contienen el archivo para que se vea en el árbol.
      for (let c = FS.carpetaDe(ruta); c; c = FS.carpetaDe(c)) this.expandidas.add(c);
      this.seleccion = ruta;
    }
    this.render();
  }

  /** Carpeta donde se crearía algo nuevo según lo seleccionado. */
  carpetaDestino() {
    const py = this.proyecto();
    const s = this.seleccion;
    if (!s) return "";
    return FS.esCarpeta(py, s) ? s : FS.carpetaDe(s);
  }

  #clic(e) {
    if (this.edicion) return;
    const mas = e.target.closest(".fila-mas");
    if (mas) {
      e.stopPropagation();
      const r = mas.getBoundingClientRect();
      this.abrirMenu(mas.closest(".fila").dataset.ruta, r.left, r.bottom);
      return;
    }
    if (this.yaMenu && Date.now() - this.yaMenu < 800) return;   // soltar el dedo tras el toque largo no abre el archivo
    const fila = e.target.closest(".fila");
    if (!fila) { this.seleccion = null; this.render(); return; }
    const { ruta, tipo } = fila.dataset;
    this.seleccion = ruta;
    if (tipo === "dir") {
      if (this.expandidas.has(ruta)) this.expandidas.delete(ruta); else this.expandidas.add(ruta);
      this.alCambiar({ origen: "ui" });
      this.render();
    } else {
      this.render();
      this.alAbrir(ruta);
    }
    this.raiz.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- teclado ----
  #tecla(e) {
    if (this.edicion) return;
    const py = this.proyecto();
    const filas = [...this.raiz.querySelectorAll(".fila[data-ruta]")].map((f) => ({ ruta: f.dataset.ruta, tipo: f.dataset.tipo }));
    const i = filas.findIndex((f) => f.ruta === this.seleccion);
    const actual = filas[i];
    const mover = (n) => { if (filas[n]) this.seleccionar(filas[n].ruta); };
    if (e.key === "ArrowDown") { e.preventDefault(); mover(i < 0 ? 0 : i + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); mover(i < 0 ? 0 : i - 1); }
    else if (e.key === "Home") { e.preventDefault(); mover(0); }
    else if (e.key === "End") { e.preventDefault(); mover(filas.length - 1); }
    else if (e.key === "ArrowRight" && actual?.tipo === "dir") {
      e.preventDefault();
      if (!this.expandidas.has(actual.ruta)) { this.expandidas.add(actual.ruta); this.alCambiar({ origen: "ui" }); this.render(); } else mover(i + 1);
    } else if (e.key === "ArrowLeft" && actual) {
      e.preventDefault();
      if (actual.tipo === "dir" && this.expandidas.has(actual.ruta)) { this.expandidas.delete(actual.ruta); this.alCambiar({ origen: "ui" }); this.render(); }
      else if (FS.carpetaDe(actual.ruta)) this.seleccionar(FS.carpetaDe(actual.ruta));
    } else if (e.key === "Enter" && actual) {
      e.preventDefault();
      if (actual.tipo === "dir") { if (this.expandidas.has(actual.ruta)) this.expandidas.delete(actual.ruta); else this.expandidas.add(actual.ruta); this.alCambiar({ origen: "ui" }); this.render(); } else this.alAbrir(actual.ruta);
    } else if (e.key === "F2" && actual) { e.preventDefault(); this.renombrar(actual.ruta); }
    else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && ["c", "x"].includes(e.key.toLowerCase()) && actual) { e.preventDefault(); this.copiar(actual.ruta, e.key.toLowerCase() === "x"); }
    else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "v" && this.portapapeles) { e.preventDefault(); this.pegar(actual ? (actual.tipo === "dir" ? actual.ruta : FS.carpetaDe(actual.ruta)) : ""); }
    else if (e.shiftKey && e.altKey && e.key.toLowerCase() === "c" && actual) { e.preventDefault(); this.#alPortapapeles(this.rutaCompleta?.(actual.ruta) || `/${actual.ruta}`, "Ruta copiada"); }
    else if ((e.key === "Delete" || (e.key === "Backspace" && e.metaKey)) && actual && FS.existe(py, actual.ruta)) { e.preventDefault(); void this.eliminar(actual.ruta); }
  }

  // ----------------------------------------------------------- menú contextual ----
  #menu(e) {
    e.preventDefault();
    if (this.yaMenu && Date.now() - this.yaMenu < 800) return;   // el toque largo ya abrió el menú
    const fila = e.target.closest(".fila[data-ruta]");
    this.abrirMenu(fila?.dataset.ruta ?? null, e.clientX, e.clientY);
  }

  /** Menú de un archivo o carpeta (o del espacio vacío si ruta es null). Lo usan el clic derecho, el botón ⋯ y el toque largo. */
  abrirMenu(ruta, x, y) {
    if (ruta) this.seleccionar(ruta, { desplazar: false });
    else { this.seleccion = null; this.render(); }
    const py = this.proyecto();
    const carpeta = ruta ? (FS.esCarpeta(py, ruta) ? ruta : FS.carpetaDe(ruta)) : "";
    const pegar = this.portapapeles ? [{ texto: `Pegar${this.portapapeles.rutas.length === 1 ? ` «${FS.nombreBase(this.portapapeles.rutas[0])}»` : ""}`, atajo: "Ctrl+V", fn: () => this.pegar(carpeta) }] : [];
    const items = [
      { texto: "Nuevo archivo", fn: () => this.nuevo("archivo", carpeta) },
      { texto: "Nueva carpeta", fn: () => this.nuevo("carpeta", carpeta) },
      ...(this.alSubirEn ? [{ texto: "Subir archivos aquí…", fn: () => this.alSubirEn(carpeta) }] : []),
      ...(ruta ? [] : pegar),
    ];
    if (ruta) {
      const url = this.urlDe?.(ruta);
      const entrar = FS.esCarpeta(py, ruta) ? this.entrarEn?.(ruta) : null;   // con tu equipo: ir a esa carpeta
      if (entrar) items.push("-", { texto: "📂 Abrir esta carpeta (entrar)", fn: entrar });
      items.push("-",
        { texto: "Copiar", atajo: "Ctrl+C", fn: () => this.copiar(ruta) },
        { texto: "Cortar", atajo: "Ctrl+X", fn: () => this.copiar(ruta, true) },
        ...pegar,
        { texto: "Duplicar", fn: () => this.duplicar(ruta) },
        "-",
        { texto: "Copiar ruta", atajo: "Shift+Alt+C", fn: () => this.#alPortapapeles(this.rutaCompleta?.(ruta) || `/${ruta}`, "Ruta copiada") },
        { texto: "Copiar ruta relativa", fn: () => this.#alPortapapeles(ruta, "Ruta relativa copiada") },
        ...(url ? [{ texto: "Copiar URL", fn: () => this.#alPortapapeles(url, "URL copiada") }] : []),
        { texto: "Abrir en la terminal", fn: () => this.alAbrirTerminalEn(carpeta) },
        ...(this.alDescargar && FS.tieneArchivo(py, ruta) ? [{ texto: "Descargar", fn: () => this.alDescargar(ruta) }] : []),
        "-",
        { texto: "Renombrar", atajo: "F2", fn: () => this.renombrar(ruta) },
        { texto: "Mover a…", fn: () => this.elegirDestino(ruta, x, y) },
        { texto: "Eliminar", atajo: "Supr", peligro: true, fn: () => this.eliminar(ruta) });
    }
    menuContextual(x, y, items);
  }

  // ------------------------------------------------- copiar / cortar / pegar ----
  async #alPortapapeles(texto, aviso) {
    try {
      if (typeof texto === "function") texto = await texto();
      await navigator.clipboard.writeText(texto);
      this.alCambiar({ origen: "avisoInfo", texto: aviso });
    } catch (e) {
      if (typeof texto === "string") window.prompt("Copia este texto:", texto);
      else this.alCambiar({ origen: "aviso", error: e.message || "No se pudo copiar." });
    }
  }

  /** Copia (o corta) un archivo o carpeta para pegarlo en otra carpeta del proyecto. */
  copiar(ruta, cortar = false) {
    if (!ruta || !FS.existe(this.proyecto(), ruta)) return;
    this.portapapeles = { rutas: [ruta], cortar };
    navigator.clipboard?.writeText(ruta).catch(() => {});
    this.alCambiar({ origen: "avisoInfo", texto: `${cortar ? "Cortado" : "Copiado"}: ${FS.nombreBase(ruta)} · Ctrl+V en otra carpeta para pegar` });
    this.render();
  }

  /** Pega lo copiado en la carpeta (si ya existe un nombre igual, crea «nombre-2»). */
  pegar(carpeta = this.carpetaDestino()) {
    const pp = this.portapapeles;
    if (!pp) return false;
    const py = this.proyecto();
    let ultimo = null;
    for (const origen of pp.rutas) {
      if (!FS.existe(py, origen)) continue;
      if (pp.cortar) {
        if (FS.carpetaDe(origen) === carpeta) continue;
        if (this.moverA(origen, carpeta)) ultimo = FS.unir(carpeta, FS.nombreBase(origen));
        continue;
      }
      const destino = FS.unir(carpeta, FS.nombreLibre(py, carpeta, FS.nombreBase(origen)));
      const r = FS.copiar(py, origen, destino, { recursivo: true });
      if (!r.ok) { this.alCambiar({ origen: "aviso", error: r.error }); return false; }
      ultimo = destino;
    }
    if (pp.cortar) this.portapapeles = null;
    if (!ultimo) return false;
    for (let c = carpeta; c; c = FS.carpetaDe(c)) this.expandidas.add(c);
    this.seleccion = ultimo;
    if (!pp.cortar) this.alCambiar({ origen: "explorador" });
    this.render();
    return true;
  }

  duplicar(ruta) {
    const antes = this.portapapeles;
    this.portapapeles = { rutas: [ruta], cortar: false };
    this.pegar(FS.carpetaDe(ruta));
    this.portapapeles = antes;
  }

  /** Lista de carpetas a donde se puede mover (sirve en el celular, donde no se puede arrastrar). */
  elegirDestino(ruta, x, y) {
    const py = this.proyecto();
    const actual = FS.carpetaDe(ruta);
    const esDir = FS.esCarpeta(py, ruta);
    const posibles = ["", ...py.folders].filter((c) => c !== actual && !(esDir && (c === ruta || c.startsWith(`${ruta}/`))));
    if (!posibles.length) { this.alCambiar({ origen: "aviso", error: "No hay otra carpeta a donde moverlo. Crea una con «Nueva carpeta»." }); return; }
    const nombre = (c) => (c === "" ? "📁 (raíz del proyecto)" : `${"\u2003".repeat(c.split("/").length - 1)}📁 ${FS.nombreBase(c)}`);
    menuContextual(x, y, [
      { texto: `Mover «${FS.nombreBase(ruta)}» a:`, deshabilitado: true, fn: () => {} },
      "-",
      ...posibles.map((c) => ({ texto: nombre(c), fn: () => this.moverA(ruta, c) })),
    ]);
  }

  /** Mueve un archivo o carpeta a otra carpeta (la usan arrastrar y soltar y «Mover a…»). */
  moverA(origen, dir) {
    const py = this.proyecto();
    if (!origen || !FS.existe(py, origen) || FS.carpetaDe(origen) === dir) return false;
    const destino = FS.unir(dir, FS.nombreBase(origen));
    const r = FS.mover(py, origen, destino);
    if (!r.ok) { this.alCambiar({ origen: "aviso", error: r.error }); return false; }
    for (let c = dir; c; c = FS.carpetaDe(c)) this.expandidas.add(c);
    this.seleccion = destino;
    this.alCambiar({ origen: "explorador", movido: [origen, destino] });
    this.render();
    return true;
  }

  // --------------------------------------------------------- crear / renombrar ----
  nuevo(modo, carpeta = this.carpetaDestino()) {
    for (let c = carpeta; c; c = FS.carpetaDe(c)) this.expandidas.add(c);
    this.edicion = { modo, padre: carpeta };
    this.render();
    this.#enlazarEdicion();
  }

  renombrar(ruta) {
    if (!ruta || !FS.existe(this.proyecto(), ruta)) return;
    this.edicion = { modo: "renombrar", ruta };
    this.render();
    this.#enlazarEdicion();
  }

  #enlazarEdicion() {
    const input = this.raiz.querySelector(".fila-input");
    if (!input) return;
    const error = this.raiz.querySelector(".fila-error");
    const py = this.proyecto();
    const edicion = this.edicion;
    const destino = (nombre) => (edicion.modo === "renombrar" ? FS.unir(FS.carpetaDe(edicion.ruta), nombre) : FS.unir(edicion.padre, nombre));
    const problema = (nombre) => {
      if (!nombre) return null;
      const m = FS.errorDeNombre(nombre);
      if (m) return m;
      const ruta = destino(nombre);
      if (ruta !== edicion.ruta && FS.existe(py, ruta)) return `Ya existe «${nombre}» en esta carpeta.`;
      return null;
    };
    let terminado = false;
    const cancelar = () => { if (terminado) return; terminado = true; this.edicion = null; this.render(); this.raiz.focus({ preventScroll: true }); };
    const aceptar = () => {
      if (terminado) return;
      const nombre = input.value.trim();
      if (!nombre || (edicion.modo === "renombrar" && nombre === FS.nombreBase(edicion.ruta))) return cancelar();
      const m = problema(nombre);
      if (m) { error.textContent = m; error.hidden = false; input.classList.add("invalido"); input.focus(); return; }
      terminado = true;
      const ruta = destino(nombre);
      let r;
      if (edicion.modo === "renombrar") r = FS.mover(py, edicion.ruta, ruta);
      else if (edicion.modo === "carpeta") r = FS.crearCarpeta(py, ruta);
      else r = FS.crearArchivo(py, ruta, codigoInicial(ruta));
      this.edicion = null;
      if (!r.ok) { this.render(); this.alCambiar({ origen: "aviso", error: r.error }); return; }
      if (edicion.modo === "renombrar") {
        if (this.expandidas.has(edicion.ruta)) { this.expandidas.delete(edicion.ruta); this.expandidas.add(ruta); }
        for (const c of [...this.expandidas]) if (FS.dentroDe(c, edicion.ruta) && c !== edicion.ruta) { this.expandidas.delete(c); this.expandidas.add(ruta + c.slice(edicion.ruta.length)); }
        this.seleccion = ruta;
        this.alCambiar({ origen: "explorador", movido: [edicion.ruta, ruta] });
      } else {
        if (edicion.modo === "carpeta") this.expandidas.add(ruta);
        this.seleccion = ruta;
        this.alCambiar({ origen: "explorador", creado: ruta });
      }
      this.render();
      if (edicion.modo === "archivo") this.alAbrir(ruta);
      else this.raiz.focus({ preventScroll: true });
    };
    input.addEventListener("input", () => { const m = problema(input.value.trim()); error.hidden = !m; error.textContent = m || ""; input.classList.toggle("invalido", Boolean(m)); });
    input.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter") { e.preventDefault(); aceptar(); }
      else if (e.key === "Escape") { e.preventDefault(); cancelar(); }
    });
    input.addEventListener("blur", () => { setTimeout(() => { if (!terminado && !input.classList.contains("invalido")) { if (input.value.trim()) aceptar(); else cancelar(); } else if (!terminado && input.classList.contains("invalido")) cancelar(); }, 0); });
  }

  // ------------------------------------------------------------------ borrar ----
  async eliminar(ruta) {
    const py = this.proyecto();
    if (!FS.existe(py, ruta)) return false;
    const esDir = FS.esCarpeta(py, ruta);
    const n = FS.archivosEn(py, ruta).length;
    const ok = await dialogo({
      titulo: `¿Eliminar «${FS.nombreBase(ruta)}»?`,
      mensaje: esDir ? (n ? `Se eliminará la carpeta y ${n === 1 ? "el archivo que contiene" : `los ${n} archivos que contiene`}.` : "Se eliminará la carpeta vacía.") : "Se eliminará el archivo.",
      botones: [{ texto: "Eliminar", valor: true, peligro: true }, { texto: "Cancelar", valor: false, cancelar: true }],
    });
    this.raiz.focus({ preventScroll: true });
    if (!ok) return false;
    const r = FS.borrar(py, ruta);
    if (!r.ok) { this.alCambiar({ origen: "aviso", error: r.error }); return false; }
    for (const c of [...this.expandidas]) if (FS.dentroDe(c, ruta)) this.expandidas.delete(c);
    this.seleccion = null;
    this.alBorrar(ruta, r.eliminado);
    this.alCambiar({ origen: "explorador", borrado: ruta });
    this.render();
    return true;
  }

  // --------------------------------------------------------- arrastrar y soltar ----
  #destinoDe(e) {
    const f = e.target.closest(".fila[data-ruta]");
    if (!f) return "";
    return f.dataset.tipo === "dir" ? f.dataset.ruta : FS.carpetaDe(f.dataset.ruta);
  }

  #limpiarDestino() { this.raiz.querySelectorAll(".destino").forEach((x) => x.classList.remove("destino")); this.raiz.classList.remove("destino-raiz", "soltar-archivos"); }

  #arrastrarSobre(e) {
    const externos = e.dataTransfer.types.includes("Files") && !e.dataTransfer.types.includes("text/plain");
    if (externos && !this.alSoltarArchivos) return;
    if (!externos && !e.dataTransfer.types.includes("text/plain")) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = externos ? "copy" : "move";
    if (externos) this.raiz.classList.add("soltar-archivos");
    this.#limpiarDestino();
    const f = e.target.closest(".fila[data-ruta]");
    const dir = this.#destinoDe(e);
    if (!f || dir === "") this.raiz.classList.add("destino-raiz");
    else (f.dataset.tipo === "dir" ? f : this.raiz.querySelector(`.fila[data-ruta="${CSS.escape(dir)}"]`))?.classList.add("destino");
  }

  #soltar(e) {
    e.preventDefault();
    this.#limpiarDestino();
    const origen = e.dataTransfer.getData("text/plain");
    if (!origen && e.dataTransfer.files?.length && this.alSoltarArchivos) {
      // Las entradas hay que pedirlas YA (dentro del evento): después el navegador las invalida.
      const entradas = [...(e.dataTransfer.items || [])].map((it) => (it.kind === "file" && it.webkitGetAsEntry ? it.webkitGetAsEntry() : null)).filter(Boolean);
      this.alSoltarArchivos({ entradas, archivos: [...e.dataTransfer.files], destino: this.#destinoDe(e) });
      return;
    }
    this.moverA(origen, this.#destinoDe(e));
  }
}
