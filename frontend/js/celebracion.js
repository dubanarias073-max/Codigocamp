// Celebraciones animadas: pantalla de racha (la llama crece, el número sube y se enciende el día de hoy en la semana),
// pantalla del salvarrachas (hielo azul), confeti y números que cuentan hasta su valor.
// celebrarRacha() sale una sola vez por día; si la página ya la mostró (reto), las demás no la repiten.
import { mascotaPrincipal } from "/js/mascotas.js";
import { codiSVG } from "/js/codi.js";

const QUIETO = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const hoyLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const LETRAS = ["L", "M", "M", "J", "V", "S", "D"];

let estilos = false;
function ponerEstilos() {
  if (estilos) return;
  estilos = true;
  const st = document.createElement("style");
  st.textContent = `
.cel-evo .evo-escena{position:relative;width:170px;height:170px;margin:8px auto}
.cel-evo .evo-escena>div{position:absolute;inset:0;display:grid;place-items:center}
.cel-evo .evo-antes{animation:evoTiembla .18s linear 6 .2s,evoTiembla .1s linear 8 1s}
.cel-evo .evo-despues{opacity:0;transform:scale(.4)}
.cel-evo .evo-flash{border-radius:50%;background:radial-gradient(circle,#fff,#fff0 70%);opacity:0}
.cel-evo.evo-cambia .evo-antes{opacity:0;transform:scale(1.4);transition:.35s}
.cel-evo.evo-cambia .evo-flash{animation:evoFlash .8s ease-out}
.cel-evo.evo-cambia .evo-despues{opacity:1;transform:scale(1);transition:transform .6s cubic-bezier(.3,1.7,.55,1) .2s,opacity .3s .2s}
.cel-evo .cel-tit,.cel-evo .cel-sub+.cel-meta,.cel-evo .cel-tit+.cel-sub{opacity:0}
.cel-evo.evo-cambia .cel-tit,.cel-evo.evo-cambia .cel-tit+.cel-sub,.cel-evo.evo-cambia .cel-meta{opacity:1;transition:opacity .4s .5s}
@keyframes evoTiembla{25%{transform:translateX(-4px) rotate(-3deg)}75%{transform:translateX(4px) rotate(3deg)}}
@keyframes evoFlash{0%{opacity:0;transform:scale(.3)}30%{opacity:1;transform:scale(1.6)}100%{opacity:0;transform:scale(2.2)}}
  .cel-fondo{position:fixed;inset:0;z-index:100000;display:grid;place-items:center;padding:20px;overflow:hidden;
    background:radial-gradient(circle at 50% 38%,var(--cel-a,#7c2d12) 0%,var(--cel-b,#1c0a03) 62%,#0b0402 100%);color:#fff;animation:celFundido .25s ease both}
  .cel-fondo.hielo{--cel-a:#0c4a6e;--cel-b:#061a2b}
  .cel-caja{position:relative;display:grid;justify-items:center;gap:6px;width:min(420px,100%);text-align:center}
  .cel-rayos{position:absolute;top:-40px;left:50%;width:520px;height:520px;margin-left:-260px;pointer-events:none;opacity:.35;
    background:repeating-conic-gradient(from 0deg,rgba(255,255,255,.22) 0 8deg,transparent 8deg 24deg);border-radius:50%;
    -webkit-mask:radial-gradient(circle,#000 0 30%,transparent 68%);mask:radial-gradient(circle,#000 0 30%,transparent 68%);animation:celGira 18s linear infinite}
  .cel-llama{position:relative;width:170px;height:190px;animation:celLlamaEntra .7s cubic-bezier(.25,1.7,.5,1) both}
  .cel-llama svg{width:100%;height:100%;overflow:visible}
  .cel-llama .l1{transform-origin:50% 92%;animation:celFlama 1.1s ease-in-out infinite alternate}
  .cel-llama .l2{transform-origin:50% 92%;animation:celFlama 0.8s ease-in-out infinite alternate-reverse}
  .cel-llama .l3{transform-origin:50% 92%;animation:celFlama 0.6s ease-in-out infinite alternate}
  .cel-chispa{position:absolute;left:50%;top:55%;width:8px;height:8px;border-radius:50%;background:var(--c,#fde047);box-shadow:0 0 10px var(--c,#fde047);
    animation:celChispa 1.2s var(--d,0s) ease-out both}
  .cel-num{position:relative;height:96px;overflow:hidden;font-size:92px;line-height:96px;font-weight:900;letter-spacing:-2px;
    color:var(--cel-n,#ff9f1c);text-shadow:0 4px 0 rgba(0,0,0,.25),0 0 30px color-mix(in srgb,var(--cel-n,#ff9f1c) 55%,transparent)}
  .cel-fondo.hielo{--cel-n:#7dd3fc}
  .cel-num span{display:block;transition:transform .55s cubic-bezier(.3,1.5,.5,1)}
  .cel-num.sube span{transform:translateY(-96px)}
  .cel-num.late{animation:celLate .45s cubic-bezier(.3,1.8,.5,1)}
  .cel-tit{margin:0;font-size:26px;font-weight:900;animation:celSube .45s .35s both}
  .cel-sub{margin:0;max-width:340px;color:rgba(255,255,255,.78);line-height:1.45;animation:celSube .45s .5s both}
  .cel-semana{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;width:100%;margin:14px 0 6px;padding:12px;border-radius:20px;
    background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);animation:celSube .45s .6s both}
  .cel-dia{display:grid;justify-items:center;gap:6px;font-size:12px;font-weight:900;color:rgba(255,255,255,.6)}
  .cel-dia i{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;font-style:normal;font-size:16px;background:rgba(255,255,255,.1);border:2px solid transparent}
  .cel-dia.hecho i{background:linear-gradient(160deg,#ffb020,#ff6a00);box-shadow:0 3px 0 #b45309}
  .cel-dia.salvado i{background:linear-gradient(160deg,#7dd3fc,#0284c7);box-shadow:0 3px 0 #075985}
  .cel-dia.hoy{color:#fff}
  .cel-dia.hoy i{border-color:#fff}
  .cel-dia.enciende i{animation:celEnciende .6s cubic-bezier(.3,1.8,.5,1) both}
  .cel-meta{margin:2px 0 0;font-size:13px;font-weight:800;color:rgba(255,255,255,.7);animation:celSube .45s .75s both}
  .cel-boton{margin-top:14px;width:100%;padding:15px;border:0;border-radius:16px;font:inherit;font-size:16px;font-weight:900;letter-spacing:.04em;text-transform:uppercase;cursor:pointer;
    color:#3b1500;background:linear-gradient(180deg,#ffd166,#ff9f1c);box-shadow:0 5px 0 #b45309;transition:transform .08s,box-shadow .08s;animation:celSube .45s .9s both}
  .cel-fondo.hielo .cel-boton{color:#062033;background:linear-gradient(180deg,#bae6fd,#38bdf8);box-shadow:0 5px 0 #0369a1}
  .cel-boton:active{transform:translateY(4px);box-shadow:0 1px 0 #b45309}
  .cel-codi{position:absolute;right:4px;top:6px;animation:celCodi .6s 1.1s cubic-bezier(.3,1.6,.5,1) both}
  .cel-confeti{position:fixed;top:-12px;width:9px;height:14px;border-radius:2px;z-index:100001;pointer-events:none;animation:celCae var(--t,2.4s) var(--d,0s) linear both}
  .cel-sale{animation:celSale .25s ease both}
  @keyframes celFundido{from{opacity:0}}
  @keyframes celSale{to{opacity:0;transform:scale(1.04)}}
  @keyframes celGira{to{transform:rotate(360deg)}}
  @keyframes celLlamaEntra{0%{transform:scale(0) translateY(40px)}100%{transform:none}}
  @keyframes celFlama{from{transform:scale(1,1) skewX(-2deg)}to{transform:scale(1.04,1.09) skewX(3deg)}}
  @keyframes celChispa{0%{opacity:1;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(calc(-50% + var(--x)),calc(-50% + var(--y))) scale(.2)}}
  @keyframes celLate{40%{transform:scale(1.25)}}
  @keyframes celSube{from{opacity:0;transform:translateY(16px)}}
  @keyframes celEnciende{0%{transform:scale(.4)}60%{transform:scale(1.3)}100%{transform:scale(1)}}
  @keyframes celCodi{from{opacity:0;transform:translateY(30px) rotate(-12deg)}}
  @keyframes celCae{0%{transform:translate(0,0) rotate(0)}100%{transform:translate(var(--x,0),105vh) rotate(var(--r,540deg))}}
  @keyframes celCuenta{from{transform:scale(1.25)}}
  @media (prefers-reduced-motion:reduce){.cel-fondo *,.cel-fondo{animation:none!important;transition:none!important}}`;
  document.head.append(st);
}

