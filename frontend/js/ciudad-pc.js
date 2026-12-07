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

export function abrirPC(pc, { cliente = "", sintoma = "", enviar = null } = {}) {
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
      else if (e.target.closest("[data-pc-listo]")) fin({ listo: true });   // el servidor revisa lo que tiene guardado; lo que mande el navegador no cuenta
    });
    capa.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape" && !e.target.closest("input")) fin(null); });
    if (s.servidor) linux(pant, s, (linea) => enviar({ accion: "cmd", linea })); else escritorio(pant, s, enviar);
  });
}

function escritorio(pant, s0, enviar) {
  // el estado vive en el SERVIDOR: cada cambio es una acción que el servidor aplica y devuelve ya hecha
  let s = s0, app = null, tab = "", sel = null, orden = "cpu", msg = "";
  const telefono = matchMedia("(pointer:coarse)").matches;   // celular: la app ocupa toda la pantalla y se vuelve con «⌂ Inicio»
  const usado = () => s.archivos.reduce((a, x) => a + (+x.gb), 0);
  const pintar = () => {
    const term = app === "terminal" ? pant.querySelector("#pcTerm")?.textContent : null;   // la terminal no pierde lo escrito
    const red = estadoRed(s);
    const cpu = Math.min(100, s.procesos.reduce((a, p) => a + p.cpu, 0));
    pant.innerHTML = `<div class="pc-escritorio">
      <div class="pc-iconos">${APPS.map(([id, ico, n]) => `<button type="button" class="pc-icono" data-app="${id}"><span>${ico}</span>${n}</button>`).join("")}</div>
      ${app ? `<section class="pc-ventana" data-v="${app}"><header><b>${APPS.find((a) => a[0] === app)[1]} ${APPS.find((a) => a[0] === app)[2]}</b><button type="button" data-cerrar-app aria-label="${telefono ? "Ir al inicio" : "Cerrar"}">${telefono ? "⌂ Inicio" : "✕"}</button></header><div class="pc-cuerpo">${cuerpo(red, cpu)}${msg ? `<p class="pc-nota mal">${esc(msg)}</p>` : ""}</div></section>` : ""}
      <footer class="pc-barra"><span class="pc-inicio">C</span>${APPS.map(([id, ico, n]) => `<button type="button" class="pc-tarea${app === id ? " on" : ""}" data-app="${id}" title="${n}" aria-label="${n}">${ico}</button>`).join("")}<span class="pc-espacio"></span>
        <span title="CPU">⚙ ${cpu} %</span><span title="Red">${red === "ok" ? "📶" : red === "sinred" ? "✈️" : "🌐⚠"}</span><span>${s.sonido.silencio || !s.sonido.volumen ? "🔇" : "🔊"}</span>
        <span class="pc-reloj">10:4${s.fecha.anio % 10}<small>${s.fecha.auto ? 2026 : s.fecha.anio}-12-09</small></span></footer></div>`;
    if (term !== null) { const e = pant.querySelector("#pcTerm"); if (e) e.textContent = term; }
    if (app === "terminal") pant.querySelector("#pcCmd")?.focus();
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
  // una acción de escritorio: el servidor la aplica y devuelve el estado nuevo (o el motivo por el que no se pudo)
  const act = async (datos) => {
    let r;
    try { r = await enviar(datos); }
    catch (er) { msg = er.lento ? "El servidor tarda en responder; intenta otra vez." : er.message; pintar(); return null; }
    if (r.estado) s = r.estado;
    msg = r.ok === false ? (r.mensaje || "No se pudo hacer eso.") : "";
    pintar();
    return r;
  };
  // la terminal de Windows también la corre el servidor
  const comando = async (linea) => {
    let r;
    try { r = await enviar({ accion: "cmd", linea }); }
    catch (er) { out(`(${er.message})`); return; }
    if (r.estado) s = r.estado;
    if (r.limpiar) { const e = pant.querySelector("#pcTerm"); if (e) e.textContent = ""; }
    else for (const x of r.salida || []) out(x);
    pintar();
  };
  pant.onclick = async (e) => {
    const t = e.target;
    const ap = t.closest("[data-app]"); if (ap) { app = ap.dataset.app; tab = ""; sel = null; msg = ""; pintar(); return; }
    if (t.closest("[data-cerrar-app]")) { app = null; msg = ""; pintar(); return; }
    const tb = t.closest("[data-tab]"); if (tb) { tab = tb.dataset.tab; sel = null; pintar(); return; }
    const or = t.closest("[data-orden]"); if (or) { orden = or.dataset.orden; pintar(); return; }
    const fila = t.closest("tr[data-pid],tr[data-ruta]"); if (fila) { sel = fila.dataset.pid ? +fila.dataset.pid : fila.dataset.ruta; pintar(); return; }
    if (t.closest("[data-matar]")) {
      const p = s.procesos.find((x) => x.pid === sel);
      if (!p) { sel = null; pintar(); return; }
      if (SISTEMA.includes(p.nombre) && !confirm(`«${p.nombre}» es un proceso del sistema. Si lo cierras, el computador puede dejar de responder. ¿Cerrarlo igual?`)) return;
      sel = null;
      await act({ accion: "matar", pid: p.pid, confirmado: true });
      return;
    }
    const ini = t.closest("[data-inicio]"); if (ini) { await act({ accion: "inicio", k: +ini.dataset.inicio }); return; }
    if (t.closest("[data-borrar]")) {
      const ruta = sel; sel = null;
      if (ruta && confirm(`¿Eliminar «${ruta}» para siempre?`)) await act({ accion: "borrar", ruta, confirmado: true });
      else pintar();
      return;
    }
    const pr = t.closest("[data-pred]"); if (pr) { await act({ accion: "pred", nombre: pr.dataset.pred }); return; }
    const ca = t.closest("[data-cancelar]"); if (ca) { await act({ accion: "cancelar", k: +ca.dataset.cancelar }); return; }
    const ex = t.closest("[data-ext]"); if (ex) { await act({ accion: "ext", k: +ex.dataset.ext }); return; }
    const qx = t.closest("[data-quitar-ext]"); if (qx) { await act({ accion: "quitar_ext", k: +qx.dataset.quitarExt }); return; }
    if (t.closest("[data-analizar]")) {
      // lo que encuentra el análisis sale del estado del servidor; no cambia nada
      const am = [...s.archivos.filter((x) => /\.\w+\.exe$/.test(x.ruta)).map((x) => `Archivo: ${x.ruta}`), ...s.procesos.filter((p) => /\.\w+\.exe$/.test(p.nombre)).map((p) => `Proceso: ${p.nombre}`),
        ...s.inicio.filter((i) => i.editor === "Desconocido" && i.activo).map((i) => `Inicio: ${i.nombre} (editor desconocido)`), ...s.seguridad.extensiones.filter((x) => VIRUS_EXT.includes(x.nombre)).map((x) => `Extensión: ${x.nombre}`)];
      pant.querySelector("#pcAnalisis").innerHTML = am.length ? `<div class="pc-fila mal">Se encontraron ${am.length} amenazas (quítalas tú mismo):<br>${am.map(esc).join("<br>")}</div>` : '<div class="pc-fila">✔ No se encontraron amenazas.</div>';
    }
  };
  pant.onchange = async (e) => {
    const t = e.target;
    if (t.dataset.red) await act({ accion: "red", campo: t.dataset.red, valor: t.checked });
    else if (t.dataset.campo) await act({ accion: "campo", campo: t.dataset.campo, valor: t.value });
    else if (t.matches("[data-salida]")) await act({ accion: "salida", valor: t.value });
    else if (t.matches("[data-silencio]")) await act({ accion: "silencio", valor: t.checked });
    else if (t.matches("[data-volumen]")) await act({ accion: "volumen", valor: +t.value });
    else if (t.matches("[data-fauto]")) await act({ accion: "fauto", valor: t.checked });
    else if (t.matches("[data-anio]")) await act({ accion: "anio", valor: +t.value });
    else if (t.dataset.seg) await act({ accion: "seg", campo: t.dataset.seg, valor: t.checked });
  };
  pant.onkeydown = (e) => { if (e.key === "Enter" && e.target.id === "pcCmd") { const l = e.target.value; e.target.value = ""; comando(l); } };
  pintar();
}

// --------------------------------------------------------------------------- servidor Linux (nivel ingeniero) ----
function linux(pant, s, enviar) {
  // la terminal la corre el SERVIDOR: aquí solo se escribe y se muestra lo que vuelve
  pant.innerHTML = `<div class="pc-linux"><pre id="pcTerm"></pre><div class="pc-term-in"><span>${esc(s.usuario)}@${esc(s.host)}:~$</span><input id="pcCmd" spellcheck="false" autocomplete="off" autocapitalize="off"></div></div>`;
  const t = pant.querySelector("#pcTerm"), inp = pant.querySelector("#pcCmd");
  const out = (x) => { t.textContent += x + "\n"; t.scrollTop = t.scrollHeight; };
  out(`Welcome to PinguOS 24.04 LTS (GNU/Linux 6.8.0 x86_64)\nConectado por SSH a ${s.host}. Escribe «help» para ver los comandos.\n`);
  let ocupado = false;
  const comando = async (linea) => {
    ocupado = true;
    try {
      const r = await enviar(linea);
      if (r.ok === false) out(r.mensaje || "No se pudo ejecutar el comando.");
      else if (r.limpiar) t.textContent = "";
      else for (const x of r.salida || []) out(x);
    } catch (er) {
      out(er.lento ? "(el servidor tarda en responder; intenta otra vez)" : `(${er.message})`);
    }
    ocupado = false;
  };
  inp.onkeydown = async (e) => {
    if (e.key !== "Enter" || ocupado) return;
    const linea = inp.value; inp.value = "";
    await comando(linea);
    inp.focus();
  };
  pant.onclick = () => inp.focus();
  setTimeout(() => inp.focus(), 50);
}
