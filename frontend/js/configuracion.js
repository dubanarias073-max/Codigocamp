// Lógica de configuracion.html: cuenta, aprendizaje, apariencia, seguridad (contraseña y dispositivos), correos, instalar la app y sesión.
import { salir, terminarSesionLocal } from "./privacidad.js";
import { iniciar, api, esc, aviso, aplicarTema, aplicarCosmeticos } from "/js/app.js";
import { vistaPrevia } from "/js/cosmeticos.js";
import { estadoInstalacion, instalar } from "/js/pwa.js";
const { user, prog } = await iniciar("configuracion");
const $ = (id) => document.getElementById(id);

// Una sección a la vez (como pestañas), según el #ancla de la dirección.
const SECCIONES = [...document.querySelectorAll(".conf-sec")].map((s) => s.id);
function mostrarSeccion(id, enfocar = false) {
  if (!SECCIONES.includes(id)) id = SECCIONES[0];
  document.querySelectorAll(".conf-sec").forEach((s) => { s.hidden = s.id !== id; });
  document.querySelectorAll(".conf-nav a").forEach((a) => {
    const si = a.dataset.sec === id;
    a.setAttribute("aria-selected", String(si));
    a.tabIndex = si ? 0 : -1;
    if (si && enfocar) a.scrollIntoView({ block: "nearest", inline: "center" });
  });
}
document.querySelectorAll(".conf-nav a").forEach((a) => {
  a.addEventListener("click", (e) => {
    e.preventDefault();
    history.replaceState(null, "", "#" + a.dataset.sec);
    mostrarSeccion(a.dataset.sec, true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
});
document.querySelector(".conf-nav").addEventListener("keydown", (e) => {
  if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
  const enlaces = [...document.querySelectorAll(".conf-nav a")];
  const i = enlaces.indexOf(document.activeElement);
  const sig = enlaces[(i + (e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1) + enlaces.length) % enlaces.length];
  e.preventDefault(); sig.focus(); sig.click();
});
addEventListener("hashchange", () => mostrarSeccion(location.hash.slice(1), true));
mostrarSeccion(location.hash.slice(1));

// Instrucciones de instalación: abre las de este dispositivo.
{
  const ua = navigator.userAgent;
  const so = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "ios"
    : /Android/.test(ua) ? "android" : /CrOS/.test(ua) ? "chromeos" : /Windows/.test(ua) ? "windows" : /Mac OS X/.test(ua) ? "macos" : /Linux/.test(ua) ? "linux" : "";
  for (const lista of ["plataformas", "plataformasWidget"]) {
    const d = so && document.querySelector(`#${lista} details[data-so="${so}"]`);
    if (d) { d.open = true; d.classList.add("tuyo"); d.parentElement.prepend(d); }
  }
}

// Cuenta
$("nombre").value = user.nombre;
$("alias").value = user.alias || "";
$("codigo").textContent = user.codigo || "";
$("correo").textContent = user.email;
$("correoOculto").value = user.email;
$("copiarId").onclick = async () => { try { await navigator.clipboard.writeText(user.codigo); aviso("ID copiado"); } catch { aviso("No se pudo copiar", true); } };
$("fCuenta").onsubmit = async (e) => {
  e.preventDefault();
  try { await api("/api/ajustes/", { nombre: $("nombre").value, alias: $("alias").value }); aviso("Cuenta guardada"); } catch (x) { aviso(x.message, true); }
};

// Aprendizaje
$("meta").value = String(prog.perfil.meta_minutos);
$("curso").innerHTML = (await api("/api/cursos/")).cursos.map((c) => `<option value="${esc(c.slug)}"${c.slug === prog.curso_actual?.slug ? " selected" : ""}>${esc(c.nombre)}</option>`).join("");
$("fAprender").onsubmit = async (e) => {
  e.preventDefault();
  try { await api("/api/ajustes/", { curso: $("curso").value, meta: Number($("meta").value) }); aviso("Guardado"); } catch (x) { aviso(x.message, true); }
};

// Apariencia
$("buscable").checked = user.buscable_correo !== false;
$("buscable").onchange = async () => {
  try { await api("/api/ajustes/", { buscable_correo: $("buscable").checked }); aviso("Guardado"); } catch (x) { aviso(x.message, true); $("buscable").checked = !$("buscable").checked; }
};
document.querySelectorAll("[name=tema]").forEach((r) => {
  r.checked = r.value === (user.tema || "auto");
  r.onchange = async () => { aplicarTema(r.value); try { await api("/api/ajustes/", { tema: r.value }); } catch (x) { aviso(x.message, true); } };
});
const pref = (clave, def) => { try { return localStorage.getItem(clave) ?? def; } catch { return def; } };
$("sonido").checked = pref("cc_sonido", "1") !== "0";
import("/js/temporada.js").then(({ temporadaActiva, activarTemporada, temporadaDe }) => {
  $("temporada").checked = temporadaActiva();
  const t = temporadaDe();
  if (t) $("temporadaTxt").textContent += ` Ahora: ${t.icono} ${t.nombre}`;
  $("temporada").onchange = () => activarTemporada($("temporada").checked);
});
$("sonido").onchange = () => { try { localStorage.setItem("cc_sonido", $("sonido").checked ? "1" : "0"); if ($("sonido").checked) import("/js/sonidos.js").then((m) => m.sonar("premio")); } catch { aviso("No se pudo guardar en este navegador.", true); } };
// 🔊 Volumen, 📳 vibración y 🔕 modo clase
$("volumen").value = pref("cc_volumen", "80"); $("volumenTxt").textContent = $("volumen").value;
let volT;
$("volumen").oninput = () => {
  $("volumenTxt").textContent = $("volumen").value;
  import("/js/sonidos.js").then((m) => { m.ponerVolumen(Number($("volumen").value)); clearTimeout(volT); volT = setTimeout(() => m.sonar("correcto"), 180); });
};
$("vibrar").checked = pref("cc_vibrar", "1") !== "0";
$("vibrar").onchange = () => { try { localStorage.setItem("cc_vibrar", $("vibrar").checked ? "1" : "0"); if ($("vibrar").checked) navigator.vibrate?.(40); } catch { /* nada */ } };
const pintarClase = () => {
  const hasta = Number(pref("cc_silencio_hasta", "0"));
  const activo = hasta > Date.now();
  document.querySelector("[data-clase='0']").hidden = !activo;
  $("claseTxt").textContent = activo
    ? `🔕 Silencio activo hasta las ${new Date(hasta).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" })}${new Date(hasta).toDateString() !== new Date().toDateString() ? " de mañana" : ""}.`
    : "Silencia todos los sonidos y la vibración por un rato, sin cambiar tus ajustes.";
};
document.querySelectorAll("[data-clase]").forEach((b) => b.addEventListener("click", () => {
  let hasta = 0;
  if (b.dataset.clase === "manana") { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(6, 0, 0, 0); hasta = d.getTime(); }
  else if (b.dataset.clase !== "0") hasta = Date.now() + Number(b.dataset.clase) * 60000;
  try { if (hasta) localStorage.setItem("cc_silencio_hasta", String(hasta)); else localStorage.removeItem("cc_silencio_hasta"); } catch { /* nada */ }
  pintarClase();
  aviso(hasta ? "🔕 Modo clase activado." : "🔔 Sonidos de vuelta.");
}));
pintarClase();
// Teclado de CódigoCamp (celular)
$("tecladoCC").checked = pref("cc_teclado_propio", "0") === "1";
$("tecladoCC").onchange = async () => {
  const m = await import("/js/teclado-cc.js");
  m.activarTeclado($("tecladoCC").checked);
  if ($("tecladoCC").checked && !matchMedia("(pointer: coarse)").matches) aviso?.("Queda activado: lo verás cuando entres desde tu celular o tableta.");
};
$("tecladoSonido").checked = pref("cc_teclado_sonido", "1") !== "0";
$("tecladoSonido").onchange = () => { try { localStorage.setItem("cc_teclado_sonido", $("tecladoSonido").checked ? "1" : "0"); } catch { /* nada */ } };
$("movimiento").checked = pref("cc_menos_mov", "0") === "1";
$("movimiento").onchange = () => {
  try { localStorage.setItem("cc_menos_mov", $("movimiento").checked ? "1" : "0"); } catch { /* nada */ }
  document.documentElement.classList.toggle("cc-menos-mov", $("movimiento").checked);
  aplicarCosmeticos(user.cosmeticos || {});
};
const TIPOS = { fondo: "Fondo", cursor: "Puntero", tema: "Tema de color", marco: "Marco", efecto: "Efecto", dedo: "Rastro", codi: "Accesorio de mascota" };
async function pintarPuestos() {
  const c = await api("/api/cosmeticos/");
  user.cosmeticos = c.equipados;
  $("puestos").innerHTML = Object.entries(TIPOS).map(([t, n]) => {
    const propios = c.catalogo.filter((x) => x.tuyo && x.tipo === t);
    return `<label class="campo">${n}<select data-tipo="${t}" ${propios.length ? "" : "disabled"}><option value="">${propios.length ? "Ninguno" : "Aún no tienes"}</option>${propios.map((x) => `<option value="${esc(x.clave)}"${c.equipados[t] === x.clave ? " selected" : ""}>${esc(x.nombre)}</option>`).join("")}</select></label>`;
  }).join("");
}
$("puestos").onchange = async (e) => {
  const s = e.target.closest("select[data-tipo]");
  if (!s) return;
  try { const r = await api("/api/cosmeticos/equipar/", { tipo: s.dataset.tipo, clave: s.value || null }); user.cosmeticos = r.equipados; aplicarCosmeticos(r.equipados); aviso("Listo"); } catch (x) { aviso(x.message, true); }
};
$("quitarTodo").onclick = async () => {
  try { for (const t of Object.keys(TIPOS)) await api("/api/cosmeticos/equipar/", { tipo: t, clave: null }); aplicarCosmeticos({}); await pintarPuestos(); aviso("Cosméticos quitados"); } catch (x) { aviso(x.message, true); }
};
pintarPuestos().catch(() => {});

// Seguridad
$("fClave").onsubmit = async (e) => {
  e.preventDefault();
  if ($("claveNueva").value !== $("claveNueva2").value) { aviso("Las contraseñas nuevas no coinciden.", true); return; }
  try {
    await api("/api/auth/password/", { actual: $("claveActual").value, nueva: $("claveNueva").value });
    $("fClave").reset();
    aviso("Contraseña cambiada. Cerramos la sesión en tus otros dispositivos y te enviamos un correo de aviso.");
    pintarSesiones();
  } catch (x) { aviso(x.message, true); }
};
const cuando = (iso) => { const d = new Date(iso); const m = Math.round((Date.now() - d) / 60000); return m < 2 ? "ahora" : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : d.toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" }); };
try {
  const c = await api("/api/ajustes/correos/");
  $("dispositivos").innerHTML = c.dispositivos.length ? c.dispositivos.map((d, i) => `<li><span class="disp-ic">${/iPhone|Android|iPad/.test(d.nombre) ? "📱" : "💻"}</span><span><b>${esc(d.nombre)}</b>${i === 0 ? ' <em class="actual">este dispositivo</em>' : ""}<small>Último acceso ${cuando(d.ultimo)} · primero ${cuando(d.primero)}</small></span></li>`).join("") : '<li class="nota">Sin registros todavía.</li>';
  document.querySelectorAll("[data-correo]").forEach((x) => {
    x.checked = !!c[x.dataset.correo];
    x.onchange = async () => { try { await api("/api/ajustes/correos/", { [x.dataset.correo]: x.checked }); aviso("Guardado"); } catch (err) { x.checked = !x.checked; aviso(err.message, true); } };
  });
} catch { $("dispositivos").innerHTML = '<li class="nota">No se pudo cargar.</li>'; }

// Sesiones abiertas: cerrar una (en ese dispositivo) o todas, de verdad (el servidor las revoca).
async function pintarSesiones() {
  try {
    const { sesiones } = await api("/api/sesiones/");
    $("sesiones").innerHTML = sesiones.map((x) => `<li><span class="disp-ic">${/iPhone|Android|iPad/.test(x.dispositivo) ? "📱" : "💻"}</span><span><b>${esc(x.dispositivo)}</b>${x.actual ? ' <em class="actual">este dispositivo</em>' : ""}<small>Activa ${cuando(x.ultima)} · entró ${cuando(x.creada)} con ${esc(x.metodo)}${x.ip ? ` · IP ${esc(x.ip)}` : ""}</small></span><button type="button" class="mini ses-cerrar" data-sesion="${x.id}" data-actual="${x.actual}">${x.actual ? "Cerrar aquí" : "Cerrar sesión"}</button></li>`).join("") || '<li class="nota">No hay sesiones abiertas.</li>';
    $("cerrarOtras").disabled = sesiones.length < 2;
  } catch { $("sesiones").innerHTML = '<li class="nota">No se pudo cargar.</li>'; }
}
pintarSesiones();
$("sesiones").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-sesion]");
  if (!b) return;
  const actual = b.dataset.actual === "true";
  if (!confirm(actual ? "¿Cerrar la sesión en este dispositivo?" : "¿Cerrar la sesión en ese dispositivo? Quedará fuera al instante.")) return;
  try {
    const r = await api(`/api/sesiones/${b.dataset.sesion}`, undefined, "DELETE");
    if (r.era_esta) { await terminarSesionLocal(); return; }
    aviso("Listo: ese dispositivo ya no tiene tu sesión.");
    pintarSesiones();
  } catch (x) { aviso(x.message, true); }
});
$("cerrarOtras").onclick = async () => {
  if (!confirm("¿Cerrar la sesión en todos los demás dispositivos? Este seguirá dentro.")) return;
  try { const r = await api("/api/sesiones/cerrar-todas/", { excepto_este: true }); aviso(`Cerramos ${r.cerradas} sesión${r.cerradas === 1 ? "" : "es"}.`); pintarSesiones(); }
  catch (x) { aviso(x.message, true); }
};
const salirDeTodos = async () => {
  if (!confirm("¿Cerrar la sesión en TODOS los dispositivos, incluido este?")) return;
  await salir(api, { todas: true });
};
$("cerrarTodas").onclick = salirDeTodos;
$("salirTodos").onclick = salirDeTodos;

// App
function pintarInstalar() {
  const e = estadoInstalacion();
  $("instalar").hidden = !e.puede;
  $("instalarAyuda").innerHTML = e.instalada ? "✓ Ya estás usando la app instalada." : e.puede ? "" : e.ayuda;
}
pintarInstalar();
addEventListener("cc-instalable", pintarInstalar);
$("instalar").onclick = async () => { await instalar(); pintarInstalar(); };

// Widgets en cualquier sistema: usan la sesión que ya está abierta (siguen funcionando hasta que se cierre sesión).
{
  let enlaces = null;
  const pedir = async () => (enlaces ??= await api("/api/widget/conectar/"));
  const enLaApp = !!window.CodigoCampApp;
  pedir().then((e) => {
    // El botón de la app solo aparece si el APK está en frontend/descargas/ (y no si ya estás en la app)
    $("wgApk").hidden = !e.apk || enLaApp;
    if (enLaApp) $("wgEstado").textContent = "✓ Estás en la app: el widget de Android ya usa esta sesión.";
  }).catch((x) => { $("wgEstado").textContent = x.message; });
  $("wgCopiar").onclick = async () => {
    try { const e = await pedir(); await navigator.clipboard.writeText(e.pagina); aviso("Enlace del widget copiado"); }
    catch (x) { aviso(x.message || "No se pudo copiar", true); }
  };
  $("wgFlotante").onclick = () => window.open("/pages/widget.html?mini=1", "cc-widget", "popup=yes,width=340,height=230");
}

// Sesión
$("salir").onclick = () => salir(api);
if (location.hash) document.querySelector(location.hash)?.scrollIntoView();

// ---- 🔔 Notificaciones (como Duolingo) ----
// En la app de Android las muestra la propia app (le pregunta al servidor qué aviso toca); en el navegador, Web Push.
// Los ajustes (qué avisos y a qué hora) son de la cuenta: valen para todos tus dispositivos.
const NT_OPCIONES = [
  ["recordatorio", "🔔", "Recordatorio para practicar", "Un aviso al día, a la hora que elijas, si todavía no has practicado."],
  ["ultimas_horas", "⏳", "Últimas horas de tu racha", "Cuando quedan 3, 2 y 1 hora para medianoche y hoy no has practicado. Codi te avisa."],
  ["encargos", "🎯", "Encargos del día", "A las 8 p. m., si ya practicaste pero te faltan encargos."],
  ["repaso", "🧠", "Preguntas para repasar", "Cuando tienes preguntas falladas esperando (si no tienes racha que salvar)."],
  ["liga", "🏆", "La liga termina hoy", "El domingo por la tarde, con tu puesto."],
  ["medalla", "🏅", "Medalla del mes", "Los últimos 3 días del mes, si te falta poco para ganarla."],
  ["premium", "👑", "Premium por vencer", "Unos días antes de que termine."],
];
const horaTxt = (h) => `${h % 12 || 12}:00 ${h < 12 ? "a. m." : "p. m."}`;
(async () => {
  const lista = document.getElementById("ntLista"), disp = document.getElementById("ntDispositivo"), dia = document.getElementById("ntDia");
  if (!lista) return;
  let aj;
  try { ({ ajustes: aj } = await api("/api/notificaciones/ajustes")); }
  catch (x) { lista.innerHTML = `<p class="nota">${esc(x.message)}</p>`; return; }
  const guardar = async (cambio) => {
    try { ({ ajustes: aj } = await api("/api/notificaciones/ajustes", cambio)); aviso("Guardado"); pintar(); }
    catch (x) { aviso(x.message, true); pintar(); }
  };
  const pintar = () => {
    const horaUsada = aj.hora ?? aj.hora_habitual;
    lista.innerHTML = NT_OPCIONES.map(([k, ic, t, d]) => `<label class="nt-op${aj[k] ? " on" : ""}"><span class="nt-ic" aria-hidden="true">${ic}</span>
      <span class="nt-tx"><b>${t}</b><small>${d}</small>${k === "recordatorio" && aj[k] ? `<span class="nt-hora">A las <select data-nt-hora aria-label="Hora del recordatorio">
        <option value="auto" ${aj.hora == null ? "selected" : ""}>la hora de siempre (${horaTxt(aj.hora_habitual)})</option>
        ${Array.from({ length: 14 }, (_, i) => i + 8).map((h) => `<option value="${h}" ${aj.hora === h ? "selected" : ""}>${horaTxt(h)}</option>`).join("")}</select></span>` : ""}</span>
      <span class="nt-sw"><input type="checkbox" data-nt="${k}" ${aj[k] ? "checked" : ""}><i></i></span></label>`).join("");
    // Así sería un día en que se te olvida practicar
    const pasos = [];
    if (aj.recordatorio) pasos.push([horaUsada, "🔔", "Recordatorio"]);
    if (aj.ultimas_horas) pasos.push([21, "⏳", "Quedan 3 h"], [22, "⏰", "Quedan 2 h"], [23, "🚨", "Última hora"]);
    pasos.sort((x, y) => x[0] - y[0]);
    dia.innerHTML = pasos.length ? `<b>Un día en que se te olvida practicar:</b><ol>${pasos.map(([h, ic, t]) => `<li><span>${ic}</span><small>${horaTxt(h)}</small>${t}</li>`).join("")}<li class="fin"><span>🌙</span><small>12:00 a. m.</small>Se pierde la racha</li></ol>`
      : '<b>Sin avisos de racha.</b> Si se te olvida practicar, nadie te va a recordar 😢';
  };
  pintar();
  lista.addEventListener("change", (e) => {
    if (e.target.matches("[data-nt]")) guardar({ [e.target.dataset.nt]: e.target.checked });
    else if (e.target.matches("[data-nt-hora]")) guardar({ hora: e.target.value });
  });

  // --- este dispositivo ---
  const app = window.CodigoCampApp;
  if (app && typeof app.estadoNotificaciones === "function") {
    const pintarApp = (estado = app.estadoNotificaciones()) => {
      const ok = estado === "activas";
      disp.className = `nt-disp ${ok ? "ok" : "no"}`;
      disp.innerHTML = `<span class="nt-disp-ic">${ok ? "✅" : "🔕"}</span><div><b>${ok ? "Notificaciones activas en esta app" : "Las notificaciones están apagadas en esta app"}</b>
        <small>${ok ? "Te llegan aunque la app esté cerrada." : estado === "bloqueadas" ? "Actívalas en los ajustes de Android para no perder tu racha." : "Dale permiso para que te avisemos antes de perder tu racha."}</small></div>
        ${ok ? '<button type="button" class="bj sec" data-nt-probar>Probar</button>' : `<button type="button" class="bj" data-nt-activar>${estado === "bloqueadas" ? "Abrir ajustes" : "Activar"}</button>`}`;
    };
    window.ccNotifApp = (e) => pintarApp(e);
    addEventListener("visibilitychange", () => { if (!document.hidden) pintarApp(); });
    disp.onclick = (e) => {
      if (e.target.closest("[data-nt-activar]")) app.pedirNotificaciones();
      if (e.target.closest("[data-nt-probar]")) aviso(app.probarNotificacion() ? "Enviada: mira tu barra de notificaciones." : "No se pudo: revisa los permisos.", false);
    };
    pintarApp();
    return;
  }
  const soporta = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (!soporta) {
    disp.className = "nt-disp no";
    disp.innerHTML = `<span class="nt-disp-ic">🔕</span><div><b>Este navegador no muestra notificaciones</b><small>${/iPhone|iPad/.test(navigator.userAgent) ? "En iPhone: instala CódigoCamp en la pantalla de inicio y ábrelo desde ahí." : "En Android, instala la app de CódigoCamp (sección App y widgets): ahí te llegan los avisos."} Igual te llegan los correos.</small></div>`;
    return;
  }
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  const b64 = (t) => { const p = "=".repeat((4 - t.length % 4) % 4); const r = atob((t + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };
  const pintarWeb = () => {
    const ok = Boolean(sub) && Notification.permission === "granted";
    const bloqueado = Notification.permission === "denied";
    disp.className = `nt-disp ${ok ? "ok" : "no"}`;
    disp.innerHTML = `<span class="nt-disp-ic">${ok ? "✅" : "🔕"}</span><div><b>${ok ? "Notificaciones activas en este navegador" : "Notificaciones apagadas en este navegador"}</b>
      <small>${ok ? "Te llegan aunque CódigoCamp esté cerrado." : bloqueado ? "Las bloqueaste: actívalas desde el candado 🔒 de la barra de direcciones." : "Actívalas para que te avisemos antes de perder tu racha."}</small></div>
      ${ok ? '<button type="button" class="bj sec" data-nt-probar>Probar</button><button type="button" class="mini" data-nt-quitar>Apagar</button>' : bloqueado ? "" : '<button type="button" class="bj" data-nt-activar>Activar</button>'}`;
  };
  disp.onclick = async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    b.disabled = true;
    try {
      if (b.matches("[data-nt-activar]")) {
        const permiso = await Notification.requestPermission();
        if (permiso !== "granted") throw new Error("No diste permiso para las notificaciones.");
        const { clave } = await api("/api/push/clave");
        sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(clave) });
        await api("/api/push/suscribir", { suscripcion: sub.toJSON() });
        aviso("🔔 Notificaciones activadas en este navegador.");
      } else if (b.matches("[data-nt-quitar]") && sub) {
        await api("/api/push/quitar", { endpoint: sub.endpoint }).catch(() => {});
        await sub.unsubscribe();
        sub = null;
        aviso("Notificaciones apagadas en este navegador.");
      } else if (b.matches("[data-nt-probar]")) {
        const r = await api("/api/push/probar", {});
        aviso(r.ok ? "Enviada: debería llegarte en unos segundos." : "No se pudo enviar. Apágalas y actívalas otra vez.", !r.ok);
      }
    } catch (x) { aviso(x.message, true); }
    pintarWeb();
  };
  pintarWeb();
})().catch(() => {});
