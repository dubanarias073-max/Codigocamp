// 🔔 Antes de pedir el permiso de notificaciones, Codi explica para qué sirven (como Duolingo).
// En la app de Android: si aún no hay permiso. En el navegador: si se pueden activar y nunca se ha preguntado.
// Sale una sola vez (si dices «Ahora no», vuelve a salir en una semana) y nunca encima de otra ventana.
import { mascotaPrincipal } from "/js/mascotas.js";
import { api } from "/js/app.js";
import { codiSVG } from "/js/codi.js";

const CLAVE = "cc_notif_intro";
const b64 = (t) => { const p = "=".repeat((4 - t.length % 4) % 4); const r = atob((t + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };

function tocaPreguntar() {
  try {
    const v = localStorage.getItem(CLAVE);
    if (v === "si") return false;
    if (v && Date.now() - Number(v) < 7 * 86400000) return false;
  } catch { return false; }
  const app = window.CodigoCampApp;
  if (app && typeof app.estadoNotificaciones === "function") return app.estadoNotificaciones() === "sin-permiso";
  return "Notification" in window && "PushManager" in window && "serviceWorker" in navigator && Notification.permission === "default";
}

export function invitarNotificaciones() {
  const hayVentana = [...document.querySelectorAll(".rp-fondo,.nb-fondo,[role=dialog][aria-modal=true],dialog[open]")].some((el) => el.getClientRects().length > 0);
  if (!tocaPreguntar() || hayVentana) return false;
  const st = document.createElement("style");
  st.textContent = `.nb-fondo{position:fixed;inset:0;z-index:9500;display:flex;align-items:flex-end;justify-content:center;background:rgba(2,6,23,.5);animation:nbEntra .25s ease}
  .nb{width:min(460px,100%);margin:0 0 max(0px,env(safe-area-inset-bottom));padding:20px 20px 18px;border-radius:24px 24px 0 0;background:var(--panel,#0e1324);color:var(--txt,#e5eaff);border:1px solid var(--borde,#2a3550);box-shadow:0 -12px 40px rgba(0,0,0,.35);animation:nbSube .3s cubic-bezier(.2,.9,.3,1)}
  @media (min-width:700px){.nb-fondo{align-items:center}.nb{border-radius:24px}}
  .nb-cab{display:flex;align-items:center;gap:12px}.nb-cab h2{margin:0;font-size:19px;line-height:1.25}
  .nb ul{list-style:none;margin:14px 0 4px;padding:0;display:grid;gap:8px}
  .nb li{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:14px;background:color-mix(in srgb,var(--txt,#fff) 6%,transparent);font-size:14px;line-height:1.4}
  .nb li b{display:block}.nb li small{color:var(--sub,#93a0c4)}.nb li span{font-size:20px}
  .nb-btns{display:grid;gap:8px;margin-top:14px}.nb-btns button{font:inherit;font-weight:900;font-size:15px;padding:13px;border-radius:14px;cursor:pointer;border:0}
  .nb-si{background:var(--acc,#4ade80);color:#06100f;box-shadow:0 4px 0 color-mix(in srgb,var(--acc,#4ade80) 55%,#000)}
  .nb-no{background:transparent;color:var(--sub,#93a0c4)}
  @keyframes nbEntra{from{opacity:0}}@keyframes nbSube{from{transform:translateY(40px);opacity:0}}`;
  document.head.append(st);
  const caja = document.createElement("div");
  caja.className = "nb-fondo";
  caja.innerHTML = `<div class="nb" role="dialog" aria-modal="true" aria-labelledby="nbTit">
    <div class="nb-cab">${mascotaPrincipal("saludo", { tam: 72 })}<h2 id="nbTit">¿Te aviso para que no pierdas tu racha?</h2></div>
    <ul><li><span>🔔</span><div><b>Un recordatorio al día</b><small>A la hora en que sueles practicar, solo si no has entrado.</small></div></li>
      <li><span>⏳</span><div><b>Las últimas 3 horas</b><small>Si se te olvida, te aviso a las 9, 10 y 11 p. m. antes de perderla.</small></div></li>
      <li><span>🎁</span><div><b>Encargos, liga y medallas</b><small>Pocos avisos y útiles. Los cambias cuando quieras en Configuración.</small></div></li></ul>
    <div class="nb-btns"><button type="button" class="nb-si">Sí, avísame</button><button type="button" class="nb-no">Ahora no</button></div></div>`;
  document.body.append(caja);
  const guardar = (v) => { try { localStorage.setItem(CLAVE, v); } catch { /* nada */ } };
  caja.querySelector(".nb-no").onclick = () => { guardar(String(Date.now())); caja.remove(); };
  caja.querySelector(".nb-si").onclick = async () => {
    guardar("si");
    caja.remove();
    const app = window.CodigoCampApp;
    if (app && typeof app.pedirNotificaciones === "function") { app.pedirNotificaciones(); return; }
    try {
      if (await Notification.requestPermission() !== "granted") return;
      const reg = await navigator.serviceWorker.ready;
      const { clave } = await api("/api/push/clave");
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(clave) });
      await api("/api/push/suscribir", { suscripcion: sub.toJSON() });
    } catch { /* sin permiso: se puede activar en Configuración */ }
  };
  return true;
}
