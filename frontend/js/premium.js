// Premium: beneficios, planes y pago manual con comprobante (Daviplata, Nequi, Bre-B, transferencia, PayPal).
// Si el administrador tiene Premium apagado, todo es gratis para todos y esta página solo lo cuenta.
import { iniciar, api, esc } from "/js/app.js";
import { codiSVG } from "/js/codi.js";
import { mascotaPrincipal } from "/js/mascotas.js";
import { sonar } from "/js/sonidos.js";
import { aplicarCosmeticos } from "/js/cosmeticos.js";

await iniciar("premium");
const raiz = document.getElementById("premium");
const dinero = (n, m) => `${Number(n).toLocaleString("es-CO")} ${esc(m)}`;
const fecha = (iso) => new Date(iso).toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" });
const ESTADO = { pendiente: ["⏳", "En revisión"], aprobado: ["✅", "Activo"], rechazado: ["❌", "Revocado"] };
let d, elegido = null;

async function cargar() {
  try { d = await api("/api/premium/"); } catch (e) { raiz.innerHTML = `<p class="pm-error">${esc(e.message)}</p>`; return; }
  elegido ??= d.planes[1]?.clave || d.planes[0]?.clave || null;
  try { fondo = (await api("/api/premium/fondo")).fondo; } catch { fondo = null; }
  try { cofre = await api("/api/premium/cofre"); } catch { cofre = null; }
  pintar();
}

const TONOS = ["#a855f7", "#f43f5e", "#22d3ee", "#22c55e", "#f59e0b", "#3b82f6", "#ec4899", "#14b8a6", "#eab308", "#8b5cf6"];
function beneficios(tengo) {
  const lista = [...d.beneficios, { icono: "🖼️", titulo: "Tu propio fondo", texto: "Pon una foto o imagen tuya como fondo de toda la app." }];
  return `<section class="pm-sec"><h2 class="pm-h">${tengo ? "Lo que tienes" : "Lo que obtienes"}</h2><div class="pm-beneficios">${lista.map((b, i) => `<div class="pm-b${tengo ? " si" : ""}" style="--t:${TONOS[i % TONOS.length]}"><span class="pm-b-ic">${b.icono}</span><div><b>${esc(b.titulo)}</b><p>${esc(b.texto)}</p></div>${tengo ? '<span class="pm-check" aria-label="Lo tienes">✓</span>' : ""}</div>`).join("")}</div></section>`;
}

function heroPremium(e) {
  const hasta = e.hasta ? fecha(e.hasta) : null;
  const dias = e.hasta ? Math.max(0, Math.ceil((new Date(e.hasta) - Date.now()) / 86400000)) : null;
  const titulo = e.pagado ? "¡Eres Premium!" : e.tiene ? "Tienes todos los beneficios" : e.vencio ? "Tu Premium terminó" : "Programa sin límites";
  const texto = e.pagado ? `Tu Premium dura hasta el <b>${hasta}</b>. Renuévalo cuando quieras: los días se suman.`
    : e.tiene ? "Tu cuenta tiene acceso completo a todo CódigoCamp."
      : e.vencio ? `Terminó el ${fecha(e.vencio)}. No se borró nada: renuévalo y recuperas todo al instante (y otros +${d.diamantes_regalo.toLocaleString("es-CO")} 💎).`
        : "Codi sin límites, vidas infinitas, equipos sin tope, 5 GB, tu propio fondo y +10.000 💎 de regalo.";
  const chips = e.pagado ? `<div class="pm-chips"><span>⏳ ${dias} día${dias === 1 ? "" : "s"} restante${dias === 1 ? "" : "s"}</span><span>💎 +${d.diamantes_regalo.toLocaleString("es-CO")} al renovar</span></div>`
    : e.tiene ? "" : `<a class="pm-cta" href="#planes">Ver planes desde ${dinero(Math.min(...d.planes.map((p) => p.por_mes)), d.moneda)}/mes</a>`;
  return `<header class="pm-hero ${e.pagado || e.tiene ? "soy" : ""}"><div class="pm-hero-txt"><p class="pm-eti">👑 CódigoCamp Premium</p>
      <h1>${titulo}</h1><p>${texto}</p>${chips}</div><div class="pm-codi" aria-hidden="true"><span class="pm-corona">👑</span>${codiSVG(e.pagado || e.tiene ? "celebra" : "saludo", { tam: 120 })}</div></header>`;
}

