// Estructura común de las páginas con sesión: barra lateral, panel de estadísticas y barra inferior (móvil).
import { mascotaPrincipal } from "/js/mascotas.js";
import { protegerCuenta } from "./privacidad.js";
import { api, getUser } from "/js/auth.js";
import { iconoSVG } from "/js/iconos.js";
import { aplicarCosmeticos, conMarco, cosmeticosGuardados } from "/js/cosmeticos.js";
import { estadoInstalacion, instalar } from "/js/pwa.js";
import { saltarCodi } from "/js/codi.js";
import { sonar } from "/js/sonidos.js";
export { api };
export { aplicarCosmeticos, conMarco };

// Se pinta al instante lo último que la persona tenía puesto (fondo, puntero…); al llegar sus datos se actualiza.
try { aplicarCosmeticos(cosmeticosGuardados()); } catch { /* sin almacenamiento */ }
// Teclado de CódigoCamp (celular): si lo activaste en Configuración, reemplaza al del sistema en toda la página
try { if (localStorage.getItem("cc_teclado_propio") === "1" && matchMedia("(pointer: coarse)").matches) import("/js/teclado-cc.js").then((m) => m.iniciarTecladoCC()).catch(() => {}); } catch { /* sin almacenamiento */ }

// Guarda el curso elegido en el perfil: Inicio y Aprende usan siempre el mismo.
export const elegirCurso = (slug) => api("/api/ajustes/", { curso: slug });

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const NAV = [["inicio", "inicio", "Inicio"], ["recompensas", "recompensas", "Recompensas"], ["liga", "liga", "Ligas"], ["aprende", "aprende", "Aprende"], ["trabajo", "trabajo", "Trabajo"], ["ia", "ia", "IA"]];
const MAS = [["practica", "practica", "Práctica"], ["tienda", "tienda", "Tienda"], ["perfil", "perfil", "Perfil"], ["configuracion", "configuracion", "Configuración"]];
const url = (p) => `/pages/${p}.html`;
const parar = () => new Promise(() => {}); // detiene la página mientras el navegador cambia de dirección
const $ = (id) => document.getElementById(id);

// Temas: "auto" (predeterminado, sigue al dispositivo), "claro" y "oscuro".
export function aplicarTema(tema) {
  const t = tema === "claro" || tema === "oscuro" ? tema : "auto";
  document.documentElement.dataset.tema = t;
  try { localStorage.setItem("cc_tema", t); } catch {}
}

/** Foto de perfil (o inicial) con el marco que la persona tenga puesto. */
export function fotoDe(u, { tam = 40, marco = u?.cosmeticos?.marco } = {}) {
  const inicial = esc((u?.nombre || "?").charAt(0).toUpperCase());
  const dentro = u?.foto
    ? `<img class="foto-perfil" src="${esc(u.foto)}" alt="" data-inicial="${inicial}" width="${tam}" height="${tam}" style="width:${tam}px;height:${tam}px;object-fit:cover;border-radius:50%;display:block">`
    : `<span class="foto-perfil foto-inicial" style="width:${tam}px;height:${tam}px;font-size:${Math.round(tam * .45)}px">${inicial}</span>`;
  return conMarco(dentro, marco);
}

// Si una foto de perfil no carga (se borró del servidor, sin conexión…), se ve la inicial y no un círculo en blanco.
if (typeof window !== "undefined" && !window.__ccFotoRespaldo) {
  window.__ccFotoRespaldo = true;
  addEventListener("error", (e) => {
    const img = e.target;
    if (img?.tagName !== "IMG" || !img.classList.contains("foto-perfil")) return;
    const tam = img.width || parseInt(img.style.width, 10) || 40;
    const span = document.createElement("span");
    span.className = "foto-perfil foto-inicial";
    span.style.cssText = `width:${tam}px;height:${tam}px;font-size:${Math.round(tam * .45)}px`;
    span.textContent = img.dataset.inicial || "?";
    img.replaceWith(span);
  }, true);
}

