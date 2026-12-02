// Perfil: rachas con amigos (compartidas) y repaso de errores.
import { api, esc, fotoDe } from "/js/app.js";

const CSS = `
.ra-lista{display:grid;gap:10px}
.ra-fila{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:18px;border:2px solid var(--borde);background:var(--tarjeta,transparent)}
.ra-fila.viva{border-color:color-mix(in srgb,#f97316 55%,var(--borde));background:color-mix(in srgb,#f97316 7%,var(--tarjeta,transparent))}
.ra-fotos{position:relative;display:flex;flex:none}
.ra-fotos>*:last-child{margin-left:-12px;box-shadow:0 0 0 3px var(--fondo,#fff);border-radius:50%}
.ra-llama{position:absolute;left:50%;bottom:-8px;transform:translateX(-50%);font-size:18px;filter:drop-shadow(0 1px 2px rgba(0,0,0,.35))}
.ra-fila:not(.viva) .ra-llama{filter:grayscale(1);opacity:.6}
.ra-txt{flex:1;min-width:0;display:grid;gap:2px}
.ra-txt b{font-size:15px}
.ra-txt small{color:var(--sub);font-size:12.5px}
.ra-dias{display:flex;gap:6px;margin-top:4px}
.ra-dias span{display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:800;padding:2px 8px;border-radius:999px;background:color-mix(in srgb,var(--sub) 14%,transparent)}
.ra-dias span.si{background:color-mix(in srgb,#22c55e 18%,transparent);color:#15803d}
.ra-num{flex:none;text-align:center;font-weight:900;font-size:26px;line-height:1;color:#f97316}
.ra-num small{display:block;font-size:11px;font-weight:700;color:var(--sub)}
.ra-fila:not(.viva) .ra-num{color:var(--sub)}
.ra-acc{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.ra-nueva{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:12px}
.ra-nueva select{flex:1;min-width:180px}
.ra-vacio{text-align:center;padding:10px 6px;color:var(--sub)}
.ra-vacio b{display:block;color:var(--texto);font-size:16px;margin-bottom:4px}
.rp-cajas{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:10px 0}
.rp-caja{display:grid;justify-items:center;padding:8px 4px;border-radius:12px;background:color-mix(in srgb,var(--sub) 10%,transparent);font-size:11px;color:var(--sub);text-align:center}
.rp-caja b{font-size:18px;color:var(--texto)}
.rp-temas{display:grid;gap:6px;margin:10px 0}
.rp-tema{display:flex;justify-content:space-between;gap:10px;padding:8px 12px;border-radius:12px;border:1px solid var(--borde);font-size:13.5px}
.rp-tema small{color:var(--sub)}
.rp-tema i{font-style:normal;font-weight:800;color:#ef4444;white-space:nowrap}
@media (max-width:560px){.ra-fila{flex-wrap:wrap}.ra-acc{width:100%}}`;

function estilos() {
  if (document.getElementById("css-perfil-social")) return;
  const st = document.createElement("style");
  st.id = "css-perfil-social";
  st.textContent = CSS;
  document.head.append(st);
}

const dias = (n) => `${n} día${n === 1 ? "" : "s"}`;