// ---------------------------------------------------------------------------- 🎁 cofre premium diario ----
let cofre = null;
function seccionCofre(e) {
  if (!e.tiene || !cofre?.es_premium) return "";
  const listo = cofre.hoy || cofre.sobres;
  return `<section class="pm-sec pm-cofre${listo ? " listo" : ""}" id="pmCofre"><div class="pm-cofre-arte" aria-hidden="true"><span class="pm-cofre-ic">🎁</span>${listo ? '<i class="pm-brillo"></i>' : ""}</div>
    <div class="pm-cofre-txt"><h2>Cofre Premium ${listo ? "listo para abrir" : "abierto hoy"}</h2>
      <p>${listo ? `Trae ${cofre.hoy ? `<b>+${cofre.diamantes} 💎</b> y <b>+${cofre.polvo} ✨ polvo</b>` : ""}${cofre.hoy && cofre.sobres ? " y " : ""}${cofre.sobres ? `<b>${cofre.n_sobres} sobres de cartas</b> de esta semana` : ""}.` : "Vuelve mañana por otro. Los sobres de cartas se renuevan cada semana."}</p>
      <button type="button" class="bj" data-cofre ${listo ? "" : "disabled"}>${listo ? "Abrir cofre" : "Ya lo abriste hoy"}</button></div>
    <div class="pm-cofre-pet">${mascotaPrincipal(listo ? "saludo" : "feliz", { tam: 84 })}</div></section>`;
}
function conectarCofre() {
  const b = raiz.querySelector("[data-cofre]"); if (!b) return;
  b.onclick = async () => {
    b.disabled = true;
    try {
      const r = await api("/api/premium/cofre", {});
      sonar("premio");
      import("/js/celebracion.js").then((m) => m.confeti(80)).catch(() => {});
      const caja = raiz.querySelector("#pmCofre");
      caja.classList.add("abierto");
      caja.querySelector(".pm-cofre-txt p").innerHTML = [r.premio.diamantes && `+${r.premio.diamantes} 💎`, r.premio.polvo && `+${r.premio.polvo} ✨ polvo`, r.premio.sobres && `+${r.premio.sobres} 🃏 sobres`].filter(Boolean).join(" · ") + " — ya son tuyos.";
      b.textContent = "Abierto";
      api("/api/progreso/").then((p) => import("/js/app.js").then((m) => m.actualizarStats(p))).catch(() => {});
    } catch (er) { b.disabled = false; alert(er.message); }
  };
}

