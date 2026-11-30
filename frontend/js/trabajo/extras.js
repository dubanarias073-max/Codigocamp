// Trabajo: plantillas de proyecto, historial de versiones y «Programar en pareja».
// trabajo.js le pasa un puente con lo que necesita (proyecto, poner archivos, abrir, diff…).
import { api, esc } from "/js/app.js";

function ventana(titulo, clase = "") {
  const d = document.createElement("dialog");
  d.className = `tx-dlg ${clase}`;
  d.innerHTML = `<header><h2>${titulo}</h2><button type="button" class="tx-x" data-cerrar aria-label="Cerrar">✕</button></header><div class="tx-cuerpo"></div>`;
  document.body.appendChild(d);
  d.showModal();
  d.addEventListener("close", () => d.remove());
  d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-cerrar]")) d.close(); });
  return [d, d.querySelector(".tx-cuerpo")];
}

// ------------------------------------------------------------------------------------- plantillas ----
const PLANTILLAS = [
  { id: "web", emoji: "🌐", nombre: "Página web", desc: "HTML + CSS + JavaScript listos con la vista previa.", abrir: "index.html", archivos: {
    "index.html": `<!doctype html>\n<html lang="es">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>Mi página</title>\n  <link rel="stylesheet" href="estilos.css">\n</head>\n<body>\n  <header>\n    <h1>¡Hola, mundo! 👋</h1>\n    <p>Edita <code>index.html</code>, <code>estilos.css</code> y <code>app.js</code>.</p>\n  </header>\n  <main>\n    <button id="boton">Haz clic</button>\n    <p id="contador">Clics: 0</p>\n  </main>\n  <script src="app.js"></script>\n</body>\n</html>\n`,
    "estilos.css": `* { box-sizing: border-box; }\nbody { margin: 0; font-family: system-ui, sans-serif; background: #0f172a; color: #e2e8f0; display: grid; place-items: center; min-height: 100vh; text-align: center; }\nbutton { font: inherit; padding: 12px 22px; border: 0; border-radius: 12px; background: #58cc02; color: #fff; cursor: pointer; }\nbutton:active { transform: translateY(2px); }\n`,
    "app.js": `let clics = 0;\nconst boton = document.getElementById("boton");\nconst contador = document.getElementById("contador");\n\nboton.addEventListener("click", () => {\n  clics++;\n  contador.textContent = \`Clics: \${clics}\`;\n});\n` } },
  { id: "python", emoji: "🐍", nombre: "Programa en Python", desc: "Un programa de consola con funciones y un menú.", abrir: "main.py", archivos: {
    "main.py": `"""Mi programa en Python."""\n\n\ndef saludar(nombre):\n    return f"¡Hola, {nombre}!"\n\n\ndef main():\n    nombre = input("¿Cómo te llamas? ")\n    print(saludar(nombre))\n\n\nif __name__ == "__main__":\n    main()\n`,
    "README.md": "# Mi programa en Python\n\nEjecútalo con ▶ o en la terminal: `python main.py`\n" } },
  { id: "flask", emoji: "🧪", nombre: "API con Flask", desc: "Servidor web en Python con rutas JSON y una página.", abrir: "app.py", archivos: {
    "app.py": `from flask import Flask, jsonify, request\n\napp = Flask(__name__)\ntareas = [{"id": 1, "titulo": "Aprender Flask", "hecha": False}]\n\n\n@app.get("/")\ndef inicio():\n    return "<h1>Mi API con Flask</h1><p>Prueba <a href='/api/tareas'>/api/tareas</a></p>"\n\n\n@app.get("/api/tareas")\ndef listar():\n    return jsonify(tareas)\n\n\n@app.post("/api/tareas")\ndef crear():\n    datos = request.get_json() or {}\n    tarea = {"id": len(tareas) + 1, "titulo": datos.get("titulo", "Sin título"), "hecha": False}\n    tareas.append(tarea)\n    return jsonify(tarea), 201\n\n\nif __name__ == "__main__":\n    app.run(debug=True)\n`,
    "requirements.txt": "flask\n",
    "pruebas.http": "### Listar\nGET http://localhost:5000/api/tareas\n\n### Crear\nPOST http://localhost:5000/api/tareas\nContent-Type: application/json\n\n{\"titulo\": \"Practicar\"}\n" } },
  { id: "fastapi", emoji: "⚡", nombre: "API con FastAPI", desc: "API moderna en Python con documentación automática (/docs).", abrir: "main.py", archivos: {
    "main.py": `from fastapi import FastAPI\nfrom pydantic import BaseModel\n\napp = FastAPI(title="Mi API")\n\n\nclass Tarea(BaseModel):\n    titulo: str\n    hecha: bool = False\n\n\ntareas: list[Tarea] = [Tarea(titulo="Aprender FastAPI")]\n\n\n@app.get("/tareas")\ndef listar():\n    return tareas\n\n\n@app.post("/tareas", status_code=201)\ndef crear(tarea: Tarea):\n    tareas.append(tarea)\n    return tarea\n`,
    "requirements.txt": "fastapi\nuvicorn\n", "README.md": "# Mi API con FastAPI\n\nEn la terminal: `fastapi dev main.py` y abre /docs\n" } },
  { id: "express", emoji: "🟩", nombre: "API con Node + Express", desc: "Servidor en JavaScript con Express.", abrir: "index.js", archivos: {
    "index.js": `import express from "express";\n\nconst app = express();\napp.use(express.json());\nconst tareas = [{ id: 1, titulo: "Aprender Express", hecha: false }];\n\napp.get("/", (req, res) => res.send("<h1>Mi API con Express</h1>"));\napp.get("/api/tareas", (req, res) => res.json(tareas));\napp.post("/api/tareas", (req, res) => {\n  const tarea = { id: tareas.length + 1, titulo: req.body.titulo ?? "Sin título", hecha: false };\n  tareas.push(tarea);\n  res.status(201).json(tarea);\n});\n\napp.listen(3000, () => console.log("Servidor en http://localhost:3000"));\n`,
    "package.json": `{\n  "name": "mi-api",\n  "type": "module",\n  "scripts": { "start": "node index.js" },\n  "dependencies": { "express": "^4.19.2" }\n}\n` } },
  { id: "react", emoji: "⚛️", nombre: "App con React", desc: "Componentes con estado, lista y formulario.", abrir: "src/App.jsx", archivos: {
    "index.html": `<!doctype html>\n<html lang="es">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Mi app React</title></head>\n<body>\n  <div id="root"></div>\n  <script type="module" src="/src/main.jsx"></script>\n</body>\n</html>\n`,
    "src/main.jsx": `import React from "react";\nimport { createRoot } from "react-dom/client";\nimport App from "./App.jsx";\nimport "./App.css";\n\ncreateRoot(document.getElementById("root")).render(<App />);\n`,
    "src/App.jsx": `import { useState } from "react";\n\nexport default function App() {\n  const [tareas, setTareas] = useState(["Aprender React"]);\n  const [texto, setTexto] = useState("");\n\n  function agregar(e) {\n    e.preventDefault();\n    if (!texto.trim()) return;\n    setTareas([...tareas, texto.trim()]);\n    setTexto("");\n  }\n\n  return (\n    <main>\n      <h1>Mis tareas ⚛️</h1>\n      <form onSubmit={agregar}>\n        <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nueva tarea" />\n        <button>Agregar</button>\n      </form>\n      <ul>{tareas.map((t, i) => <li key={i}>{t}</li>)}</ul>\n    </main>\n  );\n}\n`,
    "src/App.css": `body { font-family: system-ui, sans-serif; background: #0f172a; color: #e2e8f0; display: grid; place-items: center; min-height: 100vh; margin: 0; }\nform { display: flex; gap: 8px; }\ninput, button { font: inherit; padding: 8px 12px; border-radius: 8px; border: 0; }\nbutton { background: #1cb0f6; color: #fff; }\n`,
    "package.json": `{\n  "name": "mi-app-react",\n  "type": "module",\n  "dependencies": { "react": "^18.3.1", "react-dom": "^18.3.1" }\n}\n` } },
  { id: "juego", emoji: "🎮", nombre: "Juego en canvas", desc: "Un juego simple con JavaScript: mueve el personaje y atrapa estrellas.", abrir: "juego.js", archivos: {
    "index.html": `<!doctype html>\n<html lang="es">\n<head><meta charset="utf-8"><title>Mi juego</title>\n<style>body{margin:0;background:#020617;display:grid;place-items:center;min-height:100vh;color:#fff;font-family:system-ui}canvas{background:#0f172a;border-radius:12px}</style></head>\n<body>\n  <p>Usa las flechas ⬅️ ➡️ ⬆️ ⬇️ · Puntos: <b id="puntos">0</b></p>\n  <canvas id="lienzo" width="480" height="320"></canvas>\n  <script src="juego.js"></script>\n</body>\n</html>\n`,
    "juego.js": `const lienzo = document.getElementById("lienzo");\nconst ctx = lienzo.getContext("2d");\nconst jugador = { x: 240, y: 160, r: 14, vel: 4 };\nlet estrella = nuevaEstrella();\nlet puntos = 0;\nconst teclas = {};\n\naddEventListener("keydown", (e) => (teclas[e.key] = true));\naddEventListener("keyup", (e) => (teclas[e.key] = false));\n\nfunction nuevaEstrella() {\n  return { x: 20 + Math.random() * 440, y: 20 + Math.random() * 280, r: 10 };\n}\n\nfunction actualizar() {\n  if (teclas.ArrowLeft) jugador.x -= jugador.vel;\n  if (teclas.ArrowRight) jugador.x += jugador.vel;\n  if (teclas.ArrowUp) jugador.y -= jugador.vel;\n  if (teclas.ArrowDown) jugador.y += jugador.vel;\n  jugador.x = Math.max(jugador.r, Math.min(480 - jugador.r, jugador.x));\n  jugador.y = Math.max(jugador.r, Math.min(320 - jugador.r, jugador.y));\n  if (Math.hypot(jugador.x - estrella.x, jugador.y - estrella.y) < jugador.r + estrella.r) {\n    puntos++;\n    document.getElementById("puntos").textContent = puntos;\n    estrella = nuevaEstrella();\n  }\n}\n\nfunction dibujar() {\n  ctx.clearRect(0, 0, 480, 320);\n  ctx.fillStyle = "#facc15";\n  ctx.beginPath(); ctx.arc(estrella.x, estrella.y, estrella.r, 0, Math.PI * 2); ctx.fill();\n  ctx.fillStyle = "#58cc02";\n  ctx.beginPath(); ctx.arc(jugador.x, jugador.y, jugador.r, 0, Math.PI * 2); ctx.fill();\n}\n\n(function bucle() { actualizar(); dibujar(); requestAnimationFrame(bucle); })();\n` } },
  { id: "java", emoji: "☕", nombre: "Programa en Java", desc: "Clase principal con un método y entrada por teclado.", abrir: "Main.java", archivos: {
    "Main.java": `import java.util.Scanner;\n\npublic class Main {\n    static String saludar(String nombre) {\n        return "¡Hola, " + nombre + "!";\n    }\n\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        System.out.print("¿Cómo te llamas? ");\n        String nombre = sc.nextLine();\n        System.out.println(saludar(nombre));\n    }\n}\n` } },
  { id: "c", emoji: "🔧", nombre: "Programa en C", desc: "main con entrada y salida.", abrir: "main.c", archivos: {
    "main.c": `#include <stdio.h>\n\nint main(void) {\n    char nombre[50];\n    printf("¿Cómo te llamas? ");\n    scanf("%49s", nombre);\n    printf("¡Hola, %s!\\n", nombre);\n    return 0;\n}\n` } },
  { id: "sql", emoji: "🗄️", nombre: "Base de datos SQL", desc: "Script que crea tablas, inserta datos y consulta (SQLite).", abrir: "tienda.sql", archivos: {
    "tienda.sql": `-- Ejecútalo con ▶: se crea una base de datos SQLite de práctica\nCREATE TABLE clientes (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL, ciudad TEXT);\nCREATE TABLE pedidos (id INTEGER PRIMARY KEY, cliente_id INTEGER REFERENCES clientes(id), total REAL);\n\nINSERT INTO clientes (nombre, ciudad) VALUES ('Ana', 'Bogotá'), ('Luis', 'Medellín'), ('Sofía', 'Cali');\nINSERT INTO pedidos (cliente_id, total) VALUES (1, 35000), (1, 12000), (2, 50000);\n\nSELECT c.nombre, COUNT(p.id) AS pedidos, COALESCE(SUM(p.total), 0) AS gastado\nFROM clientes c LEFT JOIN pedidos p ON p.cliente_id = c.id\nGROUP BY c.id ORDER BY gastado DESC;\n` } },
];

