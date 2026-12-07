// 🃏 Álbum de cartas: páginas, sobres (con animación de apertura), repetidas → polvo de estrella, crear cartas y regalar.
import { iniciar, api, esc, aviso, actualizarStats } from "/js/app.js";
import { codiSVG } from "/js/codi.js";
import { iconoCarta } from "/js/iconos-cartas.js";
import { sonar, vibrar } from "/js/sonidos.js";

await iniciar("album");
const $ = (id) => document.getElementById(id);
const RAREZA = { comun: "Común", rara: "Rara", epica: "Épica", legendaria: "Legendaria" };
let datos = null;
let pagina = (location.hash || "").slice(1) || null;
let filtro = "todas";
const FILTROS = { todas: "Todas", tengo: "Las tengo", faltan: "Me faltan", repetidas: "Repetidas", brillantes: "✨ Holo" };
const PASA = { todas: () => true, tengo: (c) => c.tengo > 0, faltan: (c) => !c.tengo, repetidas: (c) => c.tengo > 1, brillantes: (c) => c.brillante };

// ------------------------------------------------------------------------------------------- una carta ----
export function cartaHTML(c, { grande = false, oculta = false } = {}) {
  const tengo = c.tengo > 0 || c.mostrar;
  const arte = !tengo && !oculta ? '<span class="cc-arte-q">?</span>'
    : c.animo || c.etapa !== undefined ? `<span class="cc-arte-codi">${codiSVG(c.animo || "feliz", { tam: grande ? 150 : 84, animado: grande, etapa: c.etapa, accesorio: null })}</span>`
      : iconoCarta(c.clave) ? `<span class="cc-arte-ic">${iconoCarta(c.clave, grande ? 140 : 76)}</span>`
      : c.sigla ? `<span class="cc-arte-sigla" style="--c:${esc(c.color || "#22d3ee")}">${esc(c.sigla)}</span>`
        : `<span class="cc-arte-emoji">${esc(c.emoji || "🃏")}</span>`;
  return `<div class="carta r-${c.rareza}${tengo ? "" : " falta"}${c.brillante ? " holo" : ""}${grande ? " grande" : ""}" data-carta="${esc(c.clave)}" tabindex="0" role="button" aria-label="${esc(c.nombre)}">
    <div class="cc-marco"><span class="cc-rareza">${RAREZA[c.rareza]}</span>${c.tengo > 1 ? `<span class="cc-cant">×${c.tengo}</span>` : ""}${c.nueva ? '<span class="cc-nueva">¡Nueva!</span>' : ""}
      <div class="cc-arte">${arte}</div>
      <b class="cc-nombre">${esc(c.nombre)}</b>${grande ? `<p class="cc-texto">${esc(c.texto || "")}</p>` : ""}
      ${c.poder && !oculta ? `<span class="cc-poder" title="${esc(c.poder.texto)}">${esc(c.poder.emoji)}${grande ? ` ${esc(c.poder.texto)}` : ""}</span>` : ""}${c.en_mazo ? '<span class="cc-mazo" title="En tu mazo">⚡</span>' : ""}</div></div>`;
}

