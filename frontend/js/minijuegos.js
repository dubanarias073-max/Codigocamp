// 🎮 Minijuegos: carrera de mecanografía (texto real) y carrera de código contra Bit, Byte y Pixel,
// «Ordena el código» y «¿Qué imprime?». Las primeras partidas del día dan XP; los récords se comparan con tus amigos.
import { mascotaPrincipal } from "/js/mascotas.js";
import { iniciar, api, esc, aviso, actualizarStats } from "/js/app.js";
import { codiSVG } from "/js/codi.js";
import { sonar, vibrar } from "/js/sonidos.js";
import { BUGS, CODIGOS, COMPLETA, IMPRIME, ORDENAR, PAREJAS, TEXTOS, VERDADERO } from "/js/minijuegos-banco.js";
import { CORREDORES, POR_ID, corredorSVG, libre } from "/js/corredores.js";

await iniciar("minijuegos");
const $ = (id) => document.getElementById(id);
const azar = (lista) => lista[Math.floor(Math.random() * lista.length)];
const revolver = (lista) => { const a = [...lista]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let info = null;

const JUEGOS = [
  { id: "carrera_texto", emoji: "🏁", nombre: "Carrera de mecanografía", texto: "Escribe un texto real lo más rápido que puedas: elige tu personaje y gánales a los demás.", unidad: "PPM" },
  { id: "carrera_codigo", emoji: "💻", nombre: "Carrera de código", texto: "Lo mismo, pero con código de verdad: Python, JavaScript, HTML, CSS y SQL.", unidad: "PPM" },
  { id: "ordenar", emoji: "🧩", nombre: "Ordena el código", texto: "Las líneas están revueltas: ponlas en orden para que el programa funcione.", unidad: "pts" },
  { id: "imprime", emoji: "🖨️", nombre: "¿Qué imprime?", texto: "60 segundos: mira el código y elige lo que sale en pantalla.", unidad: "pts" },
  { id: "bug", emoji: "🐞", nombre: "Caza el bug", texto: "60 segundos: toca la línea que tiene el error. ¡Rápido!", unidad: "pts" },
  { id: "completa", emoji: "✍️", nombre: "Completa el código", texto: "60 segundos: elige la palabra que falta en cada código.", unidad: "pts" },
  { id: "verdadero", emoji: "⚡", nombre: "Verdadero o falso", texto: "60 segundos de preguntas rápidas: ¿es cierto o no? Las rachas dan puntos extra.", unidad: "pts" },
  { id: "parejas", emoji: "🃏", nombre: "Parejas", texto: "Voltea las cartas y une cada concepto con lo que significa.", unidad: "pts" },
];

// --------------------------------------------------------------------------------------------- menú ----
async function menu() {
  info = await api("/api/minijuegos/");
  $("mjJuego").hidden = true; $("mjMenu").hidden = false; $("mjJuego").onclick = null;
  $("mjSub").textContent = info.premiadas >= info.max_premiadas
    ? "Ya ganaste los premios de hoy, pero puedes seguir jugando para batir tus récords."
    : `Partidas con premio hoy: ${info.premiadas} de ${info.max_premiadas}. Ganar da más XP y diamantes.`;
  $("mjMenu").innerHTML = JUEGOS.map((j) => {
    const r = info.records[j.id];
    const rank = (info.ranking[j.id] || []).slice(0, 3);
    const delDia = info.juego_del_dia === j.id;
    return `<article class="mj-tarjeta${delDia ? " del-dia" : ""}">${delDia ? '<span class="mj-dia">⭐ Juego del día · premio doble</span>' : ""}<div class="mj-emoji">${j.emoji}</div><div class="mj-info"><h2>${j.nombre}</h2><p>${j.texto}</p>
      <small>${r ? `🏆 Tu récord: <b>${r.mejor} ${j.unidad}</b> · ${r.partidas} partida${r.partidas === 1 ? "" : "s"}` : "Aún no has jugado"}</small>
      ${rank.length > 1 ? `<ol class="mj-rank">${rank.map((x) => `<li class="${x.yo ? "yo" : ""}">${esc(x.nombre)} · ${x.mejor}</li>`).join("")}</ol>` : ""}</div>
      <button class="bj" type="button" data-jugar="${j.id}">Jugar</button></article>`;
  }).join("");
}
$("mjMenu").addEventListener("click", (e) => { const b = e.target.closest("[data-jugar]"); if (b) jugar(b.dataset.jugar); });

function jugar(id) {
  $("mjMenu").hidden = true; $("mjJuego").hidden = false;
  ({ carrera_texto: () => elegirCorredor(false), carrera_codigo: () => elegirCorredor(true), ordenar, parejas, bug: cazaBug,
     verdadero: () => quiz("verdadero", VERDADERO, "¿Verdadero o falso?", "⚡"), imprime: () => quiz("imprime", IMPRIME, "¿Qué sale en pantalla?", "🖨️"), completa: () => quiz("completa", COMPLETA, "¿Qué va en el espacio ___?", "✍️") })[id]();
}

async function terminar(juego, resultado, titulo, detalle, extra = "") {
  let r = null;
  try { r = await api("/api/minijuegos/resultado", { juego, ...resultado }); } catch (e) { aviso(e.message, true); }
  const premio = r && (r.xp || r.diamantes) ? `${r.del_dia ? "⭐ Juego del día: premio doble · " : ""}+${r.xp} XP${r.diamantes ? ` · +${r.diamantes} 💎` : ""}` : "Sin premio (ya jugaste las partidas con premio de hoy)";
  $("mjJuego").innerHTML = `<div class="mj-fin"><div class="mj-fin-codi">${mascotaPrincipal(resultado.posicion === 1 || resultado.puntos >= 60 ? "celebra" : "feliz", { tam: 120 })}</div>
    <h2>${titulo}</h2><p class="mj-sub">${detalle}</p>${extra}${r?.record ? '<p class="mj-record">🏆 ¡Nuevo récord!</p>' : ""}<p class="mj-premio">${premio}</p>
    <div class="mj-fin-btn"><button class="bj" type="button" data-otra>Jugar otra vez</button><button class="btn ghost" type="button" data-menu>Volver</button></div></div>`;
  if (r?.record) import("/js/celebracion.js").then((m) => m.confeti(70)).catch(() => {});
  $("mjJuego").querySelector("[data-otra]").onclick = () => jugar(juego);
  $("mjJuego").querySelector("[data-menu]").onclick = () => menu();
  if (r?.desafios_completados?.length) import("/js/cofres.js").then((m) => m.abrirPremiosNuevos(r.desafios_completados)).catch(() => {});
  api("/api/progreso/").then(actualizarStats).catch(() => {});
}

// ------------------------------------------------------------------------------------------- carreras ----
const FACTORES = [0.72, 0.95, 1.15];   // rival lento, parejo y rápido

/** Antes de la carrera: elige tu personaje (algunos se desbloquean jugando). */
function elegirCorredor(codigo) {
  const stats = { mejorPpm: info?.mejor_ppm || 0, ganadas: info?.ganadas || 0, nivel: info?.nivel || 1 };
  let elegido = POR_ID[info?.corredor] && libre(POR_ID[info.corredor], stats) ? info.corredor : "codi";
  const pintar = () => {
    $("mjJuego").innerHTML = `<div class="mj-elegir"><div class="mj-top"><button class="btn sm ghost" type="button" data-menu>✕ Salir</button><b>Elige tu personaje</b></div>
      <div class="mj-personajes">${CORREDORES.map((c) => { const ok = libre(c, stats); return `<button type="button" class="mj-pj${c.id === elegido ? " on" : ""}" data-pj="${c.id}" ${ok ? "" : "disabled"}>
        <span class="mj-pj-img">${corredorSVG(c.id, 64)}</span><b>${esc(c.nombre)}</b><span class="mj-modo">${esc(c.modo || "")}</span><small>${ok ? esc(c.desc) : `🔒 ${esc(c.requisito.texto)}`}</small></button>`; }).join("")}</div>
      <div class="mj-dice"><span>${corredorSVG(elegido, 54)}</span><p>“${esc(POR_ID[elegido].frase || "")}”</p></div>
      <button class="bj mj-correr" type="button" data-correr>🏁 ¡A correr con ${esc(POR_ID[elegido].nombre)}!</button></div>`;
    $("mjJuego").querySelector("[data-menu]").onclick = () => menu();
  };
  pintar();
  $("mjJuego").onclick = (e) => {
    const b = e.target.closest("[data-pj]");
    if (b && !b.disabled) { elegido = b.dataset.pj; sonar("toque"); pintar(); }
    if (e.target.closest("[data-correr]")) {
      $("mjJuego").onclick = null;
      if (elegido !== info?.corredor) { api("/api/minijuegos/corredor", { id: elegido }).catch(() => {}); if (info) info.corredor = elegido; }
      carrera(codigo, elegido);
    }
  };
}
const sinTilde = (c) => c.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const AUTO = new Set(["¿", "¡"]);   // se saltan solos (no todos los teclados los tienen a mano)

function carrera(codigo, yo = "codi") {
  const juego = codigo ? "carrera_codigo" : "carrera_texto";
  const pieza = codigo ? azar(CODIGOS) : { lang: "Texto", codigo: azar(TEXTOS) };
  const texto = pieza.codigo;
  const record = info?.records?.[juego]?.mejor || 0;
  const base = Math.max(18, Math.min(105, record ? record * 0.98 : (codigo ? 18 : 24) + (info?.nivel || 1) * 0.5));
  const otros = revolver(CORREDORES.filter((c) => !["codi", "dorado", yo].includes(c.id))).slice(0, 3);
  const rivales = otros.map((c, k) => ({ id: c.id, nombre: c.nombre, tono: k * 97, ppm: base * FACTORES[k] * (codigo ? 0.85 : 1), pos: 0, fin: null }));
  let i = 0, errores = 0, correctos = 0, inicio = 0, fin = null, timer = null, errorAhora = false;
  const llegadas = [];

  $("mjJuego").innerHTML = `<div class="mj-carrera"><div class="mj-top"><button class="btn sm ghost" type="button" data-menu>✕ Salir</button>
      <span class="mj-lang">${esc(pieza.lang)}</span><span class="mj-vivo" id="mjVivo">0 PPM · 100 %</span></div>
    <div class="mj-pista">${[{ nombre: "Tú", yo: true, id: yo }, ...rivales].map((r, k) => `<div class="mj-carril${r.yo ? " yo" : ""}"><span class="mj-nom">${esc(r.nombre)}<small id="mjP${k}">0 %</small></span>
      <div class="mj-via"><div class="mj-estela" id="mjE${k}"></div><div class="mj-corredor" id="mjC${k}">${corredorSVG(r.id, 46)}</div><span class="mj-meta"></span></div></div>`).join("")}</div>
    <div class="mj-aviso-carrera" id="mjAvisoC" aria-live="polite"></div>
    <pre class="mj-texto${codigo ? " codigo" : ""}" id="mjTexto"></pre>
    <input class="mj-entrada" id="mjEntrada" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Escribe aquí">
    <p class="mj-ayuda" id="mjAyuda">Toca el texto y empieza a escribir. ${codigo ? "Enter = nueva línea (los espacios del inicio se ponen solos)." : "Las tildes son opcionales."}</p>
    <div class="mj-cuenta" id="mjCuenta">3</div></div>`;
  $("mjJuego").querySelector("[data-menu]").onclick = () => { clearInterval(timer); menu(); };
  const entrada = $("mjEntrada");
  const pintarTexto = () => {
    // la palabra actual subrayada, la letra que toca resaltada (roja si te equivocaste)
    const finPal = (() => { let k = i; while (k < texto.length && !/[\s]/.test(texto[k])) k++; return k; })();
    $("mjTexto").innerHTML = `<span class="ok">${esc(texto.slice(0, i))}</span><span class="cursor${errorAhora ? " error" : ""}">${esc(texto[i] === "\n" ? "↵\n" : texto[i] || "")}</span><span class="palabra">${esc(texto.slice(i + 1, finPal))}</span><span class="resto">${esc(texto.slice(Math.max(i + 1, finPal)))}</span>`;
  };
  const saltar = () => {
    while (i < texto.length && (AUTO.has(texto[i]) || (codigo && texto[i] === " " && (i === 0 || /^\s*$/.test(texto.slice(texto.lastIndexOf("\n", i - 1) + 1, i)))))) i++;
  };
  const ppm = () => (inicio ? (correctos / 5) / Math.max(1 / 60, ((fin || Date.now()) - inicio) / 60000) : 0);
  const precision = () => Math.round((100 * correctos) / Math.max(1, correctos + errores));
  const mover = () => {
    const pista = $("mjC0")?.parentElement; if (!pista) return;
    const ancho = pista.clientWidth - 56;
    const poner = (k, pos, corriendo) => {
      const pct = Math.min(1, pos / texto.length);
      $(`mjC${k}`).style.transform = `translateX(${ancho * pct}px)`;
      $(`mjC${k}`).classList.toggle("corre", corriendo && pct < 1);
      $(`mjE${k}`).style.width = `${ancho * pct + 20}px`;
      const lugar = llegadas.indexOf(k);
      $(`mjP${k}`).textContent = lugar >= 0 ? ["🥇", "🥈", "🥉", "4.º"][lugar] : `${Math.round(pct * 100)} %`;
    };
    poner(0, i, inicio && !fin && Date.now() - ultimaTecla < 600);
    rivales.forEach((r, k) => poner(k + 1, Math.min(r.pos, texto.length), inicio && !r.fin));
  };
  let ultimaTecla = 0;
  const avisar = (txt) => { const a = $("mjAvisoC"); if (!a) return; a.textContent = txt; a.classList.remove("ve"); void a.offsetWidth; a.classList.add("ve"); };
  const terminarCarrera = () => {
    fin = Date.now(); clearInterval(timer); entrada.blur();
    const antes = rivales.filter((r) => r.fin && r.fin <= fin).length;
    const posicion = antes + 1;
    llegadas.push(0); mover();
    // podio: tú y los rivales (los que no llegaron, según lo que avanzaron)
    const orden = [...rivales.map((r, k) => ({ k: k + 1, id: r.id, nombre: r.nombre, t: r.fin || Infinity, pos: r.pos })), { k: 0, id: yo, nombre: "Tú", t: fin, pos: texto.length }]
      .sort((a, b) => (a.t - b.t) || (b.pos - a.pos));
    const dice = posicion === 1 ? POR_ID[yo]?.frase : "¡La próxima te gano!";
    const podio = `<div class="mj-dice"><span>${corredorSVG(yo, 54)}</span><p>“${esc(dice || "")}”</p></div><div class="mj-podio">${orden.slice(0, 3).map((x, n) => `<div class="mj-podio-${n + 1}${x.k === 0 ? " yo" : ""}">${corredorSVG(x.id, n === 0 ? 76 : 60)}<b>${esc(x.nombre)}</b><span>${["🥇", "🥈", "🥉"][n]}</span></div>`).join("")}</div>`;
    sonar(posicion === 1 ? "legendario" : "leccion"); vibrar(posicion === 1 ? [40, 60, 120] : [30]);
    const p = Math.round(ppm()), pr = precision();
    setTimeout(() => terminar(juego, { puntos: p, precision: pr, posicion }, posicion === 1 ? "🥇 ¡Ganaste la carrera!" : `Llegaste de ${posicion}.º lugar`,
      `${p} palabras por minuto · ${pr} % de precisión · ${errores} error${errores === 1 ? "" : "es"}`, podio), 900);
  };
  const tecla = (c) => {
    if (fin || !inicio) return;
    const esperado = texto[i];
    const bien = c === esperado || (!codigo && sinTilde(c) === sinTilde(esperado)) || (c === "\n" && esperado === "\n");
    ultimaTecla = Date.now();
    if (bien) { i++; correctos++; errorAhora = false; saltar(); sonar("teclear"); } else { errores++; errorAhora = true; vibrar(15); $("mjTexto").classList.remove("mal"); void $("mjTexto").offsetWidth; $("mjTexto").classList.add("mal"); }
    pintarTexto();
    if (i >= texto.length) terminarCarrera();
  };
  entrada.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); tecla("\n"); }
    else if (e.key === "Tab") { e.preventDefault(); }
  });
  entrada.addEventListener("input", () => { const v = entrada.value; entrada.value = ""; for (const c of v) tecla(c); });
  $("mjTexto").onclick = () => entrada.focus();
  saltar(); pintarTexto(); mover();
  // cuenta regresiva
  let n = 3;
  sonar("clic");
  const cuenta = setInterval(() => {
    n--;
    if (n > 0) { $("mjCuenta").textContent = n; sonar("clic"); return; }
    clearInterval(cuenta);
    $("mjCuenta").textContent = "¡Ya!"; sonar("arranque");
    setTimeout(() => $("mjCuenta")?.remove(), 600);
    inicio = Date.now(); entrada.focus();
    timer = setInterval(() => {
      const t = (Date.now() - inicio) / 1000;
      rivales.forEach((r) => {
        if (r.fin) return;
        const cps = (r.ppm * 5) / 60;
        r.pos = cps * t * (1 + Math.sin(t * 1.3 + r.tono) * 0.06);
        if (r.pos >= texto.length) { r.fin = Date.now(); r.pos = texto.length; llegadas.push(rivales.indexOf(r) + 1); avisar(`🏁 ¡${r.nombre} llegó ${llegadas.length}.º!`); sonar("boop"); }
      });
      $("mjVivo").textContent = `${Math.round(ppm())} PPM · ${precision()} %`;
      mover();
    }, 100);
  }, 800);
}