// ---------------------------------------------------------------------------- tu fondo de pantalla ----
let fondo = null;
function seccionFondo(e) {
  if (!e.tiene) return "";
  const f = fondo;
  return `<section class="pm-sec pm-fondo" id="pmFondo"><h2 class="pm-h">Tu fondo de pantalla</h2>
    <div class="pm-fondo-caja">
      <div class="pm-fondo-vista" style="${f ? `--img:url('${esc(f.url)}');--osc:${f.oscurecer / 100}` : ""}">${f ? "" : '<span>Sin imagen todavía</span>'}<i class="pm-fv-tarjeta"></i><i class="pm-fv-tarjeta b"></i></div>
      <div class="pm-fondo-ctrl">
        <p class="pm-sub">Pon una foto tuya, de tu mascota, de tu anime o tu paisaje favorito como fondo de <b>toda la app</b> (solo la ves tú). JPG, PNG, WebP o GIF hasta 12 MB.</p>
        <label class="bj pm-subir"><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-fondo-archivo hidden>📤 ${f ? "Cambiar imagen" : "Subir imagen"}</label>
        ${f ? `<label class="pm-rango">Oscurecer para leer mejor <input type="range" min="0" max="80" step="5" value="${f.oscurecer}" data-fondo-osc><b data-fondo-osc-v>${f.oscurecer}%</b></label>
        <div class="pm-fondo-acc"><label class="pm-interruptor"><input type="checkbox" data-fondo-activo ${f.activo ? "checked" : ""}><span></span> Usar mi fondo</label>
          <button type="button" class="btn sm" data-fondo-quitar>Quitar</button></div>` : ""}
      </div></div></section>`;
}
async function aplicarFondoAhora() {
  try { const u = (await api("/api/auth/me/")).user; aplicarCosmeticos(u.cosmeticos || {}); } catch { /* sin red */ }
}
function conectarFondo() {
  const caja = raiz.querySelector("#pmFondo");
  if (!caja) return;
  caja.querySelector("[data-fondo-archivo]").onchange = async (ev) => {
    const a = ev.target.files[0];
    if (!a) return;
    const etiqueta = caja.querySelector(".pm-subir");
    etiqueta.classList.add("cargando"); etiqueta.lastChild.textContent = "Subiendo…";
    const datos = new FormData();
    datos.set("imagen", a);
    datos.set("oscurecer", String(fondo?.oscurecer ?? 10));
    try { fondo = (await api("/api/premium/fondo", datos)).fondo; await aplicarFondoAhora(); pintar(); avisar("🖼️ ¡Listo! Tu fondo ya está en toda la app."); }
    catch (x) { alert(x.message); pintar(); }
  };
  const osc = caja.querySelector("[data-fondo-osc]");
  if (osc) {
    osc.oninput = () => { caja.querySelector("[data-fondo-osc-v]").textContent = `${osc.value}%`; caja.querySelector(".pm-fondo-vista").style.setProperty("--osc", osc.value / 100); };
    osc.onchange = async () => { try { fondo = (await api("/api/premium/fondo/ajustes", { oscurecer: Number(osc.value) })).fondo; await aplicarFondoAhora(); } catch (x) { alert(x.message); } };
  }
  const act = caja.querySelector("[data-fondo-activo]");
  if (act) act.onchange = async () => { try { fondo = (await api("/api/premium/fondo/ajustes", { activo: act.checked })).fondo; await aplicarFondoAhora(); } catch (x) { alert(x.message); act.checked = !act.checked; } };
  const quitar = caja.querySelector("[data-fondo-quitar]");
  if (quitar) quitar.onclick = async () => {
    if (!confirm("¿Quitar tu fondo? Vuelve el fondo de la Tienda que tengas puesto.")) return;
    try { await api("/api/premium/fondo", {}, "DELETE"); fondo = null; await aplicarFondoAhora(); pintar(); } catch (x) { alert(x.message); }
  };
}
function avisar(t) { const a = document.createElement("div"); a.className = "aviso"; a.textContent = t; document.body.appendChild(a); setTimeout(() => a.remove(), 5000); }

function comparacion() {
  const l = d.limites;
  const abierta = innerWidth > 700 ? "open" : "";
  const fila = (t, g, p) => `<tr><th scope="row">${t}</th><td>${g}</td><td>${p}</td></tr>`;
  return `<details class="pm-comp" ${abierta}><summary><span>⚖️ Gratis vs Premium</span><small>Toca para ver la comparación</small></summary><div class="pm-tabla-w"><table class="pm-tabla"><thead><tr><th></th><th>Gratis</th><th>👑 Premium</th></tr></thead><tbody>
    ${fila("Aprende, retos, ligas y Trabajo", "✓", "✓")}
    ${fila("Preguntas a Codi", `${d.ia_gratis} cada ${d.ia_horas} h`, "Sin límite")}
    ${fila("Vidas", "5 (se recargan)", "Infinitas ∞")}
    ${fila("Equipos propios", l.gratis.propios, "Sin límite")}
    ${fila("Repositorios por equipo", l.gratis.repos, "Sin límite")}
    ${fila("Tamaño de cada repositorio", `${l.gratis.repo_mb} MB`, `${(l.premium.repo_mb / 1024).toFixed(0)} GB`)}
    ${fila("Personas por equipo", l.gratis.miembros, "Sin límite")}
    ${fila("Espacio (todo lo tuyo en Trabajo)", "1 GB", "5 GB")}
    ${fila("Salvarrachas guardados", "2", "5")}
    ${fila("Duelos abiertos", "6", "Sin tope")}
    ${fila("Regalo al activar o renovar", "—", `+${d.diamantes_regalo.toLocaleString("es-CO")} 💎`)}
    ${fila("Tu propio fondo de pantalla", "—", "✓")}
    ${fila("Cofre diario (+30 💎, +25 ✨, sobres)", "—", "✓")}
    ${fila("XP los fines de semana", "Normal", "Doble ⚡")}
    ${fila("Minijuegos con premio al día", "6", "12")}
    ${fila("Cartas en tu mazo de poderes", "3", "4")}
    ${fila("Insignia 👑", "—", "✓")}</tbody></table></div></details>
    ${d.cupo_ia ? `<p class="pm-sub">🤖 Ahora te quedan <b>${d.cupo_ia.restantes}</b> de ${d.cupo_ia.total} preguntas a Codi${d.cupo_ia.renueva ? `; se renuevan a las ${new Date(d.cupo_ia.renueva).toLocaleTimeString("es", { hour: "numeric", minute: "2-digit" })}` : ""}.</p>` : ""}`;
}