// ------------------------------------------------------------------------------------------- pintar ----
function pintar() {
  const d = datos;
  $("alResumen").innerHTML = `Tienes ${d.tengo} de ${d.total} cartas · ${Math.round((100 * d.tengo) / Math.max(1, d.total))} %
    ${d.por_rareza ? `<span class="al-rarezas">${Object.keys(RAREZA).filter((r) => d.por_rareza[r]?.total).map((r) => [r, d.por_rareza[r]]).map(([r, x]) => `<span class="al-rz r-${r}">${RAREZA[r]} <b>${x.tengo}/${x.total}</b></span>`).join("")}</span>` : ""}
    ${d.legendaria_en ? `<span class="al-pity">🌟 Legendaria asegurada en <b>${d.legendaria_en}</b> sobre${d.legendaria_en === 1 ? "" : "s"}</span>` : ""}`;
  $("alPolvo").textContent = d.polvo;
  $("alSobres").textContent = d.sobres;
  $("alTienda").innerHTML = `
    <button type="button" class="al-sobre gratis" data-sobre="diario" ${d.sobre_diario ? "" : "disabled"}><span class="al-sobre-img">🎁</span><b>Sobre del día</b><small>${d.sobre_diario ? "¡Gratis! Ábrelo" : "Practica hoy para abrirlo"}</small></button>
    <button type="button" class="al-sobre" data-sobre="guardado" ${d.sobres ? "" : "disabled"}><span class="al-sobre-img">📦</span><b>Sobres guardados</b><small>${d.sobres ? `Tienes ${d.sobres}` : "Gánalos con logros secretos y eventos"}</small></button>
    <button type="button" class="al-sobre" data-sobre="comprar"><span class="al-sobre-img">🃏</span><b>Sobre</b><small>💎 ${d.precios.sobre} · 3 cartas</small></button>
    <button type="button" class="al-sobre dorado" data-sobre="dorado"><span class="al-sobre-img">🌟</span><b>Sobre dorado</b><small>💎 ${d.precios.dorado} · 1 épica asegurada</small></button>`;
  pintarMazo();
  if (!d.paginas.find((p) => p.id === pagina)) pagina = d.paginas[0]?.id;
  $("alPags").innerHTML = d.paginas.map((p) => `<a href="#${esc(p.id)}" class="${p.id === pagina ? "on" : ""}" data-pag="${esc(p.id)}"><span>${esc(p.emoji)}</span><span class="al-pag-t">${esc(p.nombre)}</span><small>${p.tengo}/${p.total}${p.premiada ? " ✅" : ""}</small></a>`).join("");
  const p = d.paginas.find((x) => x.id === pagina);
  const todasPag = d.cartas.filter((c) => c.pagina === pagina);
  const cartas = todasPag.filter(PASA[filtro]);
  const repetidas = d.cartas.filter((c) => c.tengo > 1).length;
  $("alPagina").innerHTML = `<div class="al-pag-cab"><div><h2>${esc(p.emoji)} ${esc(p.nombre)}</h2><p class="al-sub">${esc(p.texto || "")}</p></div>
      <div class="al-premio ${p.premiada ? "ok" : ""}">${p.premiada ? `✅ Completada · título «${esc(p.titulo)}»` : `🏆 Complétala: 💎 ${p.premio}${p.titulo ? ` y el título «${esc(p.titulo)}»` : ""}`}</div></div>
    <div class="al-barra"><i style="width:${(100 * p.tengo) / Math.max(1, p.total)}%"></i></div>
    ${repetidas ? `<div class="al-rep">Tienes cartas repetidas en ${repetidas} carta${repetidas === 1 ? "" : "s"}. <button type="button" class="btn sm ghost" data-polvo-todas>Convertir todas en polvo</button></div>` : ""}
    <div class="al-filtros" role="tablist">${Object.entries(FILTROS).map(([k, t]) => `<button type="button" role="tab" class="${k === filtro ? "on" : ""}" aria-selected="${k === filtro}" data-filtro="${k}">${t} <small>${todasPag.filter(PASA[k]).length}</small></button>`).join("")}</div>
    <div class="al-rejilla">${cartas.map((c) => cartaHTML(c)).join("") || `<p class="al-sub al-vacio">No hay cartas con este filtro en esta página.</p>`}</div>`;
  if (d.cartas.some((c) => c.nueva)) setTimeout(() => api("/api/album/vistas", {}).catch(() => {}), 4000);
}

