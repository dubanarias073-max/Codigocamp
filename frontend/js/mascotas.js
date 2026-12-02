// 🤖 Tu compañero de estudio: Codi o cualquiera de los personajes (Bit, Byte, Chip…). Sale en el camino de Inicio,
// dentro de las lecciones (reacciona cuando aciertas o fallas), en la liga y en Recompensas. Se elige en tu perfil.
import { codiSVG } from "/js/codi.js";
import { CORREDORES, POR_ID, corredorSVG } from "/js/corredores.js";

export { CORREDORES as MASCOTAS, POR_ID };

// Lo que dice cada uno, según su forma de ser
const FRASES = {
  codi: { hola: ["¡Vamos, tú puedes!", "¿Le damos al código?"], bien: ["¡Eso es!", "¡Perfecto!", "¡Así se hace!"], mal: ["Casi, ¡otra vez!", "Tranqui, se aprende fallando."] },
  bit: { hola: ["Un bit a la vez, sin parar.", "0 o 1: hoy toca 1 (practicar)."], bien: ["¡1! ✅", "Constancia = victoria."], mal: ["Ese fue un 0… el próximo es 1.", "Despacio, pero sin rendirse."] },
  byte: { hola: ["Ocho bits listos para aprender 💪", "¡A darle con fuerza!"], bien: ["¡Bloque completo! 💪", "¡Fuerte como un byte!"], mal: ["Uy, se me cayó un bit. ¡Otra!", "Los fuertes también fallan."] },
  pixel: { hola: ["¡Rápido, rápido, a la lección!", "¡Zas! ¿Empezamos?"], bien: ["¡ZAS! ¡Qué velocidad!", "¡Píxel perfecto!"], mal: ["¡Ups! Fui muy rápido.", "Me salté un píxel, ¡otra vez!"] },
  chip: { hola: ["Probabilidad de éxito hoy: 100 %.", "Procesando… ¡listo para estudiar!"], bien: ["Resultado: correcto.", "Cálculo perfecto."], mal: ["Error detectado. Recalculando…", "Ajustando el algoritmo."] },
  debug: { hola: ["Busquemos bugs juntos 🔎", "Aquí huele a lección nueva…"], bien: ["¡Caso resuelto! 🔎", "Ni un bug a la vista."], mal: ["¡Encontré el bug! Míralo bien.", "Pista: revisa con lupa."] },
  nube: { hola: ["Tranqui, a tu ritmo ☁️", "Todo fluye, sin estrés."], bien: ["Suave como una nube ☁️", "Bien, sin prisa y sin pausa."], mal: ["No pasa nada, respira.", "Llueve un poquito… luego sale el sol."] },
  compi: { hola: ["Listo para traducir ideas en código.", "¡A trabajar!"], bien: ["Compilado sin errores ✅", "¡Traducción perfecta!"], mal: ["Error de compilación: ¡corrígelo!", "Casi compila. Otra vez."] },
  ram: { hola: ["¿Qué íbamos a hacer? ¡Ah, sí: aprender!", "Guardaré esto en memoria."], bien: ["¡Lo recordaré! (creo)", "¡Memorizado!"], mal: ["¿Cuál era la respuesta? Ah, otra.", "Se me borró… repasemos."] },
  cache: { hola: ["Esto ya lo había visto, ¡fácil!", "Me lo sé todo. ¿Probamos?"], bien: ["Te lo dije: ¡me lo sabía!", "Guardado en caché ⚡"], mal: ["Hmm, eso no estaba en mi caché.", "Bueno, aprendamos algo nuevo."] },
  llaves: { hola: ["{ Un abrazo antes de empezar }", "Aquí estoy contigo."], bien: ["{ ¡Bravo! }", "Te abrazo de la emoción {♥}"], mal: ["{ Tranqui, aquí estoy }", "Te cubro: inténtalo otra vez."] },
  monitor: { hola: ["¡Mírame brillar mientras aprendes! ✨", "Pantalla encendida."], bien: ["¡Brillante! ✨", "Eso se ve en 4K."], mal: ["Uy, pantalla azul… ¡reinicia!", "Parpadeo, pero sigo."] },
  terminal: { hola: ["> estudiar --ahora", "$ listo"], bien: ["exit 0 ✅", "> correcto"], mal: ["error: inténtalo de nuevo", "> reintentar"] },
  mouse: { hola: ["¡Clic, clic, a la lección!", "No me puedo quedar quieto."], bien: ["¡Doble clic de alegría!", "¡Clic perfecto!"], mal: ["Clic en el lugar equivocado…", "¡Ups! Otro clic."] },
  glitch: { hola: ["¿Me v-v-ves? ¡A estudiar!", "Aparezco… y desaparezco."], bien: ["¡C-c-correcto!", "¡Sin fallas!"], mal: ["Algo f-f-falló…", "Error de pantalla. Otra vez."] },
  dorado: { hola: ["Las leyendas también estudian.", "Brilla hoy."], bien: ["Digno de una leyenda 🏆", "¡Oro puro!"], mal: ["Hasta las leyendas fallan.", "Levántate, campeón."] },
};
const azar = (l) => l[Math.floor(Math.random() * l.length)];
export const frase = (id, tipo = "hola") => azar((FRASES[id] || FRASES.codi)[tipo] || FRASES.codi.hola);

