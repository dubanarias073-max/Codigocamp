// Liga semanal (como Duolingo): compites por XP con hasta 30 personas; los primeros suben de división y los últimos bajan.
// Abajo, tus logros (los secretos se ven como «???» hasta que los consigues).
import { corredorSVG } from "/js/corredores.js";
import { iniciar, api, esc, fotoDe } from "/js/app.js";
import { sonar, vibrar } from "/js/sonidos.js";
import { CSS_EMBLEMAS, emblemaLiga } from "/js/emblemas-liga.js";

await iniciar("liga");
document.head.insertAdjacentHTML("beforeend", `<style>${CSS_EMBLEMAS}</style>`);
import("/js/pestanas-ligas.js").then((m) => m.pestanasLigas("liga"));
const $ = (id) => document.getElementById(id);

function reloj(seg) {
  const d = Math.floor(seg / 86400), h = Math.floor(seg % 86400 / 3600), m = Math.floor(seg % 3600 / 60);
  return d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : `${m} min`;
}

function escudo(div, tam = 64, bloqueada = false) {
  // Emblema propio de cada liga (no medallas): forma, objeto y adornos distintos según la liga
  return `<span class="lg-escudo lg-emb" style="width:${tam}px;height:${tam}px" title="Liga ${esc(div.nombre)}">${emblemaLiga(div.indice ?? 0, tam, { bloqueada, titulo: `Liga ${div.nombre}` })}</span>`;
}

function resultadoModal(r) {
  const capa = document.createElement("div");
  capa.className = "lg-modal";
  const txt = r.resultado === "subio" ? `¡Subiste a la liga ${esc(r.ahora.nombre)}!` : r.resultado === "bajo" ? `Bajaste a la liga ${esc(r.ahora.nombre)}` : `Te quedas en la liga ${esc(r.ahora.nombre)}`;
  const sub = r.resultado === "subio" ? "Terminaste en la zona de ascenso. ¡A por la siguiente!" : r.resultado === "bajo" ? "Esta semana puedes recuperarla: cada lección suma." : "Sigue sumando XP para subir la próxima semana.";
  capa.innerHTML = `<div class="lg-modal-caja ${r.resultado}">${escudo(r.ahora, 110)}<h2>${txt}</h2><p>Terminaste <b>#${r.puesto}</b> con <b>${r.xp} XP</b>.</p><p class="lg-sub">${sub}</p>
    ${r.premio ? `<p class="lg-premio">💎 +${r.premio} diamantes por el podio</p>` : ""}<button class="bj" type="button">Continuar</button></div>`;
  document.body.appendChild(capa);
  if (r.resultado === "subio") { sonar("leccion"); vibrar([30, 60, 30]); }
  capa.querySelector("button").onclick = () => { capa.remove(); api("/api/liga/visto", {}).catch(() => {}); };
}