const llamaSVG = (hielo) => hielo
  ? `<svg viewBox="0 0 170 190" aria-hidden="true"><defs><linearGradient id="celH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0f2fe"/><stop offset="1" stop-color="#38bdf8"/></linearGradient></defs>
      <path class="l1" d="M85 8 140 40v58c0 40-25 70-55 84C55 168 30 138 30 98V40Z" fill="url(#celH)" stroke="#0369a1" stroke-width="6" stroke-linejoin="round"/>
      <path class="l2" d="M85 52v84M48 74l74 40M122 74l-74 40" stroke="#0369a1" stroke-width="9" stroke-linecap="round"/>
      <circle class="l3" cx="62" cy="52" r="8" fill="#fff" opacity=".8"/></svg>`
  : `<svg viewBox="0 0 170 190" aria-hidden="true"><defs>
      <linearGradient id="celF1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb020"/><stop offset="1" stop-color="#ff4d00"/></linearGradient>
      <linearGradient id="celF2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe066"/><stop offset="1" stop-color="#ff9f1c"/></linearGradient></defs>
      <path class="l1" d="M85 6c10 34 52 50 60 92 8 44-22 84-60 84S17 150 25 106c5-26 22-36 28-58 6 14 4 26 12 34 2-34 10-56 20-76Z" fill="url(#celF1)"/>
      <path class="l2" d="M86 70c6 20 34 32 36 60 2 26-16 46-36 46s-38-18-34-44c3-16 12-22 15-34 5 8 5 16 10 20 1-20 4-34 9-48Z" fill="url(#celF2)"/>
      <path class="l3" d="M86 120c4 12 18 18 18 34 0 12-8 20-18 20s-18-8-17-20c1-10 8-14 11-22 2 4 3 8 5 10 0-8 0-14 1-22Z" fill="#fff8d6"/></svg>`;

