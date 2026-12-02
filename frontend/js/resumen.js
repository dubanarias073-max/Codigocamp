// Tu año en CódigoCamp (como Spotify Wrapped): pantallas tipo historia que se pasan tocando.
import { mascotaPrincipal } from "/js/mascotas.js";
import { iniciar, api, esc } from "/js/app.js";
import { codiSVG } from "/js/codi.js";
import { sonar } from "/js/sonidos.js";

await iniciar("resumen");
const $ = (id) => document.getElementById(id);
const anio = Number(new URLSearchParams(location.search).get("anio")) || undefined;
const num = (n) => Number(n || 0).toLocaleString("es");

function pantallas(d) {
  const lista = [
    { c: ["#7c3aed", "#22d3ee"], codi: "saludo", t: `¡Hola, ${esc(d.nombre || "programador")}!`, s: `Este fue tu ${d.anio} en CódigoCamp. Toca para avanzar →` },
  ];
  if (!d.xp) {
    lista.push({ c: ["#0f172a", "#334155"], codi: "pensando", t: "Este año casi no practicaste", s: "¡Pero nunca es tarde! Una lección hoy y el próximo resumen será épico." });
    return lista;
  }
  lista.push({ c: ["#f59e0b", "#ef4444"], codi: "celebra", big: num(d.xp), u: "XP", t: "ganaste este año", s: d.top ? `Eso te pone en el <b>top ${d.top}%</b> de CódigoCamp.` : "" });
  lista.push({ c: ["#16a34a", "#0ea5e9"], codi: "fuego", big: num(d.dias_activos), u: "días", t: "practicaste", s: `Tu racha más larga del año: <b>${d.racha_mas_larga} días</b> 🔥${d.dia_favorito ? `<br>Tu día favorito: el <b>${esc(d.dia_favorito)}</b>.` : ""}` });
  if (d.lenguaje_top) lista.push({ c: [d.lenguajes[0]?.color || "#a855f7", "#1e1b4b"], codi: "ama", big: esc(d.lenguaje_top), t: "fue tu lenguaje del año",
    s: `<div class="rs-barras">${d.lenguajes.map((l) => `<span><i style="--w:${Math.round(l.niveles / d.lenguajes[0].niveles * 100)}%;--c:${esc(l.color || "#22d3ee")}"></i><b>${esc(l.nombre)}</b><small>${l.niveles} nivel${l.niveles === 1 ? "" : "es"}</small></span>`).join("")}</div>` });
  if (d.mes_top) {
    const max = Math.max(...d.xp_por_mes, 1);
    lista.push({ c: ["#db2777", "#7c3aed"], codi: "asombro", big: esc(d.mes_top), t: "fue tu mes más fuerte",
      s: `<div class="rs-meses">${d.xp_por_mes.map((x, i) => `<i style="--h:${Math.max(4, Math.round(x / max * 100))}%" title="${x} XP"><small>${"EFMAMJJASOND"[i]}</small></i>`).join("")}</div>` });
  }
  lista.push({ c: ["#0f766e", "#14b8a6"], codi: "feliz", t: "Más números de tu año",
    s: `<div class="rs-datos"><span><b>${num(d.niveles)}</b>niveles</span><span><b>${num(d.perfectas)}</b>lecciones perfectas</span><span><b>${num(d.ejecuciones)}</b>veces ejecutaste código</span>
      <span><b>${num(d.preguntas_ia)}</b>preguntas a Codi</span><span><b>${num(d.mensajes)}</b>mensajes</span><span><b>${num(d.logros)}</b>logros</span></div>` });
  lista.push({ c: ["#4f46e5", "#ec4899"], codi: "celebra", t: `¡Gracias por programar en ${d.anio}!`, s: "El próximo año, a romperla todavía más. 🚀", fin: true });
  return lista;
}

let k = 0, lista = [];
function mostrar() {
  const p = lista[k];
  $("resumen").innerHTML = `<div class="rs-hist" style="--c1:${p.c[0]};--c2:${p.c[1]}">
    <div class="rs-pasos">${lista.map((_x, i) => `<i class="${i < k ? "ok" : i === k ? "ya" : ""}"></i>`).join("")}</div>
    <div class="rs-codi">${mascotaPrincipal(p.codi || "feliz", { tam: 110 })}</div>
    ${p.big ? `<div class="rs-big">${p.big}${p.u ? `<small>${p.u}</small>` : ""}</div>` : ""}
    <h2>${p.t}</h2><div class="rs-sub">${p.s || ""}</div>
    ${p.fin ? `<div class="rs-botones"><button class="bj" type="button" data-compartir>Compartir</button><a class="bj sec" href="/pages/inicio.html">Volver</a></div>` : '<p class="rs-toca">Toca para seguir</p>'}</div>`;
  sonar("toque");
}

try {
  const d = await api(`/api/resumen-anual/${anio ? `?anio=${anio}` : ""}`);
  lista = pantallas(d);
  mostrar();
  $("resumen").addEventListener("click", async (e) => {
    if (e.target.closest("[data-compartir]")) {
      const texto = `Mi ${d.anio} en CódigoCamp: ${num(d.xp)} XP, ${d.dias_activos} días programando${d.lenguaje_top ? ` y mi lenguaje del año fue ${d.lenguaje_top}` : ""}. 🚀`;
      try { if (navigator.share) await navigator.share({ text: texto, url: location.origin }); else { await navigator.clipboard.writeText(texto); e.target.textContent = "¡Copiado!"; } } catch { /* cancelado */ }
      return;
    }
    if (e.target.closest("a,button")) return;
    const r = $("resumen").getBoundingClientRect();
    k = e.clientX < r.left + r.width * 0.3 ? Math.max(0, k - 1) : Math.min(lista.length - 1, k + 1);
    mostrar();
  });
} catch (e) { $("resumen").innerHTML = `<p class="rs-carga">${esc(e.message)}</p>`; }
