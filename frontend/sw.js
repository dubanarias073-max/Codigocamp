// Service worker de CódigoCamp: hace que la app se pueda instalar, carga más rápido los archivos de la interfaz,
// muestra un aviso claro si se va el internet y actualiza el widget de racha (Windows 11). CódigoCamp funciona con internet.
const VERSION = "cc-v102";
const BASE = ["/offline.html", "/js/offline.js", "/img/codi/triste.svg", "/img/codi/saludo.svg", "/js/codi.js", "/js/temporada.js", "/js/escena-codi.js", "/js/prueba.js", "/js/trabajo/analisis.js", "/js/trabajo/analisis-local.js", "/js/trabajo/puertos.js", "/js/trabajo/servidores-dev.js", "/css/app.css", "/css/tema.css", "/js/app.js", "/js/auth.js", "/js/iconos.js", "/js/enlaces.js", "/js/iconos-ilustrados.js", "/js/escenas-tienda.js", "/js/mascota.js", "/js/trabajo/errores-salida.js", "/js/trabajo/conector.js", "/js/trabajo/equipo.js", "/js/trabajo/gitequipo.js", "/js/trabajo/office.js", "/js/trabajo/terminal-real.js", "/js/cosmeticos.js", "/js/carga.js", "/js/tema.js", "/js/pwa.js", "/js/abrir-en-app.js", "/js/escenas-temporada.js", "/js/escenas-fondos.js", "/js/racha-perdida.js", "/js/celebracion.js", "/js/mascotas.js", "/js/corredores.js", "/js/iconos-cartas.js", "/js/teclado-guia.js", "/js/ciudad.js", "/js/ciudad-sprites.js", "/js/ciudad-pc.js", "/css/ciudad.css", "/css/ciudad-movil.css", "/js/eventos-locos.js", "/js/aviso-notificaciones.js", "/js/insignia.js", "/js/medallas.js", "/js/medalla-especial.js",
  "/img/app/icon-192.png", "/img/app/icon-512.png", "/img/logo-icon.png", "/img/favicon.png", "/manifest.webmanifest"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  // borra todo lo anterior (incluidas las copias del antiguo modo «sin conexión»)
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

/** Archivos de tu equipo (Conector) servidos por trozos: los videos enormes empiezan al instante y se pueden adelantar. */
async function trozoDeEquipo(clientId, hash, desde, largo) {
  const lista = [await self.clients.get(clientId), ...(await self.clients.matchAll({ type: "window" }))].filter(Boolean);
  for (const c of lista) {
    const r = await new Promise((ok) => {
      const canal = new MessageChannel();
      const espera = setTimeout(() => ok(null), 60000);
      canal.port1.onmessage = (ev) => { clearTimeout(espera); ok(ev.data); };
      c.postMessage({ tipo: "cc-equipo-parte", hash, desde, largo }, [canal.port2]);
    });
    if (r && !r.error) return r;
  }
  throw new Error("sin pestaña");
}
function respuestaEquipo(e, url) {
  const hash = url.pathname.split("/")[2] || "";
  const total = Number(url.searchParams.get("t")) || 0;
  const tipo = url.searchParams.get("m") || "application/octet-stream";
  const descarga = url.searchParams.get("d");
  const rango = /bytes=(\d+)-(\d*)/.exec(e.request.headers.get("range") || "");
  if (rango && !descarga) {
    const desde = Number(rango[1]);
    const pedido = rango[2] ? Number(rango[2]) - desde + 1 : 2 * 1024 * 1024;
    return trozoDeEquipo(e.clientId, hash, desde, Math.min(pedido, 4 * 1024 * 1024)).then(({ bytes }) => new Response(bytes, {
      status: 206,
      headers: { "Content-Type": tipo, "Accept-Ranges": "bytes", "Content-Length": String(bytes.byteLength), "Content-Range": `bytes ${desde}-${desde + bytes.byteLength - 1}/${total}` },
    }), () => new Response("", { status: 504 }));
  }
  // Sin rango (descargas): el archivo entero, trozo a trozo, sin cargarlo en memoria
  let pos = 0;
  const flujo = new ReadableStream({
    async pull(ctl) {
      if (pos >= total) { ctl.close(); return; }
      try { const { bytes } = await trozoDeEquipo(e.clientId, hash, pos, 8 * 1024 * 1024); if (!bytes.byteLength) { ctl.close(); return; } pos += bytes.byteLength; ctl.enqueue(bytes); }
      catch (err) { ctl.error(err); }
    },
  });
  const h = { "Content-Type": tipo, "Content-Length": String(total), "Accept-Ranges": "bytes" };
  if (descarga) h["Content-Disposition"] = `attachment; filename*=UTF-8''${encodeURIComponent(descarga)}`;
  return Promise.resolve(new Response(flujo, { status: 200, headers: h }));
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;               // CDN, GitHub… directo
  if (url.pathname.startsWith("/__equipo/")) { e.respondWith(respuestaEquipo(e, url)); return; }
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return; // datos y sesión: siempre red
  if (req.mode === "navigate") {
    // Páginas: siempre de la red. Si no hay internet, un aviso claro con «Reintentar».
    e.respondWith(fetch(req).catch(() => caches.match("/offline.html")));
    return;
  }
  if (/^\/(css|js|widgets)\//.test(url.pathname) || url.pathname === "/manifest.webmanifest") {
    // Código de la interfaz: red primero, así cada actualización (arreglos de seguridad incluidos) se usa al instante.
    // Sin red, la última copia guardada.
    e.respondWith(fetch(req).then((r) => { if (r.ok && r.type === "basic") { const copia = r.clone(); caches.open(VERSION).then((c) => c.put(req, copia)); } return r; })
      .catch(async () => (await caches.match(req)) || (await caches.match(url.pathname)) || Response.error()));
    return;
  }
  if (/^\/(img|vendor|fondo-propio)\//.test(url.pathname)) {
    // Imágenes y librerías grandes (Monaco, Pyodide): lo guardado al instante y se actualiza por detrás.
    e.respondWith(caches.open(VERSION).then(async (c) => {
      const guardada = (await c.match(req)) || (await caches.match(req)) || (await caches.match(url.pathname));
      const red = fetch(req).then((r) => { if (r.ok && r.type === "basic") c.put(req, r.clone()); return r; }).catch(() => guardada);
      return guardada || red;
    }));
  }
});