export function aviso(texto, error = false) {
  const d = document.createElement("div");
  d.className = "aviso" + (error ? " error" : "");
  d.textContent = texto;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 3000);
}

const chips = (pr) => {
  const p = pr.perfil;
  return `<span class="chip mineral-diamante" title="Diamantes: se ganan en Recompensas y se gastan en la tienda">${iconoSVG("diamante", "stat-icon")} <b data-s="diamante">${p.diamante}</b></span>
    <span class="chip" title="Experiencia total, no se gasta">${iconoSVG("moneda_xp", "stat-icon")} <b data-s="xp_total">${p.xp_total}</b></span>
    <span class="chip" title="Racha de días">${iconoSVG("racha", "stat-icon")} <b data-s="racha_actual">${p.racha_actual}</b></span>
    <a class="chip chip-salva" href="/pages/tienda.html#potenciador" title="Salvarrachas: si un día no practicas, se gasta uno solo y tu racha no se pierde. Tienes ${p.salvarrachas}. En la tienda puedes tener hasta 2; cada 10 días de racha ganas uno más (aunque pases de 2).">${iconoSVG("salvarrachas", "stat-icon")} <b data-s="salvarrachas">${p.salvarrachas}</b></a>
    <span class="chip" title="Vidas">${iconoSVG("vidas", "stat-icon")} <b data-s="vidas">${p.vidas_infinitas ? "∞" : p.vidas}</b></span>`;
};

// Actualiza los números de las estadísticas sin recargar (después de comprar o completar un reto).
export function actualizarStats(pr) {
  document.querySelectorAll("[data-s]").forEach((el) => { if (pr.perfil[el.dataset.s] !== undefined) el.textContent = el.dataset.s === "vidas" && pr.perfil.vidas_infinitas ? "∞" : pr.perfil[el.dataset.s]; });
  revisarNivel(pr.perfil);
  revisarRacha(pr.perfil);
}

/** La llama del encabezado: gris si hoy todavía no practicas, encendida (y animada) cuando ya lo hiciste.
 *  La primera vez del día que la racha queda hecha, sale la pantalla grande de la racha (fuera de un reto en curso). */
export function revisarRacha(perfil) {
  if (!perfil) return;
  document.querySelectorAll('[data-s="racha_actual"]').forEach((b) => {
    const chip = b.closest(".chip");
    if (!chip) return;
    const antes = chip.classList.contains("llama-on");
    chip.classList.toggle("llama-off", perfil.practicado_hoy === false);
    chip.classList.toggle("llama-on", perfil.practicado_hoy === true);
    if (!antes && perfil.practicado_hoy && chip.dataset.visto) { chip.classList.remove("enciende"); void chip.offsetWidth; chip.classList.add("enciende"); }
    chip.dataset.visto = "1";
  });
  if (perfil.practicado_hoy && perfil.racha_actual && !/\/pages\/reto\.html/.test(location.pathname)) {
    import("/js/celebracion.js").then((m) => m.celebrarRacha(perfil)).catch(() => {});
  }
}

/** ⚡ Cinta del evento activo (XP doble, diamantes dobles…) arriba del contenido, con cuenta regresiva. */
function mostrarEvento(ev) {
  const main = document.querySelector("main.centro, main") || document.body;
  if (document.querySelector(".cc-evento") || /\/pages\/(reto|trabajo|admin)\.html/.test(location.pathname)) return;
  const cinta = document.createElement("div");
  cinta.className = `cc-evento ev-${ev.tipo}`;
  cinta.innerHTML = `<span class="ev-ic">${ev.emoji}</span><span class="ev-t"><b>${esc(ev.nombre)}</b><small>${esc(ev.texto)}</small></span><span class="ev-reloj"></span>`;
  main.prepend(cinta);
  const hasta = new Date(ev.hasta);   // hora local de la persona
  const tic = () => {
    const ms = hasta - Date.now();
    if (ms <= 0) { cinta.remove(); clearInterval(t); return; }
    const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
    cinta.querySelector(".ev-reloj").textContent = h >= 24 ? `⏳ ${Math.floor(h / 24)} d ${h % 24} h` : `⏳ ${h} h ${String(m).padStart(2, "0")} min`;
  };
  const t = setInterval(tic, 30000); tic();
}