// -------------------------------------------------------------------------------------- ordena el código ----
function ordenar() {
  const rondas = revolver(ORDENAR).slice(0, 5);
  let ronda = 0, aciertos = 0, intentos = 0;
  const pintar = () => {
    const r = rondas[ronda];
    let orden = revolver(r.lineas.map((t, k) => ({ t, k })));
    while (orden.every((x, k) => x.k === k)) orden = revolver(orden);
    const dibujar = () => {
      $("mjJuego").innerHTML = `<div class="mj-ord"><div class="mj-top"><button class="btn sm ghost" type="button" data-menu>✕ Salir</button>
          <span class="mj-lang">${esc(r.lang)}</span><span class="mj-vivo">Código ${ronda + 1} de ${rondas.length} · ${aciertos} bien</span></div>
        <p class="mj-ayuda">Usa las flechas (o arrastra) para poner las líneas en orden.</p>
        <ol class="mj-lineas">${orden.map((x, k) => `<li draggable="true" data-k="${k}"><code>${esc(x.t)}</code><span class="mj-flechas"><button type="button" data-sube="${k}" aria-label="Subir">▲</button><button type="button" data-baja="${k}" aria-label="Bajar">▼</button></span></li>`).join("")}</ol>
        <button class="bj" type="button" data-revisar>Revisar</button></div>`;
      $("mjJuego").querySelector("[data-menu]").onclick = () => menu();
    };
    dibujar();
    let arrastrado = null;
    $("mjJuego").ondragstart = (e) => { arrastrado = Number(e.target.closest("[data-k]")?.dataset.k); };
    $("mjJuego").ondragover = (e) => e.preventDefault();
    $("mjJuego").ondrop = (e) => {
      e.preventDefault(); const destino = Number(e.target.closest("[data-k]")?.dataset.k);
      if (Number.isInteger(arrastrado) && Number.isInteger(destino) && arrastrado !== destino) { const [x] = orden.splice(arrastrado, 1); orden.splice(destino, 0, x); dibujar(); sonar("toque"); }
    };
    $("mjJuego").onclick = (e) => {
      const s = e.target.closest("[data-sube]"), b = e.target.closest("[data-baja]");
      if (s && Number(s.dataset.sube) > 0) { const k = Number(s.dataset.sube); [orden[k - 1], orden[k]] = [orden[k], orden[k - 1]]; sonar("toque"); dibujar(); }
      if (b && Number(b.dataset.baja) < orden.length - 1) { const k = Number(b.dataset.baja); [orden[k + 1], orden[k]] = [orden[k], orden[k + 1]]; sonar("toque"); dibujar(); }
      if (e.target.closest("[data-revisar]")) {
        intentos++;
        const bien = orden.every((x, k) => x.t === r.lineas[k]);
        if (bien) { aciertos++; sonar("correcto"); vibrar(25); }
        else { sonar("incorrecto"); vibrar([20, 40, 20]); }
        const lis = $("mjJuego").querySelectorAll(".mj-lineas li");
        lis.forEach((li, k) => li.classList.add(orden[k].t === r.lineas[k] ? "bien" : "mal"));
        setTimeout(() => { ronda++; if (ronda < rondas.length) pintar(); else terminar("ordenar", { puntos: aciertos * 20, precision: Math.round((100 * aciertos) / rondas.length) }, aciertos === rondas.length ? "🧩 ¡Todo en orden!" : `Ordenaste ${aciertos} de ${rondas.length}`, `${aciertos * 20} puntos`); }, bien ? 700 : 1500);
      }
    };
  };
  pintar();
}