async function pintarRachas(caja, datos = null) {
  const [d, amigos] = await Promise.all([datos || api("/api/rachas-amigos/"), api("/api/amigos/lista-simple").catch(() => ({ amigos: [] }))]);
  const ocupados = new Set([...d.activas, ...d.enviadas, ...d.recibidas].map((x) => x.amigo_id));
  const libres = (amigos.amigos || []).filter((a) => !ocupados.has(a.id));
  const foto = (x) => fotoDe({ nombre: x.nombre, foto: x.foto }, { tam: 40, marco: null });
  const yo = d.yo || {};
  const fila = (x) => {
    const viva = x.racha > 0;
    const estado = x.hecha_hoy ? "✅ Los dos practicaron hoy" : x.yo_hoy ? `⏳ Falta ${esc(x.nombre)}` : x.amigo_hoy ? "⚠️ Te toca a ti hoy" : "Ninguno ha practicado hoy";
    return `<div class="ra-fila ${viva ? "viva" : ""}"><div class="ra-fotos">${fotoDe({ nombre: yo.nombre || "Tú", foto: yo.foto }, { tam: 40, marco: null })}${foto(x)}<span class="ra-llama">🔥</span></div>
      <div class="ra-txt"><b>Tú y ${esc(x.nombre)}</b><small>${estado}${x.mejor > x.racha ? ` · mejor: ${dias(x.mejor)}` : ""}</small>
        <div class="ra-dias"><span class="${x.yo_hoy ? "si" : ""}">${x.yo_hoy ? "✓" : "·"} Tú</span><span class="${x.amigo_hoy ? "si" : ""}">${x.amigo_hoy ? "✓" : "·"} ${esc(x.nombre.split(" ")[0])}</span></div></div>
      <div class="ra-num">${x.racha}<small>${x.racha === 1 ? "día" : "días"}</small></div>
      <div class="ra-acc">${x.yo_hoy && !x.amigo_hoy ? `<button class="btn sm" type="button" data-ra="recordar" data-id="${x.id}">👋 Recordarle</button>` : ""}${!x.yo_hoy ? '<a class="bj sm" href="/pages/inicio.html">Practicar</a>' : ""}
        <button class="btn sm ghost" type="button" data-ra="terminar" data-id="${x.id}" title="Terminar esta racha">✕</button></div></div>`;
  };
  const invitacion = (x, recibida) => `<div class="ra-fila"><div class="ra-fotos">${foto(x)}</div><div class="ra-txt"><b>${esc(x.nombre)}</b>
      <small>${recibida ? "Quiere empezar una racha contigo" : "Invitación enviada: esperando que acepte"}</small></div>
      <div class="ra-acc">${recibida ? `<button class="bj sm" type="button" data-ra="aceptar" data-id="${x.id}">🔥 Aceptar</button><button class="btn sm ghost" type="button" data-ra="rechazar" data-id="${x.id}">No</button>`
        : `<button class="btn sm ghost" type="button" data-ra="cancelar" data-id="${x.id}">Cancelar</button>`}</div></div>`;
  caja.innerHTML = `<div class="bloque-cab"><h2>👫 Rachas con amigos</h2><a href="/pages/chats.html">Mis amigos →</a></div>
    <p class="nota" style="margin:-4px 0 10px">La racha sube cada día que <b>los dos</b> practican. Si uno falla, se apaga. Puedes tener hasta ${d.max}.</p>
    <div class="ra-lista">${d.recibidas.map((x) => invitacion(x, true)).join("")}${d.activas.map(fila).join("")}${d.enviadas.map((x) => invitacion(x, false)).join("")}</div>
    ${!d.activas.length && !d.recibidas.length && !d.enviadas.length ? '<div class="ra-vacio"><b>Aún no tienes rachas con amigos</b>Invita a alguien y practiquen juntos cada día.</div>' : ""}
    ${d.activas.length < d.max ? (libres.length ? `<form class="ra-nueva" data-ra-form><select name="amigo" aria-label="Amigo">${libres.map((a) => `<option value="${a.id}">${esc(a.nombre)}</option>`).join("")}</select><button class="bj sm" type="submit">🔥 Empezar racha</button></form>`
      : '<p class="nota">Agrega amigos en Chats para empezar una racha juntos.</p>') : ""}`;
  caja.onclick = async (e) => {
    const b = e.target.closest("[data-ra]");
    if (!b) return;
    if (b.dataset.ra === "terminar" && !confirm("¿Terminar esta racha con tu amigo? Se pierde el conteo.")) return;
    b.disabled = true;
    try {
      const r = await api(`/api/rachas-amigos/${b.dataset.id}/${b.dataset.ra}`, {});
      if (b.dataset.ra === "recordar") { b.textContent = "✓ Recordado"; return; }
      pintarRachas(caja, r);
    } catch (x) { alert(x.message); b.disabled = false; }
  };
  caja.querySelector("[data-ra-form]")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = Number(new FormData(e.target).get("amigo"));
    try { pintarRachas(caja, await api("/api/rachas-amigos/", { amigo_id: id })); } catch (x) { alert(x.message); }
  });
}

async function pintarRepaso(caja) {
  const d = await api("/api/repaso/resumen/");
  const nombres = ["Nuevas", "1 día", "3 días", "7 días", "14+ días"];
  caja.innerHTML = `<div class="bloque-cab"><h2>🧠 Repaso de errores</h2>${d.hoy ? '<a href="/pages/reto.html?repaso=1">Repasar ahora →</a>' : ""}</div>
    ${d.total ? `<p class="nota" style="margin:-4px 0 6px">Las preguntas que fallas vuelven a salir hasta que las dominas: cada acierto las aleja más (1, 3, 7, 14 y 30 días).</p>
      <div class="rp-cajas">${d.cajas.map((n, i) => `<div class="rp-caja"><b>${n}</b>${nombres[i]}</div>`).join("")}</div>
      ${d.temas.length ? `<b style="font-size:14px">Donde más fallas</b><div class="rp-temas">${d.temas.map((t) => `<div class="rp-tema"><span>${esc(t.tema)} <small>· ${esc(t.curso)}</small></span><i>${t.fallos} fallo${t.fallos === 1 ? "" : "s"}</i></div>`).join("")}</div>` : ""}
      ${d.hoy ? `<a class="bj" href="/pages/reto.html?repaso=1" style="display:block;text-align:center">🧠 Repasar ${d.hoy} pregunta${d.hoy === 1 ? "" : "s"} de hoy</a>` : '<p class="nota">✅ Hoy no tienes preguntas para repasar. Vuelven solas cuando toque.</p>'}`
      : '<div class="ra-vacio"><b>No tienes errores para repasar</b>Cuando falles una pregunta, aparecerá aquí para que la practiques de nuevo.</div>'}`;
}

export function montarPerfilSocial() {
  estilos();
  const rachas = document.getElementById("rachas-amigos"), repaso = document.getElementById("repaso-errores");
  if (rachas) pintarRachas(rachas).catch((e) => { rachas.innerHTML = `<p class="nota">${esc(e.message)}</p>`; });
  if (repaso) pintarRepaso(repaso).catch(() => { repaso.hidden = true; });
}
