// Pestañas de la sección «Ligas»: la liga semanal y los chats de amigos viven juntos.
import { api } from "/js/app.js";

export function pestanasLigas(activa) {
  const nav = document.createElement("nav");
  nav.className = "lg-pestanas";
  nav.setAttribute("aria-label", "Ligas");
  const tab = (k, url, ic, txt, extra = "") => `<a href="${url}" class="${activa === k ? "on" : ""}"${activa === k ? ' aria-current="page"' : ""}><span aria-hidden="true">${ic}</span><span class="lg-t">${txt}</span>${extra}</a>`;
  nav.innerHTML = tab("liga", "/pages/liga.html", "🏆", "Liga") + tab("ciudad", "/pages/ciudad.html", "🏙️", "Ciudad") + tab("duelos", "/pages/duelos.html", "⚔️", "Duelos")
    + tab("comunidad", "/pages/comunidad.html", "🌎", "Comunidad") + tab("chats", "/pages/chats.html", "💬", "Chats", ' <em class="lg-badge" hidden></em>');
  const cont = document.getElementById("contenido"), tope = cont.querySelector(":scope > .tope");
  if (tope) tope.after(nav); else cont.prepend(nav);
  // Mensajes sin leer en la pestaña de chats
  if (activa !== "chats") api("/api/amigos/").then((d) => {
    const lista = Array.isArray(d) ? d : d.amigos || [];
    const n = lista.reduce((s, a) => s + (a.no_leidos || 0), 0);
    const b = nav.querySelector(".lg-badge");
    if (n) { b.textContent = n > 99 ? "99+" : n; b.hidden = false; }
  }).catch(() => {});
}