function siSeAcaba() {
  return `<details class="pm-sec pm-faq" ${d.estado.vencio ? "open" : ""}><summary>¿Qué pasa si se acaba mi Premium?</summary><ul>
    <li><b>No se borra nada.</b> Tus proyectos, archivos, diamantes, salvarrachas, equipos y repositorios se quedan.</li>
    <li><b>Espacio:</b> vuelve a 1 GB. Si tienes más guardado, todo sigue ahí y puedes abrirlo, descargarlo y borrar; solo no puedes agregar cosas nuevas hasta liberar espacio o renovar.</li>
    <li><b>Codi:</b> 50 preguntas que se renuevan cada 5 horas. <b>Vidas:</b> vuelven las 5 normales.</li>
    <li><b>Equipos:</b> siguen funcionando; no puedes crear más de los del plan gratis.</li>
    <li>Te avisamos 3 días antes y el día que termina. Renuévalo cuando quieras: los días se suman.</li></ul></details>`;
}

function pagos() {
  if (!d.pagos.length) return "";
  return `<section class="pm-sec"><h2>Tus pagos</h2><ul class="pm-pagos">${d.pagos.map((p) => `<li><span class="pm-pago-e e-${p.estado}">${ESTADO[p.estado][0]} ${ESTADO[p.estado][1]}</span>
    <span><b>${esc(p.plan)}</b> · ${dinero(p.monto, p.moneda)}<small>${fecha(p.creado)}${p.referencia ? ` · Ref. ${esc(p.referencia)}` : ""}</small>${p.nota ? `<small class="pm-nota">${esc(p.nota)}</small>` : ""}</span>
    ${p.comprobante ? `<a href="/api/premium/pagos/${p.id}/comprobante" target="_blank" rel="noopener">Ver comprobante</a>` : ""}</li>`).join("")}</ul></section>`;
}

function pintar() {
  const e = d.estado;
  if (!e.activo) {
    raiz.innerHTML = `<header class="pm-hero gratis"><div class="pm-hero-txt"><p class="pm-eti">👑 Premium</p><h1>¡Ahora todo es gratis para todos!</h1>
      <p>Mientras tanto tienes todos los beneficios sin pagar nada. Disfrútalos 🎉</p></div><div class="pm-codi" aria-hidden="true">${codiSVG("celebra", { tam: 120 })}</div></header>${seccionCofre(e)}${seccionFondo(e)}${beneficios(true)}${pagos()}`;
    conectarFondo(); conectarCofre();
    return;
  }
  raiz.innerHTML = `${heroPremium(e)}
    ${seccionCofre(e)}${seccionFondo(e)}
    ${beneficios(e.tiene)}
    ${comparacion()}
    ${d.planes.length ? `<section class="pm-sec" id="planes"><h2>${e.pagado ? "Renovar" : "Elige tu plan"}</h2>
      <div class="pm-planes" role="radiogroup">${d.planes.map((p) => `<button type="button" role="radio" aria-checked="${p.clave === elegido}" class="pm-plan ${p.clave === elegido ? "on" : ""}" data-plan="${esc(p.clave)}">
        ${p.ahorro ? `<span class="pm-ahorro">Ahorras ${p.ahorro}%</span>` : ""}<b>${esc(p.nombre)}</b><span class="pm-precio">${dinero(p.precio, d.moneda)}</span>
        <small>${p.dias} días · ${dinero(p.por_mes, d.moneda)}/mes</small></button>`).join("")}</div></section>
      ${pago()}` : ""}
    ${siSeAcaba()}
    ${pagos()}`;
  conectarFondo(); conectarCofre();
  raiz.querySelectorAll("[data-plan]").forEach((b) => { b.onclick = () => { elegido = b.dataset.plan; pintar(); document.getElementById("pmPagar")?.scrollIntoView({ behavior: "smooth", block: "start" }); }; });
  raiz.querySelectorAll("[data-copiar]").forEach((b) => {
    b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copiar); b.textContent = "¡Copiado!"; setTimeout(() => { b.textContent = "Copiar"; }, 1500); } catch { /* sin portapapeles */ } };
  });
  const f = raiz.querySelector("#pmForm");
  if (f) {
    f.comprobante.onchange = () => { const a = f.comprobante.files[0]; f.querySelector(".pm-archivo-n").textContent = a ? `📎 ${a.name}` : "Ningún archivo"; };
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const datos = new FormData(f);
      datos.set("plan", elegido);
      const b = f.querySelector("button[type=submit]");
      b.disabled = true; b.textContent = "Enviando…";
      try { const r = await api("/api/premium/pagos", datos); await cargar(); window.scrollTo({ top: 0, behavior: "smooth" }); mostrarGracias(r); }
      catch (x) { b.disabled = false; b.textContent = "Enviar y activar Premium"; alert(x.message); }
    };
  }
}