// ---------------------------------------------------------------------- ¿qué imprime? / completa el código ----
function quiz(juego, banco, ayuda, emoji) {
  const preguntas = revolver(banco);
  let k = 0, puntos = 0, buenas = 0, malas = 0, combo = 0;
  const fin = Date.now() + 60000;
  let reloj = null, acabado = false;
  const acabar = () => { if (acabado) return; acabado = true; clearInterval(reloj); terminar(juego, { puntos: Math.min(100, puntos), precision: Math.round((100 * buenas) / Math.max(1, buenas + malas)) }, `${emoji} ${buenas} respuesta${buenas === 1 ? "" : "s"} correcta${buenas === 1 ? "" : "s"}`, `${Math.min(100, puntos)} puntos · ${malas} error${malas === 1 ? "" : "es"}`); };
  const pintar = () => {
    if (k >= preguntas.length || Date.now() >= fin) return acabar();
    const q = preguntas[k];
    const ops = q.fijas ? ["Verdadero", "Falso"] : revolver(q.opciones);
    const codigo = esc(q.codigo).replace(/___/g, '<span class="mj-hueco">___</span>');
    $("mjJuego").innerHTML = `<div class="mj-imp"><div class="mj-top"><button class="btn sm ghost" type="button" data-menu>✕ Salir</button><span class="mj-lang">${esc(q.lang)}</span>
        <span class="mj-vivo">${combo >= 3 ? `🔥 x${combo} · ` : ""}⏱️ <b id="mjReloj">${Math.ceil((fin - Date.now()) / 1000)}</b> s · ${puntos} pts</span></div>
      <div class="mj-tiempo"><i id="mjTiempo" style="width:${(100 * (fin - Date.now())) / 60000}%"></i></div>
      <pre class="mj-codigo${q.fijas ? " mj-afirma" : ""}"><code>${codigo}</code></pre><p class="mj-ayuda">${ayuda}</p><p class="mj-por" hidden></p>
      <div class="mj-ops${q.fijas ? " mj-vf" : ""}">${ops.map((o) => `<button type="button" class="mj-op" data-op="${esc(o)}">${esc(o)}</button>`).join("")}</div></div>`;
    $("mjJuego").querySelector("[data-menu]").onclick = () => { acabado = true; clearInterval(reloj); menu(); };
    $("mjJuego").querySelectorAll("[data-op]").forEach((b) => b.onclick = () => {
      const bien = b.dataset.op === q.opciones[0];
      b.classList.add(bien ? "bien" : "mal");
      if (!bien) $("mjJuego").querySelector(`[data-op="${CSS.escape(q.opciones[0])}"]`)?.classList.add("bien");
      if (bien) { buenas++; combo++; puntos += (q.fijas ? 6 : 10) + (combo >= 3 ? 2 : 0) + (combo >= 6 ? 2 : 0); sonar("correcto"); } else { malas++; combo = 0; sonar("incorrecto"); vibrar([20, 40, 20]); }
      $("mjJuego").querySelectorAll("[data-op]").forEach((x) => { x.disabled = true; });
      const por = $("mjJuego").querySelector(".mj-por");
      if (!bien && q.por && por) { por.hidden = false; por.textContent = `💡 ${q.por}`; }
      k++; setTimeout(pintar, bien ? 450 : q.por ? 1900 : 1100);
    });
  };
  reloj = setInterval(() => {
    const ms = Math.max(0, fin - Date.now());
    const el = $("mjReloj"); if (el) el.textContent = Math.ceil(ms / 1000);
    const t = $("mjTiempo"); if (t) { t.style.width = `${(100 * ms) / 60000}%`; t.classList.toggle("poco", ms < 10000); }
    if (ms <= 0) acabar();
  }, 200);
  pintar();
}

