// Proyecto guiado dentro de Trabajo: una tarjeta flotante con el paso actual, la explicación, una pista y el botón
// «Comprobar». Los archivos viven en proyectos/<id>/ y el servidor revisa cada paso (no se puede saltar desde aquí).
const CSS = `
.pg-guia{position:fixed;right:18px;bottom:64px;z-index:60;width:min(380px,calc(100vw - 24px));max-height:min(70vh,560px);display:flex;flex-direction:column;
  border-radius:20px;border:2px solid var(--borde);background:var(--panel,#fff);color:var(--texto);box-shadow:0 18px 50px rgba(0,0,0,.28);overflow:hidden}
.pg-guia.min .pg-g-cuerpo{display:none}
.pg-g-cab{display:flex;align-items:center;gap:10px;padding:12px 14px;background:linear-gradient(135deg,color-mix(in srgb,var(--acc,#22d3ee) 22%,transparent),transparent);cursor:pointer}
.pg-g-cab b{flex:1;min-width:0;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pg-g-cab small{display:block;font-weight:600;color:var(--sub);font-size:12px}
.pg-g-cab button{border:0;background:transparent;color:var(--sub);font-size:16px;cursor:pointer;padding:4px}
.pg-g-barra{height:6px;background:color-mix(in srgb,var(--sub) 18%,transparent)}
.pg-g-barra i{display:block;height:100%;background:linear-gradient(90deg,#22c55e,#86efac);transition:width .5s cubic-bezier(.3,1.4,.5,1)}
.pg-g-cuerpo{padding:12px 14px 14px;overflow:auto;display:grid;gap:10px}
.pg-g-cuerpo h3{margin:0;font-size:16px}
.pg-g-cuerpo p{margin:0;font-size:14px;line-height:1.5}
.pg-g-pista{margin:0;padding:10px;border-radius:12px;background:#0b1020;color:#e2e8f0;font:12.5px/1.5 ui-monospace,Consolas,monospace;white-space:pre-wrap;overflow:auto;max-height:180px}
.pg-g-faltan{margin:0;padding:10px 12px 10px 28px;border-radius:12px;background:color-mix(in srgb,#ef4444 10%,transparent);color:#b91c1c;font-size:13.5px}
.pg-g-faltan li+li{margin-top:4px}
.pg-g-ok{padding:10px 12px;border-radius:12px;background:color-mix(in srgb,#22c55e 14%,transparent);color:#15803d;font-weight:700;font-size:14px;animation:pgOk .5s cubic-bezier(.3,1.6,.5,1)}
.pg-g-acc{display:flex;gap:8px;flex-wrap:wrap}
.pg-g-acc .bj{flex:1}
.pg-g-pasos{display:flex;gap:4px;flex-wrap:wrap}
.pg-g-pasos span{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:11px;font-weight:800;background:color-mix(in srgb,var(--sub) 16%,transparent);color:var(--sub)}
.pg-g-pasos span.ya{background:#22c55e;color:#fff}
.pg-g-pasos span.aqui{outline:2px solid var(--acc,#22d3ee);color:var(--texto)}
@keyframes pgOk{from{transform:scale(.9);opacity:0}}
@media (max-width:700px){.pg-guia{right:12px;left:12px;width:auto;bottom:74px}}`;