/** 🥚→🏆 La forma de Codi según tu nivel; si sube de etapa, pantalla de evolución (no la primera vez que se calcula). */
function revisarEtapaCodi(nivel) {
  import("/js/codi.js").then(({ etapaDeNivel, ponerEtapaCodi }) => {
    let antes = null;
    try { antes = localStorage.getItem("cc_codi_etapa"); } catch { /* nada */ }
    const etapa = etapaDeNivel(nivel);
    const previa = antes === null ? etapa : Number(antes);
    if (ponerEtapaCodi(etapa) && antes !== null && etapa > previa && !/\/pages\/reto\.html/.test(location.pathname)) {
      import("/js/celebracion.js").then((m) => m.celebrarEvolucion(previa, etapa)).catch(() => {});
    }
  }).catch(() => {});
}

/** ¿Subiste de nivel desde la última vez? Fanfarria + Codi celebrando (una sola vez por nivel). */
export function revisarNivel(perfil) {
  const n = Number(perfil?.nivel || 0);
  if (!n) return;
  revisarEtapaCodi(n);
  let visto = 0;
  try { visto = Number(localStorage.getItem("cc_nivel_visto") || 0); localStorage.setItem("cc_nivel_visto", String(n)); } catch { return; }
  if (!visto || n <= visto) return;
  sonar("nivel");
  const capa = document.createElement("div");
  capa.className = "cc-subio";
  capa.setAttribute("role", "status");
  import("/js/codi.js").then(({ codiSVG }) => {
    capa.innerHTML = `<div class="cc-subio-caja">${mascotaPrincipal("celebra", { tam: 110 })}<b>¡Subiste al nivel ${n}!</b><small>Sigue así: cada nivel desbloquea más retos.</small></div>`;
    document.body.appendChild(capa);
    capa.onclick = () => capa.remove();
    setTimeout(() => capa.classList.add("sale"), 2600);
    setTimeout(() => capa.remove(), 3100);
  });
}

// Tocar a Codi en cualquier parte: «boop» y salto
document.addEventListener("click", (e) => {
  const c = e.target.closest?.("svg.codi");
  if (!c || e.target.closest("a,button")) return;
  sonar("boop"); saltarCodi(c);
});

/** El antiguo modo «sin conexión» se quitó: se borran sus copias (pueden ser ~55 MB) una sola vez. */
function limpiarSinConexion() {
  try {
    if (localStorage.getItem("cc_sc_limpio") === "1") return;
    for (const k of Object.keys(localStorage)) if (k.startsWith("cc_offline_")) localStorage.removeItem(k);
    if (typeof caches !== "undefined") caches.keys().then((ks) => ks.filter((k) => /^cc-(completo|api|sin-conexion)/.test(k)).forEach((k) => caches.delete(k))).catch(() => {});
    localStorage.setItem("cc_sc_limpio", "1");
  } catch { /* sin almacenamiento */ }
}

