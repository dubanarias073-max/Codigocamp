// 🎨 Perfil a tu gusto (banner, frase, lenguaje favorito, logro destacado y título del álbum) y la evolución de Codi.
import { api, esc, aviso } from "/js/app.js";
import { codiSVG, ETAPAS_CODI, etapaDeNivel } from "/js/codi.js";
import * as Mm from "/js/mascotas.js";

export function cargarEstilos() {
  if (document.getElementById("css-perfil-estilo")) return;
  const l = document.createElement("link");
  l.id = "css-perfil-estilo"; l.rel = "stylesheet"; l.href = "/css/perfil-estilo.css";
  document.head.append(l);
}

/** Pone el banner en un fondo y devuelve el HTML con frase, título, lenguaje y logro (para tu perfil o el de un amigo). */
export function aplicarEstilo(e, fondo) {
  cargarEstilos();
  if (!e) return "";
  if (fondo) {
    fondo.className = fondo.className.split(" ").filter((c) => !c.startsWith("bn-")).join(" ");
    if (e.banner && e.banner !== "ninguno") fondo.classList.add(`bn-${e.banner}`);
  }
  const chips = [
    e.titulo ? `<span class="pe-chip titulo">🏆 ${esc(e.titulo)}</span>` : "",
    e.lenguaje ? `<span class="pe-chip" style="border-color:${esc(e.lenguaje.color || "")}">💛 ${esc(e.lenguaje.nombre)}</span>` : "",
    e.logro ? `<span class="pe-chip">${esc(e.logro.emoji)} ${esc(e.logro.nombre)}</span>` : "",
    e.etapa !== undefined ? `<span class="pe-chip">🤖 Codi ${esc(ETAPAS_CODI[e.etapa]?.nombre || "")}</span>` : "",
  ].join("");
  return `${e.frase ? `<p class="pe-frase">“${esc(e.frase)}”</p>` : ""}${chips ? `<div class="pe-linea">${chips}</div>` : ""}`;
}

/** En tu perfil: chips bajo el nombre, botón «Personalizar» y la tarjeta «Tu Codi». */
export async function montarEstiloPerfil({ fondo, debajo, botonera, sitioCodi, sitioCompa, nivel, xpNivel }) {
  cargarEstilos();
  let d = await api("/api/perfil/personalizar");
  const caja = document.createElement("div");
  debajo.append(caja);
  const pintar = () => { caja.innerHTML = aplicarEstilo(d.actual, fondo); };
  pintar();
  const b = document.createElement("button");
  b.type = "button"; b.className = "btn ghost"; b.innerHTML = "🎨 Personalizar";
  botonera.prepend(b);
  b.onclick = () => abrirEditor(d, async (nuevo) => { d = nuevo; pintar(); });
  if (sitioCodi) pintarCodi(sitioCodi, nivel, xpNivel);
  if (sitioCompa) pintarCompanero(sitioCompa, d);
}

/** 🤖 Elegir tu compañero de estudio: sale en Inicio, en las lecciones, en la liga y en Recompensas. */
async function pintarCompanero(sitio, d) {
  const M = await import("/js/mascotas.js");
  const { libre } = await import("/js/corredores.js");
  const stats = { mejorPpm: d.mejor_ppm || 0, ganadas: d.ganadas || 0, nivel: d.nivel || 1 };
  let actual = d.actual.companero || "codi";
  M.guardarCompanero(actual);
  const pintar = () => {
    sitio.innerHTML = `<div class="bloque-cab"><h2>Tu compañero de estudio</h2></div>
      <p class="pe-frase" style="font-style:normal;margin:0 0 10px">Te acompaña en Inicio, reacciona en las lecciones y aparece a tu lado en la liga.</p>
      <div class="pe-compas">${M.MASCOTAS.map((c) => { const ok = libre(c, stats); return `<button type="button" class="pe-compa${c.id === actual ? " on" : ""}" data-compa="${c.id}" ${ok ? "" : "disabled"} title="${esc(ok ? c.frase || "" : c.requisito.texto)}">
        ${M.mascotaSVG(c.id, 56)}<b>${esc(c.nombre)}</b><small>${ok ? esc(c.modo || "") : `🔒 ${esc(c.requisito.texto)}`}</small></button>`; }).join("")}</div>`;
  };
  pintar();
  sitio.onclick = async (e) => {
    const b = e.target.closest("[data-compa]"); if (!b || b.disabled || b.dataset.compa === actual) return;
    try {
      await api("/api/perfil/personalizar", { companero: b.dataset.compa });
      actual = b.dataset.compa; M.guardarCompanero(actual); pintar();
      aviso(`🤖 ${M.POR_ID[actual].nombre}: “${M.frase(actual, "hola")}”`);
    } catch (x) { aviso(x.message, true); }
  };
}