export async function iniciarGuiado(id, T, cuenta) {
  const clave = `cc-guiado:${cuenta}`;
  let d;
  try { d = (await T.api(`/api/proyectos-guiados/${encodeURIComponent(id)}/empezar`, {})).proyecto; }
  catch (e) { try { localStorage.removeItem(clave); } catch { /* nada */ } T.aviso(e.message, { tipo: "error" }); return; }
  try { localStorage.setItem(clave, id); } catch { /* nada */ }
  // Archivos iniciales (solo los que falten: nunca se pisa lo que ya escribiste)
  let creados = 0;
  for (const [ruta, texto] of Object.entries(d.archivos)) {
    const r = d.carpeta + ruta;
    if (!(r in T.archivos())) { T.poner(r, texto); creados++; }
  }
  if (creados) T.refrescar();
  const nombres = Object.keys(d.archivos);
  T.abrir(d.carpeta + (nombres.find((n) => /^(index\.html|app\.(py|js)|juego\.py|.*\.sql)$/.test(n)) || nombres[0]));
  if (!document.getElementById("css-pg-guia")) { const st = document.createElement("style"); st.id = "css-pg-guia"; st.textContent = CSS; document.head.append(st); }
  const caja = document.createElement("section");
  caja.className = "pg-guia";
  caja.setAttribute("aria-label", "Proyecto guiado");
  document.body.append(caja);
  let faltan = [], ok = "", verPista = false;

  const pintar = () => {
    const n = d.pasos.length, paso = d.pasos[Math.min(d.paso, n - 1)];
    caja.innerHTML = `<div class="pg-g-cab" data-g="min"><span style="font-size:22px">${d.icono}</span><b>${T.escH(d.titulo)}<small>${d.terminado ? "✅ Proyecto terminado" : `Paso ${d.paso + 1} de ${n}`}</small></b>
        <button type="button" data-g="min" title="Minimizar" aria-label="Minimizar">▁</button><button type="button" data-g="cerrar" title="Cerrar la guía" aria-label="Cerrar la guía">✕</button></div>
      <div class="pg-g-barra"><i style="width:${Math.round((d.paso / n) * 100)}%"></i></div>
      <div class="pg-g-cuerpo">
        <div class="pg-g-pasos">${d.pasos.map((_, i) => `<span class="${i < d.paso ? "ya" : i === d.paso ? "aqui" : ""}">${i < d.paso ? "✓" : i + 1}</span>`).join("")}</div>
        ${d.terminado ? `<div class="pg-g-ok">🎉 ¡Terminaste «${T.escH(d.titulo)}»! Tu proyecto está en ${T.escH(d.carpeta)}</div>
          <p>Puedes seguir mejorándolo, publicarlo en la Comunidad o empezar otro proyecto en Práctica.</p>
          <div class="pg-g-acc"><a class="bj" href="/pages/practica.html#proyectos">Ver más proyectos</a></div>`
        : `<h3>${T.escH(paso.titulo)}</h3><p>${T.escH(paso.explicacion)}</p>
          ${ok ? `<div class="pg-g-ok">${T.escH(ok)}</div>` : ""}
          ${faltan.length ? `<ul class="pg-g-faltan">${faltan.map((f) => `<li>${T.escH(f)}</li>`).join("")}</ul>` : ""}
          ${verPista ? `<pre class="pg-g-pista">${T.escH(paso.pista)}</pre>` : ""}
          <div class="pg-g-acc"><button class="bj" type="button" data-g="comprobar">✔ Comprobar</button><button class="btn ghost" type="button" data-g="pista">${verPista ? "Ocultar pista" : "💡 Pista"}</button></div>
          <small style="color:var(--sub)">Escribe en los archivos de <b>${T.escH(d.carpeta)}</b> y pulsa Comprobar.</small>`}
      </div>`;
  };
  caja.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-g]");
    if (!b) return;
    const g = b.dataset.g;
    if (g === "min") { if (e.target.closest("button[data-g=cerrar]")) return; caja.classList.toggle("min"); return; }
    if (g === "cerrar") { try { localStorage.removeItem(clave); } catch { /* nada */ } caja.remove(); history.replaceState(null, "", location.pathname); return; }
    if (g === "pista") { verPista = !verPista; pintar(); return; }
    if (g === "comprobar") {
      b.disabled = true; b.textContent = "Revisando…";
      const archivos = {};
      for (const [r, t] of Object.entries(T.archivos())) if (r.startsWith(d.carpeta) && typeof t === "string" && !T.esMarcador(t)) archivos[r.slice(d.carpeta.length)] = t;
      try {
        const r = await T.api(`/api/proyectos-guiados/${encodeURIComponent(d.id)}/comprobar`, { archivos });
        const antes = d.paso;
        d = r.proyecto;
        faltan = r.faltan || [];
        ok = r.ok && !r.terminado ? `✅ ¡Bien! Paso ${antes + 1} listo.` : "";
        verPista = false;
        if (r.ok) {
          import("/js/sonidos.js").then((m) => m.sonar(r.terminado ? "nivel" : "correcto")).catch(() => {});
          if (r.terminado) import("/js/celebracion.js").then((m) => m.confeti(90)).catch(() => {});
          if (r.premio) T.aviso(`🎉 ¡Proyecto terminado! Ganaste 💎 ${r.premio}`, { tipo: "ok" });
        } else import("/js/sonidos.js").then((m) => m.sonar("incorrecto")).catch(() => {});
      } catch (x) { faltan = [x.message]; }
      pintar();
    }
  });
  pintar();
}
