// Lógica de tienda.html: cosméticos (fondos, punteros, temas, marcos, efectos) con vista previa en vivo, potenciadores y tu colección.
import { iniciar, api, esc, aviso, actualizarStats, aplicarCosmeticos } from "/js/app.js";
import { sonar } from "/js/sonidos.js";
import { iconoSVG } from "/js/iconos.js";
import { vistaPrevia, cargarDisenos, VITRINA } from "/js/cosmeticos.js";
import { escenaArticulo } from "/js/escenas-tienda.js";
const { user } = await iniciar("tienda");
const $ = (id) => document.getElementById(id);
const RAREZA = { comun: "Común", raro: "Raro", epico: "Épico", legendario: "Legendario" };
const COSMETICO = new Set(["fondo", "cursor", "tema", "marco", "efecto", "dedo", "codi", "teclado"]);
const TACTIL = matchMedia("(pointer: coarse)").matches;
// Modo ligero: celulares y equipos modestos (o «reducir movimiento»). Se ve igual de bonito, pero sin las animaciones que
// obligan a redibujar la pantalla en cada cuadro (sombras que laten, bordes giratorios, texto brillante, destellos).
const LIGERO = TACTIL || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4 || navigator.connection?.saveData
  || matchMedia("(prefers-reduced-motion: reduce)").matches;
document.documentElement.classList.toggle("tienda-ligera", Boolean(LIGERO));
const AYUDA = {
  fondo: "El fondo se ve detrás de todas las páginas. Prueba cómo queda con «Probar».",
  cursor: TACTIL ? "Los punteros se ven cuando usas mouse (en el computador). Cada uno trae 3: normal, mano (enlaces y botones) y texto (para escribir). En el celular prueba los «Rastros»." : "Cada puntero trae 3: normal, mano (enlaces y botones) y texto (para escribir). Pasa el mouse por cada uno para probarlo.",
  tema: "Cambia el color de botones, barras y enlaces en todo CódigoCamp.",
  marco: "Un aro alrededor de tu foto de perfil: se ve en tu perfil, en los chats y en la barra lateral.",
  efecto: "Haz clic en la vista previa para ver el efecto.",
  dedo: "Rastros: siguen tu mouse en el computador y tu dedo en el celular (también mientras desplazas la pantalla). Pruébalos moviendo el mouse o deslizando el dedo sobre cada tarjeta.",
  codi: "Viste a tu mascota (la que elegiste en tu perfil: Codi, Bit, Chip…): el accesorio que te pongas lo lleva en el menú, en las lecciones, en los widgets y en toda la página. Pulsa «Probar» para verlo en vivo.",
  teclado: "Diseños para el teclado del celular: actívalo en Configuración → «Teclado de CódigoCamp» y se pone en toda la página (IA, Aprende, Retos, Trabajo y la terminal). Cada diseño tiene su fondo y su propio sonido al teclear; los épicos y legendarios se mueven y sueltan chispas. Toca la vista previa para escucharlo.",
  potenciador: "Vidas, salvarrachas, XP y cofres sorpresa.",
  coleccion: "Todo lo que tienes. Ponte o quítate cada cosmético cuando quieras. Los exclusivos salen de los cofres de Recompensas.",
};
let saldo = 0, items = [], equipados = { ...(user.cosmeticos || {}) }, catalogo = [], tab = "fondo", probando = null;
{ const h = location.hash.slice(1); if (h && document.querySelector(`#tabs [data-t="${CSS.escape(h)}"]`)) tab = h; }   // /tienda.html#potenciador