function pintarCodi(sitio, nivel, xpNivel) {
  const et = etapaDeNivel(nivel);
  const sig = ETAPAS_CODI[et + 1];
  const falta = sig ? sig.desde - nivel : 0;
  const progreso = sig ? Math.round(100 * ((nivel - ETAPAS_CODI[et].desde) * 100 + (xpNivel || 0)) / ((sig.desde - ETAPAS_CODI[et].desde) * 100)) : 100;
  const dibujo = (e, o) => Mm.mascotaEnEtapa(e, o);
  const nom = Mm.nombreMascota();
  sitio.innerHTML = `<div class="bloque-cab"><h2>Evolución de ${esc(nom)}</h2></div>
    <div class="pe-codi"><div class="pe-evo-actual">${dibujo(et, { animo: "feliz", tam: 120 })}</div><div><b style="font-size:18px">${esc(nom)} ${esc(ETAPAS_CODI[et].nombre)}</b>
      <p class="pe-frase" style="font-style:normal">${esc(ETAPAS_CODI[et].desc)}</p>
      <p style="margin:6px 0 0;font-size:14px">${sig ? `Evoluciona a <b>${esc(sig.nombre)}</b> en el nivel ${sig.desde} (te faltan ${falta} nivel${falta === 1 ? "" : "es"}).` : "Llegaste a la forma final."}</p>
      <div class="pe-barra"><i style="width:${Math.max(3, Math.min(100, progreso))}%"></i></div></div></div>
    <div class="pe-etapas">${ETAPAS_CODI.map((e) => `<div class="pe-etapa ${e.n === et ? "on" : e.n > et ? "bloq" : ""}" title="${esc(e.desc)}">${dibujo(e.n, { tam: 58, animado: e.n === et, accesorio: false })}<b>${esc(e.nombre)}</b><small>Nivel ${e.desde}</small>${e.n > et ? '<i class="pe-candado">🔒</i>' : ""}</div>`).join("")}</div>`;
}

function abrirEditor(d, alGuardar) {
  const a = d.actual;
  const dlg = document.createElement("dialog");
  dlg.className = "al-detalle pe-dialogo";
  dlg.style.cssText = "border:0;border-radius:24px;padding:20px;background:var(--panel);color:inherit;width:min(560px,94vw)";
  let banner = a.banner;
  dlg.innerHTML = `<form method="dialog" class="pe-form"><h2 style="margin:0">Personaliza tu perfil</h2>
    <div><b>Banner</b> <small style="color:var(--sub)">(reemplaza el fondo de la tienda en tu perfil)</small><div class="pe-banners" data-banners>${d.banners.map((x) => `<button type="button" class="pe-banner bn-${x.clave}${x.clave === banner ? " on" : ""}" data-banner="${x.clave}" ${x.libre ? "" : "disabled"}>${esc(x.nombre)}${x.libre ? "" : `<small>🔒 Nv ${x.nivel}</small>`}</button>`).join("")}</div></div>
    <label class="campo">Tu frase <small>(hasta 80 caracteres)</small><input name="frase" maxlength="80" value="${esc(a.frase || "")}" placeholder="Ej.: Aprendiendo Python un día a la vez 🐍"></label>
    <label class="campo">Lenguaje favorito<select name="lenguaje"><option value="">— Ninguno —</option>${d.cursos.map((c) => `<option value="${esc(c.slug)}" ${a.lenguaje?.slug === c.slug ? "selected" : ""}>${esc(c.nombre)}</option>`).join("")}</select></label>
    <label class="campo">Logro destacado<select name="logro"><option value="">— Ninguno —</option>${d.logros.map((l) => `<option value="${esc(l.clave)}" ${a.logro?.clave === l.clave ? "selected" : ""}>${esc(l.emoji)} ${esc(l.nombre)}</option>`).join("")}</select>${d.logros.length ? "" : "<small>Aún no tienes logros.</small>"}</label>
    <label class="campo">Título <small>(se gana completando páginas del álbum)</small><select name="titulo"><option value="">— Ninguno —</option>${d.titulos.map((t) => `<option ${a.titulo === t ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>
    <div class="fila-btn"><button class="bj" type="button" data-guardar>Guardar</button><button class="btn ghost" value="cerrar">Cancelar</button></div></form>`;
  document.body.append(dlg);
  dlg.showModal();
  dlg.addEventListener("close", () => dlg.remove());
  dlg.querySelector("[data-banners]").onclick = (e) => {
    const x = e.target.closest("[data-banner]"); if (!x || x.disabled) return;
    banner = x.dataset.banner;
    dlg.querySelectorAll("[data-banner]").forEach((y) => y.classList.toggle("on", y === x));
  };
  dlg.querySelector("[data-guardar]").onclick = async () => {
    const f = dlg.querySelector("form");
    try {
      const r = await api("/api/perfil/personalizar", { banner, frase: f.frase.value, lenguaje: f.lenguaje.value, logro: f.logro.value, titulo: f.titulo.value });
      await alGuardar({ ...d, actual: r.actual });
      aviso("🎨 ¡Perfil actualizado!"); dlg.close();
    } catch (e) { aviso(e.message, true); }
  };
}