function pago() {
  const plan = d.planes.find((p) => p.clave === elegido);
  if (!plan) return "";
  if (!d.metodos.length) {
    return `<section class="pm-sec pm-pagar" id="pmPagar"><h2>Pagar</h2><div class="pm-pronto">⏳ Muy pronto podrás pagar desde aquí. Si ya quieres tu Premium, escríbele al administrador.</div></section>`;
  }
  return `<section class="pm-sec pm-pagar" id="pmPagar"><h2>Pagar ${esc(plan.nombre)}: ${dinero(plan.precio, d.moneda)}</h2>
    <ol class="pm-pasos"><li><b>Paga</b> el valor exacto con cualquiera de estas opciones:
      <div class="pm-metodos">${d.metodos.map((m) => `<div class="pm-metodo"><span class="pm-m-ic">${m.icono}</span><div><b>${esc(m.nombre)}</b>${m.detalle ? `<small>${esc(m.detalle)}</small>` : ""}
        <code>${esc(m.dato)}</code>${m.titular ? `<small>A nombre de ${esc(m.titular)}</small>` : ""}</div><button type="button" class="btn sm" data-copiar="${esc(m.dato)}">Copiar</button></div>`).join("")}</div></li>
      <li><b>Sube el comprobante</b> (captura o PDF) y, si lo tienes, el número de la transacción.
        <form id="pmForm" class="pm-form"><label>¿Cómo pagaste?<select name="metodo" required>${d.metodos.map((m) => `<option value="${esc(m.clave)}">${m.icono} ${esc(m.nombre)}</option>`).join("")}</select></label>
          <label>Número de la transacción <small>(opcional)</small><input name="referencia" maxlength="80" placeholder="Ej.: M12345678"></label>
          <label class="pm-archivo"><input type="file" name="comprobante" required accept="image/png,image/jpeg,image/webp,application/pdf"><span class="btn sm">📎 Elegir comprobante</span><span class="pm-archivo-n">Ningún archivo</span></label>
          <button class="bj" type="submit">Enviar y activar Premium</button></form></li>
      <li><b>Listo:</b> ${d.al_instante ? "tu Premium se activa <b>al instante</b> 👑" : "revisamos que el pago haya llegado y activamos tu Premium 👑 (te llega una notificación)"} (y +${d.diamantes_regalo.toLocaleString("es-CO")} 💎 de regalo).</li></ol>
    <p class="pm-sub">${esc(d.instrucciones)}</p></section>`;
}

function mostrarGracias(r) {
  const a = document.createElement("div");
  a.className = "aviso";
  if (r?.pendiente) {
    a.textContent = "⏳ ¡Recibimos tu comprobante! Estamos revisando el pago: cuando lo confirmemos se activa tu Premium y te llega una notificación.";
    document.body.appendChild(a);
    setTimeout(() => a.remove(), 9000);
    return;
  }
  a.textContent = `👑 ¡Ya eres Premium! +${(r?.diamantes || 0).toLocaleString("es-CO")} 💎 de regalo. ¡Gracias por apoyar CódigoCamp!`;
  document.body.appendChild(a);
  setTimeout(() => a.remove(), 7000);
  import("/js/sonidos.js").then((m) => m.sonar("nivel")).catch(() => {});
}

cargar();