export async function iniciar(activa) {
  // ?incrustado=1: la página se abre dentro de otra (p. ej. los minijuegos dentro de la Ciudad del Código), sin menús
  if (new URLSearchParams(location.search).has("incrustado")) document.documentElement.classList.add("incrustado");
  const user = await getUser();
  if (!user) { try { window.CodigoCampApp?.desconectarWidget(); } catch { /* fuera de la app */ } location.replace(url("login")); await parar(); }
  await protegerCuenta(user);   // si antes estuvo otra cuenta en este navegador, se borran sus copias locales
  if (!user.onboarding) { location.replace(url("onboarding")); await parar(); }
  aplicarTema(user.tema);
  // Enlaces externos (chats, IA, perfiles…): se revisan antes de abrirlos; los de virus o estafas se bloquean
  import("/js/enlaces.js").then((m) => m.protegerEnlaces()).catch(() => {});
  // Cuentas antiguas o términos actualizados: hay que aceptarlos antes de seguir.
  if (user.terminos === false) await (await import("/js/terminos.js")).pedirTerminos();
  // Dentro de la app de Android: el widget queda conectado a esta sesión.
  if (window.CodigoCampApp) import("/js/appnativa.js").then((m) => m.sincronizarWidgetApp(api)).catch(() => {});
  aplicarCosmeticos(user.cosmeticos || {});
  // ¿El administrador respondió a un aviso de seguridad? Un recordatorio con enlace a la conversación.
  if (activa !== "avisos") api("/api/avisos/sin-leer").then((r) => {
    if (!r?.sin_leer) return;
    const a = document.createElement("a");
    a.className = "aviso cc-aviso-admin"; a.href = "/pages/avisos.html";
    a.textContent = `💬 El administrador te respondió (${r.sin_leer}). Toca para leer.`;
    a.style.cssText = "text-decoration:none;cursor:pointer";
    document.body.appendChild(a);
    setTimeout(() => a.remove(), 9000);
  }).catch(() => {});
  // Si el administrador te quita (o te regala) un cosmético, se actualiza al volver a la pestaña sin recargar
  let ultimaRevision = Date.now(), cosmPuestos = JSON.stringify(user.cosmeticos || {});
  document.addEventListener("visibilitychange", async () => {
    if (document.hidden || Date.now() - ultimaRevision < 30000) return;
    ultimaRevision = Date.now();
    try {
      const u = (await api("/api/auth/me/")).user;
      const ahora = JSON.stringify(u?.cosmeticos || {});
      if (u && ahora !== cosmPuestos) { cosmPuestos = ahora; aplicarCosmeticos(u.cosmeticos || {}); }
    } catch { /* sin red */ }
  });
  const [prog, mis] = await Promise.all([api("/api/progreso/"), api("/api/desafios/").catch(() => ({ hoy: [] }))]);
  const p = prog.perfil;
  try { localStorage.setItem("cc_companero", prog.companero || "codi"); } catch { /* nada */ }
  if (prog.evento) mostrarEvento(prog.evento);
  if (prog.regalos && !/\/pages\/(reto|trabajo|admin)\.html/.test(location.pathname)) setTimeout(() => import("/js/regalos.js").then((m) => m.abrirRegalosPendientes()).catch(() => {}), 1200);

  // Premium: en el menú solo si el administrador lo encendió
  const mas = user.premium?.activo ? [["premium", "premium", user.premium.pagado ? "Premium 👑" : "Premium"], ...MAS] : MAS;
  // Minijuegos está dentro de Práctica y el Álbum dentro de Recompensas
  const enSeccion = (k) => k === activa || (k === "liga" && ["chats", "duelos", "comunidad", "ciudad"].includes(activa))
    || (k === "practica" && activa === "minijuegos") || (k === "recompensas" && activa === "album");
  const item = ([k, ic, t]) => `<a class="nav-i${enSeccion(k) ? " on" : ""}" href="${url(k)}"><span class="ic">${iconoSVG(ic, "nav-icon")}</span><span class="t">${t}</span></a>`;
  $("lado").innerHTML = `<a class="logo-app" href="${url("inicio")}"><img src="/img/logo-icon.png" alt="" width="34" height="34"><span>codigocamp</span></a>`
    + NAV.map(item).join("") + '<p class="grupo">Más</p>' + mas.map(item).join("")
    + `<button class="nav-i nav-instalar" id="navInstalar" type="button" hidden><span class="ic" aria-hidden="true">${iconoSVG("instalar", "nav-icon")}</span><span class="t">Instalar app</span></button>`
    + `<a class="yo-chip" href="${url("perfil")}" title="Tu perfil">${fotoDe(user, { tam: 34 })}<span><b>${esc(user.nombre.split(" ")[0])}${user.premium?.pagado ? " 👑" : ""}</b><small>@${esc(user.alias || "")}</small></span></a>`;

  // «Instalar app» en el menú mientras CódigoCamp no esté instalado (y no estés dentro de la app de Android)
  const pintarInstalar = () => {
    const b = document.getElementById("navInstalar"); if (!b) return;
    const e = estadoInstalacion();
    b.hidden = e.instalada || !!window.CodigoCampApp;
    b.onclick = async () => { if (e.puede && await instalar()) b.hidden = true; else location.href = "/pages/configuracion.html#app"; };
  };
  pintarInstalar(); addEventListener("cc-instalable", pintarInstalar);
  revisarNivel(p);
  revisarRacha(p);
  // Las tarjetas entran en orden (una tras otra) solo al abrir la página
  document.body.classList.add("cc-entrando");
  setTimeout(() => document.body.classList.remove("cc-entrando"), 1400);

  const m = mis.hoy.find((x) => !x.completado);
  const der = $("der");
  if (der) der.innerHTML = `<div class="tarjeta stats-der">${chips(prog)}</div>
    <div class="tarjeta"><h3>Nivel ${p.nivel}</h3><div class="barra"><i style="width:${p.xp_nivel}%"></i></div><small>${p.xp_nivel}/100 XP para el siguiente nivel</small></div>
    <div class="tarjeta" data-tarjeta="curso"><h3>Tu curso</h3><p>${prog.curso_actual ? esc(prog.curso_actual.nombre) : "Elige un curso en Configuración"}</p>
      <a class="bj" href="${url("inicio")}">Practicar</a></div>
    ${m ? `<div class="tarjeta"><h3>${iconoSVG(m.clave, "mini-mission-icon")} ${esc(m.titulo)}</h3><div class="barra"><i style="width:${m.progreso / m.meta * 100}%"></i></div>
      <small>${m.progreso}/${m.meta} · Premio: ${esc(m.premio)}</small><p><a href="${url("recompensas")}">Ver desafíos</a></p></div>` : ""}`;

  // Widget de racha de la semana (como el de Duolingo), con Codi y el reloj del día, en la columna derecha de todas las páginas.
  api("/api/widget/").then(async (w) => {
    const { codiSVG, fraseDe } = await import("/js/codi.js");
    const fin = Date.now() + (w.segundos_restantes || 0) * 1000;
    // Codi, el compañero, en todas las páginas: en el menú (computador) y arriba (celular). Tocarlo abre el tutor de IA.
    const animo = w.animo || "saludo";
    // Codi es una mascota: se toca, se acaricia, baila, se duerme y reacciona (js/mascota.js). Mantén pulsado → menú (hablar con la IA…).
    document.querySelector(".yo-chip")?.insertAdjacentHTML("beforebegin", `<div class="codi-lado">
      <span class="codi-lado-img"></span><span class="codi-lado-globo" aria-live="polite">${esc(fraseDe(animo))}</span></div>`);
    const { activarMascota } = await import("/js/mascota.js");
    activarMascota(document.querySelector(".codi-lado-img"), { animo, tam: 64, globo: document.querySelector(".codi-lado-globo"), urlIA: url("ia") });
    const lado = document.getElementById("lado");
    const compacto = () => document.querySelector(".codi-lado")?.classList.toggle("compacto", (lado?.offsetWidth || 0) < 170);
    compacto(); addEventListener("resize", compacto);
    document.querySelector(".tope")?.insertAdjacentHTML("afterbegin", `<span class="codi-tope" title="Codi · tócalo o mantén pulsado"></span>`);
    activarMascota(document.querySelector(".codi-tope"), { animo, tam: 36, urlIA: url("ia") });
    if (der) der.insertAdjacentHTML("afterbegin", `<a class="tarjeta widget-racha${w.practicado_hoy ? " hecho" : w.racha ? " peligro" : ""}" href="${url("perfil")}#calendario" title="Calendario de racha">
      <div class="wr-cab"><span class="wr-codi">${mascotaPrincipal(w.animo || "feliz", { tam: 58 })}</span><div><b>${w.racha}</b><small>día${w.racha === 1 ? "" : "s"} de racha</small></div><span class="wr-hielo" title="Salvarrachas: protegen tu racha si un día no practicas">${iconoSVG("salvarrachas", "wr-mini")} ${w.salvarrachas ?? 0}</span></div>
      <div class="wr-reloj" data-reloj><span>${w.practicado_hoy ? "✅ Racha a salvo · el día termina en" : "⏳ Te quedan hoy"}</span><b data-reloj-num>--:--:--</b></div>
      <div class="wr-semana">${w.semana.map((d) => `<span class="${d.icono === "🔥" ? "si" : d.estado === "salvado" ? "hielo" : ""}${d.hoy ? " hoy" : ""}" title="${d.estado === "salvado" ? "Salvarrachas usado" : ""}"><small>${d.letra}</small><i>${d.icono === "🔥" ? iconoSVG("racha", "wr-dia") : d.estado === "salvado" ? iconoSVG("salvarrachas", "wr-dia") : ""}</i></span>`).join("")}</div>
      <small class="wr-estado">${esc(w.estado)}</small>
      <div class="wr-metas"><span title="Cada 10 días seguidos de racha ganas un salvarrachas (puedes tener más de 2)">🎁 ${w.dias_para_salvarrachas ?? 10} día${w.dias_para_salvarrachas === 1 ? "" : "s"} para +1 salvarrachas</span>
        <span title="Practica de lunes a domingo sin usar salvarrachas: cofre de oro. Todo el mes sin fallar: cofre legendario">⭐ Semana perfecta ${w.semana_dias ?? 0}/7</span></div></a>`);
    if (!w.practicado_hoy) document.querySelector(".tope")?.insertAdjacentHTML("beforeend", `<a class="chip chip-reloj" data-reloj href="${url("inicio")}" title="Horas que te quedan hoy para practicar">⏳ <b data-reloj-num>--:--</b></a>`);
    const tic = () => {
      const seg = Math.max(0, Math.round((fin - Date.now()) / 1000));
      const h = Math.floor(seg / 3600), m = Math.floor(seg % 3600 / 60), x = seg % 60;
      const dos = (n) => String(n).padStart(2, "0");
      const rojo = !w.practicado_hoy && seg <= 3 * 3600;
      for (const el of document.querySelectorAll("[data-reloj]")) {
        el.classList.toggle("rojo", rojo);
        const num = el.querySelector("[data-reloj-num]");
        if (num) num.textContent = el.classList.contains("chip") ? `${h}h ${dos(m)}m` : `${dos(h)}:${dos(m)}:${dos(x)}`;
      }
      document.querySelector(".widget-racha")?.classList.toggle("urgente", rojo);
      if (seg === 0) clearInterval(reloj);
    };
    const reloj = setInterval(tic, 1000);
    tic();
  }).catch(() => {});

  $("inf").innerHTML = NAV.map(([k, ic, t]) => `<a class="inf-i${enSeccion(k) ? " on" : ""}" href="${url(k)}" aria-label="${t}">${iconoSVG(ic, "nav-icon")}</a>`).join("")
    + `<button class="inf-i" id="masBtn" type="button" aria-label="Más">${iconoSVG("configuracion", "nav-icon")}</button>
       <div class="mas" id="masMenu" hidden>${mas.map(item).join("")}</div>`;
  $("masBtn").onclick = () => { $("masMenu").hidden = !$("masMenu").hidden; };

  $("contenido").insertAdjacentHTML("afterbegin", `<div class="tope">${chips(prog)}</div>`);
  document.body.classList.remove("cargando");
  // Sin internet (app guardada en el dispositivo): se avisa que se ve lo último guardado
  const avisoRed = () => { if (!navigator.onLine) aviso("📡 Sin conexión: ves lo último guardado. Lo que hagas se guarda en tu cuenta al volver internet."); };
  avisoRed(); addEventListener("offline", avisoRed);
  // Lecciones hechas sin conexión: se guardan en tu cuenta en cuanto vuelve internet
  limpiarSinConexion();
  import("/js/iconos-emoji.js").then((m) => m.activarIconos()).catch(() => {});   // emojis → íconos de CódigoCamp
  return { user, prog };
}