// ---- Widgets (Windows 11: panel de widgets) ----
async function actualizarWidget(widget) {
  const def = widget.definition;
  const [plantilla, datos] = await Promise.all([
    fetch(def.msAcTemplate).then((r) => r.text()),
    fetch(def.data, { credentials: "same-origin" }).then((r) => (r.ok ? r.text() : JSON.stringify({
      racha: "—", estado: "Inicia sesión en CódigoCamp", xp: "—", diamantes: "—", vidas: "—", meta: "—", nombre: "", xp_hoy: 0, meta_xp: "—", progreso_hoy: 0,
      racha_maxima: "—", salvarrachas: "—", titulo: "", semana_texto: "· · · · · · ·", semana: "LMMJVSD".split("").map((letra) => ({ letra, icono: "·" })),
      url_practicar: `${location.origin}/pages/login.html`, url_cofres: `${location.origin}/pages/login.html`, url_calendario: `${location.origin}/pages/login.html`,
    }))).catch(() => JSON.stringify({ racha: "—", estado: "Sin conexión", semana_texto: "· · · · · · ·", semana: "LMMJVSD".split("").map((letra) => ({ letra, icono: "·" })),
      url_practicar: `${location.origin}/pages/inicio.html?app=1`, url_cofres: `${location.origin}/pages/recompensas.html?app=1`, url_calendario: `${location.origin}/pages/perfil.html?app=1#calendario` })),
  ]);
  await self.widgets.updateByTag(def.tag, { template: plantilla, data: datos });
}
async function actualizarTodos() {
  if (!self.widgets) return;
  for (const tag of ["racha", "reloj", "meta", "calendario"]) {
    const w = await self.widgets.getByTag(tag).catch(() => null);
    if (w) await actualizarWidget(w);
  }
}
self.addEventListener("widgetinstall", (e) => e.waitUntil(actualizarWidget(e.widget)));
self.addEventListener("widgetresume", (e) => e.waitUntil(actualizarWidget(e.widget)));
self.addEventListener("widgetclick", (e) => { if (e.action === "abrir") e.waitUntil(self.clients.openWindow("/pages/inicio.html?app=1")); });
self.addEventListener("widgetuninstall", () => {});
self.addEventListener("periodicsync", (e) => { if (e.tag === "widget-racha") e.waitUntil(actualizarTodos()); });
self.addEventListener("message", (e) => { if (e.data === "actualizar-widget") e.waitUntil(actualizarTodos()); });

// ---- Notificaciones push (racha en peligro, repaso, liga): llegan aunque CódigoCamp esté cerrado
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { cuerpo: e.data?.text() }; }
  // Ícono = Codi con la cara del aviso; insignia (barra del celular) = logo de CódigoCamp; botón de acción como Duolingo
  const t = String(d.etiqueta || "");
  const cara = t.startsWith("racha-1") ? "alarma" : t === "racha-perdida" ? "triste" : t.startsWith("racha") ? "preocupado"
    : t === "salvarrachas" ? "feliz" : t === "liga" || t === "medalla" ? "celebra" : t === "repaso" ? "pensando" : "saludo";
  e.waitUntil(self.registration.showNotification(d.titulo || "CódigoCamp", {
    body: d.cuerpo || "", icon: `/img/codi/${cara}.png`, badge: "/img/app/badge-96.png", tag: t.startsWith("racha-") ? "racha" : (t || "codigocamp"),
    renotify: true, data: { url: d.url || "/pages/inicio.html" }, vibrate: t.startsWith("racha") ? [80, 50, 80, 50, 160] : [60, 40, 60],
    actions: d.accion ? [{ action: "abrir", title: d.accion }] : [],
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const destino = new URL(e.notification.data?.url || "/pages/inicio.html", self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ventanas) => {
    const abierta = ventanas.find((v) => v.url.startsWith(self.location.origin));
    if (abierta) { abierta.navigate(destino).catch(() => {}); return abierta.focus(); }
    return self.clients.openWindow(destino);
  }));
});