function boton(i) {
  const iconoMoneda = iconoSVG("diamante", "icono-moneda");
  if (COSMETICO.has(i.tipo) && i.tuyo) {
    const puesto = equipados[i.tipo] === i.clave;
    return `<button class="bj${puesto ? " puesto" : ""}" type="button" data-equipar="${esc(i.clave)}" data-tipo="${i.tipo}">${puesto ? `${iconoSVG("check", "btn-ic")} Puesto · quitar` : "Ponérmelo"}</button>`;
  }
  if (i.tuyo) return `<button class="bj" type="button" disabled>${iconoSVG("check", "btn-ic")} En tu colección</button>`;
  if (i.exclusivo) return `<button class="bj" type="button" disabled>${iconoSVG("cofre", "btn-ic")} Solo en cofres</button>`;
  const falta = i.precio - saldo;
  const antes = i.precio_antes ? `<s class="precio-antes">${i.precio_antes}</s> ` : "";
  if (falta > 0) return `<button class="bj" type="button" disabled>${iconoMoneda} ${antes}${i.precio} · te faltan ${falta}</button>`;
  return `<button class="bj${i.descuento ? " bj-oferta" : ""}" type="button" data-c="${esc(i.clave)}">${iconoMoneda} ${antes}${i.precio} diamantes</button>`;
}

