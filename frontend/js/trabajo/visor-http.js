// Cliente HTTP de Trabajo (como Postman o Thunder Client).
// Cada colección es un archivo .http del proyecto (el mismo formato de la extensión REST Client), así se guarda con tu
// proyecto, va en git y funciona igual con la cuenta y con la carpeta de tu equipo (Conector):
//
//   @base = http://localhost:8000
//   ### Listar usuarios
//   GET {{base}}/usuarios?pagina=1
//   Authorization: Bearer {{token}}
//
//   ### Crear usuario
//   POST {{base}}/usuarios
//   Content-Type: application/json
//
//   {"nombre": "Ana"}
//
// Quién hace la petición (lo decide trabajo.js con enviar()): localhost → tu servidor de Trabajo o tu equipo con el
// Conector; internet → el puente seguro del servidor de CódigoCamp (sin CORS).
import { nombreBase } from "./fs.js";

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const METODOS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];
const RE_PETICION = new RegExp(`^(${METODOS.join("|")})\\s+(\\S+)(?:\\s+HTTP/[\\d.]+)?\\s*$`, "i");
const RE_URL_SOLA = /^(https?:\/\/|wss?:\/\/|\{\{|\/)\S*$/i;

/** Lee un archivo .http → { variables: [{nombre, valor}], peticiones: [{nombre, metodo, url, cabeceras: [{k, v, on}], cuerpo}] } */
export function parsearHttp(texto) {
  const variables = [], peticiones = [];
  const bloques = String(texto ?? "").replace(/\r\n/g, "\n").split(/^###.*$/m);
  const titulos = [...String(texto ?? "").replace(/\r\n/g, "\n").matchAll(/^###[ \t]*(.*)$/gm)].map((m) => m[1].trim());
  bloques.forEach((b, i) => {
    const lineas = b.split("\n");
    let j = 0, nombre = i === 0 ? "" : titulos[i - 1] || "";
    // variables y comentarios antes de la línea de la petición
    for (; j < lineas.length; j++) {
      const l = lineas[j].trim();
      const v = l.match(/^@([\w.-]+)\s*=\s*(.*)$/);
      if (v) { if (!variables.some((x) => x.nombre === v[1])) variables.push({ nombre: v[1], valor: v[2].trim() }); continue; }
      const nom = l.match(/^(?:#|\/\/)\s*@name\s+(.+)$/);
      if (nom) { nombre = nom[1].trim(); continue; }
      if (!l || l.startsWith("#") || l.startsWith("//")) continue;
      break;
    }
    if (j >= lineas.length) return;
    const primera = lineas[j].trim();
    const m = primera.match(RE_PETICION);
    if (!m && !RE_URL_SOLA.test(primera)) return;
    const p = { nombre: nombre || "", metodo: m ? m[1].toUpperCase() : "GET", url: m ? m[2] : primera, cabeceras: [], cuerpo: "" };
    j += 1;
    // líneas «?a=1» o «&b=2» que continúan la URL
    while (j < lineas.length && /^\s*[?&]/.test(lineas[j])) { p.url += lineas[j].trim(); j += 1; }
    for (; j < lineas.length; j++) {
      const l = lineas[j];
      if (!l.trim()) { j += 1; break; }
      const apagada = l.match(/^\s*#\s*([\w-]+)\s*:\s*(.*)$/);
      if (apagada) { p.cabeceras.push({ k: apagada[1], v: apagada[2], on: false }); continue; }
      if (/^\s*(#|\/\/)/.test(l)) continue;
      const c = l.match(/^\s*([^:\s][^:]*):\s?(.*)$/);
      if (c) p.cabeceras.push({ k: c[1].trim(), v: c[2], on: true });
    }
    p.cuerpo = lineas.slice(j).join("\n").replace(/\s+$/, "");
    if (!p.nombre) p.nombre = `${p.metodo} ${p.url.replace(/^https?:\/\/[^/]+/, "").replace(/^\{\{[\w.-]+\}\}/, "") || "/"}`.slice(0, 60);
    peticiones.push(p);
  });
  return { variables, peticiones };
}

/** Escribe la colección otra vez como archivo .http. */
export function serializarHttp({ variables = [], peticiones = [] }) {
  const partes = [];
  if (variables.length) partes.push(variables.filter((v) => v.nombre).map((v) => `@${v.nombre} = ${v.valor}`).join("\n"));
  for (const p of peticiones) {
    const cab = p.cabeceras.filter((c) => c.k.trim()).map((c) => `${c.on === false ? "# " : ""}${c.k.trim()}: ${c.v}`);
    partes.push([`### ${p.nombre || `${p.metodo} ${p.url}`}`, `${p.metodo} ${p.url}`, ...cab, ...(p.cuerpo.trim() ? ["", p.cuerpo.replace(/\s+$/, "")] : [])].join("\n"));
  }
  return partes.join("\n\n") + "\n";
}

/** Reemplaza {{variable}} y las dinámicas {{$timestamp}}, {{$guid}}, {{$randomInt min max}}, {{$isoDate}}. */
export function sustituir(texto, variables) {
  const mapa = new Map(variables.map((v) => [v.nombre, v.valor]));
  return String(texto ?? "").replace(/\{\{\s*([$\w.-]+)(?:\s+(-?\d+)\s+(-?\d+))?\s*\}\}/g, (todo, n, a, b) => {
    if (n === "$timestamp") return String(Math.floor(Date.now() / 1000));
    if (n === "$isoDate") return new Date().toISOString();
    if (n === "$guid" || n === "$uuid") return crypto.randomUUID?.() ?? `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
    if (n === "$randomInt") { const x = Number(a ?? 0), y = Number(b ?? 1000); return String(Math.floor(x + Math.random() * (y - x))); }
    return mapa.has(n) ? sustituir(mapa.get(n), variables.filter((v) => v.nombre !== n)) : todo;
  });
}

/** La petición lista para enviar: URL y cabeceras con variables, Content-Type puesto si el cuerpo es JSON. */
export function prepararPeticion(p, variables) {
  const url = sustituir(p.url, variables).trim();
  const cabeceras = p.cabeceras.filter((c) => c.on !== false && c.k.trim()).map((c) => [c.k.trim(), sustituir(c.v, variables)]);
  let cuerpo = METODOS.includes(p.metodo) && !["GET", "HEAD"].includes(p.metodo) ? sustituir(p.cuerpo, variables) : "";
  const ct = cabeceras.find(([k]) => k.toLowerCase() === "content-type")?.[1] || "";
  if (/multipart\/form-data/i.test(ct) && /^\s*\[/.test(cuerpo)) {
    try {
      const campos = JSON.parse(cuerpo);
      if (Array.isArray(campos)) {
        const frontera = `codigoCamp-${crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`}`;
        const partes = campos.filter((c) => c && typeof c === "object").map((c) => [
          `--${frontera}`,
          `Content-Disposition: form-data; name="${String(c.name || "campo").replace(/"/g, "")}"`,
          "",
          String(c.value ?? ""),
        ].join("\r\n")).join("\r\n");
        cuerpo = `${partes}\r\n--${frontera}--\r\n`;
        const i = cabeceras.findIndex(([k]) => k.toLowerCase() === "content-type");
        if (i >= 0) cabeceras[i][1] = `multipart/form-data; boundary=${frontera}`;
      }
    } catch { /* conserva el texto si no es JSON válido */ }
  }
  if (cuerpo && !cabeceras.some(([k]) => k.toLowerCase() === "content-type")) {
    try { JSON.parse(cuerpo); cabeceras.push(["Content-Type", "application/json"]); } catch { cabeceras.push(["Content-Type", "text/plain; charset=utf-8"]); }
  }
  return { metodo: p.metodo, url, cabeceras, cuerpo };
}

/** Comando curl equivalente (para copiar). */
export function comoCurl({ metodo, url, cabeceras, cuerpo }) {
  const s = (t) => `'${String(t).replace(/'/g, "'\\''")}'`;
  return [`curl -X ${metodo} ${s(url)}`, ...cabeceras.map(([k, v]) => `  -H ${s(`${k}: ${v}`)}`), ...(cuerpo ? [`  --data-raw ${s(cuerpo)}`] : [])].join(" \\\n");
}

/** Lo mismo con fetch de JavaScript. */
export function comoFetch({ metodo, url, cabeceras, cuerpo }) {
  const h = cabeceras.length ? `,\n  headers: {\n${cabeceras.map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n")}\n  }` : "";
  const b = cuerpo ? `,\n  body: ${/^\s*[[{]/.test(cuerpo) ? `JSON.stringify(${cuerpo.trim()})` : JSON.stringify(cuerpo)}` : "";
  return `const respuesta = await fetch(${JSON.stringify(url)}, {\n  method: ${JSON.stringify(metodo)}${h}${b}\n});\nconst datos = await respuesta.json();\nconsole.log(respuesta.status, datos);`;
}

/** Lo mismo con requests de Python. */
export function comoPython({ metodo, url, cabeceras, cuerpo }) {
  let json = null;
  try { json = cuerpo ? JSON.parse(cuerpo) : null; } catch { json = null; }
  const py = (v) => JSON.stringify(v, null, 4).replace(/\btrue\b/g, "True").replace(/\bfalse\b/g, "False").replace(/\bnull\b/g, "None");
  const lineas = ["import requests", "", `respuesta = requests.request(`, `    ${JSON.stringify(metodo)},`, `    ${JSON.stringify(url)},`];
  if (cabeceras.length) lineas.push(`    headers=${py(Object.fromEntries(cabeceras.filter(([k]) => !(json && /^content-type$/i.test(k)))))},`);
  if (json !== null) lineas.push(`    json=${py(json)},`); else if (cuerpo) lineas.push(`    data=${JSON.stringify(cuerpo)},`);
  lineas.push(")", "print(respuesta.status_code)", "print(respuesta.text)");
  return lineas.join("\n");
}

const CLAVE_HIST = "cc-http-historial";
function leerHistorial() { try { return JSON.parse(localStorage.getItem(CLAVE_HIST) || "[]"); } catch { return []; } }
function anotarHistorial(entrada) {
  const h = [entrada, ...leerHistorial().filter((x) => !(x.metodo === entrada.metodo && x.url === entrada.url && x.cuerpo === entrada.cuerpo))].slice(0, 40);
  try { localStorage.setItem(CLAVE_HIST, JSON.stringify(h)); } catch { /* lleno */ }
  return h;
}
const hace = (t) => { const s = Math.round((Date.now() - t) / 1000); return s < 60 ? "ahora" : s < 3600 ? `hace ${Math.round(s / 60)} min` : s < 86400 ? `hace ${Math.round(s / 3600)} h` : `hace ${Math.round(s / 86400)} d`; };

/** Tipo de cuerpo según el Content-Type (como Postman: ninguno, JSON, formulario o texto). */
function tipoCuerpo(p) {
  const ct = (p.cabeceras.find((c) => c.k.toLowerCase() === "content-type" && c.on !== false)?.v || "").toLowerCase();
  if (!p.cuerpo.trim() && !ct) return "ninguno";
  if (/graphql/.test(ct) || ct === "application/graphql") return "graphql";
  if (/multipart\/form-data/.test(ct)) return "multipart";
  if (/x-www-form-urlencoded/.test(ct)) return "form";
  if (/json/.test(ct) || (!ct && /^\s*[[{]/.test(p.cuerpo))) return "json";
  return "texto";
}

/** JSON con colores (sin librerías). */
export function jsonBonito(texto) {
  let obj;
  try { obj = JSON.parse(texto); } catch { return null; }
  const json = JSON.stringify(obj, null, 2);
  return esc(json).replace(/(&quot;(?:\\.|[^&\\]|&(?!quot;))*?&quot;)(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g, (m, cadena, dosPuntos, lit) => {
    if (cadena) return dosPuntos ? `<span class="vh-k">${cadena}</span>${dosPuntos}` : `<span class="vh-s">${cadena}</span>`;
    if (lit) return `<span class="vh-l">${m}</span>`;
    return `<span class="vh-n">${m}</span>`;
  });
}

const PLANTILLA = `@base = http://localhost:8000

### Probar que la API responde
GET {{base}}/

### Ejemplo con JSON
POST {{base}}/items
Content-Type: application/json

{
  "nombre": "Lápiz",
  "precio": 1500
}

### API pública de ejemplo
GET https://jsonplaceholder.typicode.com/todos/1
`;
export const plantillaHttp = () => PLANTILLA;

export class VisorHTTP {
  /**
   * @param {{ ruta?: string, titulo?: string, texto: string, guardar: (texto:string) => void, enviar: (peticion) => Promise<object>,
   *           botones?: {texto:string, titulo:string, fn:() => void}[], aviso?: (t:string, tipo?:string) => void }} o
   */
  constructor({ ruta = "", titulo = "", texto, guardar, enviar, abrirWebSocket, botones = [], aviso = () => {}, via = null }) {
    Object.assign(this, { ruta, titulo, texto, guardarTexto: guardar, enviarFn: enviar, abrirWebSocketFn: abrirWebSocket, botones, aviso, viaCtl: via });
    this.esImagen = true;
    this.especial = true;
    this.raiz = document.createElement("div");
    this.raiz.className = "vhttp";
    this.raiz.tabIndex = 0;
    this.raiz.hidden = true;
    this.ta = this.raiz;
    this.col = parsearHttp(texto);
    if (!this.col.peticiones.length) this.col.peticiones.push({ nombre: "Nueva petición", metodo: "GET", url: "{{base}}/", cabeceras: [], cuerpo: "" });
    this.sel = 0;
    this.pestana = "parametros";
    this.vistaResp = "bonito";
    this.respuestas = new Map();   // índice → respuesta
    this.verificar = true;
    this.controlEnvio = null;
    this.temporizadorEnvio = null;
    this.webSocket = null;
    this.#pintar();
    this.raiz.addEventListener("click", (e) => this.#clic(e));
    this.raiz.addEventListener("submit", (e) => {
      if (e.target.matches("[data-ws-form]")) return;
      e.preventDefault();
      this.#enviar();
    });
    this.raiz.addEventListener("input", (e) => this.#entrada(e));
    this.raiz.addEventListener("change", (e) => this.#entrada(e));
    this.raiz.addEventListener("toggle", (e) => { if (e.target.matches?.("[data-hist-det]")) this.histAbierto = e.target.open; }, true);
    this.raiz.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); this.#enviar(); }
      if (e.target.matches("textarea, input")) e.stopPropagation();
    });
  }

  get lenguaje() { return "HTTP"; }
  leer() { return this.texto; }
  establecer(texto) {
    if (texto === this.texto) return;
    this.texto = texto;
    this.col = parsearHttp(texto);
    if (!this.col.peticiones.length) this.col.peticiones.push({ nombre: "Nueva petición", metodo: "GET", url: "", cabeceras: [], cuerpo: "" });
    this.sel = Math.min(this.sel, this.col.peticiones.length - 1);
    this.#pintar();
  }
  renombrar(ruta) { this.ruta = ruta; this.#pintar(); }
  mostrar() { this.raiz.hidden = false; }
  ocultar() { this.raiz.hidden = true; }
  enfocar() { this.raiz.focus({ preventScroll: true }); }
  irALinea() {}
  destruir() { clearTimeout(this.tGuardar); this.webSocket?.close(1000, "Cliente cerrado"); this.raiz.remove(); }

  get actual() { return this.col.peticiones[this.sel]; }
  #guardar(repintarLista = false) {
    clearTimeout(this.tGuardar);
    this.tGuardar = setTimeout(() => { this.texto = serializarHttp(this.col); this.guardarTexto(this.texto); }, 350);
    if (repintarLista) this.#pintarLista();
  }

  // ------------------------------------------------------------------------------------------- dibujar ----
  #pintar() {
    this.raiz.innerHTML = `<aside class="vh-lado">
        <div class="vh-cab"><b title="${esc(this.titulo || this.ruta)}">⚡ ${esc(this.titulo || nombreBase(this.ruta))}</b><span class="vh-cab-btns">${this.botones.map((b, i) => `<button type="button" class="btn sm ghost" data-boton="${i}" title="${esc(b.titulo)}" aria-label="${esc(b.titulo)}">${esc(b.texto)}</button>`).join("")}</span></div>
        <div class="vh-lista" data-lista></div>
        <button type="button" class="btn sm" data-accion="nueva">＋ Nueva petición</button>
        <details class="vh-vars" ${this.col.variables.length ? "open" : ""}><summary>Variables <small>{{nombre}}</small></summary><div data-vars></div></details>
        <details class="vh-vars vh-hist" ${this.histAbierto ? "open" : ""} data-hist-det><summary>Historial <small data-hist-n></small></summary><div data-hist></div></details>
      </aside>
      <section class="vh-main">
        <form class="vh-linea" data-form>
          <select data-campo="metodo" class="vh-metodo m-${esc(this.actual.metodo)}" aria-label="Método">${METODOS.map((m) => `<option ${m === this.actual.metodo ? "selected" : ""}>${m}</option>`).join("")}</select>
          <input data-campo="url" class="vh-url" value="${esc(this.actual.url)}" placeholder="https://api.ejemplo.com/recurso · wss://api.ejemplo.com/socket" spellcheck="false" aria-label="Dirección">
          ${this.viaCtl ? `<select data-via class="vh-via-sel" title="Desde dónde sale la petición" aria-label="Enviar desde">${[["auto", "🔀 Automático"], ["servidor", "☁️ Nube"], ["equipo", "💻 Mi equipo"]].map(([v, t]) => `<option value="${v}" ${this.viaCtl.valor() === v ? "selected" : ""}>${t}</option>`).join("")}</select>` : ""}
          ${this.enviando === this.sel ? '<button type="button" class="btn peligro vh-enviar" data-accion="cancelar-envio">Cancelar ■</button>' : '<button type="submit" class="btn pri vh-enviar">Enviar ▶</button>'}
        </form>
        <div class="vh-nombre"><input data-campo="nombre" value="${esc(this.actual.nombre)}" aria-label="Nombre de la petición" placeholder="Nombre de la petición">
          <select class="btn sm ghost vh-codigo" data-codigo title="Copiar como código" aria-label="Copiar como código"><option value="">&lt;/&gt; Código</option><option value="curl">Copiar como curl</option><option value="fetch">Copiar como fetch (JS)</option><option value="python">Copiar como Python</option></select><button type="button" class="btn sm ghost" data-accion="duplicar" title="Duplicar">⧉</button><button type="button" class="btn sm ghost" data-accion="borrar" title="Borrar petición">🗑</button></div>
        <div class="vh-tabs" role="tablist">${[["parametros", "Parámetros"], ["cabeceras", "Encabezados"], ["cuerpo", "Cuerpo"], ["auth", "Autorización"], ["opciones", "Opciones"]].map(([k, t]) => `<button type="button" role="tab" data-pestana="${k}" class="${this.pestana === k ? "on" : ""}">${t}${k === "cabeceras" && this.actual.cabeceras.length ? ` <small>${this.actual.cabeceras.length}</small>` : ""}</button>`).join("")}</div>
        <div class="vh-panel" data-panel></div>
        <div class="vh-respuesta" data-respuesta></div>
      </section>`;
    this.#pintarLista();
    this.#pintarVars();
    this.#pintarHistorial();
    this.#pintarPanel();
    this.#pintarRespuesta();
  }
  #pintarLista() {
    const l = this.raiz.querySelector("[data-lista]");
    if (!l) return;
    l.innerHTML = this.col.peticiones.map((p, i) => { const r = this.respuestas.get(i); return `<button type="button" class="vh-item ${i === this.sel ? "on" : ""}" data-sel="${i}"><span class="vh-m m-${esc(p.metodo)}">${esc(p.metodo)}</span><b>${esc(p.nombre || p.url)}</b>${r ? `<small class="vh-st s${String(r.status || 0)[0]}">${r.status || "✕"}</small>` : ""}</button>`; }).join("");
  }
  #pintarHistorial() {
    const c = this.raiz.querySelector("[data-hist]");
    if (!c) return;
    const h = leerHistorial();
    this.raiz.querySelector("[data-hist-n]").textContent = h.length ? `(${h.length})` : "";
    c.innerHTML = h.length ? `${h.map((x, i) => `<button type="button" class="vh-item vh-hist-item" data-hist-i="${i}" title="${esc(x.url)}"><span class="vh-m m-${esc(x.metodo)}">${esc(x.metodo)}</span><b>${esc(x.url.replace(/^https?:\/\//, ""))}</b><small class="vh-st s${String(x.status || 0)[0]}">${x.status || "✕"}</small><i>${hace(x.t)}</i></button>`).join("")}
      <button type="button" class="btn sm ghost" data-accion="hist-borrar">Borrar historial</button>` : '<p class="vh-ayuda">Aquí quedan las últimas peticiones que envías.</p>';
  }
  #pintarVars() {
    const c = this.raiz.querySelector("[data-vars]");
    if (!c) return;
    c.innerHTML = `${this.col.variables.map((v, i) => `<div class="vh-kv"><input data-var="${i}" data-parte="nombre" value="${esc(v.nombre)}" placeholder="nombre"><input data-var="${i}" data-parte="valor" value="${esc(v.valor)}" placeholder="valor"><button type="button" class="vh-x" data-quitar-var="${i}" aria-label="Quitar">✕</button></div>`).join("")}
      <button type="button" class="btn sm ghost" data-accion="var-nueva">＋ Variable</button>`;
  }
  #kv(lista, tipo) {
    return `<div class="vh-tabla">${lista.map((x, i) => `<div class="vh-kv"><input type="checkbox" data-${tipo}="${i}" data-parte="on" ${x.on !== false ? "checked" : ""} aria-label="Usar"><input data-${tipo}="${i}" data-parte="k" value="${esc(x.k)}" placeholder="${tipo === "cab" ? "Encabezado" : "clave"}"><input data-${tipo}="${i}" data-parte="v" value="${esc(x.v)}" placeholder="valor"><button type="button" class="vh-x" data-quitar-${tipo}="${i}" aria-label="Quitar">✕</button></div>`).join("")}
      <button type="button" class="btn sm ghost" data-accion="${tipo}-nuevo">＋ ${tipo === "par" ? "Parámetro" : tipo === "form" ? "Campo" : "Encabezado"}</button></div>`;
  }
  #parametros() {
    const url = this.actual.url, i = url.indexOf("?");
    if (i < 0) return [];
    return url.slice(i + 1).split("&").filter(Boolean).map((par) => { const [k, ...v] = par.split("="); return { k: decodeURIComponent(k.replace(/\+/g, " ")), v: decodeURIComponent(v.join("=").replace(/\+/g, " ")), on: true }; });
  }
  #formulario() {
    return this.actual.cuerpo.split("&").filter(Boolean).map((par) => { const [k, ...v] = par.split("="); const d = (t) => { try { return decodeURIComponent(t.replace(/\+/g, " ")); } catch { return t; } }; return { k: d(k), v: d(v.join("=")), on: true }; });
  }
  #ponerFormulario(lista) {
    const enc = (t) => (/\{\{.*\}\}/.test(t) ? t : encodeURIComponent(t));
    this.actual.cuerpo = lista.filter((x) => x.on !== false && (x.k || x.v)).map((x) => `${enc(x.k)}=${enc(x.v)}`).join("&");
  }
  #ponerParametros(lista) {
    const base = this.actual.url.split("?")[0];
    const enc = (t) => (/\{\{.*\}\}/.test(t) ? t : encodeURIComponent(t));
    const qs = lista.filter((x) => x.on !== false && x.k).map((x) => `${enc(x.k)}=${enc(x.v)}`).join("&");
    this.actual.url = base + (qs ? `?${qs}` : "");
    const u = this.raiz.querySelector('[data-campo="url"]'); if (u) u.value = this.actual.url;
  }
  #auth() {
    const h = this.actual.cabeceras.find((c) => c.k.toLowerCase() === "authorization" && c.on !== false);
    if (!h) return { tipo: "ninguna" };
    const b = h.v.match(/^Bearer\s+(.*)$/i); if (b) return { tipo: "bearer", token: b[1] };
    const ba = h.v.match(/^Basic\s+(.*)$/i);
    if (ba) { let u = "", c = ""; try { const t = /\{\{/.test(ba[1]) ? ba[1] : atob(ba[1]); [u, ...c] = t.split(":"); c = c.join(":"); } catch { /* nada */ } return { tipo: "basic", usuario: u, clave: c }; }
    if (/^OAuth2\b/i.test(h.v)) return { tipo: "oauth", token: h.v.replace(/^OAuth2\s+/i, "") };
    return { tipo: "otra", valor: h.v };
  }
  #ponerAuth(a) {
    this.actual.cabeceras = this.actual.cabeceras.filter((c) => c.k.toLowerCase() !== "authorization");
    if (a.tipo === "bearer") this.actual.cabeceras.push({ k: "Authorization", v: `Bearer ${a.token || ""}`, on: true });
    else if (a.tipo === "basic") { const t = `${a.usuario || ""}:${a.clave || ""}`; this.actual.cabeceras.push({ k: "Authorization", v: `Basic ${/\{\{/.test(t) ? t : btoa(unescape(encodeURIComponent(t)))}`, on: true }); }
    else if (a.tipo === "oauth") this.actual.cabeceras.push({ k: "Authorization", v: `Bearer ${a.token || ""}`, on: true });
  }
  #pintarPanel() {
    const c = this.raiz.querySelector("[data-panel]");
    if (!c) return;
    const p = this.actual;
    if (this.pestana === "parametros") c.innerHTML = this.#kv(this.#parametros(), "par") + '<p class="vh-ayuda">Se agregan a la dirección después de «?». Puedes usar {{variables}}.</p>';
    else if (this.pestana === "cabeceras") c.innerHTML = this.#kv(p.cabeceras, "cab") + '<p class="vh-ayuda">Ejemplos: Content-Type: application/json · Accept: application/json. Para recibir eventos en vivo, usa Accept: text/event-stream en una petición GET. Desmarca uno para dejarlo guardado sin enviarlo.</p>';
    else if (this.pestana === "cuerpo") {
      const sinCuerpo = ["GET", "HEAD"].includes(p.metodo);
      const tc = tipoCuerpo(p);
      const tipos = [["ninguno", "Ninguno"], ["json", "JSON"], ["graphql", "GraphQL"], ["form", "x-www-form-urlencoded"], ["multipart", "Multipart"], ["texto", "Texto"]];
      const form = tc === "form" ? p.cuerpo.split("&").filter(Boolean).map((par) => { const [k, ...v] = par.split("="); const d = (t) => { try { return decodeURIComponent(t.replace(/\+/g, " ")); } catch { return t; } }; return { k: d(k), v: d(v.join("=")), on: true }; }) : [];
      c.innerHTML = `${sinCuerpo ? `<p class="vh-ayuda">Las peticiones ${p.metodo} no llevan cuerpo. Cambia a POST, PUT o PATCH para enviar datos.</p>` : ""}
        <div class="vh-tipos-cuerpo" role="radiogroup">${tipos.map(([v, t]) => `<label><input type="radio" name="vh-tc" value="${v}" data-tipo-cuerpo ${tc === v ? "checked" : ""} ${sinCuerpo ? "disabled" : ""}> ${t}</label>`).join("")}</div>
        ${tc === "form" ? this.#kv(form, "form") : tc === "ninguno" ? '<p class="vh-ayuda">Esta petición no envía cuerpo.</p>' : `<div class="vh-cuerpo-barra">${tc === "json" ? '<button type="button" class="btn sm ghost" data-accion="formatear">Dar formato al JSON</button>' : ""}<span class="vh-ayuda" data-json-estado></span></div>
        <textarea class="vh-cuerpo" data-campo="cuerpo" spellcheck="false" placeholder='${tc === "json" ? '{"nombre": "Ana"}' : "texto"}' ${sinCuerpo ? "disabled" : ""}>${esc(p.cuerpo)}</textarea>`}`;
      this.#estadoJson();
    } else if (this.pestana === "auth") {
      const a = this.#auth();
      c.innerHTML = `<div class="vh-auth"><label>Tipo <select data-auth="tipo">${[["ninguna", "Sin autorización"], ["bearer", "Bearer Token (JWT)"], ["oauth", "OAuth2 (token de acceso)"], ["basic", "Usuario y contraseña (Basic)"]].map(([v, t]) => `<option value="${v}" ${a.tipo === v ? "selected" : ""}>${t}</option>`).join("")}${a.tipo === "otra" ? '<option value="otra" selected>Otra (en Encabezados)</option>' : ""}</select></label>
        ${a.tipo === "bearer" ? `<label>Token <input data-auth="token" value="${esc(a.token)}" placeholder="eyJhbGciOi… o {{token}}" spellcheck="false"></label>` : ""}
        ${a.tipo === "oauth" ? `<label>Token de acceso <input data-auth="token" value="${esc(a.token)}" placeholder="{{oauth_token}}" spellcheck="false"></label><p class="vh-ayuda">Usa el token obtenido por tu proveedor OAuth2. Evita pegar secretos permanentes en colecciones compartidas.</p>` : ""}
        ${a.tipo === "basic" ? `<label>Usuario <input data-auth="usuario" value="${esc(a.usuario)}"></label><label>Contraseña <input data-auth="clave" type="password" value="${esc(a.clave)}"></label>` : ""}
        <p class="vh-ayuda">💡 Guarda el token en una variable (@token = …) para usarlo en todas las peticiones como {{token}}.</p></div>`;
    } else c.innerHTML = `<label class="vh-op"><input type="checkbox" data-verificar ${this.verificar ? "checked" : ""}> Verificar el certificado HTTPS (desactívalo solo para tu servidor de pruebas con certificado propio)</label>
      <p class="vh-ayuda"><b>Enviar desde</b> (junto al botón Enviar):</p>
      <ul class="vh-ayuda vh-lista-ayuda"><li><b>🔀 Automático</b>: a <b>localhost</b> va a tu servidor encendido en Trabajo (o a los archivos de la vista previa en localhost:5173); con tu equipo conectado, a tu computador. A <b>internet</b> sale por la nube de CódigoCamp (sin bloqueos CORS) o, si trabajas conectado a tu equipo, desde tu equipo.</li>
      <li><b>☁️ Nube</b>: siempre desde el servidor de CódigoCamp (no llega a redes internas, por seguridad).</li>
      <li><b>💻 Mi equipo</b>: siempre desde tu computador con el Conector, como curl en tu terminal (llega a tu localhost y a tu red).</li></ul>`;
  }
  #estadoJson() {
    const e = this.raiz.querySelector("[data-json-estado]");
    if (!e) return;
    const t = this.actual.cuerpo.trim();
    if (!t || /\{\{/.test(t)) { e.textContent = ""; return; }
    try { JSON.parse(t); e.textContent = "✓ JSON válido"; e.className = "vh-ayuda ok"; } catch (x) { e.textContent = t[0] === "{" || t[0] === "[" ? `✕ JSON con error: ${x.message}` : ""; e.className = "vh-ayuda mal"; }
  }
  #pintarRespuesta() {
    const c = this.raiz.querySelector("[data-respuesta]");
    if (!c) return;
    const r = this.respuestas.get(this.sel);
    if (this.enviando === this.sel && !r?.streaming) { c.innerHTML = '<div class="vh-esperando"><span class="vh-spin"></span>Enviando…</div>'; return; }
    if (!r) { c.innerHTML = '<div class="vh-vacio-caja"><span class="vh-vacio-ico" aria-hidden="true">⚡</span><b>Aquí verás la respuesta</b><p class="vh-ayuda">Escribe la dirección y pulsa <b>Enviar</b> (o Ctrl+Enter). Funciona en la nube (tu servidor de Trabajo en localhost y APIs de internet) y conectado a tu equipo (tu localhost y tu red).</p></div>'; return; }
    if (r.websocket) {
      c.innerHTML = `<div class="vh-resp-cab"><span class="vh-st s2">${r.conectado ? "WebSocket conectado" : "WebSocket cerrado"}</span><span>${esc(r.via || "Conexión desde este navegador")}</span>
        <button type="button" class="btn sm peligro" data-accion="ws-cerrar" ${r.conectado ? "" : "disabled"}>Cerrar</button></div>
        ${r.errorStream ? `<p class="vh-error">${esc(r.errorStream)}</p>` : ""}
        <pre class="vh-pre vh-ws-mensajes" aria-live="polite">${esc(r.texto || "Esperando mensajes…")}</pre>
        <form class="vh-ws-enviar" data-ws-form><input data-ws-mensaje autocomplete="off" placeholder="Mensaje de texto" aria-label="Mensaje WebSocket"><button class="btn pri sm" type="submit" ${r.conectado ? "" : "disabled"}>Enviar</button></form>
        <p class="vh-ayuda">El navegador no permite encabezados HTTP personalizados en WebSocket; usa el selector Sec-WebSocket-Protocol si el servidor lo requiere.</p>`;
      return;
    }
    if (r.error) { c.innerHTML = `<div class="vh-error"><b>No hubo respuesta</b><p>${esc(r.error)}</p></div>`; return; }
    const tipo = (r.cabeceras.find(([k]) => k.toLowerCase() === "content-type")?.[1] || "").toLowerCase();
    const texto = r.texto;
    const bonito = /json/.test(tipo) || /^\s*[[{]/.test(texto) ? jsonBonito(texto) : null;
    const esImg = /^image\//.test(tipo), esHtml = /html/.test(tipo);
    const cuerpo = this.vistaResp === "cabeceras"
      ? `<table class="vh-cabs">${r.cabeceras.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</table>`
      : this.vistaResp === "vista" && esImg ? `<div class="vh-img"><img src="${r.urlImg}" alt="Imagen de la respuesta"></div>`
        : this.vistaResp === "vista" && esHtml ? `<iframe class="vh-iframe" sandbox="" srcdoc="${esc(texto)}" title="Vista de la respuesta"></iframe>`
          : this.vistaResp === "bonito" && bonito ? `<pre class="vh-pre">${bonito}</pre>` : `<pre class="vh-pre">${esc(texto.length > 400000 ? texto.slice(0, 400000) + "\n… (recortado)" : texto)}</pre>`;
    c.innerHTML = `<div class="vh-resp-cab"><span class="vh-st s${String(r.status)[0]}">${r.status} ${esc(r.razon || "")}</span><span>${r.streaming ? "● En vivo" : `⏱ ${r.ms} ms`}</span><span>📦 ${tamano(r.bytes)}</span><span class="vh-via" title="Quién hizo la petición">${esc(r.via)}</span>${r.errorStream ? `<span class="vh-ayuda mal">${esc(r.errorStream)}</span>` : ""}${r.truncado ? '<span class="vh-ayuda mal">Respuesta recortada (muy grande)</span>' : ""}
        <span class="vh-resp-tabs">${[["bonito", "Bonito"], ["crudo", "Crudo"], ...(esImg || esHtml ? [["vista", "Vista"]] : []), ["cabeceras", `Encabezados ${r.cabeceras.length}`]].map(([k, t]) => `<button type="button" data-vresp="${k}" class="${this.vistaResp === k ? "on" : ""}">${t}</button>`).join("")}
        <button type="button" data-accion="copiar-resp" title="Copiar la respuesta">⧉</button></span></div>${cuerpo}`;
  }

  // -------------------------------------------------------------------------------------- acciones ----
  async #enviar() {
    if (this.enviando !== null && this.enviando !== undefined) return;
    const i = this.sel;
    const pet = prepararPeticion(this.actual, this.col.variables);
    if (/^wss?:\/\//i.test(pet.url)) {
      await this.#abrirWebSocket(i, pet);
      return;
    }
    if (!/^https?:\/\//i.test(pet.url)) { this.respuestas.set(i, { error: /\{\{/.test(pet.url) ? `Falta definir una variable de la dirección: ${pet.url.match(/\{\{[^}]+\}\}/)[0]}` : "La dirección debe empezar con http:// o https://" }); this.#pintarRespuesta(); return; }
    this.enviando = i;
    this.controlEnvio = new AbortController();
    const streamSSE = pet.metodo === "GET" && pet.cabeceras.some(([k, v]) => k.toLowerCase() === "accept" && /text\/event-stream/i.test(v));
    this.temporizadorEnvio = setTimeout(() => this.controlEnvio?.abort("timeout"), streamSSE ? 330000 : 30000);
    this.#pintar();
    const inicio = performance.now();
    try {
      const r = await this.enviarFn({ ...pet, verificar: this.verificar, signal: this.controlEnvio.signal });
      const tipo = (r.cabeceras.find(([k]) => k.toLowerCase() === "content-type")?.[1] || "");
      if (r.stream) {
        const lector = r.stream.getReader(), dec = new TextDecoder();
        let texto = "", bytes = 0, ultimaPintada = 0;
        const actualizar = (streaming) => {
          this.respuestas.set(i, { ...r, bytes, texto, streaming, ms: Math.round(performance.now() - inicio) });
          const ahora = performance.now();
          if (this.sel === i && (!streaming || ahora - ultimaPintada >= 500)) {
            ultimaPintada = ahora;
            this.#pintarRespuesta();
          }
        };
        actualizar(true);
        for (;;) {
          const { value, done } = await lector.read();
          if (done) break;
          bytes += value.byteLength;
          texto += dec.decode(value, { stream: true });
          actualizar(true);
        }
        texto += dec.decode();
        actualizar(false);
      } else {
        const bytes = r.cuerpo instanceof Uint8Array ? r.cuerpo : new Uint8Array(r.cuerpo || []);
        const viejo = this.respuestas.get(i); if (viejo?.urlImg) URL.revokeObjectURL(viejo.urlImg);
        this.respuestas.set(i, { ...r, bytes: bytes.length, texto: new TextDecoder().decode(bytes), ms: r.ms ?? Math.round(performance.now() - inicio),
          urlImg: /^image\//i.test(tipo) ? URL.createObjectURL(new Blob([bytes], { type: tipo })) : null });
      }
      if (this.vistaResp === "vista" && !/^image\/|html/i.test(tipo)) this.vistaResp = "bonito";
      anotarHistorial({ metodo: this.actual.metodo, url: this.actual.url, cabeceras: this.actual.cabeceras, cuerpo: this.actual.cuerpo, status: r.status, ms: r.ms, t: Date.now() });
    } catch (e) {
      const cancelada = e?.name === "AbortError" || this.controlEnvio?.signal.aborted;
      const parcial = this.respuestas.get(i);
      if (parcial?.streaming) this.respuestas.set(i, { ...parcial, streaming: false, errorStream: cancelada ? "Flujo cancelado." : e.message || String(e) });
      else this.respuestas.set(i, { error: cancelada ? "Petición cancelada o agotó el tiempo de espera." : e.message || String(e) });
      anotarHistorial({ metodo: this.actual.metodo, url: this.actual.url, cabeceras: this.actual.cabeceras, cuerpo: this.actual.cuerpo, status: 0, t: Date.now() });
    }
    clearTimeout(this.temporizadorEnvio);
    this.temporizadorEnvio = null;
    this.controlEnvio = null;
    this.#pintarHistorial();
    this.enviando = null;
    if (this.sel === i) this.#pintar();
    this.#pintarLista();
  }
  async #abrirWebSocket(i, pet) {
    if (this.webSocket) this.webSocket.close(1000, "Nueva conexión");
    const subprotocolos = pet.cabeceras.filter(([k]) => k.toLowerCase() === "sec-websocket-protocol")
      .flatMap(([, v]) => v.split(",").map((x) => x.trim()).filter(Boolean));
    if (pet.cabeceras.some(([k]) => ["authorization", "cookie"].includes(k.toLowerCase()))) {
      this.respuestas.set(i, { error: "Por seguridad, el navegador no permite enviar Authorization o Cookie como encabezados WebSocket. Usa un token de subprotocolo si tu servidor lo admite." });
      this.#pintarRespuesta();
      return;
    }
    this.enviando = i;
    this.#pintar();
    try {
      const ws = this.abrirWebSocketFn
        ? await this.abrirWebSocketFn({ url: pet.url, protocolos: subprotocolos })
        : new WebSocket(pet.url, subprotocolos);
      this.webSocket = ws;
      const agregarTexto = (anterior, nuevo) => `${anterior || ""}${nuevo}`.slice(-200000);
      const estado = (cambios = {}) => {
        const anterior = this.respuestas.get(i) || {};
        this.respuestas.set(i, { ...anterior, websocket: true, conectado: ws.readyState === WebSocket.OPEN, texto: anterior.texto || "", via: ws.__ccVia || "Conexión WebSocket desde este navegador", ...cambios });
        if (this.sel === i) this.#pintarRespuesta();
        this.#pintarLista();
      };
      estado({ texto: `Conectando a ${pet.url}…\n` });
      ws.addEventListener("open", () => estado({ conectado: true, texto: `Conectado a ${pet.url}\n` }));
      ws.addEventListener("message", (e) => {
        const actual = this.respuestas.get(i) || {};
        const mensaje = typeof e.data === "string" ? e.data : `[mensaje binario: ${e.data?.size ?? e.data?.byteLength ?? 0} bytes]`;
        estado({ conectado: true, texto: agregarTexto(actual.texto, `${mensaje}\n`) });
      });
      ws.addEventListener("error", () => estado({ conectado: false, errorStream: "No se pudo completar la conexión WebSocket." }));
      ws.addEventListener("close", (e) => {
        estado({ conectado: false, errorStream: e.code === 1000 ? "" : `Conexión cerrada (${e.code})${e.reason ? `: ${e.reason}` : ""}` });
        if (this.webSocket === ws) this.webSocket = null;
      });
    } catch (e) {
      this.respuestas.set(i, { error: e.message || String(e) });
    }
    this.enviando = null;
    this.#pintar();
  }
  #clic(e) {
    const t = e.target.closest("[data-boton],[data-sel],[data-pestana],[data-accion],[data-vresp],[data-quitar-par],[data-quitar-cab],[data-quitar-var],[data-quitar-form],[data-hist-i]");
    if (!t) return;
    if (t.dataset.sel !== undefined) { this.sel = Number(t.dataset.sel); this.#pintar(); return; }
    if (t.dataset.histI !== undefined) {
      const x = leerHistorial()[Number(t.dataset.histI)];
      if (!x) return;
      this.col.peticiones.push({ nombre: `${x.metodo} ${x.url.replace(/^https?:\/\/[^/]+/, "") || "/"}`.slice(0, 60), metodo: x.metodo, url: x.url, cabeceras: structuredClone(x.cabeceras || []), cuerpo: x.cuerpo || "" });
      this.sel = this.col.peticiones.length - 1; this.histAbierto = true; this.#guardar(); this.#pintar(); return;
    }
    if (t.dataset.quitarForm !== undefined) { const l = this.#formulario(); l.splice(Number(t.dataset.quitarForm), 1); this.#ponerFormulario(l); this.#guardar(); this.#pintarPanel(); return; }
    if (t.dataset.boton !== undefined) { this.botones[Number(t.dataset.boton)]?.fn(); return; }
    if (t.dataset.pestana) { this.pestana = t.dataset.pestana; this.#pintar(); return; }
    if (t.dataset.vresp) { this.vistaResp = t.dataset.vresp; this.#pintarRespuesta(); return; }
    if (t.dataset.quitarPar !== undefined) { const l = this.#parametros(); l.splice(Number(t.dataset.quitarPar), 1); this.#ponerParametros(l); this.#guardar(); this.#pintarPanel(); return; }
    if (t.dataset.quitarCab !== undefined) { this.actual.cabeceras.splice(Number(t.dataset.quitarCab), 1); this.#guardar(); this.#pintar(); return; }
    if (t.dataset.quitarVar !== undefined) { this.col.variables.splice(Number(t.dataset.quitarVar), 1); this.#guardar(); this.#pintarVars(); return; }
    const a = t.dataset.accion;
    if (a === "cancelar-envio") { this.controlEnvio?.abort("cancel"); this.aviso("Cancelando petición…"); }
    else if (a === "ws-cerrar") { this.webSocket?.close(1000, "Cerrado desde Trabajo"); this.webSocket = null; }
    else if (a === "nueva") { this.col.peticiones.push({ nombre: "Nueva petición", metodo: "GET", url: this.col.variables.some((v) => v.nombre === "base") ? "{{base}}/" : "http://localhost:8000/", cabeceras: [], cuerpo: "" }); this.sel = this.col.peticiones.length - 1; this.#guardar(); this.#pintar(); this.raiz.querySelector('[data-campo="url"]')?.focus(); }
    else if (a === "duplicar") { this.col.peticiones.splice(this.sel + 1, 0, structuredClone({ ...this.actual, nombre: `${this.actual.nombre} (copia)` })); this.sel += 1; this.#guardar(); this.#pintar(); }
    else if (a === "borrar") { if (this.col.peticiones.length > 1) { this.col.peticiones.splice(this.sel, 1); this.respuestas.clear(); this.sel = Math.max(0, this.sel - 1); this.#guardar(); this.#pintar(); } }
    else if (a === "par-nuevo") { const l = this.#parametros(); l.push({ k: "parametro", v: "", on: true }); this.#ponerParametros(l); this.#guardar(); this.#pintarPanel(); }
    else if (a === "cab-nuevo") { this.actual.cabeceras.push({ k: "", v: "", on: true }); this.#guardar(); this.#pintarPanel(); this.raiz.querySelector(`[data-cab="${this.actual.cabeceras.length - 1}"][data-parte="k"]`)?.focus(); }
    else if (a === "var-nueva") { this.col.variables.push({ nombre: this.col.variables.length ? "" : "base", valor: this.col.variables.length ? "" : "http://localhost:8000" }); this.#guardar(); this.#pintarVars(); }
    else if (a === "formatear") { try { this.actual.cuerpo = JSON.stringify(JSON.parse(this.actual.cuerpo), null, 2); this.#guardar(); this.#pintarPanel(); } catch (x) { this.aviso(`El cuerpo no es JSON válido: ${x.message}`, "error"); } }
    else if (a === "curl") navigator.clipboard?.writeText(comoCurl(prepararPeticion(this.actual, this.col.variables))).then(() => this.aviso("Comando curl copiado."));
    else if (a === "hist-borrar") { try { localStorage.removeItem(CLAVE_HIST); } catch { /* nada */ } this.histAbierto = true; this.#pintarHistorial(); }
    else if (a === "form-nuevo") { const l = this.#formulario(); l.push({ k: `campo${l.length + 1}`, v: "", on: true }); this.#ponerFormulario(l); this.#guardar(); this.#pintarPanel(); }
    else if (a === "copiar-resp") { const r = this.respuestas.get(this.sel); if (r?.texto !== undefined) navigator.clipboard?.writeText(r.texto).then(() => this.aviso("Respuesta copiada.")); }
  }
  #entrada(e) {
    const el = e.target;
    if (el.matches("[data-ws-form]") && e.type === "submit") {
      e.preventDefault();
      const mensaje = this.raiz.querySelector("[data-ws-mensaje]");
      if (this.webSocket?.readyState === WebSocket.OPEN && mensaje?.value) {
        if (new TextEncoder().encode(mensaje.value).byteLength > 65536) {
          this.aviso("El mensaje supera el límite de 64 KB.", "error");
          return;
        }
        this.webSocket.send(mensaje.value);
        const r = this.respuestas.get(this.sel) || {};
        this.respuestas.set(this.sel, { ...r, texto: `${r.texto || ""}→ ${mensaje.value}\n`.slice(-200000) });
        mensaje.value = "";
        this.#pintarRespuesta();
      }
      return;
    }
    if (e.type === "change" && !el.matches("select, input[type=checkbox]")) return;
    const campo = el.dataset.campo;
    if (campo) {
      this.actual[campo] = el.value;
      if (campo === "metodo") { el.className = `vh-metodo m-${el.value}`; this.#guardar(true); if (this.pestana === "cuerpo") this.#pintarPanel(); return; }
      if (campo === "cuerpo") this.#estadoJson();
      if (campo === "url" && this.pestana === "parametros" && e.type === "input") { clearTimeout(this.tPar); this.tPar = setTimeout(() => { if (document.activeElement === el) { const p = this.raiz.querySelector("[data-panel]"); if (p) p.innerHTML = this.#kv(this.#parametros(), "par") + '<p class="vh-ayuda">Se agregan a la dirección después de «?». Puedes usar {{variables}}.</p>'; } }, 400); }
      this.#guardar(campo === "nombre" || campo === "url"); return;
    }
    if (el.dataset.par !== undefined) { const l = this.#parametros(); const x = l[Number(el.dataset.par)]; if (!x) return; if (el.dataset.parte === "on") x.on = el.checked; else x[el.dataset.parte] = el.value; this.#ponerParametros(el.dataset.parte === "on" && !el.checked ? l.filter((y) => y !== x) : l); this.#guardar(); if (el.dataset.parte === "on") this.#pintarPanel(); return; }
    if (el.dataset.cab !== undefined) { const x = this.actual.cabeceras[Number(el.dataset.cab)]; if (!x) return; if (el.dataset.parte === "on") x.on = el.checked; else x[el.dataset.parte] = el.value; this.#guardar(); return; }
    if (el.dataset.var !== undefined) { const x = this.col.variables[Number(el.dataset.var)]; if (x) { x[el.dataset.parte] = el.value.replace(el.dataset.parte === "nombre" ? /[^\w.-]/g : /\n/g, ""); this.#guardar(); } return; }
    if (el.dataset.auth) {
      const a = { ...this.#auth(), tipo: this.raiz.querySelector('[data-auth="tipo"]').value };
      for (const k of ["token", "usuario", "clave"]) { const i = this.raiz.querySelector(`[data-auth="${k}"]`); if (i) a[k] = i.value; }
      this.#ponerAuth(a); this.#guardar();
      if (el.dataset.auth === "tipo") this.#pintarPanel();
      return;
    }
    if (el.matches("[data-verificar]")) this.verificar = el.checked;
    if (el.matches("[data-hist-det]")) this.histAbierto = el.open;
    if (el.matches("[data-codigo]") && el.value) {
      const pet = prepararPeticion(this.actual, this.col.variables);
      const txt = el.value === "fetch" ? comoFetch(pet) : el.value === "python" ? comoPython(pet) : comoCurl(pet);
      navigator.clipboard?.writeText(txt).then(() => this.aviso(`Copiado como ${el.options[el.selectedIndex].text.replace("Copiar como ", "")}.`));
      el.value = ""; return;
    }
    if (el.matches("[data-tipo-cuerpo]") && e.type === "change") {
      const v = el.value, p = this.actual;
      p.cabeceras = p.cabeceras.filter((c) => c.k.toLowerCase() !== "content-type");
      if (v === "ninguno") p.cuerpo = "";
      else if (v === "json") { p.cabeceras.push({ k: "Content-Type", v: "application/json", on: true }); if (!/^\s*[[{]/.test(p.cuerpo)) p.cuerpo = "{\n  \n}"; }
      else if (v === "form") { p.cabeceras.push({ k: "Content-Type", v: "application/x-www-form-urlencoded", on: true }); if (/^\s*[[{]/.test(p.cuerpo)) { try { p.cuerpo = new URLSearchParams(Object.entries(JSON.parse(p.cuerpo)).map(([k, x]) => [k, typeof x === "object" ? JSON.stringify(x) : String(x)])).toString(); } catch { p.cuerpo = ""; } } }
      else if (v === "graphql") { p.cabeceras.push({ k: "Content-Type", v: "application/json", on: true }); p.cabeceras.push({ k: "Accept", v: "application/json", on: true }); if (!p.cuerpo.trim()) p.cuerpo = '{\n  "query": "query { usuarios { id nombre } }",\n  "variables": {}\n}'; }
      else if (v === "multipart") { p.cabeceras.push({ k: "Content-Type", v: "multipart/form-data", on: true }); if (!p.cuerpo.trim()) p.cuerpo = '[\n  { "name": "campo", "value": "texto" }\n]'; }
      else p.cabeceras.push({ k: "Content-Type", v: "text/plain; charset=utf-8", on: true });
      this.#guardar(); this.#pintar(); return;
    }
    if (el.dataset.form !== undefined) { const l = this.#formulario(); const x = l[Number(el.dataset.form)]; if (!x) return; if (el.dataset.parte === "on") x.on = el.checked; else x[el.dataset.parte] = el.value; this.#ponerFormulario(el.dataset.parte === "on" && !el.checked ? l.filter((y) => y !== x) : l); this.#guardar(); if (el.dataset.parte === "on") this.#pintarPanel(); return; }
    if (el.matches("[data-via]") && this.viaCtl) { this.viaCtl.cambiar(el.value); this.aviso(el.value === "equipo" ? "Las peticiones saldrán desde tu equipo (Conector)." : el.value === "servidor" ? "Las peticiones saldrán desde la nube de CódigoCamp." : "Automático: se elige el mejor camino para cada dirección."); }
  }
}

function tamano(n) { return n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(2)} MB`; }