let puestosAntes = null;   // para marcar quién subió o bajó desde la última vez (tablero en vivo)
let primeraVez = true;
async function pintar() {
  const d = await api("/api/liga/");
  const div = d.division;
  document.documentElement.style.setProperty("--liga", div.color);
  $("ligaCab").innerHTML = `${escudo(div, 84)}<div><h1 class="titulo-pag">Liga ${esc(div.nombre)}</h1>
    <p class="sub">${d.unido ? `Los ${d.suben || 0} primeros suben de división${d.bajan ? ` y los ${d.bajan} últimos bajan` : ""}. Termina en <b data-fin>${reloj(d.termina_en)}</b>.` : "Gana XP en cualquier lección o repaso para entrar a la liga de esta semana."}</p></div>`;
  $("ligaDivs").innerHTML = d.divisiones.map((x) => `<span class="${x.indice === div.indice ? "on" : ""}">${escudo(x, 40, x.indice > div.indice)}<small>${esc(x.nombre)}</small></span>`).join("");
  $("ligaDivs").querySelector(".on")?.scrollIntoView({ inline: "center", block: "nearest" });
  if (!d.unido) {
    $("ligaTabla").innerHTML = `<div class="lg-vacio"><p style="font-size:52px;margin:0">🏁</p><b>Aún no estás en la liga de esta semana</b><p>Completa una lección para entrar y competir con hasta 30 personas.</p><a class="bj" href="/pages/inicio.html">Hacer una lección</a></div>`;
  } else {
    const n = d.miembros.length;
    $("ligaTabla").innerHTML = d.miembros.map((m) => {
      const zona = m.puesto <= d.suben ? "sube" : d.bajan && m.puesto > n - d.bajan ? "baja" : "";
      const separador = d.suben && m.puesto === d.suben && n > d.suben ? '<div class="lg-linea sube">⬆️ Zona de ascenso</div>' : d.bajan && m.puesto === n - d.bajan ? '<div class="lg-linea baja">⬇️ Zona de descenso</div>' : "";
      const medalla = { 1: "🥇", 2: "🥈", 3: "🥉" }[m.puesto] || m.puesto;
      const antes = puestosAntes?.get(m.nombre + "|" + (m.foto || ""));
      const mov = antes && antes !== m.puesto ? (antes > m.puesto ? '<i class="lg-mov sube" title="Subió">▲</i>' : '<i class="lg-mov baja" title="Bajó">▼</i>') : "";
      return `<div class="lg-fila ${zona}${m.yo ? " yo" : ""}${mov ? " movio" : ""}"><span class="lg-puesto">${medalla}${mov}</span>${fotoDe({ nombre: m.nombre, foto: m.foto }, { tam: 38, marco: null })}
        <span class="lg-nombre"><b>${esc(m.nombre)}${m.yo ? " (tú)" : ""}</b>${m.racha ? `<small>🔥 ${m.racha}</small>` : ""}</span>${m.companero && m.companero !== "codi" && corredorSVG ? `<span class="lg-compa" title="Su compañero de estudio">${corredorSVG(m.companero, 30)}</span>` : ""}<span class="lg-xp">${m.xp} XP</span></div>${separador}`;
    }).join("") + (n >= d.minimo_premio ? `<p class="lg-nota">🏆 Podio: 💎 ${d.premios_podio[1]} · ${d.premios_podio[2]} · ${d.premios_podio[3]} diamantes al terminar la semana.</p>` : `<p class="lg-nota">Con ${d.minimo_premio} o más personas en tu grupo, el podio gana diamantes.</p>`);
    if (primeraVez) $("ligaTabla").querySelector(".yo")?.scrollIntoView({ block: "center" });
    puestosAntes = new Map(d.miembros.map((m) => [m.nombre + "|" + (m.foto || ""), m.puesto]));
  }
  if (!primeraVez) return;
  primeraVez = false;
  if (d.unido) $("ligaCab").insertAdjacentHTML("beforeend", '<span class="lg-vivo" title="Se actualiza solo">● En vivo</span>');
  // Tablero en vivo: se actualiza cada 45 s mientras la página está a la vista
  setInterval(() => { if (!document.hidden) pintar().catch(() => {}); }, 45000);
  if (d.resultado) resultadoModal(d.resultado);
  if (d.premios?.length) import("/js/cofres.js").then((m) => m.abrirPremiosNuevos(d.premios)).catch(() => {});
  let fin = Date.now() + d.termina_en * 1000;
  setInterval(() => { const el = document.querySelector("[data-fin]"); if (el) el.textContent = reloj(Math.max(0, Math.round((fin - Date.now()) / 1000))); }, 30000);
}

async function logros() {
  const d = await api("/api/logros/");
  $("logros").innerHTML = `<h2>🏅 Logros <small>${d.tienes}/${d.total}</small></h2><div class="lg-logros-grid">${d.logros.map((l) => `<div class="lg-logro${l.tiene ? " si" : ""}${l.secreto ? " secreto" : ""}" title="${esc(l.como)}">
    <span class="lg-logro-ic">${l.emoji}</span><b>${esc(l.nombre)}</b><small>${esc(l.como)}</small><i>💎 ${l.diamantes}</i></div>`).join("")}</div>`;
}

await Promise.all([pintar().catch((e) => { $("ligaTabla").innerHTML = `<p class="lg-vacio">${esc(e.message)}</p>`; }), logros().catch(() => {})]);
if (location.hash === "#logros") $("logros").scrollIntoView({ behavior: "smooth" });