export function companero() {
  try { const c = localStorage.getItem("cc_companero"); return POR_ID[c] ? c : "codi"; } catch { return "codi"; }
}
export function guardarCompanero(id) {
  try { localStorage.setItem("cc_companero", POR_ID[id] ? id : "codi"); } catch { /* nada */ }
}

/** Dibujo del compañero. Codi usa su ánimo (feliz, celebra, triste…); los demás, su propia animación. */
export function mascotaSVG(id = companero(), tam = 60, animo = "feliz") {
  return id === "codi" ? codiSVG(animo, { tam }) : corredorSVG(id, tam);
}

/** 🤖 Donde antes salía Codi: sale tu mascota elegida (Codi conserva sus ánimos; las demás, alegre/triste/dormida/alarma). */
export function mascotaPrincipal(animo = "feliz", { tam = 72 } = {}) {
  estilosMascota();
  const id = companero();
  if (id === "codi") return codiSVG(animo, { tam });
  const v = ["triste", "preocupado"].includes(animo) ? "triste" : animo === "dormido" ? "dormido" : animo === "alarma" ? "alarma" : "feliz";
  const marca = { triste: '<i class="pet-x">💧</i>', dormido: '<i class="pet-x">Zz</i>', alarma: '<i class="pet-x pet-alerta">!</i>' }[v] || "";
  return `<span class="pet pet-${v} pet-${animo}">${mascotaSVG(id, tam)}${marca}</span>`;
}

const CSS = `
.pet{display:inline-grid;place-items:center;position:relative}
.pet.salta{animation:petSalta .6s cubic-bezier(.3,1.6,.5,1)}
.pet.tiembla{animation:petTiembla .45s ease-in-out}
@keyframes petSalta{40%{transform:translateY(-14px) scale(1.08)}}
@keyframes petTiembla{20%,60%{transform:translateX(-5px) rotate(-4deg)}40%,80%{transform:translateX(5px) rotate(4deg)}}
.pet-globo{position:absolute;bottom:100%;left:50%;transform:translateX(-50%);margin-bottom:6px;white-space:normal;width:max-content;max-width:200px;text-align:center;font-family:system-ui,sans-serif;
  padding:6px 10px;border-radius:12px;background:var(--panel,#fff);border:2px solid var(--borde,#cbd5e1);font-size:12.5px;font-weight:800;color:inherit;
  box-shadow:0 4px 12px rgba(0,0,0,.12);opacity:0;transition:opacity .2s;pointer-events:none;z-index:3}
.pet-globo.ve{opacity:1}
.pet-triste>svg{transform:rotate(-8deg);filter:saturate(.6)}.pet-dormido>svg{filter:saturate(.45) brightness(.8)}
.pet-alarma>svg{animation:petAl .35s ease-in-out infinite}.pet-celebra>svg,.pet-fuego>svg{animation:petSal .55s ease-in-out infinite}
.pet-x{position:absolute;top:-2px;right:-4px;font-style:normal;font-weight:900;font-size:18px;color:#93c5fd}
.pet-alerta{background:#ef4444;color:#fff;border-radius:50%;width:22px;height:22px;display:grid;place-items:center;font-size:14px}
@keyframes petAl{25%{transform:translateX(-2px)}75%{transform:translateX(2px)}}@keyframes petSal{50%{transform:translateY(-6px)}}`;
let css = false;
export function estilosMascota() {
  if (css || typeof document === "undefined") return;
  css = true;
  const st = document.createElement("style"); st.textContent = CSS; document.head.append(st);
}

/** Un compañero dentro de un elemento, con globo de diálogo. Devuelve { el, decir(tipo|texto), reaccionar(bien) }. */
export function montarMascota(sitio, { id = companero(), tam = 60, saludo = true } = {}) {
  estilosMascota();
  const el = document.createElement("span");
  el.className = "pet";
  el.innerHTML = `<span class="pet-globo"></span>${mascotaSVG(id, tam)}`;
  sitio.append(el);
  const globo = el.querySelector(".pet-globo");
  let t = null;
  const decir = (txt, ms = 2600) => { globo.textContent = txt; globo.classList.add("ve"); clearTimeout(t); t = setTimeout(() => globo.classList.remove("ve"), ms); };
  const reaccionar = (bien) => {
    el.classList.remove("salta", "tiembla"); void el.offsetWidth;
    el.classList.add(bien ? "salta" : "tiembla");
    if (id === "codi") el.querySelector("svg")?.replaceWith(Object.assign(document.createElement("span"), { innerHTML: codiSVG(bien ? "celebra" : "triste", { tam }) }).firstElementChild);
    decir(frase(id, bien ? "bien" : "mal"));
  };
  el.addEventListener("click", () => { reaccionar(true); });
  if (saludo) setTimeout(() => decir(frase(id, "hola")), 700);
  return { el, decir, reaccionar };
}