/** Clases y estilo de la «vitrina» que el administrador eligió en el panel (3D, aura, brillo, destellos). */
function vitrina(v) {
  if (!v) return { clases: "", estilo: "" };
  const c = [];
  if (v.efecto && v.efecto !== "ninguno") c.push(`vit-${v.efecto}`, ...(v.efecto === "inclinar" && TACTIL ? ["vit-balanceo"] : []));
  if (/^#[0-9a-f]{6}$/i.test(v.aura || "")) c.push("vit-aura");
  if (v.brillo) c.push("vit-brillo");
  if (v.destellos) c.push("vit-destellos");
  return { clases: c.length ? ` ${c.join(" ")}` : "", estilo: /^#[0-9a-f]{6}$/i.test(v.aura || "") ? ` style="--vit-aura:${v.aura}"` : "" };
}
function tarjeta(i) {
  const cos = COSMETICO.has(i.tipo);
  const vit = vitrina(Object.keys(i.vitrina || {}).length ? i.vitrina : VITRINA[i.clave]);
  return `<div class="tarjeta producto rareza-${esc(i.rareza)}${i.tuyo ? " tuyo" : ""}${cos ? " cosmetico" : ""}${vit.clases}"${vit.estilo} data-clave="${esc(i.clave)}" data-tipo="${esc(i.tipo)}">
    <span class="producto-rango">${esc(RAREZA[i.rareza] || "Común")}</span>${i.descuento && !i.tuyo ? `<span class="producto-oferta">-${i.descuento}%</span>` : ""}
    ${cos ? `<div class="vista vista-${i.tipo}" data-prev="${esc(i.clave)}"></div>` : i.imagen && /^\/api\/admin-img\/[a-f0-9]+\.(png|jpe?g|webp|gif)$/.test(i.imagen) ? `<div class="vista vista-img"><img class="producto-img" src="${esc(i.imagen)}" alt="" loading="lazy" decoding="async"></div>` : (i.especial ? `<span class="ic ic-${esc(i.rareza)}" style="font-size:44px;line-height:1">${esc(i.icono)}</span>` : escenaArticulo(i.clave, "potenciador") ? `<div class="vista vista-potenciador cc-prev-escena">${escenaArticulo(i.clave, "potenciador")}</div>` : `<span class="ic ic-${esc(i.rareza)}">${iconoSVG(i.clave, "producto-icon")}</span>`)}
    <h3>${esc(i.nombre)}</h3><small>${esc(i.descripcion)}</small>
    ${cos && !["cursor", "efecto", "dedo", "teclado"].includes(i.tipo) ? `<button type="button" class="probar" data-probar="${esc(i.clave)}" data-tipo="${i.tipo}">${probando?.clave === i.clave ? "Dejar de probar" : "Probar"}</button>` : ""}
    ${boton(i)}${cos && !i.exclusivo && i.precio ? `<button type="button" class="regalar" data-regalar="${esc(i.clave)}" title="Regalárselo a un amigo">Regalar</button>` : ""}</div>`;
}

document.querySelectorAll("#tabs [data-ic]").forEach((el) => { el.innerHTML = iconoSVG(el.dataset.ic, "tab-svg"); });
// Lo más caro (y bacano) primero dentro de cada pestaña.
const ORDEN_RAREZA = { legendario: 0, epico: 1, raro: 2, comun: 3 };
const porValor = (a, b) => (ORDEN_RAREZA[a.rareza] ?? 4) - (ORDEN_RAREZA[b.rareza] ?? 4) || (b.precio || 0) - (a.precio || 0);
let ofertasHasta = null, relojOfertas = null;
function pintar() {
  document.querySelectorAll("#tabs [data-t]").forEach((b) => { b.classList.toggle("on", b.dataset.t === tab); b.setAttribute("aria-selected", b.dataset.t === tab); });
  $("ayudaTab").textContent = AYUDA[tab];
  let lista;
  if (tab === "coleccion") lista = catalogo.filter((c) => c.tuyo);
  else if (tab === "potenciador") lista = items.filter((i) => i.tipo === "potenciador" || i.tipo === "cofre");
  else {
    const enTienda = items.filter((i) => i.tipo === tab);
    const exclusivos = catalogo.filter((c) => c.tipo === tab && c.exclusivo).map((c) => ({ ...c, tipo: c.tipo }));
    lista = [...enTienda, ...exclusivos];
  }
  if (tab !== "coleccion") lista.sort(porValor);
  $("items").innerHTML = lista.length ? lista.map(tarjeta).join("") : '<p class="nota">Aún no tienes cosméticos. ¡Compra el primero o abre un cofre en Recompensas!</p>';
  observar();
  adornarLegendarios();
  if (ofertasHasta) pintarOfertas();
}

/* Solo trabaja lo que se ve: la vista previa se arma cuando la tarjeta se acerca a la pantalla y las animaciones de las
   tarjetas que quedan fuera se pausan (antes TODAS animaban siempre: eso trababa el celular). */
let vigia = null;
function observar() {
  vigia?.disconnect();
  const tarjetas = $("items").querySelectorAll(".producto");
  if (!("IntersectionObserver" in window)) {
    $("items").querySelectorAll("[data-prev]").forEach(armarVista);
    return;
  }
  vigia = new IntersectionObserver((entradas) => {
    for (const e of entradas) {
      e.target.classList.toggle("fuera", !e.isIntersecting);
      if (e.isIntersecting) e.target.querySelectorAll("[data-prev]:not([data-lista])").forEach(encolar);
    }
  }, { rootMargin: "300px 0px" });
  tarjetas.forEach((t) => { t.classList.add("fuera"); vigia.observe(t); });
}
/* Las vistas se arman de a una por cuadro (antes se armaban varias de golpe al bajar y el celular se trababa) */
const cola = [];
let armando = false;
function encolar(el) {
  if (el.dataset.enCola) return;
  el.dataset.enCola = "1";
  cola.push(el);
  if (!armando) { armando = true; requestAnimationFrame(siguiente); }
}
function siguiente() {
  const t0 = performance.now();
  while (cola.length && performance.now() - t0 < 8) { const el = cola.shift(); if (el.isConnected && !el.dataset.lista) armarVista(el); }
  if (cola.length) requestAnimationFrame(siguiente); else armando = false;
}
function armarVista(el) {
  el.dataset.lista = "1";
  vistaPrevia(el, el.dataset.prev, el.closest(".producto").dataset.tipo);
}

/** Legendarios: destellos que suben y la tarjeta se inclina en 3D siguiendo el mouse. */
const QUIETO = matchMedia("(prefers-reduced-motion: reduce)").matches;
function adornarLegendarios() {
  if (QUIETO || LIGERO) return;
  $("items").querySelectorAll(".producto.vit-destellos").forEach((t, k) => {
    for (let i = 0; i < 6; i++) {
      const d = document.createElement("span");
      d.className = "vit-destello";
      d.style.cssText = `left:${6 + Math.random() * 88}%;bottom:${4 + Math.random() * 40}%;animation-delay:${(i * 0.45 + k * 0.15).toFixed(2)}s;transform:scale(${0.6 + Math.random() * 0.9})`;
      t.append(d);
    }
  });
  $("items").querySelectorAll(".producto.vit-inclinar:not(.rareza-legendario)").forEach((t) => {
    t.onpointermove = (e) => {
      if (e.pointerType !== "mouse") return;
      const r = t.getBoundingClientRect();
      t.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 22}deg`);
      t.style.setProperty("--rx", `${(0.5 - (e.clientY - r.top) / r.height) * 18}deg`);
    };
    t.onpointerleave = () => { t.style.removeProperty("--rx"); t.style.removeProperty("--ry"); };
  });
  $("items").querySelectorAll(".producto.rareza-legendario").forEach((t, k) => {
    for (let i = 0; i < 4; i++) {
      const d = document.createElement("span");
      d.className = "destello-tienda";
      d.style.cssText = `left:${8 + Math.random() * 84}%;bottom:${4 + Math.random() * 30}%;animation-delay:${(i * 0.55 + k * 0.2).toFixed(2)}s;transform:scale(${0.6 + Math.random() * 0.8})`;
      t.append(d);
    }
    t.onpointermove = (e) => {
      if (e.pointerType !== "mouse") return;
      const r = t.getBoundingClientRect();
      t.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 14}deg`);
      t.style.setProperty("--rx", `${(0.5 - (e.clientY - r.top) / r.height) * 12}deg`);
    };
    t.onpointerleave = () => { t.style.removeProperty("--rx"); t.style.removeProperty("--ry"); };
  });
}

