// 🎁 Regalos entre amigos: elegir a quién regalar un artículo de la tienda, y abrir los regalos que te llegan.
import { api, esc, aviso } from "/js/app.js";
import { sonar, vibrar } from "/js/sonidos.js";

const CSS = `
.rg-dlg{border:0;border-radius:24px;padding:20px;background:var(--panel);color:inherit;width:min(440px,94vw)}
.rg-dlg::backdrop{background:rgba(2,6,23,.7)}
.rg-amigos{display:grid;gap:6px;max-height:40vh;overflow:auto;margin:10px 0}
.rg-amigo{display:flex;align-items:center;gap:10px;padding:8px 12px;border-radius:14px;border:2px solid var(--borde);background:transparent;color:inherit;font:inherit;cursor:pointer;text-align:left}
.rg-amigo.on{border-color:var(--acc,#22d3ee);background:color-mix(in srgb,var(--acc,#22d3ee) 12%,transparent)}
.rg-abrir{position:fixed;inset:0;z-index:100000;display:grid;place-items:center;background:radial-gradient(circle,#4c1d95,#020617 70%);color:#fff;text-align:center}
.rg-caja{font-size:110px;cursor:pointer;animation:rgTiembla .3s ease-in-out infinite;filter:drop-shadow(0 0 30px #f0abfc)}
.rg-abrir.abierto .rg-caja{animation:rgSale .5s forwards}
.rg-premio{opacity:0;transform:scale(.5);transition:.5s cubic-bezier(.3,1.6,.5,1) .2s}
.rg-abrir.abierto .rg-premio{opacity:1;transform:none}
.rg-premio .rg-emoji{font-size:80px}
@keyframes rgTiembla{25%{transform:rotate(-6deg)}75%{transform:rotate(6deg)}}
@keyframes rgSale{to{transform:scale(1.8);opacity:0}}`;
function estilos() { if (document.getElementById("css-rg")) return; const s = document.createElement("style"); s.id = "css-rg"; s.textContent = CSS; document.head.append(s); }

/** Elegir amigo + mensaje y regalar un artículo de la tienda. */
export async function regalarArticulo(item) {
  estilos();
  const { amigos } = await api("/api/amigos/lista-simple");
  const dlg = document.createElement("dialog");
  dlg.className = "rg-dlg";
  let elegido = null;
  dlg.innerHTML = `<form method="dialog"><h2 style="margin:0">🎁 Regalar «${esc(item.nombre)}»</h2>
    <p style="color:var(--sub);margin:6px 0">Lo pagas tú: 💎 ${item.precio}. Tu amigo lo recibe con tu mensaje.</p>
    ${amigos.length ? `<div class="rg-amigos">${amigos.map((a) => `<button type="button" class="rg-amigo" data-id="${a.id}"><b>${esc(a.nombre)}</b><small>@${esc(a.alias || "")}</small></button>`).join("")}</div>
      <label class="campo">Mensaje <small>(opcional)</small><input name="msg" maxlength="140" placeholder="¡Para que Codi se vea genial!"></label>
      <div class="fila-btn"><button class="bj" type="button" data-enviar disabled>Enviar regalo</button><button class="btn ghost" value="x">Cancelar</button></div>`
      : '<p>Aún no tienes amigos. Agrégalos desde Chats para poder regalarles.</p><button class="btn" value="x">Cerrar</button>'}</form>`;
  document.body.append(dlg);
  dlg.showModal();
  dlg.addEventListener("close", () => dlg.remove());
  dlg.addEventListener("click", async (e) => {
    const a = e.target.closest("[data-id]");
    if (a) { elegido = Number(a.dataset.id); dlg.querySelectorAll("[data-id]").forEach((x) => x.classList.toggle("on", x === a)); dlg.querySelector("[data-enviar]").disabled = false; }
    if (e.target.closest("[data-enviar]") && elegido) {
      try {
        const r = await api("/api/regalos/", { amigo_id: elegido, tipo: "cosmetico", clave: item.clave, mensaje: dlg.querySelector("[name=msg]").value });
        sonar("premio"); aviso("🎁 ¡Regalo enviado!"); dlg.close();
        if (r.logro) import("/js/cofres.js").then((m) => m.abrirPremiosNuevos([r.logro])).catch(() => {});
        document.dispatchEvent(new CustomEvent("cc-regalo-enviado", { detail: r }));
      } catch (x) { aviso(x.message, true); }
    }
  });
}

/** Abre, uno por uno, los regalos que te llegaron (con una caja que se sacude). */
export async function abrirRegalosPendientes() {
  estilos();
  const { pendientes } = await api("/api/regalos/");
  for (const g of pendientes) {
    await new Promise((listo) => {
      const capa = document.createElement("div");
      capa.className = "rg-abrir";
      capa.innerHTML = `<div><p style="font-weight:800;font-size:18px;margin:0 0 10px">🎁 ${esc(g.de)} te envió un regalo</p><div class="rg-caja">🎁</div>
        <div class="rg-premio"><div class="rg-emoji">${esc(g.emoji)}</div><h2 style="margin:4px 0">${esc(g.nombre)}</h2>${g.mensaje ? `<p>“${esc(g.mensaje)}”</p>` : ""}
          <p style="opacity:.8">${g.tipo === "carta" ? "Ya está en tu álbum 🃏" : "Ya está en tu colección: póntelo en la tienda"}</p><button class="bj" type="button">¡Gracias!</button></div>
        <p style="opacity:.75" data-ayuda>Toca la caja para abrirla</p></div>`;
      document.body.append(capa);
      const abrir = async () => {
        if (capa.classList.contains("abierto")) return;
        try { await api(`/api/regalos/${g.id}/abrir`, {}); } catch (x) { aviso(x.message, true); capa.remove(); listo(); return; }
        capa.classList.add("abierto"); capa.querySelector("[data-ayuda]").remove(); sonar("cofre"); vibrar([30, 50, 80]);
        import("/js/celebracion.js").then((m) => m.confeti(80)).catch(() => {});
      };
      capa.querySelector(".rg-caja").onclick = abrir;
      capa.querySelector(".bj").onclick = () => { capa.remove(); listo(); };
    });
  }
}