function chispas(caja, hielo) {
  if (QUIETO()) return;
  const colores = hielo ? ["#e0f2fe", "#7dd3fc", "#fff"] : ["#fde047", "#fb923c", "#f97316", "#fff7ed"];
  for (let i = 0; i < 18; i += 1) {
    const s = document.createElement("i");
    s.className = "cel-chispa";
    const a = (Math.PI * 2 * i) / 18, r = 90 + Math.random() * 80;
    s.style.cssText = `--x:${Math.cos(a) * r}px;--y:${Math.sin(a) * r - 30}px;--d:${0.25 + Math.random() * 0.3}s;--c:${colores[i % colores.length]}`;
    caja.append(s);
  }
}

/** Confeti cayendo por toda la pantalla. */
export function confeti(n = 70, colores = ["#ff9f1c", "#58cc02", "#1cb0f6", "#ce82ff", "#ff4b4b", "#ffd900"]) {
  if (QUIETO()) return;
  for (let i = 0; i < n; i += 1) {
    const c = document.createElement("i");
    c.className = "cel-confeti";
    c.style.cssText = `left:${Math.random() * 100}vw;background:${colores[i % colores.length]};--x:${(Math.random() - 0.5) * 160}px;--r:${360 + Math.random() * 720}deg;--t:${1.8 + Math.random() * 1.6}s;--d:${Math.random() * 0.6}s`;
    document.body.append(c);
    setTimeout(() => c.remove(), 4200);
  }
  ponerEstilos();
}

