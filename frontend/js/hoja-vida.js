// 📄 Hoja de vida con Codi: sube un PDF o Word (o pega el texto), Codi la revisa (puntaje, fortalezas, qué mejorar con
// ejemplos y palabras clave) y, si quieres, la entrevista te pregunta sobre lo que escribiste.
import { api, esc } from "/js/app.js";

const CSS = `
.hv{margin:18px 0;padding:18px;border-radius:22px;border:2px solid var(--borde);background:var(--tarjeta,transparent)}
.hv-cab{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.hv-cab h2{margin:0;font-size:19px;flex:1}
.hv-sub{margin:6px 0 12px;color:var(--sub);font-size:14px}
.hv-subir{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.hv-subir textarea{width:100%;min-height:110px;margin-top:8px}
.hv-res{display:grid;grid-template-columns:auto 1fr;gap:16px;align-items:start;margin-top:14px}
.hv-nota{width:96px;height:96px;border-radius:50%;display:grid;place-items:center;font-size:28px;font-weight:900;
  background:conic-gradient(var(--c,#22c55e) calc(var(--p)*1%),color-mix(in srgb,var(--sub) 18%,transparent) 0);position:relative}
.hv-nota::before{content:"";position:absolute;inset:9px;border-radius:50%;background:var(--panel,#fff)}
.hv-nota span{position:relative}
.hv-nota small{display:block;font-size:11px;font-weight:700;color:var(--sub);text-align:center}
.hv-lista{display:grid;gap:8px;margin:0;padding:0;list-style:none}
.hv-lista li{padding:10px 12px;border-radius:12px;border:1px solid var(--borde);font-size:14px;line-height:1.45}
.hv-lista li b{display:block;font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:var(--sub)}
.hv-lista.ok li{border-color:color-mix(in srgb,#22c55e 40%,var(--borde));background:color-mix(in srgb,#22c55e 7%,transparent)}
.hv-chips{display:flex;flex-wrap:wrap;gap:6px}
.hv-chips span{font-size:12.5px;font-weight:700;padding:3px 10px;border-radius:999px;background:color-mix(in srgb,var(--acc,#22d3ee) 14%,transparent)}
.hv-h3{margin:14px 0 8px;font-size:15px}
@media (max-width:600px){.hv-res{grid-template-columns:1fr;justify-items:center}}`;

function estilos() {
  if (document.getElementById("css-hv")) return;
  const s = document.createElement("style"); s.id = "css-hv"; s.textContent = CSS; document.head.append(s);
}

function resultado(a) {
  const color = a.puntaje >= 75 ? "#22c55e" : a.puntaje >= 50 ? "#f59e0b" : "#ef4444";
  return `<div class="hv-res"><div class="hv-nota" style="--p:${a.puntaje};--c:${color}"><span>${a.puntaje}<small>de 100</small></span></div>
    <div><p style="margin:0 0 6px">${esc(a.resumen || "")}</p>${a.tecnologias?.length ? `<div class="hv-chips">${a.tecnologias.slice(0, 12).map((t) => `<span>${esc(t)}</span>`).join("")}</div>` : ""}</div></div>
    ${a.fortalezas?.length ? `<h3 class="hv-h3">💪 Lo que está bien</h3><ul class="hv-lista ok">${a.fortalezas.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>` : ""}
    ${a.mejorar?.length ? `<h3 class="hv-h3">🛠️ Qué mejorar</h3><ul class="hv-lista">${a.mejorar.map((m) => `<li><b>${esc(m.seccion)}</b>${esc(m.problema)} <br>👉 ${esc(m.sugerencia)}</li>`).join("")}</ul>` : ""}
    ${a.palabras_clave?.length ? `<h3 class="hv-h3">🔑 Palabras clave que te faltan</h3><div class="hv-chips">${a.palabras_clave.map((t) => `<span>${esc(t)}</span>`).join("")}</div>` : ""}
    ${a.preguntas?.length ? `<h3 class="hv-h3">🎤 Te pueden preguntar</h3><ul class="hv-lista">${a.preguntas.map((q) => `<li>${esc(q.texto)}</li>`).join("")}</ul>` : ""}`;
}

/** Pinta la tarjeta dentro de `caja`. alCambiar(tiene) avisa si ya hay hoja de vida guardada. */
export async function montarHojaVida(caja, rol = "", alCambiar = () => {}) {
  estilos();
  let d = await api("/api/hoja-de-vida/");
  const pintar = (cargando = false, error = "") => {
    caja.innerHTML = `<section class="hv"><div class="hv-cab"><span style="font-size:28px">📄</span><h2>Tu hoja de vida</h2>
        ${d.tiene ? '<button class="btn sm ghost" type="button" data-hv="borrar">Borrar</button>' : ""}</div>
      <p class="hv-sub">Súbela en PDF o Word (o pega el texto). Codi la revisa como un reclutador${d.ia ? "" : " (revisión automática)"} y, si quieres, la entrevista te pregunta sobre lo que escribiste.</p>
      <div class="hv-subir"><label class="bj sm" style="cursor:pointer">📎 ${d.tiene ? "Subir otra" : "Subir PDF o Word"}<input type="file" accept=".pdf,.docx,.txt" data-hv="archivo" hidden></label>
        <button class="btn sm ghost" type="button" data-hv="pegar">✍️ Pegar texto</button>${d.archivo ? `<small style="color:var(--sub)">${esc(d.archivo)}</small>` : ""}</div>
      <div data-hv-pegar hidden><textarea placeholder="Pega aquí el texto de tu hoja de vida">${esc(d.texto || "")}</textarea><button class="bj sm" type="button" data-hv="revisar" style="margin-top:6px">Revisar con Codi</button></div>
      ${cargando ? '<p class="hv-sub">🔎 Codi está leyendo tu hoja de vida…</p>' : ""}${error ? `<p class="hv-sub" style="color:#ef4444">${esc(error)}</p>` : ""}
      ${d.analisis && !cargando ? resultado(d.analisis) : ""}</section>`;
    alCambiar(d.tiene);
  };
  const enviar = async (cuerpo) => {
    pintar(true);
    try { d = await api("/api/hoja-de-vida/", cuerpo); pintar(); } catch (e) { pintar(false, e.message); }
  };
  caja.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-hv]");
    if (!b || b.dataset.hv === "archivo") return;
    if (b.dataset.hv === "pegar") caja.querySelector("[data-hv-pegar]").hidden = false;
    if (b.dataset.hv === "revisar") enviar({ texto: caja.querySelector("[data-hv-pegar] textarea").value, rol });
    if (b.dataset.hv === "borrar" && confirm("¿Borrar tu hoja de vida guardada?")) { await api("/api/hoja-de-vida/", null, "DELETE"); d = { tiene: false, ia: d.ia }; pintar(); }
  });
  caja.addEventListener("change", (e) => {
    const f = e.target.closest("[data-hv=archivo]")?.files?.[0];
    if (!f) return;
    const fd = new FormData(); fd.append("archivo", f); fd.append("rol", rol);
    enviar(fd);
  });
  pintar();
}
