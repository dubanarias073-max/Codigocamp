// Ventana del detector (escudo de CódigoCamp): explica qué se bloqueó, que el archivo quedó en cuarentena 24 h y deja
// escribirle al administrador en el mismo lugar. La conversación sigue en /pages/avisos.html.
import { api } from "/js/app.js";

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

let abierta = null;

/** items: [{ ruta, motivo, incidente }] */
export function ventanaEscudo(items, { origen = "Trabajo" } = {}) {
  const lista = (items || []).filter(Boolean);
  if (!lista.length) return;
  abierta?.close();
  const ids = [...new Set(lista.map((x) => x.incidente).filter(Boolean))];
  const d = document.createElement("dialog");
  d.className = "cc-escudo";
  d.setAttribute("aria-labelledby", "ccEscudoTitulo");
  d.innerHTML = `
    <div class="cce-cab"><span class="cce-ico" aria-hidden="true">🛡️</span><div><h2 id="ccEscudoTitulo">El escudo de CódigoCamp detuvo ${lista.length === 1 ? "un archivo" : `${lista.length} archivos`}</h2>
      <p>${esc(origen)} · tu equipo y el de los demás están a salvo</p></div></div>
    <ul class="cce-lista">${lista.map((x) => `<li><b>${esc(x.ruta || "archivo")}</b><span>${esc(x.motivo || "contenido peligroso")}</span></li>`).join("")}</ul>
    <div class="cce-nota"><b>No se perdió.</b> Quedó en <b>cuarentena</b> 24 horas: guardado aparte, sin que nadie pueda abrirlo.
      Si el administrador confirma que no es peligroso, te lo devuelve a tu proyecto.</div>
    ${ids.length ? `<label class="cce-campo"><span>¿Fue un error? Cuéntale al administrador qué es (una tarea, un ejemplo de clase…)</span>
      <textarea rows="3" maxlength="2000" placeholder="Ej.: es el archivo de prueba que nos dio el profe para la clase de seguridad"></textarea></label>
      <p class="cce-estado" role="status" aria-live="polite"></p>` : ""}
    <div class="cce-botones">
      <a class="cce-link" href="/pages/avisos.html${ids[0] ? `?i=${ids[0]}` : ""}" target="_blank" rel="noopener">Ver mis avisos</a>
      <span class="cce-flex"></span>
      <button type="button" class="cce-btn" data-a="cerrar">Entendido</button>
      ${ids.length ? '<button type="button" class="cce-btn pri" data-a="enviar">Enviar al administrador</button>' : ""}
    </div>`;
  document.body.appendChild(d);
  abierta = d;
  const estado = d.querySelector(".cce-estado"), area = d.querySelector("textarea"), enviar = d.querySelector('[data-a="enviar"]');
  d.addEventListener("click", async (e) => {
    const a = e.target.closest("[data-a]")?.dataset.a;
    if (a === "cerrar") d.close();
    if (a !== "enviar") return;
    const texto = area.value.trim();
    if (texto.length < 2) { estado.textContent = "Escribe un mensaje corto explicando qué es el archivo."; area.focus(); return; }
    enviar.disabled = true; estado.textContent = "Enviando…";
    try {
      for (const id of ids) await api(`/api/avisos/${id}/mensaje`, { texto });
      estado.textContent = "✅ Listo: el administrador ya lo puede leer en su panel. Te avisaremos por correo cuando responda.";
      area.value = ""; area.disabled = true;
    } catch (error) {
      estado.textContent = error.message || "No se pudo enviar. Inténtalo de nuevo.";
      enviar.disabled = false;
    }
  });
  d.addEventListener("close", () => { d.remove(); if (abierta === d) abierta = null; });
  d.showModal();
  if (area) area.focus();
}

const CSS = `
dialog.cc-escudo{width:min(560px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;padding:0;border:1px solid color-mix(in srgb,#ef4444 35%,var(--borde,#334155));border-radius:18px;background:var(--panel,#0f172a);color:var(--txt,#e2e8f0);box-shadow:0 30px 80px rgba(0,0,0,.45)}
dialog.cc-escudo::backdrop{background:rgba(2,6,23,.6);backdrop-filter:blur(3px)}
.cce-cab{display:flex;gap:14px;align-items:center;padding:18px 20px;background:linear-gradient(120deg,color-mix(in srgb,#ef4444 18%,transparent),color-mix(in srgb,#22d3ee 10%,transparent));border-bottom:1px solid var(--borde,#334155)}
.cce-cab h2{margin:0;font-size:17px}.cce-cab p{margin:3px 0 0;color:var(--sub,#94a3b8);font-size:13px}
.cce-ico{display:grid;place-items:center;flex:none;width:48px;height:48px;border-radius:14px;font-size:26px;background:color-mix(in srgb,#ef4444 18%,transparent);box-shadow:0 0 0 1px color-mix(in srgb,#ef4444 35%,transparent)}
.cce-lista{margin:14px 20px 0;padding:0;list-style:none;display:grid;gap:8px}
.cce-lista li{display:grid;gap:2px;padding:10px 12px;border-radius:10px;background:var(--panel2,rgba(148,163,184,.08));border:1px solid var(--borde,#334155)}
.cce-lista b{font-family:ui-monospace,Consolas,monospace;font-size:13px;word-break:break-all}.cce-lista span{color:var(--sub,#94a3b8);font-size:13px}
.cce-nota{margin:12px 20px 0;padding:10px 12px;border-radius:10px;font-size:13.5px;line-height:1.5;background:color-mix(in srgb,#22c55e 10%,transparent);border:1px solid color-mix(in srgb,#22c55e 30%,transparent)}
.cce-campo{display:grid;gap:6px;margin:14px 20px 0;font-size:13.5px}
.cce-campo textarea{width:100%;box-sizing:border-box;resize:vertical;min-height:72px;padding:10px 12px;border-radius:10px;border:1px solid var(--campo-bd,var(--borde,#334155));background:var(--campo-bg,var(--bg,#020617));color:inherit;font:inherit}
.cce-estado{margin:8px 20px 0;min-height:1em;font-size:13px;color:var(--sub,#94a3b8)}
.cce-botones{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:16px 20px 18px}.cce-flex{flex:1}
.cce-link{color:var(--cy,#22d3ee);font-size:13.5px}
.cce-btn{padding:9px 16px;border-radius:10px;border:1px solid var(--borde,#334155);background:transparent;color:inherit;font:600 14px system-ui,sans-serif;cursor:pointer}
.cce-btn.pri{border-color:transparent;background:linear-gradient(120deg,var(--acc,#a3e635),var(--cy,#22d3ee));color:var(--on-acc,#0f172a)}
.cce-btn:disabled{opacity:.6;cursor:default}`;
if (typeof document !== "undefined" && !document.getElementById("cc-escudo-css")) {
  const s = document.createElement("style"); s.id = "cc-escudo-css"; s.textContent = CSS; document.head.appendChild(s);
}
