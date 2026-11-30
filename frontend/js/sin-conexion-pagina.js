// Página «Lecciones sin conexión»: funciona sin internet (todo sale de este dispositivo).
import * as SC from "/js/sin-conexion.js";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function pintar(mensaje = "") {
  const p = SC.paquete();
  const pend = SC.pendientes();
  const en = navigator.onLine;
  const lecciones = p?.lecciones || [];
  const quedan = lecciones.filter((l) => !l.hecha);
  const comp = SC.estadoCompleto();
  const instalada = SC.appInstalada();
  const bloqueCompleto = `<div class="sc-caja sc-completo ${comp ? "on" : ""}"><div class="sc-tit"><span class="sc-ico">${comp ? "✅" : "📲"}</span><div><b>Todo CódigoCamp sin conexión</b><span class="sc-pm">👑 Premium</span></div></div>
      ${comp ? `<p class="sc-sub">✅ Activado en este dispositivo: ${comp.archivos} archivos (${(comp.bytes / 1048576).toFixed(0)} MB). Abre la app sin internet: Inicio, tu progreso, Trabajo (editor, Python y JavaScript), tus proyectos y las lecciones descargadas funcionan. Se actualiza solo cuando hay internet (última vez: ${new Date(comp.fecha).toLocaleString("es")}).</p>
        <p class="sc-sub">Necesitan internet: Codi (IA), chats, duelos, ligas en vivo, la tienda y enviar a los repositorios del equipo.</p>
        <div class="sc-bt">${en ? `<button class="bj sec" data-a="actualizar">🔄 Actualizar ahora</button>` : ""}<button class="bj sec" data-a="desactivar">Desactivar</button></div>`
      : true ? `<p class="sc-sub">Con Premium se guarda <b>sola</b> la primera vez que abres CódigoCamp con internet (en la app o en el navegador). Si quieres hacerlo ya: guarda toda la app en este dispositivo (unos ${en ? "50" : "—"} MB) y úsala sin internet: el camino de lecciones, tu progreso, Trabajo con el editor, Python y JavaScript, y tus proyectos. Lo que hagas sin conexión se guarda en tu cuenta al volver.</p>
        <div class="sc-bt"><button class="bj" data-a="activar" ${en ? "" : "disabled"}>📲 Activar en este dispositivo</button></div><div class="sc-prog" hidden><i></i><span></span></div>`
      : `<p class="sc-sub">Primero instala CódigoCamp como app en este computador o celular (es gratis y tarda un segundo). Después vuelve aquí y actívalo.</p>
        <div class="sc-bt"><a class="bj" href="/pages/configuracion.html#app">📲 Instalar la app</a></div>`}</div>`;
  $("#sc").innerHTML = `<header class="sc-cab"><a class="sc-volver" href="/pages/inicio.html" aria-label="Volver">‹</a><h1>📥 Sin conexión</h1>
      <span class="sc-estado ${en ? "si" : "no"}">${en ? "● Con internet" : "● Sin internet"}</span></header>
    ${mensaje ? `<div class="sc-caja">${mensaje}</div>` : ""}
    ${bloqueCompleto}
    ${pend ? `<div class="sc-caja aviso-oro"><b>⏳ ${pend} lección${pend === 1 ? "" : "es"} por guardar en tu cuenta.</b>
        <p class="sc-sub">${en ? "Tienes internet: guárdalas ahora." : "Se guardan solas (XP, racha y diamantes) cuando vuelvas a tener internet."}</p>
        ${en ? `<div class="sc-bt"><button class="bj" data-a="guardar">Guardar ahora</button></div>` : ""}</div>` : ""}
    ${p ? `<p class="sc-sub">Curso: <b>${esc(p.curso?.nombre)}</b> · ${quedan.length} de ${lecciones.length} por hacer · descargadas el ${new Date(p.descargado).toLocaleDateString("es")}</p>
      <ul class="sc-lista">${lecciones.map((l, i) => `<li>${l.hecha ? `<span class="l hecha"><span class="n">✓</span><span class="t"><b>${esc(l.nivel.titulo)}</b><small>${esc(l.nivel.seccion)} · hecha</small></span></span>`
        : `<a href="/pages/reto.html?offline=${l.nivel.id}"><span class="n">${i + 1}</span><span class="t"><b>${esc(l.nivel.titulo)}</b><small>${esc(l.nivel.seccion)} · ${l.retos.length} preguntas · ${l.nivel.tipo === "practica" ? "práctica" : "lección"}</small></span><span>▶</span></a>`}</li>`).join("")}</ul>`
      : `<div class="sc-vacio"><b>📭</b><p>No tienes lecciones descargadas en este dispositivo.</p></div>`}
    <div class="sc-caja"><b>Descargar lecciones</b><p class="sc-sub">Con internet, descarga las próximas lecciones de tu curso para practicar en el bus, sin datos o donde no haya señal. Sin conexión no se gastan vidas. Los retos que ejecutan código necesitan internet y no se descargan.</p>
      <div class="sc-bt sc-cuadros">${[10, 20, 40, 100].map((n) => `<button class="bj ${n === 20 ? "" : "sec"}" data-n="${n}" ${en ? "" : "disabled"}>⬇ ${n} lecciones</button>`).join("")}
      </div>${p ? `<div class="sc-bt"><button class="bj sec" data-a="borrar">🗑 Borrar descargas</button></div>` : ""}</div>`;
}

