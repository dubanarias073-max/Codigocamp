// Reportar a una persona: chat, Comunidad, equipo, duelo… Le llega al administrador con el porqué.
// La persona reportada no sabe quién la reportó.
import { api } from "/js/auth.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let estilos = false;
function ponerEstilos() {
  if (estilos) return;
  estilos = true;
  const st = document.createElement("style");
  st.textContent = `.rp-dlg{width:min(480px,94vw);max-height:90vh;padding:20px 22px;overflow:auto;border:1px solid var(--borde,#334);border-radius:20px;background:var(--panel,#111827);color:var(--txt,#e5e7eb);box-shadow:0 24px 60px rgba(0,0,0,.5)}
.rp-dlg::backdrop{background:rgba(0,0,0,.5)}.rp-dlg h2{margin:0 0 4px;font-size:19px}.rp-dlg p{margin:0 0 12px;color:var(--sub,#9ca3af);font-size:13.5px}
.rp-dlg fieldset{display:grid;gap:6px;margin:0 0 12px;padding:0;border:0}.rp-op{display:flex;align-items:center;gap:10px;padding:9px 12px;border:2px solid var(--borde,#334);border-radius:12px;cursor:pointer;font-weight:600;font-size:14px}
.rp-op:has(input:checked){border-color:var(--rojo,#ef4444);background:color-mix(in srgb,var(--rojo,#ef4444) 9%,transparent)}.rp-op input{accent-color:var(--rojo,#ef4444)}
.rp-dlg textarea{width:100%;box-sizing:border-box;padding:10px 12px;border:2px solid var(--borde,#334);border-radius:12px;background:transparent;color:inherit;font:inherit;resize:vertical}
.rp-bt{display:flex;justify-content:flex-end;gap:8px;margin-top:12px}.rp-bt button{padding:9px 16px;border:2px solid var(--borde,#334);border-bottom-width:4px;border-radius:12px;background:var(--panel2,#1f2937);color:inherit;font:inherit;font-weight:800;cursor:pointer}
.rp-bt .rp-env{border-color:#b91c1c;background:var(--rojo,#ef4444);color:#fff}.rp-nota{font-size:12.5px!important}`;
  document.head.appendChild(st);
}

/** quien: { usuario_id | amistad_id, nombre }, donde: chat | comunidad | equipo | duelo | perfil | liga. Devuelve true si se envió. */
export async function reportarPersona(quien, donde = "perfil", avisar = (t) => alert(t)) {
  ponerEstilos();
  let motivos = [];
  try { motivos = (await api("/api/reportes/motivos")).motivos; } catch { motivos = [{ clave: "otro", texto: "Otro motivo" }]; }
  const d = document.createElement("dialog");
  d.className = "rp-dlg";
  d.innerHTML = `<form method="dialog"><h2>🚩 Reportar a ${esc(quien.nombre || "esta persona")}</h2>
    <p>El administrador lo revisa y decide. ${esc(quien.nombre || "La persona")} no sabrá quién la reportó.</p>
    <fieldset>${motivos.map((m, i) => `<label class="rp-op"><input type="radio" name="categoria" value="${esc(m.clave)}" ${i ? "" : "required"}><span>${esc(m.texto)}</span></label>`).join("")}</fieldset>
    <label>¿Qué pasó? <small>(ayuda mucho al administrador)</small><textarea name="motivo" rows="3" maxlength="500" placeholder="Cuéntalo con tus palabras"></textarea></label>
    ${donde === "chat" ? '<p class="rp-nota">📎 Se adjuntan los últimos mensajes de esta conversación como prueba.</p>' : ""}
    <div class="rp-bt"><button value="no" formnovalidate>Cancelar</button><button value="si" class="rp-env">Enviar reporte</button></div></form>`;
  document.body.appendChild(d);
  d.showModal();
  return new Promise((resolver) => {
    d.addEventListener("close", async () => {
      const v = Object.fromEntries(new FormData(d.querySelector("form")));
      d.remove();
      if (d.returnValue !== "si") return resolver(false);
      try {
        const r = await api("/api/reportes/usuario", { ...quien, nombre: undefined, categoria: v.categoria, motivo: v.motivo, donde });
        avisar(r.ya ? "Ya la habías reportado: el administrador lo está revisando." : "🚩 Gracias: el administrador lo revisará y te avisaremos.");
        resolver(true);
      } catch (x) { avisar(x.message, true); resolver(false); }
    });
  });
}