// ------------------------------------------------------------------------------------- mazo de poderes ----
function pintarMazo() {
  const pw = datos.poderes;
  let caja = $("alMazo");
  if (!caja) { caja = document.createElement("section"); caja.id = "alMazo"; caja.className = "al-mazo"; $("alTienda").after(caja); }
  if (!pw?.activo) { caja.hidden = true; return; }
  caja.hidden = false;
  const efx = pw.efectos, u = pw.usos;
  const slots = Array.from({ length: pw.tam });
  const puestas = pw.mazo.map((k) => datos.cartas.find((c) => c.clave === k)).filter(Boolean);
  const bonos = [efx.xp && `⚡ +${efx.xp} % XP`, efx.diamantes && `💎 +${efx.diamantes} % diamantes`, efx.vidas && `❤️ ${efx.vidas} vida${efx.vidas === 1 ? "" : "s"} al día`, efx.racha && `🧊 salvarrachas cada ${efx.racha} días`].filter(Boolean);
  caja.innerHTML = `<div class="al-mazo-cab"><div><h2>Tu mazo de poderes</h2><p class="al-sub">Pon hasta ${pw.tam} cartas y te ayudan mientras aprendes. Toca una carta para ponerla o quitarla.</p></div>
      <div class="al-bonos">${bonos.length ? bonos.map((b) => `<span>${b}</span>`).join("") : "<span>Aún sin poderes: pon cartas en tu mazo</span>"}</div></div>
    <div class="al-mazo-fila">${slots.map((_, i) => puestas[i] ? `<div class="al-slot lleno">${cartaHTML(puestas[i])}<button type="button" class="al-quitar" data-quitar="${esc(puestas[i].clave)}" aria-label="Quitar del mazo">✕</button></div>`
      : '<div class="al-slot vacio"><span>＋</span><small>Elige una carta que tengas</small></div>').join("")}
      <div class="al-usos">${efx.vidas ? `<button type="button" class="bj" data-usar="vidas" ${u.vidas ? "" : "disabled"}>${u.vidas ? `Recargar ${efx.vidas} vida${efx.vidas === 1 ? "" : "s"}` : "Recarga usada hoy"}</button>` : ""}
        ${efx.racha ? `<button type="button" class="bj" data-usar="racha" ${u.racha_en === 0 ? "" : "disabled"}>${u.racha_en === 0 ? "Reclamar salvarrachas" : `Salvarrachas en ${u.racha_en} día${u.racha_en === 1 ? "" : "s"}`}</button>` : ""}
        <p class="al-sub al-guia">⚡ Conceptos: más XP · 💎 Lenguajes: más diamantes · ❤️ Leyendas: vidas · 🧊 Codi: salvarrachas</p></div></div>`;
}

async function mazo(clave, poner) {
  try {
    const r = await api("/api/album/mazo", { clave, poner });
    datos.poderes = r.poderes;
    datos.cartas.forEach((c) => { c.en_mazo = r.poderes.mazo.includes(c.clave); });
    sonar(poner ? "correcto" : "clic"); aviso(poner ? "⚡ Carta puesta en tu mazo" : "Carta quitada del mazo");
    pintar();
  } catch (e) { aviso(e.message, true); }
}

async function cargar() {
  datos = await api("/api/album/");
  pintar();
}

// ------------------------------------------------------------------------------------- abrir un sobre ----
async function abrirSobre(modo) {
  let r;
  try { r = await api("/api/album/sobre", { modo }); } catch (e) { aviso(e.message, true); return; }
  const capa = document.createElement("div");
  capa.className = `al-abrir${modo === "dorado" ? " dorado" : ""}`;
  capa.innerHTML = `<div class="al-abrir-caja"><div class="al-pack">${modo === "dorado" ? "🌟" : "🃏"}<span>CódigoCamp</span></div>
    <div class="al-reveladas">${r.cartas.map((c, i) => `<div class="al-volteo" style="--i:${i}"><div class="al-cara al-dorso">⟨/⟩</div><div class="al-cara al-frente">${cartaHTML({ ...c, tengo: 1, mostrar: true, nueva: c.nueva })}</div></div>`).join("")}</div>
    <p class="al-abrir-txt">Toca el sobre para abrirlo</p><button type="button" class="bj" hidden>¡Genial!</button></div>`;
  document.body.append(capa);
  sonar("cofre");
  const pack = capa.querySelector(".al-pack");
  const revelar = () => {
    if (capa.classList.contains("abierto")) return;
    capa.classList.add("abierto"); vibrar([30, 40, 60]); sonar("premio");
    capa.querySelector(".al-abrir-txt").textContent = "";
    capa.querySelectorAll(".al-volteo").forEach((v, i) => setTimeout(() => {
      v.classList.add("volteada");
      const c = r.cartas[i];
      sonar(c.rareza === "legendaria" || c.brillante ? "codi_wow" : c.rareza === "epica" ? "nivel" : "correcto");
      if (c.rareza === "legendaria" || c.brillante) import("/js/celebracion.js").then((m) => m.confeti(80)).catch(() => {});
    }, 500 + i * 650));
    setTimeout(() => {
      const b = capa.querySelector(".bj"); b.hidden = false; b.focus();
      const extra = [...(r.paginas || []).map((p) => `🏆 ¡Completaste «${p.nombre}»! +${p.diamantes} 💎 y el título «${p.titulo}»`)];
      if (extra.length) capa.querySelector(".al-abrir-txt").textContent = extra.join(" · ");
    }, 500 + r.cartas.length * 650);
  };
  pack.onclick = revelar;
  setTimeout(revelar, 1600);
  capa.querySelector(".bj").onclick = async () => {
    capa.remove();
    if (r.logros?.length) import("/js/cofres.js").then((m) => m.abrirPremiosNuevos(r.logros)).catch(() => {});
    await cargar();
    api("/api/progreso/").then(actualizarStats).catch(() => {});
  };
}

