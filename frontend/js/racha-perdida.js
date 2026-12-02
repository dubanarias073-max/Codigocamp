// 💔 «Perdiste tu racha»: como en Duolingo, durante unos días puedes recuperarla con diamantes.
// Sale en Inicio una vez al día (o siempre que llegas desde la notificación: ?recuperar=1).
import { mascotaPrincipal } from "/js/mascotas.js";
import { api } from "/js/app.js";
import { codiSVG } from "/js/codi.js";

const hoy = () => new Date().toISOString().slice(0, 10);

/** 🧊 Un salvarrachas protegió la racha (se gastó solo al terminar el día): pantalla azul, una vez por día salvado. */
async function avisarSalvado(d) {
  const ultimas = d.salvadas || [];
  if (!ultimas.length || !d.racha || d.practicado_hoy) return false;
  const clave = `cc_sv_${ultimas[ultimas.length - 1]}`;
  try { if (localStorage.getItem(clave)) return false; localStorage.setItem(clave, "1"); } catch { return false; }
  const { celebrarSalvado } = await import("/js/celebracion.js");
  await celebrarSalvado({ racha: d.racha, dias: ultimas.length, quedan: d.salvarrachas || 0 });
  return true;
}

export async function revisarRachaPerdida({ forzar = new URLSearchParams(location.search).has("recuperar") } = {}) {
  let d;
  try { d = await api("/api/racha/recuperar"); } catch { return false; }
  if (!d.puede) return avisarSalvado(d);
  const clave = `cc_rp_${hoy()}`;
  try { if (!forzar && localStorage.getItem(clave)) return false; localStorage.setItem(clave, "1"); } catch { /* nada */ }
  const alcanza = d.diamantes >= d.costo;
  const vence = Math.max(0, Math.round((new Date(`${d.vence}T00:00:00`) - new Date(`${hoy()}T00:00:00`)) / 86400000));
  const st = document.createElement("style");
  st.textContent = `.rp-fondo{position:fixed;inset:0;z-index:9600;display:grid;place-items:center;padding:16px;background:rgba(2,6,23,.6);backdrop-filter:blur(3px);animation:rpEntra .2s ease}
  .rp{width:min(400px,100%);padding:22px 20px 18px;border-radius:24px;background:var(--panel,#0e1324);color:var(--txt,#e5eaff);border:1px solid var(--borde,#2a3550);text-align:center;box-shadow:0 24px 60px rgba(0,0,0,.4)}
  .rp-codi{display:grid;place-items:center;margin:-6px 0 4px}.rp h2{margin:4px 0 6px;font-size:22px}.rp p{margin:0 0 6px;color:var(--sub,#93a0c4);line-height:1.45}
  .rp-num{display:inline-flex;align-items:center;gap:6px;margin:8px 0 12px;padding:6px 14px;border-radius:99px;background:color-mix(in srgb,#f97316 15%,transparent);color:#f97316;font-weight:900;font-size:18px}
  .rp-num s{opacity:.55;font-weight:700}
  .rp-dias{font-size:12.5px;font-weight:800;color:#ef4444}
  .rp-btns{display:grid;gap:8px;margin-top:14px}.rp-btns button{font:inherit;font-weight:900;font-size:15px;padding:13px;border-radius:14px;cursor:pointer;border:0}
  .rp-si{background:linear-gradient(90deg,#38bdf8,#818cf8);color:#0b1020;box-shadow:0 4px 0 #4338ca}.rp-si:disabled{opacity:.5;cursor:not-allowed;box-shadow:none}
  .rp-no{background:transparent;color:var(--sub,#93a0c4);border:1px solid var(--borde,#2a3550)!important}
  .rp-falta{font-size:12.5px}.rp-falta a{color:inherit;font-weight:800}
  @keyframes rpEntra{from{opacity:0}}`;
  document.head.append(st);
  const caja = document.createElement("div");
  caja.className = "rp-fondo";
  caja.innerHTML = `<div class="rp" role="dialog" aria-modal="true" aria-labelledby="rpTit">
      <div class="rp-codi">${mascotaPrincipal("triste", { tam: 110 })}</div>
      <h2 id="rpTit">Perdiste tu racha 💔</h2>
      <span class="rp-num">🔥 ${d.racha} día${d.racha === 1 ? "" : "s"} ${d.modo === "reiniciada" ? "<s>→ volvió a empezar</s>" : ""}</span>
      <p>No pasa nada: todavía puedes <b>recuperarla</b>. ${d.dias === 1 ? "El día que faltaste queda como salvado 🧊" : `Los ${d.dias} días que faltaste quedan como salvados 🧊`} y sigues como si nada.</p>
      <p class="rp-dias">${vence <= 1 ? "⏳ Solo hoy" : `⏳ Te quedan ${vence} días para recuperarla`}</p>
      <div class="rp-btns"><button type="button" class="rp-si" ${alcanza ? "" : "disabled"}>Recuperar por ${d.costo} 💎</button>
        ${alcanza ? "" : `<p class="rp-falta">Tienes ${d.diamantes} 💎. Gana diamantes en <a href="/pages/recompensas.html">Recompensas</a> y vuelve.</p>`}
        <button type="button" class="rp-no">Empezar de nuevo</button></div></div>`;
  document.body.append(caja);
  const cerrar = () => caja.remove();
  caja.querySelector(".rp-no").onclick = cerrar;
  caja.addEventListener("click", (e) => { if (e.target === caja) cerrar(); });
  caja.querySelector(".rp-si").onclick = async (e) => {
    const b = e.currentTarget;
    b.disabled = true; b.textContent = "Recuperando…";
    try {
      const r = await api("/api/racha/recuperar", {});
      caja.querySelector(".rp").innerHTML = `<div class="rp-codi">${mascotaPrincipal("celebra", { tam: 120 })}</div><h2>${r.mensaje}</h2>
        <p>Haz una lección hoy para que siga creciendo.</p><div class="rp-btns"><button type="button" class="rp-si">¡Vamos!</button></div>`;
      try { (await import("/js/sonidos.js")).sonar("premio"); } catch { /* sin sonido */ }
      caja.querySelector(".rp-si").onclick = () => location.replace(location.pathname);
    } catch (x) { b.disabled = false; b.textContent = `Recuperar por ${d.costo} 💎`; alert(x.message); }
  };
  return true;
}
