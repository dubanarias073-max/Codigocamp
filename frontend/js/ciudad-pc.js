// CódigOS: el computador (o el servidor Linux) de un cliente de la ciudad, simulado como uno de verdad.
// Revisas con el Administrador de tareas, Archivos, Configuración, Seguridad, el Navegador o la Terminal, arreglas
// lo que esté mal y tocas «Listo». El servidor del juego revisa cómo dejaste el equipo (y si dañaste algo).
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const gb = (n) => `${(+n).toFixed(n < 1 ? 2 : 1)} GB`;
const IP = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;
const DNS_OK = ["8.8.8.8", "8.8.4.4", "1.1.1.1", "1.0.0.1", "9.9.9.9", "208.67.222.222"];
const SISTEMA = ["explorador.exe", "servhost.exe", "nucleo.exe", "inicio_sesion.exe", "ventanas.exe", "seguridad_local.exe"];
const VIRUS_EXT = ["Cupones Gratis YA!!", "Buscador Súper Rápido", "Ganaste un Celular"];

// ------------------------------------------------------------------------------------------------ CódigOS ----
const APPS = [
  ["tareas", "📊", "Administrador de tareas"], ["archivos", "📁", "Archivos"], ["config", "⚙️", "Configuración"],
  ["seguridad", "🛡️", "Seguridad"], ["navegador", "🌐", "Navegador"], ["terminal", "⌨️", "Terminal"],
];

function estadoRed(s) {
  const r = s.red;
  if (r.avion || !r.wifi) return "sinred";
  if (r.dhcp) return "ok";
  if (!IP.test(r.ip) || !IP.test(r.puerta) || !IP.test(r.dns)) return "dns";
  if (r.puerta !== r.router || !r.ip.startsWith("192.168.1.") || r.ip === r.puerta) return "sininternet";
  if (!DNS_OK.includes(r.dns) && r.dns !== r.router) return "dns";
  return "ok";
}

export function abrirPC(pc, { cliente = "", sintoma = "" } = {}) {
  return new Promise((listo) => {
    const s = structuredClone(pc);
    const capa = document.createElement("div");
    capa.className = "pc-capa";
    capa.innerHTML = `<div class="pc-top"><div><small>${s.servidor ? "Servidor de" : "Computador de"} ${esc(cliente || s.usuario)}</small><b>“${esc(sintoma)}”</b></div>
      ${s.ayudas?.length ? '<button type="button" class="pc-b pc-ayuda" data-pc-ayuda>💡 Ayuda</button>' : ""}<button type="button" class="pc-b pc-salir" data-pc-salir>Salir</button><button type="button" class="pc-b pc-listo" data-pc-listo>✔ Listo, ya quedó</button></div>
      <div class="pc-ayudas" id="pcAyudas" hidden></div><div class="pc-monitor"><div class="pc-pantalla" id="pcPantalla"></div><i class="pc-led"></i></div><div class="pc-pie"></div>`;
    document.body.appendChild(capa);
    document.body.classList.add("pc-abierto");
    const pant = capa.querySelector("#pcPantalla");
    let ayuda = 0;
    const fin = (r) => { capa.remove(); document.body.classList.remove("pc-abierto"); listo(r); };
    capa.addEventListener("click", (e) => {
      if (e.target.closest("[data-pc-ayuda]")) {
        const caja = capa.querySelector("#pcAyudas"); caja.hidden = false;
        if (ayuda < s.ayudas.length) caja.insertAdjacentHTML("beforeend", `<p><b>Ayuda ${ayuda + 1} de ${s.ayudas.length}:</b> ${esc(s.ayudas[ayuda])}</p>`);
        ayuda++;
        if (ayuda >= s.ayudas.length) e.target.closest("[data-pc-ayuda]").disabled = true;
        return;
      }
      if (e.target.closest("[data-pc-salir]")) fin(null);
      else if (e.target.closest("[data-pc-listo]")) fin(s.servidor ? { servicios: s.servicios, procesos: s.procesos, archivos: s.archivos, cert: s.cert, webx_recargado: s.webx_recargado }
        : { procesos: s.procesos, inicio: s.inicio, archivos: s.archivos, red: s.red, seguridad: s.seguridad, impresoras: s.impresoras, fecha: s.fecha, sonido: s.sonido });
    });
    capa.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape" && !e.target.closest("input")) fin(null); });
    if (s.servidor) linux(pant, s); else escritorio(pant, s);
  });
}