// --------------------------------------------------------------------------------- detalle de una carta ----
async function detalle(clave) {
  const c = datos.cartas.find((x) => x.clave === clave);
  if (!c) return;
  const dlg = document.createElement("dialog");
  dlg.className = "al-detalle";
  const tengo = c.tengo > 0;
  dlg.innerHTML = `<form method="dialog">${cartaHTML(c, { grande: true })}
    ${c.proyectos?.length ? `<div class="al-proy"><h3>Sus proyectos más importantes</h3><ol>${c.proyectos.map((p) => `<li><span class="al-proy-anio">${esc(p.anio)}</span><b>${esc(p.nombre)}</b><small>${esc(p.texto)}</small></li>`).join("")}</ol></div>` : ""}
    <div class="al-det-acc">
      ${tengo && datos.poderes?.activo ? `<p class="al-poder-txt">${esc(c.poder.emoji)} <b>Poder:</b> ${esc(c.poder.texto)}${c.brillante ? " (mejorado por ser holográfica)" : ""}</p>
        <button type="button" class="${c.en_mazo ? "btn" : "bj"}" data-acc="${c.en_mazo ? "quitar" : "poner"}">${c.en_mazo ? "Quitar de mi mazo" : "⚡ Poner en mi mazo"}</button>` : ""}
      ${!tengo && datos.poderes?.activo ? `<p class="al-poder-txt">${esc(c.poder.emoji)} Si la consigues: ${esc(c.poder.texto)}</p>` : ""}
      ${!tengo && c.en_sobres ? `<button type="button" class="bj" data-acc="crear" ${datos.polvo >= c.crear ? "" : "disabled"}>✨ Crear con ${c.crear} de polvo</button>` : ""}
      ${!tengo && !c.en_sobres ? '<p class="al-sub">Esta carta no sale en sobres: llega sola cuando Codi evoluciona.</p>' : ""}
      ${c.tengo > 1 ? `<button type="button" class="btn" data-acc="polvo">Convertir ${c.tengo - 1} repetida${c.tengo > 2 ? "s" : ""} (+${(c.tengo - 1) * c.polvo})</button>
        <button type="button" class="btn" data-acc="regalar">Regalar una repetida</button>` : ""}
      <button class="btn ghost" value="cerrar">Cerrar</button></div><div data-amigos></div></form>`;
  document.body.append(dlg);
  dlg.showModal();
  // Inclina la carta con el dedo o el mouse (y el brillo holográfico la sigue)
  const grande = dlg.querySelector(".carta.grande");
  if (grande && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    grande.addEventListener("pointermove", (ev) => {
      const r = grande.getBoundingClientRect();
      const x = (ev.clientX - r.left) / r.width - 0.5, y = (ev.clientY - r.top) / r.height - 0.5;
      grande.style.transform = `perspective(700px) rotateY(${x * 18}deg) rotateX(${-y * 18}deg)`;
      grande.style.setProperty("--hx", `${(x + 0.5) * 100}%`); grande.style.setProperty("--hy", `${(y + 0.5) * 100}%`);
    });
    grande.addEventListener("pointerleave", () => { grande.style.transform = ""; });
  }
  dlg.addEventListener("close", () => dlg.remove());
  dlg.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-acc]");
    if (!b) return;
    try {
      if (b.dataset.acc === "poner" || b.dataset.acc === "quitar") { dlg.close(); await mazo(clave, b.dataset.acc === "poner"); return; }
      if (b.dataset.acc === "crear") { await api("/api/album/crear", { clave }); sonar("premio"); aviso("✨ ¡Carta creada!"); dlg.close(); await cargar(); }
      if (b.dataset.acc === "polvo") { const r = await api("/api/album/polvo", { clave }); aviso(`✨ +${r.ganado} de polvo de estrella`); dlg.close(); await cargar(); }
      if (b.dataset.acc === "regalar") {
        const { amigos } = await api("/api/amigos/lista-simple");
        const caja = dlg.querySelector("[data-amigos]");
        caja.innerHTML = amigos.length ? `<p class="al-sub">¿A quién se la regalas?</p><div class="al-amigos">${amigos.map((a) => `<button type="button" class="btn sm" data-amigo="${a.id}">${esc(a.nombre)}</button>`).join("")}</div>`
          : '<p class="al-sub">Aún no tienes amigos. Agrégalos desde Chats.</p>';
        caja.onclick = async (ev) => {
          const x = ev.target.closest("[data-amigo]"); if (!x) return;
          try { await api("/api/regalos/", { amigo_id: Number(x.dataset.amigo), tipo: "carta", clave }); aviso("🎁 ¡Regalo enviado!"); dlg.close(); await cargar(); } catch (er) { aviso(er.message, true); }
        };
      }
    } catch (er) { aviso(er.message, true); }
  });
}