// ----------------------------------------------------------------------------------------------- caza el bug ----
function cazaBug() {
  const rondas = revolver(BUGS);
  let k = 0, puntos = 0, buenas = 0, malas = 0, acabado = false, reloj = null;
  const fin = Date.now() + 60000;
  const acabar = () => { if (acabado) return; acabado = true; clearInterval(reloj); terminar("bug", { puntos: Math.min(100, puntos), precision: Math.round((100 * buenas) / Math.max(1, buenas + malas)) }, `🐞 Cazaste ${buenas} bug${buenas === 1 ? "" : "s"}`, `${Math.min(100, puntos)} puntos · ${malas} error${malas === 1 ? "" : "es"}`); };
  const pintar = () => {
    if (k >= rondas.length || Date.now() >= fin) return acabar();
    const q = rondas[k];
    $("mjJuego").innerHTML = `<div class="mj-imp"><div class="mj-top"><button class="btn sm ghost" type="button" data-menu>✕ Salir</button><span class="mj-lang">${esc(q.lang)}</span>
        <span class="mj-vivo">⏱️ <b id="mjReloj">${Math.ceil((fin - Date.now()) / 1000)}</b> s · ${puntos} pts</span></div>
      <div class="mj-tiempo"><i id="mjTiempo" style="width:${(100 * (fin - Date.now())) / 60000}%"></i></div>
      <p class="mj-ayuda">Toca la línea que tiene el error 🐞</p>
      <ol class="mj-bug">${q.lineas.map((l, n) => `<li><button type="button" data-linea="${n}"><code>${esc(l)}</code></button></li>`).join("")}</ol><p class="mj-porque" id="mjPorque"></p></div>`;
    $("mjJuego").querySelector("[data-menu]").onclick = () => { acabado = true; clearInterval(reloj); menu(); };
    $("mjJuego").querySelectorAll("[data-linea]").forEach((b) => b.onclick = () => {
      const bien = Number(b.dataset.linea) === q.malo;
      $("mjJuego").querySelectorAll("[data-linea]").forEach((x) => { x.disabled = true; });
      $("mjJuego").querySelector(`[data-linea="${q.malo}"]`).classList.add("bien");
      if (!bien) b.classList.add("mal");
      $("mjPorque").textContent = (bien ? "✅ " : "❌ ") + q.porque;
      if (bien) { buenas++; puntos += 12; sonar("correcto"); } else { malas++; sonar("incorrecto"); vibrar([20, 40, 20]); }
      k++; setTimeout(pintar, bien ? 1100 : 2000);
    });
  };
  reloj = setInterval(() => {
    const ms = Math.max(0, fin - Date.now());
    const el = $("mjReloj"); if (el) el.textContent = Math.ceil(ms / 1000);
    const t = $("mjTiempo"); if (t) { t.style.width = `${(100 * ms) / 60000}%`; t.classList.toggle("poco", ms < 10000); }
    if (ms <= 0) acabar();
  }, 200);
  pintar();
}