/** Un número que cuenta desde 0 (o `desde`) hasta su valor. */
export function contar(el, hasta, { desde = 0, ms = 900, sufijo = "", prefijo = "" } = {}) {
  if (!el) return;
  if (QUIETO()) { el.textContent = `${prefijo}${hasta}${sufijo}`; return; }
  const t0 = performance.now();
  const paso = (t) => {
    const k = Math.min(1, (t - t0) / ms), e = 1 - (1 - k) ** 3;
    el.textContent = `${prefijo}${Math.round(desde + (hasta - desde) * e)}${sufijo}`;
    if (k < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

function sonido(nombre) { import("/js/sonidos.js").then((m) => m.sonar(nombre)).catch(() => {}); }
function vibrar(p) { try { navigator.vibrate?.(p); } catch { /* sin vibración */ } }

async function semanaActual() {
  try {
    const { api } = await import("/js/app.js");
    const hoy = new Date();
    const lunes = new Date(hoy); lunes.setDate(hoy.getDate() - ((hoy.getDay() + 6) % 7));
    const mes = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const meses = [...new Set([mes(lunes), mes(hoy)])];
    const datos = await Promise.all(meses.map((m) => api(`/api/racha/calendario/?mes=${m}`)));
    const dias = new Map(datos.flatMap((d) => d.dias).map((x) => [x.fecha, x]));
    const hoyIso = datos[datos.length - 1].hoy;
    return LETRAS.map((letra, i) => {
      const d = new Date(lunes); d.setDate(lunes.getDate() + i);
      const f = `${mes(d)}-${String(d.getDate()).padStart(2, "0")}`;
      const x = dias.get(f);
      return { letra, f, hoy: f === hoyIso, estado: x?.salvado ? "salvado" : x ? "hecho" : "" };
    });
  } catch { return null; }
}

const frasesMeta = (n) => {
  const hitos = [3, 7, 14, 30, 50, 100, 200, 365, 500, 1000];
  const sig = hitos.find((h) => h > n);
  if ([7, 14, 30, 50, 100, 200, 365, 500, 1000].includes(n)) return `🏆 ¡Llegaste a ${n} días! Muy pocas personas lo logran.`;
  return sig ? `Próxima meta: ${sig} días · te faltan ${sig - n}` : "¡Eres leyenda! 🔥";
};

function mostrar({ hielo = false, numero, antes, titulo, sub, meta, boton = "Continuar", codi = "fuego" }) {
  ponerEstilos();
  return new Promise((listo) => {
    const capa = document.createElement("div");
    capa.className = `cel-fondo${hielo ? " hielo" : ""}`;
    capa.setAttribute("role", "dialog");
    capa.setAttribute("aria-modal", "true");
    capa.innerHTML = `<div class="cel-caja"><div class="cel-rayos"></div>
      <div class="cel-llama">${llamaSVG(hielo)}</div>
      <div class="cel-num" aria-live="polite"><span>${antes ?? numero}</span><span>${numero}</span></div>
      <h2 class="cel-tit">${titulo}</h2><p class="cel-sub">${sub}</p>
      <div class="cel-semana" hidden></div>${meta ? `<p class="cel-meta">${meta}</p>` : ""}
      <div class="cel-codi" aria-hidden="true">${mascotaPrincipal(codi, { tam: 70 })}</div>
      <button type="button" class="cel-boton">${boton}</button></div>`;
    document.body.append(capa);
    const caja = capa.querySelector(".cel-caja");
    chispas(caja.querySelector(".cel-llama"), hielo);
    const num = capa.querySelector(".cel-num");
    if (antes != null && antes !== numero) {
      setTimeout(() => { num.classList.add("sube"); sonido(hielo ? "premio" : "racha"); vibrar([20, 40, 60]); }, 650);
      setTimeout(() => num.classList.add("late"), 1150);
    } else {
      num.querySelector("span").remove();
      setTimeout(() => { num.classList.add("late"); sonido(hielo ? "premio" : "racha"); vibrar([20, 40, 60]); }, 500);
    }
    semanaActual().then((sem) => {
      if (!sem || !capa.isConnected) return;
      const cont = capa.querySelector(".cel-semana");
      cont.innerHTML = sem.map((d) => {
        const enHoy = d.hoy && !hielo;
        const icono = d.estado === "salvado" ? "🧊" : d.estado === "hecho" ? "🔥" : "";
        return `<span class="cel-dia ${d.hoy ? "hoy" : ""} ${enHoy ? "" : d.estado}" data-f="${d.f}"><small>${d.letra}</small><i>${enHoy ? "" : icono}</i></span>`;
      }).join("");
      cont.hidden = false;
      const hoyEl = cont.querySelector(".cel-dia.hoy");
      if (hoyEl && !hielo) setTimeout(() => { hoyEl.classList.add("hecho", "enciende"); hoyEl.querySelector("i").textContent = "🔥"; sonido("correcto"); }, 1300);
    });
    if (!hielo && [7, 14, 30, 50, 100, 200, 365].includes(numero)) setTimeout(() => confeti(90), 900);
    const cerrar = () => { capa.classList.add("cel-sale"); setTimeout(() => { capa.remove(); listo(); }, 240); };
    capa.querySelector(".cel-boton").onclick = cerrar;
    capa.querySelector(".cel-boton").focus({ preventScroll: true });
  });
}

/** La pantalla grande de racha, una vez al día (cuando haces la primera lección o reto del día). */
export function celebrarRacha(perfil, { antes } = {}) {
  const n = Number(perfil?.racha_actual || 0);
  if (!n) return Promise.resolve(false);
  const clave = `cc_racha_cel_${hoyLocal()}`;
  try { if (localStorage.getItem(clave)) return Promise.resolve(false); localStorage.setItem(clave, "1"); } catch { /* sin almacenamiento */ }
  const previo = antes != null ? Math.min(antes, n) : Math.max(0, n - 1);
  const nueva = n === 1;
  return mostrar({
    numero: n, antes: nueva ? 0 : previo,
    titulo: nueva ? "¡Empezaste una racha!" : `¡${n} días de racha!`,
    sub: nueva ? "Practica mañana para que la llama siga creciendo." : n % 10 === 0 ? "¡Ganaste un salvarrachas por tu constancia! 🧊" : "Practica todos los días para que no se apague.",
    meta: frasesMeta(n), codi: nueva ? "celebra" : "fuego",
  }).then(() => true);
}

/** 🥚→🏆 Codi evolucionó: se ve el Codi de antes, un destello, y el nuevo Codi con su nombre de etapa. */
export function celebrarEvolucion(antes, ahora) {
  ponerEstilos();
  return Promise.all([import("/js/codi.js"), import("/js/mascotas.js")]).then(([{ ETAPAS_CODI }, M]) => new Promise((listo) => {
    const e = ETAPAS_CODI[ahora];
    const nom = M.nombreMascota();
    const capa = document.createElement("div");
    capa.className = "cel-fondo cel-evo";
    capa.setAttribute("role", "dialog");
    capa.setAttribute("aria-modal", "true");
    capa.innerHTML = `<div class="cel-caja"><div class="cel-rayos"></div>
      <p class="cel-sub" style="margin:0 0 4px">Algo le está pasando a ${nom}…</p>
      <div class="evo-escena"><div class="evo-antes">${M.mascotaEnEtapa(antes, { animo: "asombro", tam: 150 })}</div><div class="evo-flash"></div>
        <div class="evo-despues">${M.mascotaEnEtapa(ahora, { animo: "celebra", tam: 150 })}</div></div>
      <h2 class="cel-tit">${nom} evolucionó a ${e.nombre}</h2><p class="cel-sub">${e.desc}</p>
      <p class="cel-meta">Sigue subiendo de nivel para ver su siguiente forma.</p>
      <button type="button" class="cel-boton">¡Genial!</button></div>`;
    document.body.append(capa);
    setTimeout(() => { capa.classList.add("evo-cambia"); sonido("nivel"); vibrar([30, 50, 90]); }, 1500);
    setTimeout(() => confeti(110), 1900);
    const cerrar = () => { capa.classList.add("cel-sale"); setTimeout(() => { capa.remove(); listo(); }, 240); };
    capa.querySelector(".cel-boton").onclick = cerrar;
  }));
}

/** Pantalla azul: ayer no practicaste, pero un salvarrachas protegió tu racha. */
export function celebrarSalvado({ racha, dias = 1, quedan = 0 }) {
  return mostrar({
    hielo: true, numero: racha,
    titulo: dias > 1 ? `¡${dias} salvarrachas protegieron tu racha!` : "¡Tu salvarrachas protegió tu racha!",
    sub: `${dias > 1 ? `Faltaste ${dias} días` : "Ayer no practicaste"}, pero tu racha de ${racha} día${racha === 1 ? "" : "s"} sigue viva. ${quedan ? `Te ${quedan === 1 ? "queda" : "quedan"} ${quedan}.` : "Ya no te quedan: consigue más en la tienda."}`,
    meta: "Haz una lección hoy para que siga creciendo 🔥", boton: "¡Vamos!", codi: "feliz",
  });
}