async function cargar() {
  await cargarDisenos();   // cosméticos diseñados en el panel de administrador
  const [t, c] = await Promise.all([api("/api/tienda/"), api("/api/cosmeticos/")]);
  saldo = t.minerales.diamante;
  equipados = c.equipados;
  catalogo = c.catalogo;
  const tuyos = new Set(catalogo.filter((x) => x.tuyo).map((x) => x.clave));
  items = t.items.map((i) => ({ ...i, tuyo: i.tuyo || tuyos.has(i.clave) }));
  $("iconoSaldo").innerHTML = iconoSVG("diamante", "icono-moneda");
  $("saldo-diamante").textContent = saldo;
  ofertasHasta = t.ofertas_hasta ? new Date(t.ofertas_hasta) : null;
  pintar();
  pintarOfertas();
}

// 🔥 Ofertas del día: 4 artículos rebajados que cambian a medianoche (con cuenta regresiva)
function pintarOfertas() {
  const caja = $("ofertas");
  const lista = items.filter((i) => i.descuento);
  caja.hidden = !lista.length;
  if (!lista.length) return;
  caja.innerHTML = `<div class="ofertas-cab"><h2>Ofertas del día</h2><span class="ofertas-reloj" id="ofertasReloj"></span></div>
    <div class="rejilla ofertas-rejilla">${lista.map(tarjeta).join("")}</div>`;
  caja.querySelectorAll("[data-prev]").forEach(armarVista);
  const tic = () => {
    const ms = (ofertasHasta || 0) - Date.now();
    if (ms <= 0) { clearInterval(relojOfertas); cargar().catch(() => {}); return; }
    const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000);
    const el = document.getElementById("ofertasReloj");
    if (el) el.textContent = `⏳ Terminan en ${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };
  clearInterval(relojOfertas); tic(); relojOfertas = setInterval(tic, 1000);
}

function confeti() {
  const colores = ["#55d8ff", "#9d75ff", "#ffcb68", "#ff6e9c", "#72e0a3"];
  for (let n = 0; n < 26; n++) {
    const s = document.createElement("span");
    s.className = "confeti";
    s.style.cssText = `--confeti-color:${colores[n % colores.length]};left:${Math.random() * 100}vw;animation-delay:${Math.random() * .5}s;--confeti-tamano:${5 + Math.random() * 8}px`;
    document.body.appendChild(s);
    setTimeout(() => s.remove(), 2600);
  }
}

function mostrarCofre(clave, nombre, premio, cosmetico) {
  const caja = $("cofreCaja");
  caja.innerHTML = `<div class="cofre-ic">${cosmetico ? `<div class="vista vista-${cosmetico}" id="cofrePrev"></div>` : iconoSVG(clave, "producto-icon")}</div><h2>${esc(nombre)}</h2>
    <p class="cofre-prem">${premio ? esc(premio) : "¡Ya es tuyo!"}</p>
    <div class="cofre-btns">${cosmetico ? `<button class="btn pri" type="button" id="cofrePoner">Ponérmelo ya</button>` : ""}<button class="btn" type="button" id="cofreOk">¡Genial!</button></div>`;
  if (cosmetico) vistaPrevia($("cofrePrev"), clave, cosmetico);
  $("cofreFondo").hidden = false;
  $("cofreOk").focus();
  $("cofreOk").onclick = () => { $("cofreFondo").hidden = true; };
  if (cosmetico) $("cofrePoner").onclick = async () => { $("cofreFondo").hidden = true; await equipar(clave, cosmetico, true); };
}

async function equipar(clave, tipo, poner) {
  try {
    const r = await api("/api/cosmeticos/equipar/", { tipo, clave: poner ? clave : null });
    equipados = r.equipados;
    probando = null;
    aplicarCosmeticos(equipados);
    sonar(poner ? "equipar" : "clic");
    aviso(poner ? "¡Listo! Ya lo tienes puesto en todo CódigoCamp." : "Quitado.");
    pintar();
  } catch (x) { aviso(x.message, true); }
}

$("ofertas").onclick = (e) => $("items").onclick(e);
$("items").onclick = async (e) => {
  const rg = e.target.closest("[data-regalar]");
  if (rg) { const it = items.find((x) => x.clave === rg.dataset.regalar); if (it) import("/js/regalos.js").then((m) => m.regalarArticulo(it)).catch((x) => aviso(x.message, true)); return; }
  const pr = e.target.closest("[data-probar]");
  if (pr) {
    const { probar: clave, tipo } = pr.dataset;
    if (probando?.clave === clave) { probando = null; aplicarCosmeticos(equipados); }
    else { probando = { clave, tipo }; aplicarCosmeticos({ ...equipados, [tipo]: clave }); aviso("Vista previa: así se vería. Vuelve a pulsar para dejar de probar."); }
    pintar();
    return;
  }
  const eq = e.target.closest("[data-equipar]");
  if (eq) return equipar(eq.dataset.equipar, eq.dataset.tipo, equipados[eq.dataset.tipo] !== eq.dataset.equipar);
  const b = e.target.closest("[data-c]");
  if (!b) return;
  b.disabled = true;
  const card = b.closest(".producto");
  const nombre = card?.querySelector("h3")?.textContent || "";
  try {
    const r = await api("/api/tienda/comprar/", { clave: b.dataset.c });
    import("/js/sonidos.js").then(({ sonar }) => sonar("moneda")).catch(() => {});
    confeti();
    const tipo = card?.dataset.tipo;
    if (COSMETICO.has(tipo)) mostrarCofre(b.dataset.c, nombre, "¡Nuevo cosmético en tu colección!", tipo);
    else if (r.premio || card?.classList.contains("rareza-epico") || card?.classList.contains("rareza-legendario")) mostrarCofre(b.dataset.c, nombre, r.premio);
    else aviso("¡Compra hecha!");
    actualizarStats(await api("/api/progreso/"));
  } catch (x) { aviso(x.message, true); }
  try { await cargar(); } catch (x) { aviso(x.message, true); }
};
$("tabs").onclick = (e) => { const b = e.target.closest("[data-t]"); if (!b) return; tab = b.dataset.t; if (probando) { probando = null; aplicarCosmeticos(equipados); } pintar(); };
$("cofreFondo").onclick = (e) => { if (e.target.id === "cofreFondo") $("cofreFondo").hidden = true; };
addEventListener("keydown", (e) => { if (e.key === "Escape") $("cofreFondo").hidden = true; });
addEventListener("pagehide", () => { if (probando) aplicarCosmeticos(equipados); });
try { await cargar(); } catch (x) { aviso(x.message, true); }