function escritorio(pant, s) {
  let app = null, tab = "", sel = null, orden = "cpu";
  const usado = () => s.archivos.reduce((a, x) => a + (+x.gb), 0);
  const pintar = () => {
    const red = estadoRed(s);
    const cpu = Math.min(100, s.procesos.reduce((a, p) => a + p.cpu, 0));
    pant.innerHTML = `<div class="pc-escritorio">
      <div class="pc-iconos">${APPS.map(([id, ico, n]) => `<button type="button" class="pc-icono" data-app="${id}"><span>${ico}</span>${n}</button>`).join("")}</div>
      ${app ? `<section class="pc-ventana" data-v="${app}"><header><b>${APPS.find((a) => a[0] === app)[1]} ${APPS.find((a) => a[0] === app)[2]}</b><button type="button" data-cerrar-app aria-label="Cerrar">✕</button></header><div class="pc-cuerpo">${cuerpo(red, cpu)}</div></section>` : ""}
      <footer class="pc-barra"><span class="pc-inicio">C</span>${APPS.map(([id, ico, n]) => `<button type="button" class="pc-tarea${app === id ? " on" : ""}" data-app="${id}" title="${n}" aria-label="${n}">${ico}</button>`).join("")}<span class="pc-espacio"></span>
        <span title="CPU">⚙ ${cpu} %</span><span title="Red">${red === "ok" ? "📶" : red === "sinred" ? "✈️" : "🌐⚠"}</span><span>${s.sonido.silencio || !s.sonido.volumen ? "🔇" : "🔊"}</span>
        <span class="pc-reloj">10:4${s.fecha.anio % 10}<small>${s.fecha.auto ? 2026 : s.fecha.anio}-12-09</small></span></footer></div>`;
  };
  const cuerpo = (red, cpu) => {
    if (app === "tareas") {
      tab ||= "procesos";
      const lista = [...s.procesos].sort((a, b) => orden === "cpu" ? b.cpu - a.cpu : orden === "ram" ? b.ram - a.ram : a.nombre.localeCompare(b.nombre));
      return `<nav class="pc-tabs">${["procesos", "inicio"].map((t) => `<button type="button" class="${tab === t ? "on" : ""}" data-tab="${t}">${t === "procesos" ? "Procesos" : "Aplicaciones de inicio"}</button>`).join("")}</nav>
        ${tab === "procesos" ? `<p class="pc-dato">CPU total: <b class="${cpu > 80 ? "mal" : ""}">${cpu} %</b> · Memoria: ${(s.procesos.reduce((a, p) => a + p.ram, 0) / 1024).toFixed(1)} GB de 8 GB</p>
          <table class="pc-tabla"><thead><tr><th data-orden="nombre">Nombre</th><th>Tipo</th><th data-orden="cpu">CPU ▾</th><th data-orden="ram">Memoria</th></tr></thead><tbody>
          ${lista.map((p) => `<tr data-pid="${p.pid}" class="${sel === p.pid ? "sel" : ""}${p.cpu > 50 ? " caliente" : ""}"><td>${esc(p.nombre)}</td><td>${esc(p.tipo)}</td><td>${p.cpu} %</td><td>${p.ram} MB</td></tr>`).join("")}</tbody></table>
          <div class="pc-acciones"><button type="button" class="pc-b" data-matar ${sel ? "" : "disabled"}>Finalizar tarea</button></div>`
        : `<table class="pc-tabla"><thead><tr><th>Nombre</th><th>Editor</th><th>Impacto</th><th>Estado</th></tr></thead><tbody>
          ${s.inicio.map((i, k) => `<tr><td>${esc(i.nombre)}</td><td class="${i.editor === "Desconocido" ? "mal" : ""}">${esc(i.editor)}</td><td>${esc(i.impacto)}</td><td><button type="button" class="pc-b chico" data-inicio="${k}">${i.activo ? "Habilitado" : "Deshabilitado"}</button></td></tr>`).join("")}</tbody></table>`}`;
    }
    if (app === "archivos") {
      const u = usado(), lib = s.disco_total - u;
      const lista = [...s.archivos].sort((a, b) => b.gb - a.gb);
      return `<div class="pc-disco"><b>Disco local (C:)</b><i><u style="width:${u / s.disco_total * 100}%" class="${lib < 10 ? "mal" : ""}"></u></i><span>${gb(lib)} libres de ${s.disco_total} GB · la actualización necesita ${s.disco_necesario} GB</span></div>
        <table class="pc-tabla"><thead><tr><th>Ubicación</th><th>Tamaño</th></tr></thead><tbody>
        ${lista.map((a) => `<tr data-ruta="${esc(a.ruta)}" class="${sel === a.ruta ? "sel" : ""}"><td>${a.ruta.endsWith(".exe") ? "⚙️" : a.ruta.includes(".") ? "📄" : "📁"} ${esc(a.ruta)}</td><td>${gb(a.gb)}</td></tr>`).join("")}</tbody></table>
        <div class="pc-acciones"><button type="button" class="pc-b peligro" data-borrar ${sel ? "" : "disabled"}>Eliminar</button></div>`;
    }
    if (app === "config") {
      tab ||= "red";
      const r = s.red, im = s.impresoras, so = s.sonido;
      const pest = [["red", "Red e internet"], ["sonido", "Sonido"], ["fecha", "Fecha y hora"], ["impresoras", "Impresoras"]];
      let c = "";
      if (tab === "red") c = `<label class="pc-sw"><input type="checkbox" data-red="avion" ${r.avion ? "checked" : ""}> Modo avión</label><label class="pc-sw"><input type="checkbox" data-red="wifi" ${r.wifi ? "checked" : ""}> Wi-Fi ${r.wifi && !r.avion ? `· conectado a <b>${esc(r.red)}</b>` : ""}</label>
        <label class="pc-sw"><input type="checkbox" data-red="dhcp" ${r.dhcp ? "checked" : ""}> Obtener la IP automáticamente (DHCP)</label>
        <div class="pc-campos">${[["ip", "Dirección IP"], ["mascara", "Máscara"], ["puerta", "Puerta de enlace"], ["dns", "DNS"]].map(([k, n]) => `<label>${n}<input data-campo="${k}" value="${esc(r[k])}" ${r.dhcp ? "disabled" : ""} spellcheck="false" autocomplete="off"></label>`).join("")}</div>
        <p class="pc-nota">🗒️ Etiqueta pegada debajo del router: <b>Admin: http://${esc(r.router)}</b> · Red: ${esc(r.red)}</p>`;
      else if (tab === "sonido") c = `<label>Dispositivo de salida<select data-salida>${so.salidas.map((x) => `<option ${x === so.salida ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label>
        <label class="pc-sw"><input type="checkbox" data-silencio ${so.silencio ? "checked" : ""}> Silenciar</label><label>Volumen: <b>${so.volumen}</b><input type="range" min="0" max="100" value="${so.volumen}" data-volumen></label>`;
      else if (tab === "fecha") c = `<label class="pc-sw"><input type="checkbox" data-fauto ${s.fecha.auto ? "checked" : ""}> Ajustar la hora automáticamente</label>
        <label>Año<select data-anio ${s.fecha.auto ? "disabled" : ""}>${[2003, 2009, 2011, 2024, 2025, 2026, 2027].map((a) => `<option ${a === (s.fecha.auto ? 2026 : s.fecha.anio) ? "selected" : ""}>${a}</option>`).join("")}</select></label>`;
      else c = `<p class="pc-dato">Predeterminada: <b>${esc(im.predeterminada)}</b></p>${im.lista.map((x) => `<div class="pc-fila">🖨️ ${esc(x)} ${x === im.predeterminada ? "<em>predeterminada</em>" : `<button type="button" class="pc-b chico" data-pred="${esc(x)}">Usar como predeterminada</button>`}</div>`).join("")}
        <p class="pc-dato">Cola de impresión</p>${im.cola.length ? im.cola.map((j, k) => `<div class="pc-fila ${j.estado.includes("Error") ? "mal" : ""}">📄 ${esc(j.doc)} · ${esc(j.estado)} <button type="button" class="pc-b chico" data-cancelar="${k}">Cancelar</button></div>`).join("") : '<p class="pc-nota">No hay documentos en cola.</p>'}`;
      return `<nav class="pc-tabs">${pest.map(([k, n]) => `<button type="button" class="${tab === k ? "on" : ""}" data-tab="${k}">${n}</button>`).join("")}</nav><div class="pc-form">${c}</div>`;
    }
    if (app === "seguridad") {
      const g = s.seguridad;
      return `<div class="pc-escudo ${g.antivirus ? "ok" : "mal"}">${g.antivirus ? "🛡️ Protegido" : "⚠️ El antivirus está apagado"}</div>
        <label class="pc-sw"><input type="checkbox" data-seg="antivirus" ${g.antivirus ? "checked" : ""}> Protección en tiempo real</label><label class="pc-sw"><input type="checkbox" data-seg="firewall" ${g.firewall ? "checked" : ""}> Firewall</label>
        <button type="button" class="pc-b" data-analizar ${g.antivirus ? "" : "disabled"}>Analizar ahora</button><div id="pcAnalisis"></div>
        <p class="pc-dato">Extensiones del navegador</p>${g.extensiones.map((x, k) => `<div class="pc-fila">🧩 ${esc(x.nombre)} <button type="button" class="pc-b chico" data-ext="${k}">${x.activa ? "Activa" : "Desactivada"}</button><button type="button" class="pc-b chico peligro" data-quitar-ext="${k}">Quitar</button></div>`).join("")}`;
    }
    if (app === "navegador") {
      const anios = s.fecha.auto ? 2026 : s.fecha.anio;
      const cupones = s.seguridad.extensiones.some((x) => x.activa && VIRUS_EXT.includes(x.nombre));
      const pag = red === "sinred" ? '<div class="pc-error">😕<b>No hay conexión a internet</b><small>ERR_INTERNET_DISCONNECTED · revisa el wifi y el modo avión</small></div>'
        : red === "dns" ? '<div class="pc-error">🔍<b>No se encontró la dirección del servidor</b><small>DNS_PROBE_FINISHED_NXDOMAIN · revisa la configuración de DNS</small></div>'
          : red === "sininternet" ? '<div class="pc-error">🦖<b>Sin internet</b><small>Conectado al wifi, pero los datos no salen de la red · revisa la puerta de enlace y la IP</small></div>'
            : anios !== 2026 ? `<div class="pc-error">🔒<b>La conexión no es privada</b><small>NET::ERR_CERT_DATE_INVALID · tu reloj dice que es ${anios}</small></div>`
              : `<div class="pc-web"><b>Buscadorcito</b><input value="clima en la ciudad" readonly><p>✔ Todo carga normal.</p></div>`;
      return `<div class="pc-url">🔒 https://www.buscadorcito.com</div>${pag}${cupones ? '<div class="pc-popup">🎁 ¡¡CUPONES GRATIS YA!! Haz clic aquí 👉</div><div class="pc-popup p2">📱 ¡Ganaste un celular!</div>' : ""}`;
    }
    if (app === "terminal") return `<pre class="pc-term" id="pcTerm">CódigOS [versión 11]\n(c) Codigocamp. Escribe «help» para ver los comandos.\n\n</pre><div class="pc-term-in"><span>C:\\Users\\${esc(s.usuario.split(" ").pop())}&gt;</span><input id="pcCmd" spellcheck="false" autocomplete="off" autocapitalize="off"></div>`;
    return "";
  };
  const out = (t) => { const e = pant.querySelector("#pcTerm"); if (e) { e.textContent += t + "\n"; e.scrollTop = e.scrollHeight; } };
  const comando = (linea) => {
    out(`> ${linea}`);
    const [cmd, ...a] = linea.trim().split(/\s+/), c = (cmd || "").toLowerCase();
    const red = estadoRed(s);
    if (c === "help") out("ipconfig · ping <sitio> · nslookup <sitio> · tasklist · taskkill /pid <número> · date · cls");
    else if (c === "ipconfig") out(s.red.avion || !s.red.wifi ? "Adaptador Wi-Fi: medios desconectados" : `Adaptador Wi-Fi:\n   IPv4 . . . . . . : ${s.red.dhcp ? "192.168.1.37" : s.red.ip}\n   Máscara  . . . . : ${s.red.mascara}\n   Puerta de enlace : ${s.red.dhcp ? s.red.router : s.red.puerta}\n   Servidor DNS . . : ${s.red.dhcp ? s.red.router : s.red.dns}`);
    else if (c === "ping") {
      const h = a[0] || "";
      if (!h) out("Uso: ping <sitio o IP>");
      else if (red === "sinred") out("PING: error de transmisión. Falla general.");
      else if (h === s.red.router) out(`Respuesta desde ${h}: bytes=32 tiempo=2ms TTL=64  (×4)`);
      else if (red === "sininternet") out(`Tiempo de espera agotado para esta solicitud. (×4)\n${s.red.puerta !== s.red.router ? `(la puerta de enlace ${s.red.puerta} no responde)` : ""}`);
      else if (red === "dns" && !IP.test(h)) out(`La solicitud de ping no pudo encontrar el host ${h}.`);
      else out(`Respuesta desde ${IP.test(h) ? h : "142.250.78.14"}: bytes=32 tiempo=18ms TTL=117  (×4)`);
    } else if (c === "nslookup") out(red === "ok" ? `Servidor: ${s.red.dhcp ? s.red.router : s.red.dns}\nNombre: ${a[0] || "buscadorcito.com"}\nAddress: 142.250.78.14` : red === "sinred" ? "No hay conexión." : `*** ${s.red.dns} no encuentra ${a[0] || "buscadorcito.com"}: Tiempo de espera agotado`);
    else if (c === "tasklist") out(s.procesos.map((p) => `${p.nombre.padEnd(26)} ${String(p.pid).padStart(6)}  ${String(p.ram).padStart(5)} MB  CPU ${p.cpu}%`).join("\n"));
    else if (c === "taskkill") {
      const pid = +(a[a.findIndex((x) => x.toLowerCase() === "/pid") + 1]);
      const p = s.procesos.find((x) => x.pid === pid);
      if (!p) out("ERROR: no se encontró el proceso.");
      else { s.procesos = s.procesos.filter((x) => x !== p); out(`CORRECTO: se terminó el proceso «${p.nombre}» con PID ${pid}.${SISTEMA.includes(p.nombre) ? "\n⚠ ¡Ese era un proceso del sistema!" : ""}`); }
    } else if (c === "date") out(`La fecha actual es: 09/12/${s.fecha.auto ? 2026 : s.fecha.anio}`);
    else if (c === "cls") { const e = pant.querySelector("#pcTerm"); if (e) e.textContent = ""; }
    else if (c) out(`«${cmd}» no se reconoce como un comando. Escribe «help».`);
  };
  pant.onclick = (e) => {
    const t = e.target;
    const ap = t.closest("[data-app]"); if (ap) { app = ap.dataset.app; tab = ""; sel = null; pintar(); if (app === "terminal") pant.querySelector("#pcCmd")?.focus(); return; }
    if (t.closest("[data-cerrar-app]")) { app = null; pintar(); return; }
    const tb = t.closest("[data-tab]"); if (tb) { tab = tb.dataset.tab; sel = null; pintar(); return; }
    const or = t.closest("[data-orden]"); if (or) { orden = or.dataset.orden; pintar(); return; }
    const fila = t.closest("tr[data-pid],tr[data-ruta]"); if (fila) { sel = fila.dataset.pid ? +fila.dataset.pid : fila.dataset.ruta; pintar(); return; }
    if (t.closest("[data-matar]")) {
      const p = s.procesos.find((x) => x.pid === sel);
      if (p && (!SISTEMA.includes(p.nombre) || confirm(`«${p.nombre}» es un proceso del sistema. Si lo cierras, el computador puede dejar de responder. ¿Cerrarlo igual?`))) s.procesos = s.procesos.filter((x) => x !== p);
      sel = null; pintar(); return;
    }
    const ini = t.closest("[data-inicio]"); if (ini) { const i = s.inicio[+ini.dataset.inicio]; i.activo = !i.activo; pintar(); return; }
    if (t.closest("[data-borrar]")) {
      if (sel && confirm(`¿Eliminar «${sel}» para siempre?`)) s.archivos = s.archivos.filter((x) => x.ruta !== sel);
      sel = null; pintar(); return;
    }
    const pr = t.closest("[data-pred]"); if (pr) { s.impresoras.predeterminada = pr.dataset.pred; pintar(); return; }
    const ca = t.closest("[data-cancelar]"); if (ca) { s.impresoras.cola.splice(+ca.dataset.cancelar, 1); pintar(); return; }
    const ex = t.closest("[data-ext]"); if (ex) { const x = s.seguridad.extensiones[+ex.dataset.ext]; x.activa = !x.activa; pintar(); return; }
    const qx = t.closest("[data-quitar-ext]"); if (qx) { s.seguridad.extensiones.splice(+qx.dataset.quitarExt, 1); pintar(); return; }
    if (t.closest("[data-analizar]")) {
      const am = [...s.archivos.filter((x) => /\.\w+\.exe$/.test(x.ruta)).map((x) => `Archivo: ${x.ruta}`), ...s.procesos.filter((p) => /\.\w+\.exe$/.test(p.nombre)).map((p) => `Proceso: ${p.nombre}`),
        ...s.inicio.filter((i) => i.editor === "Desconocido" && i.activo).map((i) => `Inicio: ${i.nombre} (editor desconocido)`), ...s.seguridad.extensiones.filter((x) => VIRUS_EXT.includes(x.nombre)).map((x) => `Extensión: ${x.nombre}`)];
      pant.querySelector("#pcAnalisis").innerHTML = am.length ? `<div class="pc-fila mal">Se encontraron ${am.length} amenazas (quítalas tú mismo):<br>${am.map(esc).join("<br>")}</div>` : '<div class="pc-fila">✔ No se encontraron amenazas.</div>';
    }
  };
  pant.onchange = (e) => {
    const t = e.target, r = s.red;
    if (t.dataset.red) { r[t.dataset.red] = t.checked; if (t.dataset.red === "avion" && t.checked) r.wifi = false; if (t.dataset.red === "avion" && !t.checked) r.wifi = true; pintar(); }
    else if (t.dataset.campo) r[t.dataset.campo] = t.value.trim();
    else if (t.matches("[data-salida]")) s.sonido.salida = t.value;
    else if (t.matches("[data-silencio]")) s.sonido.silencio = t.checked;
    else if (t.matches("[data-volumen]")) { s.sonido.volumen = +t.value; pintar(); }
    else if (t.matches("[data-fauto]")) { s.fecha.auto = t.checked; pintar(); }
    else if (t.matches("[data-anio]")) { s.fecha.anio = +t.value; pintar(); }
    else if (t.dataset.seg) { s.seguridad[t.dataset.seg] = t.checked; pintar(); }
  };
  pant.onkeydown = (e) => { if (e.key === "Enter" && e.target.id === "pcCmd") { comando(e.target.value); e.target.value = ""; } };
  pintar();
}

// --------------------------------------------------------------------------- servidor Linux (nivel ingeniero) ----
function linux(pant, s) {
  pant.innerHTML = `<div class="pc-linux"><pre id="pcTerm"></pre><div class="pc-term-in"><span>${esc(s.usuario)}@${esc(s.host)}:~$</span><input id="pcCmd" spellcheck="false" autocomplete="off" autocapitalize="off"></div></div>`;
  const t = pant.querySelector("#pcTerm"), inp = pant.querySelector("#pcCmd");
  const out = (x) => { t.textContent += x + "\n"; t.scrollTop = t.scrollHeight; };
  out(`Welcome to PinguOS 24.04 LTS (GNU/Linux 6.8.0 x86_64)\nConectado por SSH a ${s.host}. Escribe «help» para ver los comandos.\n`);
  let caido = false;
  const usado = () => Object.values(s.archivos).reduce((a, b) => a + +b, 0);
  const lleno = () => usado() >= s.disco_total - .3;
  const puerto8080 = () => s.procesos.find((p) => p.comando.includes("8080") || p.comando.includes("server.js"));
  const LOGS = {
    postgrex: () => s.servicios.postgrex === "activo" ? "LOG:  database system is ready to accept connections" : lleno() ? 'PANIC:  could not write to file "pg_wal/xlogtemp.812": No space left on device\nLOG:  database system is shut down' : "LOG:  shutting down",
    app: () => s.servicios.app === "activo" ? "Servidor de la tienda escuchando en :8080" : s.procesos.some((p) => p.comando.includes("tienda_vieja")) ? "Error: listen EADDRINUSE: address already in use :::8080\n    at Server.setupListenHandle (node:net:1897:16)\napp.service: Main process exited, code=exited, status=1/FAILURE" : "Error: connect ECONNREFUSED 127.0.0.1:5432 (la base de datos no responde)\napp.service: Failed with result 'exit-code'.",
    webx: () => s.cert.vencido && !s.webx_recargado ? "webx: [warn] ssl certificate \"/etc/letsencrypt/live/tienda-don-pepe.co/fullchain.pem\" has expired" : "webx: configuration file /etc/webx/webx.conf test is successful",
    ssh: () => "Accepted publickey for admin from 190.85.x.x", cron: () => "CRON[1201]: (root) CMD (certibot renew --quiet) — falló: certibot no está en el PATH del cron",
  };
  const arrancar = (sv) => {
    if (sv === "postgrex") { if (lleno()) { s.servicios.postgrex = "falló"; return "Job for postgrex.service failed. See «journalctl -u postgrex»."; } s.servicios.postgrex = "activo"; return ""; }
    if (sv === "app") {
      if (s.servicios.postgrex !== "activo" || s.procesos.some((p) => p.comando.includes("tienda_vieja"))) { s.servicios.app = "falló"; return "Job for app.service failed. See «journalctl -u app»."; }
      s.servicios.app = "activo";
      if (!s.procesos.some((p) => p.comando === "node /srv/tienda/server.js")) s.procesos.push({ pid: 4000 + Math.floor(Math.random() * 999), usuario: "tienda", comando: "node /srv/tienda/server.js" });
      s.puertos["8080"] = "node /srv/tienda/server.js"; return "";
    }
    if (sv === "webx") { if (s.cert.renovado) s.webx_recargado = true; s.servicios.webx = "activo"; return ""; }
    s.servicios[sv] = "activo"; return "";
  };
  const comando = (linea) => {
    out(`${s.usuario}@${s.host}:~$ ${linea}`);
    if (caido) { out("Connection to " + s.host + " closed."); return; }
    let a = linea.trim().split(/\s+/);
    if (a[0] === "sudo") a = a.slice(1);
    const [c, ...r] = a;
    if (!c) return;
    if (c === "help") out("systemctl status|restart|start|stop|reload <servicio> · journalctl -u <servicio> · df -h · du -sh <ruta> · ls <ruta>\nrm <archivo> · truncate -s 0 <archivo> · ps aux · ss -tlnp · kill <pid> · free -h · certibot certificates|renew · curl -I https://localhost · clear");
    else if (c === "clear") t.textContent = "";
    else if (c === "whoami") out(s.usuario);
    else if (c === "uptime") out(" 10:47:12 up 213 days,  4:01,  1 user,  load average: 0.42, 0.51, 0.48");
    else if (c === "free") out("               total        used        free\nMem:           3.8Gi       1.9Gi       1.2Gi\nSwap:          2.0Gi       0.1Gi       1.9Gi");
    else if (c === "systemctl") {
      const [acc, sv0] = r, sv = (sv0 || "").replace(".service", "");
      if (!(sv in s.servicios)) { out(`Unit ${sv0 || "?"}.service could not be found.`); return; }
      if (acc === "status") out(`● ${sv}.service\n     Active: ${s.servicios[sv] === "activo" ? "active (running)" : s.servicios[sv] === "detenido" ? "inactive (dead)" : "failed (Result: exit-code)"}\n${LOGS[sv]().split("\n").slice(-2).map((x) => "     " + x).join("\n")}`);
      else if (acc === "stop") { s.servicios[sv] = "detenido"; if (sv === "ssh") { caido = true; out("Connection to " + s.host + " closed by remote host. (¡Apagaste el SSH y quedaste por fuera!)"); } }
      else if (acc === "restart" || acc === "start" || acc === "reload") { const er = arrancar(sv); if (er) out(er); }
      else out("Uso: systemctl status|restart|start|stop|reload <servicio>");
    } else if (c === "journalctl") { const sv = (r[r.indexOf("-u") + 1] || "").replace(".service", ""); out(LOGS[sv] ? LOGS[sv]() : "-- No entries --"); }
    else if (c === "df") out(`Filesystem      Size  Used Avail Use% Mounted on\n/dev/vda1        ${s.disco_total}G   ${usado().toFixed(0)}G  ${Math.max(0, s.disco_total - usado()).toFixed(1)}G  ${Math.min(100, Math.round(usado() / s.disco_total * 100))}% /`);
    else if (c === "du") {
      const ruta = r.filter((x) => !x.startsWith("-"))[0] || "/";
      const pre = ruta.replace(/\*$/, "").replace(/\/$/, "");
      const m = Object.entries(s.archivos).filter(([k]) => k.startsWith(pre));
      out(m.length ? m.sort((x, y) => y[1] - x[1]).map(([k, v]) => `${(+v).toFixed(1)}G\t${k}`).join("\n") : `du: no se puede acceder a '${ruta}': No such file or directory`);
    } else if (c === "ls") {
      const pre = (r.filter((x) => !x.startsWith("-"))[0] || "/").replace(/\/$/, "");
      const m = Object.keys(s.archivos).filter((k) => k.startsWith(pre + "/") || k === pre);
      out(m.length ? m.join("\n") : `ls: no se puede acceder a '${pre}': No such file or directory`);
    } else if (c === "rm") {
      const rutas = r.filter((x) => !x.startsWith("-"));
      if (!rutas.length) { out("rm: falta un operando"); return; }
      for (const ru of rutas) {
        const pre = ru.replace(/\/$/, "").replace(/\*$/, "");
        const m = Object.keys(s.archivos).filter((k) => k === pre || k.startsWith(pre + "/") || (ru.endsWith("*") && k.startsWith(pre)));
        if (!m.length) out(`rm: no se puede borrar '${ru}': No such file or directory`);
        else if (pre === "" || pre === "/") out("rm: es peligroso operar recursivamente sobre '/'");
        else m.forEach((k) => delete s.archivos[k]);
      }
    } else if (c === "truncate") { const ru = r[r.length - 1]; if (ru in s.archivos) s.archivos[ru] = 0; else out(`truncate: no existe '${ru}'`); }
    else if (c === "ps") out("USER       PID  COMMAND\n" + s.procesos.map((p) => `${p.usuario.padEnd(9)} ${String(p.pid).padStart(5)}  ${p.comando}`).join("\n"));
    else if (c === "ss" || c === "netstat") out("State   Local Address:Port   Process\n" + Object.entries(s.puertos).map(([k, v]) => `LISTEN  0.0.0.0:${k.padEnd(14)} ${v}`).join("\n"));
    else if (c === "kill") {
      const pid = +r.filter((x) => !x.startsWith("-"))[0];
      const p = s.procesos.find((x) => x.pid === pid);
      if (!p) { out(`kill: (${pid || "?"}) - No such process`); return; }
      if (pid === 1) { s.procesos = s.procesos.filter((x) => x !== p); caido = true; out("El sistema se apagó. Connection closed. (Mataste el proceso 1: init)"); return; }
      s.procesos = s.procesos.filter((x) => x !== p);
      if (p.comando.includes("server.js")) { s.puertos["8080"] = "(libre)"; if (!p.comando.includes("tienda_vieja")) s.servicios.app = "falló"; else delete s.puertos["8080"]; }
      if (p.comando.includes("sshd")) { s.servicios.ssh = "detenido"; caido = true; out("Connection closed. (Mataste el SSH)"); }
    } else if (c === "certibot") {
      if (r[0] === "certificates") out(`Certificate Name: ${s.cert.dominio}\n    Expiry Date: ${s.cert.vence} ${s.cert.vencido ? "(INVALID: EXPIRED)" : "(VALID)"}`);
      else if (r[0] === "renew") { if (s.cert.vencido) { s.cert = { ...s.cert, vencido: false, renovado: true, vence: "2027-03-09" }; out(`Renewing an existing certificate for ${s.cert.dominio}\nCongratulations, all renewals succeeded.\n(recuerda recargar el servidor web)`); } else out("No renewals were attempted. Certificates are not due for renewal yet."); }
      else out("Uso: certibot certificates | certibot renew");
    } else if (c === "curl") {
      if (s.cert.vencido || (s.cert.renovado && !s.webx_recargado)) out("curl: (60) SSL certificate problem: certificate has expired");
      else if (s.servicios.webx !== "activo") out("curl: (7) Failed to connect to localhost port 443");
      else if (s.servicios.app !== "activo") out("HTTP/2 502\nserver: webx\n(Bad Gateway: webx no encuentra la app en :8080)");
      else out("HTTP/2 200\nserver: webx\ncontent-type: text/html\n(la tienda responde bien ✔)");
    } else if (c === "exit" || c === "logout") out("Para terminar toca «Listo» o «Salir» arriba.");
    else out(`${c}: command not found`);
  };
  inp.onkeydown = (e) => { if (e.key === "Enter") { comando(inp.value); inp.value = ""; } };
  pant.onclick = () => inp.focus();
  setTimeout(() => inp.focus(), 50);
}
