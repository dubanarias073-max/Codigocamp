// 📱 «Abrir en la app»: si estás en el navegador de un Android que TIENE la app de CódigoCamp instalada, aparece un
// aviso pequeño para seguir en la app, en la misma página. (Los enlaces que tocas en WhatsApp, correo, etc. ya se
// abren directo en la app gracias a Android App Links; esto es para cuando ya estás navegando en Chrome.)
const ua = navigator.userAgent || "";
const enApp = /CodigoCampApp/.test(ua) || Boolean(window.CodigoCampApp);
const esAndroid = /Android/i.test(ua);
const CLAVE = "cc_abrir_app_cerrado";

function rutaActual() {
  const u = new URL(location.href);
  u.searchParams.set("app", "1");
  return u.pathname + u.search + u.hash;
}

/** intent:// que abre la app en esta página; si no está instalada, el navegador se queda donde está. */
export function enlaceApp(ruta = rutaActual()) {
  const respaldo = encodeURIComponent(location.href);
  return `intent://abrir?ruta=${encodeURIComponent(ruta)}#Intent;scheme=codigocamp-app;package=com.codigocamp.app;S.browser_fallback_url=${respaldo};end`;
}

async function tieneApp() {
  if (!("getInstalledRelatedApps" in navigator)) return false;
  try { return (await navigator.getInstalledRelatedApps()).some((a) => a.id === "com.codigocamp.app"); } catch { return false; }
}

async function iniciar() {
  if (enApp || !esAndroid || /\/pages\/(widget|sin-conexion)\.html/.test(location.pathname)) return;
  try { if (sessionStorage.getItem(CLAVE)) return; } catch { /* nada */ }
  if (!(await tieneApp())) return;
  const st = document.createElement("style");
  st.textContent = `.cc-abrir-app{position:fixed;left:50%;bottom:max(14px,env(safe-area-inset-bottom));z-index:2147482000;transform:translateX(-50%);display:flex;align-items:center;gap:10px;
    width:min(440px,calc(100% - 24px));box-sizing:border-box;padding:10px 10px 10px 14px;border-radius:16px;background:#0b1020;color:#e5eaff;border:1px solid #2b3760;
    box-shadow:0 10px 30px rgba(0,0,0,.35);font:600 14px/1.3 system-ui,sans-serif;animation:ccAbrirApp .3s ease}
  .cc-abrir-app img{width:34px;height:34px;border-radius:9px;flex:none}
  .cc-abrir-app span{flex:1;min-width:0}.cc-abrir-app small{display:block;color:#9aa3c7;font-weight:500;font-size:12px}
  .cc-abrir-app a{flex:none;padding:9px 14px;border-radius:10px;background:#caff4e;color:#111508;font-weight:800;text-decoration:none}
  .cc-abrir-app button{flex:none;width:30px;height:30px;border:0;border-radius:8px;background:transparent;color:#9aa3c7;font-size:18px;cursor:pointer}
  @keyframes ccAbrirApp{from{opacity:0;transform:translate(-50%,10px)}}
  @media (prefers-reduced-motion:reduce){.cc-abrir-app{animation:none}}`;
  document.head.append(st);
  const caja = document.createElement("div");
  caja.className = "cc-abrir-app";
  caja.setAttribute("role", "dialog");
  caja.setAttribute("aria-label", "Abrir en la app de CódigoCamp");
  caja.innerHTML = `<img src="/img/app/icon-192.png" alt=""><span>Tienes la app de CódigoCamp<small>Sigue aquí mismo, pero en la app</small></span>
    <a href="${enlaceApp()}">Abrir app</a><button type="button" aria-label="Seguir en el navegador">✕</button>`;
  caja.querySelector("button").onclick = () => { caja.remove(); try { sessionStorage.setItem(CLAVE, "1"); } catch { /* nada */ } };
  caja.querySelector("a").addEventListener("click", () => { try { sessionStorage.setItem(CLAVE, "1"); } catch { /* nada */ } setTimeout(() => caja.remove(), 400); });
  document.body.append(caja);
}

if (document.readyState === "loading") addEventListener("DOMContentLoaded", iniciar); else iniciar();