document.addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.n) {
    b.disabled = true; b.textContent = "Descargando…";
    try { const p = await SC.descargar(Number(b.dataset.n)); pintar(`✅ Listo: ${p.lecciones.length} lecciones de ${esc(p.curso.nombre)} en este dispositivo.`); }
    catch (x) { pintar(`⚠️ ${esc(x.message)}${x.estado === 402 ? ' <a href="/pages/premium.html">Ver Premium 👑</a>' : ""}`); }
  } else if (b.dataset.a === "guardar") {
    b.disabled = true;
    try { const r = await SC.sincronizar(); const ok = r?.resultados.filter((x) => x.estado === "ok").length || 0; pintar(`✅ Guardadas ${ok}: +${r?.xp || 0} XP${r?.diamantes ? ` y ${r.diamantes} 💎` : ""}.`); }
    catch (x) { pintar(`⚠️ ${esc(x.message)}`); }
  } else if (b.dataset.a === "activar" || b.dataset.a === "actualizar") {
    b.disabled = true; b.textContent = "Guardando la app…";
    const prog = document.querySelector(".sc-prog");
    if (prog) prog.hidden = false;
    try {
      const r = await SC.activarCompleto((h, t) => { if (prog) { prog.querySelector("i").style.width = `${Math.round(h / Math.max(1, t) * 100)}%`; prog.querySelector("span").textContent = `${h} de ${t} archivos`; } });
      pintar(`✅ ¡Listo! CódigoCamp ya funciona sin internet en este dispositivo${r.fallos ? ` (${r.fallos} archivos no se pudieron guardar; se reintentan solos)` : ""}.`);
    } catch (x) { pintar(`⚠️ ${esc(x.message)}${x.estado === 402 ? ' <a href="/pages/premium.html">Ver Premium 👑</a>' : ""}`); }
  } else if (b.dataset.a === "desactivar" && confirm("¿Quitar CódigoCamp sin conexión de este dispositivo? (Tus lecciones descargadas se conservan.)")) {
    await SC.desactivarCompleto(); pintar("Se quitó el modo sin conexión completo.");
  } else if (b.dataset.a === "borrar" && confirm("¿Borrar las lecciones descargadas de este dispositivo? (Lo que ya hiciste y falta guardar se conserva.)")) {
    SC.borrar(); pintar("Descargas borradas.");
  }
});
addEventListener("online", () => pintar()); addEventListener("offline", () => pintar());
pintar();
