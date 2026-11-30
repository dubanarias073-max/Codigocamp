// Mis avisos de seguridad: lo que el escudo detuvo, si el archivo sigue en cuarentena y la conversación con el admin.
import { iniciar, api, esc } from "/js/app.js";

await iniciar("avisos");
const $ = (id) => document.getElementById(id);
const pedido = Number(new URLSearchParams(location.search).get("i")) || null;
const fecha = (iso) => (iso ? new Date(iso).toLocaleString("es", { dateStyle: "medium", timeStyle: "short" }) : "");

export function adjuntosHTML(lista = []) {
  if (!lista?.length) return "";
  return `<div class="av-adjuntos">${lista.map((x) => x.tipo.startsWith("video/")
    ? `<video src="${esc(x.url)}" controls preload="metadata" aria-label="${esc(x.nombre)}"></video>`
    : `<a href="${esc(x.url)}" target="_blank" rel="noopener"><img src="${esc(x.url)}" alt="${esc(x.nombre)}" loading="lazy"></a>`).join("")}</div>`;
}

function tarjeta(a) {
  const estado = a.restaurado ? `<span class="av-chip ok">✅ Archivo devuelto a tu proyecto</span>`
    : a.en_cuarentena ? `<span class="av-chip cuarentena">🔒 En cuarentena (se borra a las 24 h si nadie lo revisa)</span>`
    : a.archivo ? `<span class="av-chip">Archivo ya no disponible</span>` : "";
  const mensajes = a.mensajes.map((m) => `<div class="av-msg ${m.autor}"><div class="av-burbuja">${m.texto === "(adjuntos)" ? "" : esc(m.texto).replace(/\n/g, "<br>")}${adjuntosHTML(m.adjuntos)}</div>
      <small>${m.autor === "admin" ? "Administrador" : "Tú"}${m.via === "correo" ? " · por correo" : ""} · ${fecha(m.creado)}</small></div>`).join("");
  return `<article class="av-tarjeta g-${esc(a.gravedad)}${a.id === pedido ? " av-pedido" : ""}" id="aviso-${a.id}">
    <header><span class="av-grav">${esc(a.gravedad_txt)}</span><b>${esc(a.motivo)}</b><small>${esc(a.origen)} · ${fecha(a.creado)}</small></header>
    ${a.archivo ? `<p class="av-archivo">📄 <code>${esc(a.archivo)}</code></p>` : ""}
    <p class="av-exp">${esc(a.explicacion)}</p>
    <div class="av-fila"><span class="av-chip estado">${esc(a.estado)}</span>${estado}</div>
    <div class="av-conv">${mensajes || '<p class="av-sin">Todavía no hay mensajes. Si fue un error, cuéntale al administrador qué es el archivo.</p>'}</div>
    <form class="av-form" data-id="${a.id}">
      <textarea maxlength="2000" rows="2" placeholder="Escríbele al administrador…" aria-label="Mensaje para el administrador"></textarea>
      <label class="av-adjuntar" title="Adjuntar imágenes o videos de apoyo (hasta 4, 25 MB cada uno)">📎<input type="file" accept="image/png,image/jpeg,image/gif,image/webp,video/mp4,video/quicktime,video/webm" multiple hidden></label>
      <button class="btn pri" type="submit">Enviar</button>
      <small class="av-elegidos" aria-live="polite"></small>
    </form>
  </article>`;
}

async function cargar() {
  try {
    const { avisos } = await api("/api/avisos");
    $("avLista").innerHTML = avisos.length ? avisos.map(tarjeta).join("")
      : '<div class="av-vacio"><span aria-hidden="true">🎉</span><b>No tienes avisos</b><p>El escudo no ha detenido nada en tu cuenta.</p></div>';
    if (pedido) $(`aviso-${pedido}`)?.scrollIntoView({ block: "center" });
  } catch (e) {
    $("avLista").innerHTML = `<p class="av-vacio">${esc(e.message)}</p>`;
  }
}

$("avLista").addEventListener("submit", async (e) => {
  const f = e.target.closest(".av-form");
  if (!f) return;
  e.preventDefault();
  const area = f.querySelector("textarea"), boton = f.querySelector("button[type=submit]"), archivos = [...(f.querySelector("input[type=file]").files || [])];
  const texto = area.value.trim();
  if (texto.length < 2 && !archivos.length) { area.focus(); return; }
  if (archivos.length > 4) { alert("Puedes adjuntar hasta 4 imágenes o videos por mensaje."); return; }
  if (archivos.some((x) => x.size > 25 * 1024 * 1024)) { alert("Cada imagen o video puede pesar máximo 25 MB."); return; }
  boton.disabled = true;
  boton.textContent = archivos.length ? "Subiendo…" : "Enviando…";
  try {
    let cuerpo = { texto };
    if (archivos.length) { cuerpo = new FormData(); cuerpo.append("texto", texto); for (const x of archivos) cuerpo.append("adjuntos", x); }
    const { aviso } = await api(`/api/avisos/${f.dataset.id}/mensaje`, cuerpo);
    f.closest(".av-tarjeta").outerHTML = tarjeta(aviso);
  } catch (error) {
    boton.disabled = false;
    boton.textContent = "Enviar";
    alert(error.message);
  }
});
$("avLista").addEventListener("change", (e) => {
  const input = e.target.closest(".av-form input[type=file]");
  if (!input) return;
  const n = input.files.length;
  input.closest(".av-form").querySelector(".av-elegidos").textContent = n ? `📎 ${n} archivo${n === 1 ? "" : "s"}: ${[...input.files].map((x) => x.name).join(", ")}` : "";
});
await cargar();