// ------------------------------------------------------------------------------------------- eventos ----
$("alTienda").addEventListener("click", (e) => {
  const b = e.target.closest("[data-sobre]");
  if (!b || b.disabled) return;
  const modo = b.dataset.sobre;
  if ((modo === "comprar" || modo === "dorado") && !confirm(`¿Comprar un sobre${modo === "dorado" ? " dorado" : ""} por ${modo === "dorado" ? datos.precios.dorado : datos.precios.sobre} diamantes?`)) return;
  abrirSobre(modo);
});
document.addEventListener("click", async (e) => {
  if (!e.target.closest("#alMazo")) return;
  const q = e.target.closest("[data-quitar]"); if (q) { e.stopPropagation(); mazo(q.dataset.quitar, false); return; }
  const u = e.target.closest("[data-usar]");
  if (u && !u.disabled) {
    try { const r = await api("/api/album/poder", { tipo: u.dataset.usar }); sonar("premio"); aviso(r.texto); await cargar(); api("/api/progreso/").then(actualizarStats).catch(() => {}); } catch (er) { aviso(er.message, true); }
    return;
  }
  const c = e.target.closest("[data-carta]"); if (c) detalle(c.dataset.carta);
});
$("alPags").addEventListener("click", (e) => {
  const a = e.target.closest("[data-pag]"); if (!a) return;
  e.preventDefault(); pagina = a.dataset.pag; history.replaceState(null, "", `#${pagina}`); pintar();
});
$("alPagina").addEventListener("click", async (e) => {
  const f = e.target.closest("[data-filtro]");
  if (f) { filtro = f.dataset.filtro; pintar(); return; }
  if (e.target.closest("[data-polvo-todas]")) {
    try { const r = await api("/api/album/polvo", { todas: true }); aviso(`✨ +${r.ganado} de polvo de estrella`); await cargar(); } catch (er) { aviso(er.message, true); }
    return;
  }
  const c = e.target.closest("[data-carta]"); if (c) detalle(c.dataset.carta);
});
$("alPagina").addEventListener("keydown", (e) => { if (e.key === "Enter") { const c = e.target.closest("[data-carta]"); if (c) detalle(c.dataset.carta); } });

cargar().catch((e) => { $("alPagina").innerHTML = `<p class="al-sub">${esc(e.message)}</p>`; });