export function abrirPlantillas(puente) {
  const [d, cuerpo] = ventana("🧩 Nuevo proyecto desde una plantilla", "tx-plantillas");
  cuerpo.innerHTML = `<p class="tx-sub">Se crea en una carpeta nueva de tu proyecto, lista para ejecutar.</p>
    <div class="tx-grid">${PLANTILLAS.map((p) => `<button type="button" class="tx-tarjeta" data-p="${p.id}"><span class="tx-emoji">${p.emoji}</span><b>${esc(p.nombre)}</b><small>${esc(p.desc)}</small><i>${Object.keys(p.archivos).length} archivos</i></button>`).join("")}</div>`;
  cuerpo.addEventListener("click", (e) => {
    const b = e.target.closest("[data-p]");
    if (!b) return;
    const p = PLANTILLAS.find((x) => x.id === b.dataset.p);
    const nombre = (prompt("Nombre de la carpeta del proyecto:", `mi-${p.id}`) || "").trim().replace(/[\\:*?"<>|]+/g, "-").replace(/^\/+|\/+$/g, "");
    if (!nombre) return;
    const carpeta = puente.nombreLibre(nombre);
    const r = puente.ponerArchivos(p.archivos, carpeta, { crearCarpeta: true });
    if (r === false) return;
    d.close();
    puente.abrir(`${carpeta}/${p.abrir}`);
    puente.aviso(`${p.emoji} Proyecto «${carpeta}» creado.`);
  });
}

// ---------------------------------------------------------------------------------------- historial ----
const fechaBonita = (ms) => new Date(ms).toLocaleString("es", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const MOTIVO = { auto: "🕓 Automática", manual: "📌 Punto guardado", restaurar: "↩️ Antes de restaurar" };

function cambios(antes, ahora) {
  const rutas = [...new Set([...Object.keys(antes), ...Object.keys(ahora)])].sort();
  return rutas.map((r) => ({ ruta: r, tipo: !(r in ahora) ? "borrado" : !(r in antes) ? "nuevo" : antes[r] !== ahora[r] ? "cambiado" : null })).filter((x) => x.tipo);
}

export async function abrirHistorial(puente) {
  const [d, cuerpo] = ventana("🕓 Historial de versiones", "tx-historial");
  cuerpo.innerHTML = '<p class="tx-sub">Cargando versiones…</p>';
  let soltarDiff = null;
  d.addEventListener("close", () => soltarDiff?.());
  const pintarLista = async () => {
    const { versiones } = await api("/api/trabajo/versiones");
    cuerpo.innerHTML = `<div class="tx-hist"><aside><div class="tx-hist-acc"><button type="button" class="btn sm" data-punto>📌 Guardar un punto ahora</button></div>
      <p class="tx-sub">Se guarda una copia cada 10 minutos mientras trabajas (24 h completas y luego una por día durante 30 días).</p>
      <ol class="tx-versiones">${versiones.map((v) => `<li><button type="button" data-v="${esc(v.id)}"><b>${MOTIVO[v.motivo] || v.motivo}${v.nombre ? ` · ${esc(v.nombre)}` : ""}</b><small>${fechaBonita(v.fecha)}</small></button></li>`).join("") || '<li class="tx-sub">Todavía no hay versiones. Aparecen cuando guardas el proyecto.</li>'}</ol></aside>
      <section class="tx-detalle"><p class="tx-sub">Elige una versión para ver qué cambió desde entonces.</p></section></div>`;
  };
  await pintarLista().catch((e) => { cuerpo.innerHTML = `<p class="tx-sub">${esc(e.message)}</p>`; });
  cuerpo.addEventListener("click", async (e) => {
    if (e.target.closest("[data-punto]")) {
      const nombre = prompt("Nombre del punto (opcional):", "") ?? null;
      if (nombre === null) return;
      await puente.guardarAhora();
      try { await api("/api/trabajo/versiones", { nombre }); puente.aviso("📌 Punto guardado."); pintarLista(); } catch (x) { puente.aviso(x.message, true); }
      return;
    }
    const v = e.target.closest("[data-v]");
    if (!v) return;
    cuerpo.querySelectorAll("[data-v]").forEach((b) => b.classList.toggle("on", b === v));
    const det = cuerpo.querySelector(".tx-detalle");
    det.innerHTML = '<p class="tx-sub">Cargando…</p>';
    let version;
    try { version = await api(`/api/trabajo/versiones/${encodeURIComponent(v.dataset.v)}`); } catch (x) { det.innerHTML = `<p class="tx-sub">${esc(x.message)}</p>`; return; }
    const ahora = puente.archivos();
    const lista = cambios(version.files, ahora);
    det.innerHTML = `<div class="tx-det-cab"><b>${lista.length ? `${lista.length} archivo${lista.length === 1 ? "" : "s"} distinto${lista.length === 1 ? "" : "s"} desde esa versión` : "✅ Igual a tu proyecto de ahora"}</b>
        ${lista.length ? '<button type="button" class="btn sm peligro" data-todo>↩️ Volver TODO el proyecto a esta versión</button>' : ""}</div>
      <ul class="tx-cambios">${lista.map((c) => `<li><button type="button" data-ruta="${esc(c.ruta)}" class="t-${c.tipo}"><span>${{ nuevo: "＋", borrado: "−", cambiado: "●" }[c.tipo]}</span>${esc(c.ruta)}<small>${{ nuevo: "creado después", borrado: "lo borraste", cambiado: "cambió" }[c.tipo]}</small></button></li>`).join("")}</ul>
      <div class="tx-diff" hidden><div class="tx-diff-cab"><b data-diff-ruta></b><button type="button" class="btn sm" data-uno>↩️ Recuperar este archivo</button></div><div class="tx-diff-ed"></div></div>`;
    det.onclick = async (ev) => {
      const r = ev.target.closest("[data-ruta]");
      if (r) {
        const ruta = r.dataset.ruta;
        det.querySelectorAll("[data-ruta]").forEach((b) => b.classList.toggle("on", b === r));
        const caja = det.querySelector(".tx-diff");
        caja.hidden = false;
        caja.dataset.ruta = ruta;
        det.querySelector("[data-diff-ruta]").textContent = `${ruta}  (izquierda: esa versión · derecha: ahora)`;
        det.querySelector("[data-uno]").hidden = !(ruta in version.files);
        soltarDiff?.();
        const marcador = (t) => (typeof t === "string" && /^cc(img|bin):v1:/.test(t) ? "(imagen o archivo binario)" : t ?? "");
        soltarDiff = await puente.diff(det.querySelector(".tx-diff-ed"), ruta, marcador(version.files[ruta]), marcador(ahora[ruta]));
        return;
      }
      if (ev.target.closest("[data-uno]")) {
        const ruta = det.querySelector(".tx-diff").dataset.ruta;
        puente.ponerArchivos({ [ruta]: version.files[ruta] }, "", { sobrescribir: true });
        puente.aviso(`↩️ Recuperaste «${ruta}».`);
        d.close();
        puente.abrir(ruta);
        return;
      }
      if (ev.target.closest("[data-todo]")) {
        if (!confirm("¿Volver TODO el proyecto a esa versión?\n\nAntes se guarda un punto con cómo está ahora, así que puedes deshacerlo desde este mismo historial.")) return;
        await puente.guardarAhora();
        try { await api("/api/trabajo/versiones", { nombre: "antes de restaurar", motivo: "restaurar" }); } catch { /* sin proyecto en el servidor */ }
        puente.reemplazarTodo(version.files, version.folders);
        puente.aviso("↩️ Tu proyecto volvió a esa versión. (Si te arrepientes: Historial → «Antes de restaurar».)");
        d.close();
      }
    };
  });
}

// --------------------------------------------------------------------------------- programar en pareja ----
export async function abrirPareja(puente) {
  const [, cuerpo] = ventana("🔴 Sesión en vivo", "tx-pareja");
  return pintarPareja(cuerpo, puente);
}

/** La sesión en vivo (como Live Share) dentro de cualquier contenedor: la ventana suelta o Trabajo → Equipo. */
export async function pintarPareja(cuerpo, puente) {
  const carpetas = puente.carpetas();
  let salas = [];
  try { salas = (await api("/api/pareja/mias")).salas; } catch { /* sin salas */ }
  cuerpo.innerHTML = `<h2 class="tx-vivo-t">🔴 Sesión en vivo</h2><p class="tx-sub">Como Live Share de VS Code: invitas a tus amigos con un enlace y escriben en los mismos archivos al mismo tiempo, viendo el cursor de cada uno. Hasta 6 personas.</p>
    ${salas.length ? `<h3>Tus salas abiertas</h3><ul class="tx-salas">${salas.map((s) => `<li><a class="btn sm" href="/pages/trabajo.html?sala=${encodeURIComponent(s.codigo)}">▶ ${esc(s.titulo)}</a> <small>${s.personas.length} conectado${s.personas.length === 1 ? "" : "s"}</small></li>`).join("")}</ul>` : ""}
    <form class="tx-form"><label>¿Qué compartes?<select name="carpeta">${carpetas.map((c) => `<option value="${esc(c)}">📁 ${esc(c || "Todo el proyecto")}</option>`).join("")}</select></label>
      <label>Nombre de la sesión<input name="titulo" maxlength="60" placeholder="Tarea de programación"></label>
      <p class="tx-sub">Se comparten los archivos de texto (no imágenes) de esa carpeta. Al final, «Guardar» devuelve los cambios a tu proyecto.</p>
      <button class="btn pri" type="submit">👥 Crear sala e invitar</button></form>`;
  cuerpo.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const carpeta = f.get("carpeta") || "";
    const archivos = puente.archivosDe(carpeta);
    if (!Object.keys(archivos).length) { puente.aviso("Esa carpeta no tiene archivos de texto.", true); return; }
    const b = e.target.querySelector("button");
    b.disabled = true; b.textContent = "Creando…";
    try {
      await puente.cargarMonaco();
      const { Y } = await import("/vendor/yjs/yjs-monaco.js");
      const doc = new Y.Doc();
      const mapa = doc.getMap("archivos");
      doc.transact(() => { for (const [r, t] of Object.entries(archivos)) { const y = new Y.Text(); y.insert(0, t); mapa.set(r, y); } });
      doc.getMap("meta").set("carpeta", carpeta);
      const u = Y.encodeStateAsUpdate(doc);
      let s = "";
      for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
      const r = await api("/api/pareja/", { titulo: f.get("titulo") || `Sesión de ${carpeta || "mi proyecto"}`, estado: btoa(s) });
      try { localStorage.setItem(`cc_pareja_origen_${r.sala.codigo}`, carpeta); } catch { /* sin almacenamiento */ }
      const url = location.origin + r.enlace;
      cuerpo.innerHTML = `<div class="tx-lista"><p style="font-size:42px;margin:0">👥</p><b>¡Sala lista!</b><p class="tx-sub">Envíale este enlace a tus amigos (tienen que tener cuenta en CódigoCamp):</p>
        <input readonly value="${esc(url)}" onclick="this.select()"><div class="tx-botones"><a class="btn pri" href="${esc(r.enlace)}">▶ Entrar a la sala</a><button type="button" class="btn" data-copiar>📋 Copiar enlace</button></div></div>`;
      cuerpo.querySelector("[data-copiar]").onclick = async (ev) => { try { await navigator.clipboard.writeText(url); ev.target.textContent = "¡Copiado!"; } catch { /* sin portapapeles */ } };
    } catch (x) { puente.aviso(x.message, true); b.disabled = false; b.textContent = "👥 Crear sala e invitar"; }
  };
}