// --------------------------------------------------------------------------------------------------- parejas ----
function parejas() {
  const elegidas = revolver(PAREJAS).slice(0, 6);
  const cartas = revolver(elegidas.flatMap(([a, b], n) => [{ n, t: a, codigo: true }, { n, t: b }]));
  let abiertas = [], hechas = 0, movimientos = 0, bloqueado = false;
  const inicio = Date.now();
  $("mjJuego").innerHTML = `<div class="mj-par"><div class="mj-top"><button class="btn sm ghost" type="button" data-menu>✕ Salir</button><span class="mj-lang">Parejas</span>
      <span class="mj-vivo" id="mjMov">0 movimientos</span></div>
    <p class="mj-ayuda">Une cada concepto con lo que significa. Menos movimientos = más puntos.</p>
    <div class="mj-tablero">${cartas.map((c, k) => `<button type="button" class="mj-carta" data-k="${k}"><span class="mj-dorso">⟨/⟩</span><span class="mj-cara${c.codigo ? " codigo" : ""}">${esc(c.t)}</span></button>`).join("")}</div></div>`;
  $("mjJuego").querySelector("[data-menu]").onclick = () => menu();
  $("mjJuego").querySelectorAll("[data-k]").forEach((b) => b.onclick = () => {
    if (bloqueado || b.classList.contains("abierta") || b.classList.contains("hecha")) return;
    b.classList.add("abierta"); sonar("toque"); abiertas.push(b);
    if (abiertas.length < 2) return;
    movimientos++; $("mjMov").textContent = `${movimientos} movimiento${movimientos === 1 ? "" : "s"}`;
    const [x, y] = abiertas; abiertas = [];
    if (cartas[x.dataset.k].n === cartas[y.dataset.k].n) {
      setTimeout(() => { x.classList.add("hecha"); y.classList.add("hecha"); sonar("correcto"); vibrar(20); }, 250);
      hechas++;
      if (hechas === elegidas.length) {
        const seg = Math.round((Date.now() - inicio) / 1000);
        const puntos = Math.max(10, Math.min(100, 100 - Math.max(0, movimientos - 6) * 5 - Math.floor(seg / 4)));
        setTimeout(() => terminar("parejas", { puntos, precision: Math.round((100 * 6) / movimientos) }, "🃏 ¡Todas las parejas!", `${movimientos} movimientos · ${seg} segundos · ${puntos} puntos`), 700);
      }
    } else {
      bloqueado = true; sonar("incorrecto");
      setTimeout(() => { x.classList.remove("abierta"); y.classList.remove("abierta"); bloqueado = false; }, 900);
    }
  });
}

menu().catch((e) => { $("mjMenu").innerHTML = `<p class="mj-sub">${esc(e.message)}</p>`; });
