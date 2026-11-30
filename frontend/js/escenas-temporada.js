// Fondos legendarios de las etapas del año: escenas animadas (como GIF) hechas solo con CSS y SVG, livianas y
// nítidas en cualquier pantalla. Se ganan en los eventos de temporada (Recompensas → Eventos).
// escenaTemporada(id) → { css, html }: «css» es el cielo de fondo y «html» las capas que se mueven.
// Con «reducir movimiento» del sistema, todo queda quieto (regla global de #cc-fondo).

const rnd = (semilla) => { let s = semilla >>> 0; return () => ((s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0) / 4294967296); };

/** n elementos repartidos con posiciones/tiempos «al azar» pero siempre iguales (no saltan al recargar). */
function regar(n, semilla, fn) {
  const r = rnd(semilla);
  return Array.from({ length: n }, (_, i) => fn(i, r)).join("");
}

const estrellas = (n, semilla, alto = 60) => regar(n, semilla, (i, r) =>
  `<i class="et-est" style="left:${(r() * 100).toFixed(2)}%;top:${(r() * alto).toFixed(2)}%;--t:${(1 + r() * 2.2).toFixed(1)}px;animation-duration:${(2 + r() * 4).toFixed(1)}s;animation-delay:-${(r() * 5).toFixed(1)}s"></i>`);

const cae = (n, semilla, contenido, { min = 10, max = 26, dur = [9, 20], sube = false, giro = true } = {}) => regar(n, semilla, (i, r) => {
  const c = typeof contenido === "function" ? contenido(i, r) : contenido[i % contenido.length];
  return `<i class="et-cae${sube ? " sube" : ""}${giro ? "" : " recto"}" style="left:${(r() * 100).toFixed(2)}%;font-size:${(min + r() * (max - min)).toFixed(0)}px;animation-duration:${(dur[0] + r() * (dur[1] - dur[0])).toFixed(1)}s;animation-delay:-${(r() * dur[1]).toFixed(1)}s;--dx:${((r() - 0.5) * 160).toFixed(0)}px;--g:${((r() - 0.5) * 720).toFixed(0)}deg">${c}</i>`;
});

// Estilos comunes de todas las escenas
const BASE = `
.et{position:absolute;inset:0;overflow:hidden}
.et i{position:absolute;font-style:normal;display:block}
.et svg{position:absolute;display:block}
.et-est{width:var(--t);height:var(--t);border-radius:50%;background:#fff;box-shadow:0 0 6px #fff;animation:etTitila 3s ease-in-out infinite}
@keyframes etTitila{0%,100%{opacity:.25;transform:scale(.7)}50%{opacity:1;transform:scale(1.2)}}
.et-cae{top:-40px;line-height:1;animation:etCae linear infinite;will-change:transform;text-shadow:0 0 8px rgba(255,255,255,.35)}
.et-cae.sube{top:auto;bottom:-40px;animation-name:etSube}
@keyframes etCae{to{transform:translate(var(--dx),calc(100vh + 80px)) rotate(var(--g))}}
@keyframes etSube{to{transform:translate(var(--dx),calc(-100vh - 80px)) rotate(var(--g))}}
.et-cae.recto{--g:0deg}
@keyframes etFlota{0%,100%{transform:translateY(0)}50%{transform:translateY(-14px)}}
@keyframes etLatido{0%,100%{transform:scale(1)}12%{transform:scale(1.08)}24%{transform:scale(1)}36%{transform:scale(1.05)}}
@keyframes etDeriva{from{transform:translateX(-30vw)}to{transform:translateX(130vw)}}
@keyframes etDerivaL{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@keyframes etBrilla{0%,100%{opacity:.55}50%{opacity:1}}
@media (max-width:700px){.et .solo-pc{display:none}}
@media (prefers-reduced-motion:reduce){.et,.et *{animation:none!important}}`;

// Siluetas
const colinas = (c1, c2, c3) => `<svg viewBox="0 0 1440 320" preserveAspectRatio="none" style="left:0;right:0;bottom:0;width:100%;height:30vh">
  <path fill="${c1}" d="M0 180 C 240 90 420 230 720 150 S 1200 80 1440 170 V320 H0Z"/>
  <path fill="${c2}" d="M0 230 C 300 160 520 280 860 210 S 1260 170 1440 240 V320 H0Z"/>
  <path fill="${c3}" d="M0 280 C 360 240 640 320 1000 270 S 1320 260 1440 290 V320 H0Z"/></svg>`;
const ciudad = (color, ventanas) => {
  const r = rnd(77);
  let x = 0, edif = "", luces = "";
  while (x < 1440) {
    const w = 40 + Math.floor(r() * 70), h = 70 + Math.floor(r() * 170);
    edif += `<rect x="${x}" y="${320 - h}" width="${w - 4}" height="${h}" fill="${color}"/>`;
    for (let yy = 320 - h + 10; yy < 310; yy += 18) for (let xx = x + 8; xx < x + w - 12; xx += 14) {
      if (r() < 0.22) luces += `<rect class="et-ven" x="${xx}" y="${yy}" width="6" height="8" fill="${ventanas}" style="animation-delay:-${(r() * 8).toFixed(1)}s;animation-duration:${(4 + r() * 6).toFixed(1)}s"/>`;
    }
    x += w;
  }
  return `<svg viewBox="0 0 1440 320" preserveAspectRatio="xMidYMax slice" style="left:0;right:0;bottom:0;width:100%;height:36vh">${edif}${luces}</svg>`;
};

const ESCENAS = {
  // 🎄 Navidad: noche con aurora, luna, nieve en tres capas, pinos con luces que titilan y casita con chimenea
  navidad: () => ({
    css: "background:linear-gradient(180deg,#020a1f 0%,#06223f 45%,#0b3b3b 75%,#0f2a1f 100%)",
    html: `<div class="et et-navidad">
      <style>
      .et-navidad .aurora{left:-20%;right:-20%;top:4%;height:38%;background:linear-gradient(100deg,transparent 10%,rgba(74,222,128,.35) 30%,rgba(34,211,238,.28) 45%,rgba(167,139,250,.25) 60%,transparent 80%);filter:blur(28px);border-radius:50%;animation:etAurora 14s ease-in-out infinite alternate}
      @keyframes etAurora{0%{transform:translateX(-6%) skewX(-8deg) scaleY(.9)}100%{transform:translateX(6%) skewX(10deg) scaleY(1.15)}}
      .et-navidad .luna{right:9%;top:8%;width:84px;height:84px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fffbe6,#fde68a 60%,#f59e0b);box-shadow:0 0 40px 12px rgba(253,230,138,.35);animation:etBrilla 5s ease-in-out infinite}
      .et-navidad .nieve{inset:-10% 0 0 0;background-image:radial-gradient(2px 2px at 20px 30px,#fff,transparent),radial-gradient(2px 2px at 80px 120px,#fff,transparent),radial-gradient(3px 3px at 150px 60px,#e0f2fe,transparent),radial-gradient(2px 2px at 210px 170px,#fff,transparent),radial-gradient(1.5px 1.5px at 260px 20px,#fff,transparent);background-size:280px 220px;animation:etNieve 12s linear infinite;opacity:.9}
      .et-navidad .nieve.n2{background-size:380px 300px;animation-duration:20s;opacity:.6;filter:blur(1px)}
      .et-navidad .nieve.n3{background-size:520px 420px;animation-duration:7s;opacity:.95;background-image:radial-gradient(4px 4px at 60px 80px,#fff,transparent),radial-gradient(3px 3px at 300px 260px,#fff,transparent)}
      @keyframes etNieve{from{background-position:0 0}to{background-position:60px 440px}}
      .et-navidad .pino{bottom:12vh;width:0;height:0;border-left:var(--w) solid transparent;border-right:var(--w) solid transparent;border-bottom:calc(var(--w)*2.6) solid #064e3b;filter:drop-shadow(0 0 1px #022c22)}
      .et-navidad .pino::after{content:"";position:absolute;left:calc(var(--w)*-.18);top:calc(var(--w)*2.6);width:calc(var(--w)*.36);height:calc(var(--w)*.5);background:#3f2a14}
      .et-navidad .foco{width:7px;height:7px;border-radius:50%;animation:etFoco 1.4s steps(2) infinite}
      @keyframes etFoco{0%{opacity:.25;transform:scale(.7)}50%{opacity:1;transform:scale(1.2)}}
      .et-navidad .estrella{font-size:22px;color:#fde047;text-shadow:0 0 12px #facc15;animation:etBrilla 1.8s ease-in-out infinite}
      .et-navidad .casa{left:58%;bottom:10vh;width:120px;height:80px;background:#3b1d0f;box-shadow:inset 0 -6px #2a140a}
      .et-navidad .casa::before{content:"";position:absolute;left:-14px;right:-14px;top:-44px;border-left:74px solid transparent;border-right:74px solid transparent;border-bottom:46px solid #f8fafc}
      .et-navidad .ventana{left:22px;top:24px;width:26px;height:26px;background:#fbbf24;box-shadow:0 0 18px 6px rgba(251,191,36,.55);animation:etBrilla 3.5s ease-in-out infinite}
      .et-navidad .ventana.v2{left:72px}
      .et-navidad .humo{left:96px;top:-70px;width:16px;height:16px;border-radius:50%;background:rgba(226,232,240,.5);filter:blur(3px);animation:etHumo 4s ease-out infinite}
      .et-navidad .humo.h2{animation-delay:-2s}
      @keyframes etHumo{0%{transform:translate(0,0) scale(.6);opacity:.7}100%{transform:translate(30px,-80px) scale(2.4);opacity:0}}
      .et-navidad .guirnalda{left:0;right:0;top:-6px;height:60px}
      .et-navidad .guirnalda path{fill:none;stroke:#0f3d2e;stroke-width:2}
      .et-navidad .bombi{animation:etFoco 1.2s steps(2) infinite}
      </style>
      <i class="aurora"></i>${estrellas(70, 11)}<i class="luna"></i>
      <svg class="guirnalda" viewBox="0 0 1000 60" preserveAspectRatio="none"><path d="M0 8 Q 125 52 250 8 T 500 8 T 750 8 T 1000 8"/>
        ${regar(24, 5, (i) => { const x = 20 + i * 41; const y = 8 + Math.abs(Math.sin((x / 250) * Math.PI)) * 36; return `<circle class="bombi" cx="${x}" cy="${y.toFixed(1)}" r="6" fill="${["#ef4444", "#facc15", "#22d3ee", "#4ade80", "#f472b6"][i % 5]}" style="animation-delay:-${(i % 3) * 0.4}s"/>`; })}</svg>
      ${colinas("#cfe3f5", "#e8f1fb", "#f8fafc")}
      ${regar(7, 9, (i, r) => { const w = 26 + r() * 26, x = [4, 14, 26, 74, 84, 92, 40][i]; return `<i class="pino${i > 4 ? " solo-pc" : ""}" style="--w:${w.toFixed(0)}px;left:${x}%">${regar(5, 30 + i, (k, r2) => `<i class="foco" style="left:${((r2() - .5) * w * 1.2).toFixed(0)}px;top:${(w * (0.8 + k * 0.35)).toFixed(0)}px;background:${["#ef4444", "#facc15", "#38bdf8", "#f472b6"][k % 4]};box-shadow:0 0 8px currentColor;color:${["#ef4444", "#facc15", "#38bdf8", "#f472b6"][k % 4]};animation-delay:-${(r2() * 1.4).toFixed(2)}s"></i>`)}<i class="estrella" style="left:-8px;top:-18px">★</i></i>`; })}
      <i class="casa"><i class="ventana"></i><i class="ventana v2"></i><i class="humo"></i><i class="humo h2"></i></i>
      <i class="nieve n2"></i><i class="nieve"></i><i class="nieve n3"></i>
    </div>`,
  }),

  // 🎃 Halloween: luna gigante con nubes, murciélagos que aletean, árbol seco, calabazas que titilan, niebla y fantasma
  halloween: () => ({
    css: "background:radial-gradient(70% 55% at 75% 20%,#7c2d12 0%,#3b0764 45%,#0c0a09 100%)",
    html: `<div class="et et-halloween">
      <style>
      .et-halloween .luna{right:12%;top:8%;width:min(34vw,240px);aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 40% 40%,#fff7ed,#fdba74 55%,#ea580c);box-shadow:0 0 80px 30px rgba(249,115,22,.35);animation:etBrilla 6s ease-in-out infinite}
      .et-halloween .nube{height:30px;border-radius:40px;background:rgba(40,24,60,.55);box-shadow:40px -14px 0 6px rgba(40,24,60,.5),90px -4px 0 2px rgba(40,24,60,.45);filter:blur(6px);animation:etDeriva linear infinite}
      .et-halloween .mur{width:46px;height:22px;animation:etVuela linear infinite}
      .et-halloween .mur svg{position:static;width:100%;height:100%;animation:etAletea .28s ease-in-out infinite alternate;transform-origin:50% 60%}
      @keyframes etAletea{to{transform:scaleY(.35)}}
      @keyframes etVuela{0%{transform:translate(-10vw,0)}25%{transform:translate(25vw,-6vh)}50%{transform:translate(55vw,4vh)}75%{transform:translate(85vw,-4vh)}100%{transform:translate(115vw,2vh)}}
      .et-halloween .cala{font-size:38px;bottom:8vh;filter:drop-shadow(0 0 14px #f97316);animation:etParpadea 2.4s ease-in-out infinite}
      @keyframes etParpadea{0%,100%{filter:drop-shadow(0 0 10px #f97316) brightness(1)}40%{filter:drop-shadow(0 0 22px #fb923c) brightness(1.25)}45%{filter:drop-shadow(0 0 4px #f97316) brightness(.8)}}
      .et-halloween .niebla{left:0;bottom:0;width:200%;height:24vh;background:repeating-radial-gradient(ellipse at 20% 100%,rgba(226,232,240,.16),transparent 30%),radial-gradient(ellipse at 60% 100%,rgba(196,181,253,.18),transparent 60%);filter:blur(10px);animation:etDerivaL 40s linear infinite}
      .et-halloween .fantasma{left:18%;top:36%;font-size:48px;opacity:.75;animation:etFantasma 9s ease-in-out infinite}
      @keyframes etFantasma{0%,100%{transform:translate(0,0);opacity:.2}30%{opacity:.8}50%{transform:translate(40px,-30px)}80%{opacity:.6}}
      .et-halloween .ojos{color:#facc15;font-size:12px;letter-spacing:4px;animation:etOjos 5s steps(1) infinite}
      @keyframes etOjos{0%,92%{opacity:1}93%,96%{opacity:0}}
      </style>
      ${estrellas(45, 21, 50)}<i class="luna"></i>
      ${regar(4, 3, (i, r) => `<i class="nube" style="top:${(8 + r() * 26).toFixed(0)}%;width:${(120 + r() * 160).toFixed(0)}px;animation-duration:${(40 + r() * 40).toFixed(0)}s;animation-delay:-${(r() * 60).toFixed(0)}s"></i>`)}
      ${regar(7, 13, (i, r) => `<i class="mur${i > 3 ? " solo-pc" : ""}" style="top:${(10 + r() * 40).toFixed(0)}%;animation-duration:${(10 + r() * 12).toFixed(1)}s;animation-delay:-${(r() * 20).toFixed(1)}s;transform-origin:0 0"><svg viewBox="0 0 60 28"><path fill="#0c0a09" d="M30 10 C26 4 22 4 20 8 C14 2 6 4 0 10 C6 10 10 14 12 18 C16 14 22 14 26 20 L30 16 L34 20 C38 14 44 14 48 18 C50 14 54 10 60 10 C54 4 46 2 40 8 C38 4 34 4 30 10Z"/></svg></i>`)}
      <svg viewBox="0 0 400 300" style="left:-2%;bottom:6vh;width:min(46vw,380px);height:auto" aria-hidden="true"><path fill="#0c0a09" d="M190 300 L200 160 C 190 130 150 110 110 120 C 140 105 170 110 196 140 C 190 100 160 70 130 60 C 170 62 196 90 204 130 C 210 90 240 60 280 50 C 250 72 222 100 214 150 C 240 120 280 116 320 130 C 280 128 240 140 216 175 L230 300Z"/></svg>
      ${colinas("#1c1917", "#0f0d0c", "#050404")}
      ${regar(5, 17, (i, r) => `<i class="cala${i > 2 ? " solo-pc" : ""}" style="left:${[8, 30, 66, 48, 86][i]}%;animation-delay:-${(r() * 2.4).toFixed(1)}s">🎃</i>`)}
      <i class="ojos" style="left:9%;bottom:30vh">● ●</i><i class="ojos solo-pc" style="left:42%;bottom:22vh;animation-delay:-2s">● ●</i>
      <i class="fantasma">👻</i>
      <i class="niebla"></i>
    </div>`,
  }),

  // ☀️ Vacaciones: atardecer, sol con rayos que giran, mar con olas, palmeras que se mecen y gaviotas
  verano: () => ({
    css: "background:linear-gradient(180deg,#1e1b4b 0%,#7c3aed 22%,#f472b6 45%,#fb923c 62%,#fde047 70%,#0ea5e9 71%,#0369a1 100%)",
    html: `<div class="et et-verano">
      <style>
      .et-verano .sol{left:50%;top:44%;width:min(30vw,220px);aspect-ratio:1;margin-left:calc(min(30vw,220px)/-2);border-radius:50%;background:radial-gradient(circle,#fffbeb,#fde047 55%,#f97316);box-shadow:0 0 90px 40px rgba(253,224,71,.45)}
      .et-verano .rayos{left:50%;top:44%;width:min(80vw,640px);aspect-ratio:1;margin:calc(min(80vw,640px)/-2 + min(30vw,220px)/2) 0 0 calc(min(80vw,640px)/-2);background:repeating-conic-gradient(from 0deg,rgba(255,237,160,.22) 0 6deg,transparent 6deg 18deg);border-radius:50%;mask:radial-gradient(circle,#000 20%,transparent 70%);-webkit-mask:radial-gradient(circle,#000 20%,transparent 70%);animation:etGira 60s linear infinite}
      @keyframes etGira{to{transform:rotate(360deg)}}
      .et-verano .mar{left:0;top:71%;width:200%;height:30%}
      .et-verano .ola{left:0;width:200%;height:40px;animation:etDerivaL linear infinite}
      .et-verano .brillo{height:3px;border-radius:3px;background:#fef9c3;box-shadow:0 0 8px #fde047;animation:etBrilla 1.6s ease-in-out infinite}
      .et-verano .palma{bottom:4vh;transform-origin:50% 100%;animation:etMece 5s ease-in-out infinite alternate}
      @keyframes etMece{from{transform:rotate(-3deg)}to{transform:rotate(4deg)}}
      .et-verano .gav{font-size:18px;color:#1e1b4b;animation:etDeriva linear infinite}
      </style>
      ${estrellas(20, 31, 20)}
      <i class="rayos"></i><i class="sol"></i>
      ${regar(3, 8, (i) => `<svg class="ola" viewBox="0 0 1440 60" preserveAspectRatio="none" style="top:${71 + i * 7}%;opacity:${0.9 - i * 0.2};animation-duration:${14 + i * 8}s"><path fill="${["#0ea5e9", "#0284c7", "#075985"][i]}" d="M0 30 Q 90 0 180 30 T 360 30 T 540 30 T 720 30 T 900 30 T 1080 30 T 1260 30 T 1440 30 V60 H0Z"/></svg>`)}
      ${regar(14, 41, (i, r) => `<i class="brillo" style="left:${(30 + r() * 40).toFixed(1)}%;top:${(73 + r() * 18).toFixed(1)}%;width:${(14 + r() * 40).toFixed(0)}px;animation-delay:-${(r() * 1.6).toFixed(1)}s"></i>`)}
      ${regar(2, 4, (i) => `<svg class="palma${i ? " solo-pc" : ""}" viewBox="0 0 200 320" style="${i ? "right:2%" : "left:1%"};width:min(34vw,240px);height:auto;animation-delay:-${i * 2}s"><path fill="#1e1b4b" d="M96 320 C 100 240 104 170 120 90 L128 92 C 114 170 110 240 108 320Z"/><path fill="#1e1b4b" d="M124 88 C 80 60 30 70 0 110 C 40 80 80 80 118 96Z M124 88 C 150 40 190 40 200 70 C 176 54 150 64 128 96Z M124 88 C 110 40 70 20 40 30 C 80 34 104 56 120 92Z M124 88 C 170 80 196 110 196 150 C 180 118 160 104 126 98Z M124 88 C 90 100 70 140 76 170 C 86 136 104 112 126 98Z"/></svg>`)}
      ${regar(4, 55, (i, r) => `<i class="gav${i > 1 ? " solo-pc" : ""}" style="top:${(14 + r() * 20).toFixed(0)}%;animation-duration:${(25 + r() * 20).toFixed(0)}s;animation-delay:-${(r() * 40).toFixed(0)}s">︶︶</i>`)}
    </div>`,
  }),

  // 💜 Amor y amistad: aurora rosa, corazón gigante que late, corazones que suben y destellos
  amor_amistad: () => ({
    css: "background:radial-gradient(80% 60% at 50% 40%,#9d174d 0%,#581c87 50%,#1e0533 100%)",
    html: `<div class="et et-amor">
      <style>
      .et-amor .et-cae{color:#f472b6}
      .et-amor .cinta{left:-30%;right:-30%;height:22%;filter:blur(30px);border-radius:50%;animation:etAurora 16s ease-in-out infinite alternate}
      @keyframes etAurora{0%{transform:translateX(-8%) skewX(-10deg)}100%{transform:translateX(8%) skewX(12deg)}}
      .et-amor .grande{left:50%;top:50%;width:min(42vw,300px);margin:calc(min(42vw,300px)/-2) 0 0 calc(min(42vw,300px)/-2);filter:drop-shadow(0 0 40px rgba(244,114,182,.7));opacity:.55;animation:etLatido 1.6s ease-in-out infinite}
      .et-amor .grande svg{position:static;width:100%;height:auto}
      .et-amor .bokeh{border-radius:50%;filter:blur(2px);animation:etFlota ease-in-out infinite}
      .et-amor .destello{color:#fff;text-shadow:0 0 10px #f9a8d4;animation:etTitila 2.4s ease-in-out infinite}
      </style>
      <i class="cinta" style="top:8%;background:linear-gradient(90deg,transparent,rgba(244,114,182,.45),rgba(192,132,252,.4),transparent)"></i>
      <i class="cinta" style="top:60%;animation-duration:22s;background:linear-gradient(90deg,transparent,rgba(251,113,133,.35),rgba(253,224,71,.25),transparent)"></i>
      ${regar(16, 61, (i, r) => { const t = 20 + r() * 70; return `<i class="bokeh${i > 9 ? " solo-pc" : ""}" style="left:${(r() * 100).toFixed(0)}%;top:${(r() * 100).toFixed(0)}%;width:${t.toFixed(0)}px;height:${t.toFixed(0)}px;background:radial-gradient(circle,${["rgba(249,168,212,.5)", "rgba(196,181,253,.45)", "rgba(253,224,71,.35)"][i % 3]},transparent 70%);animation-duration:${(5 + r() * 6).toFixed(1)}s;animation-delay:-${(r() * 6).toFixed(1)}s"></i>`; })}
      <i class="grande"><svg viewBox="0 0 100 90"><defs><linearGradient id="etAmorG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fda4af"/><stop offset="1" stop-color="#db2777"/></linearGradient></defs><path fill="url(#etAmorG)" d="M50 88 C 20 64 0 46 0 26 C 0 10 12 0 26 0 C 36 0 45 6 50 15 C 55 6 64 0 74 0 C 88 0 100 10 100 26 C 100 46 80 64 50 88Z"/><text x="50" y="50" text-anchor="middle" font-family="monospace" font-weight="900" font-size="16" fill="#fff">&lt;3</text></svg></i>
      ${cae(22, 71, ["💖", "💜", "💗", "💛", "🩷", "♥", "💌"], { sube: true, min: 14, max: 34, dur: [10, 22] })}
      ${regar(18, 81, (i, r) => `<i class="destello${i > 10 ? " solo-pc" : ""}" style="left:${(r() * 100).toFixed(0)}%;top:${(r() * 100).toFixed(0)}%;font-size:${(10 + r() * 14).toFixed(0)}px;animation-delay:-${(r() * 2.4).toFixed(1)}s">✦</i>`)}
    </div>`,
  }),

  // 🎭 Carnaval: escenario con reflectores que barren, bola disco, confeti y serpentinas
  carnaval: () => ({
    css: "background:radial-gradient(90% 70% at 50% 100%,#7c2d12 0%,#4c0519 45%,#0a0410 100%)",
    html: `<div class="et et-carnaval">
      <style>
      .et-carnaval .foco{bottom:-10%;width:60vmax;height:120vmax;transform-origin:50% 100%;background:linear-gradient(to top,var(--c),transparent 70%);clip-path:polygon(45% 100%,55% 100%,100% 0,0 0);opacity:.35;mix-blend-mode:screen;animation:etBarre 7s ease-in-out infinite alternate}
      @keyframes etBarre{from{transform:rotate(-28deg)}to{transform:rotate(28deg)}}
      .et-carnaval .disco{left:50%;top:6%;width:70px;height:70px;margin-left:-35px;border-radius:50%;background:repeating-conic-gradient(#e2e8f0 0 10deg,#94a3b8 10deg 20deg),radial-gradient(circle,#fff,#64748b);box-shadow:0 0 40px 10px rgba(255,255,255,.35);animation:etGira 6s linear infinite}
      @keyframes etGira{to{transform:rotate(360deg)}}
      .et-carnaval .hilo{left:50%;top:0;width:2px;height:6%;background:#94a3b8}
      .et-carnaval .conf{top:-20px;width:8px;height:14px;border-radius:2px;animation:etConf linear infinite}
      @keyframes etConf{to{transform:translate(var(--dx),calc(100vh + 40px)) rotate(var(--g)) rotateY(720deg)}}
      .et-carnaval .serp{animation:etSerp 6s ease-in-out infinite alternate}
      @keyframes etSerp{to{transform:translateY(10px) rotate(4deg)}}
      .et-carnaval .masc{font-size:40px;bottom:6vh;animation:etFlota 3s ease-in-out infinite;filter:drop-shadow(0 0 14px #f59e0b)}
      </style>
      <i class="foco" style="left:5%;--c:rgba(245,158,11,.9)"></i><i class="foco" style="left:40%;--c:rgba(34,197,94,.8);animation-delay:-3s"></i><i class="foco solo-pc" style="left:72%;--c:rgba(236,72,153,.9);animation-delay:-5s"></i>
      <i class="hilo"></i><i class="disco"></i>
      ${regar(4, 15, (i) => `<svg class="serp solo-pc" viewBox="0 0 300 80" style="left:${i * 25}%;top:${2 + (i % 2) * 4}%;width:26%;animation-delay:-${i}s"><path d="M0 20 C 40 70 80 -10 120 40 S 200 70 240 20 S 280 10 300 40" fill="none" stroke="${["#f59e0b", "#22c55e", "#ec4899", "#38bdf8"][i]}" stroke-width="5" stroke-linecap="round"/></svg>`)}
      ${regar(46, 23, (i, r) => `<i class="conf${i > 26 ? " solo-pc" : ""}" style="left:${(r() * 100).toFixed(1)}%;background:${["#f59e0b", "#22c55e", "#ec4899", "#38bdf8", "#facc15", "#a855f7"][i % 6]};animation-duration:${(5 + r() * 7).toFixed(1)}s;animation-delay:-${(r() * 12).toFixed(1)}s;--dx:${((r() - .5) * 140).toFixed(0)}px;--g:${((r() - .5) * 900).toFixed(0)}deg"></i>`)}
      <i class="masc" style="left:10%">🎭</i><i class="masc" style="right:10%;animation-delay:-1.5s">🥁</i>
    </div>`,
  }),

  // 🎆 Año nuevo: ciudad de noche con ventanas que se prenden y fuegos artificiales que estallan
  anio_nuevo: () => ({
    css: "background:linear-gradient(180deg,#020617 0%,#1e1b4b 55%,#312e81 100%)",
    html: `<div class="et et-anio">
      <style>
      .et-anio .et-ven{animation:etVen 6s steps(1) infinite}
      @keyframes etVen{0%,40%{opacity:1}41%,70%{opacity:.15}71%{opacity:1}}
      .et-anio .fw{width:min(34vw,220px);height:min(34vw,220px);margin:calc(min(34vw,220px)/-2) 0 0 calc(min(34vw,220px)/-2);filter:drop-shadow(0 0 6px var(--c))}
      .et-anio .fw line{stroke:var(--c);stroke-width:2.6;stroke-linecap:round;stroke-dasharray:7 120;animation:etChispa var(--d) cubic-bezier(.2,.7,.3,1) infinite;animation-delay:var(--r)}
      .et-anio .fw circle{fill:#fff;animation:etFlash var(--d) ease-out infinite;animation-delay:var(--r)}
      @keyframes etChispa{0%,8%{stroke-dashoffset:7;opacity:0}10%{opacity:1}70%{opacity:1}100%{stroke-dashoffset:-44;opacity:0}}
      @keyframes etFlash{0%,8%{r:0;opacity:0}10%{r:6;opacity:1}25%{r:2;opacity:0}100%{opacity:0}}
      .et-anio .cohete{width:3px;height:40px;background:linear-gradient(to top,transparent,var(--c));border-radius:2px;animation:etCohete var(--d) ease-out infinite;animation-delay:var(--r)}
      @keyframes etCohete{0%{transform:translateY(55vh);opacity:1}9%{transform:translateY(0);opacity:1}10%,100%{opacity:0}}
      .et-anio .dorado{color:#facc15;text-shadow:0 0 10px #facc15}
      </style>
      ${estrellas(60, 91, 55)}
      ${regar(6, 33, (i, r) => {
        const x = (10 + r() * 80).toFixed(0), y = (12 + r() * 28).toFixed(0), c = ["#facc15", "#f472b6", "#22d3ee", "#a3e635", "#fb923c", "#c084fc"][i];
        const d = (3 + r() * 2).toFixed(1), ret = `-${(r() * 4).toFixed(1)}s`;
        const rayos = Array.from({ length: 16 }, (_, k) => { const a = (k / 16) * Math.PI * 2; return `<line x1="0" y1="0" x2="${(Math.cos(a) * 48).toFixed(1)}" y2="${(Math.sin(a) * 48).toFixed(1)}"/>`; }).join("");
        return `<svg class="fw${i > 3 ? " solo-pc" : ""}" viewBox="-50 -50 100 100" style="left:${x}%;top:${y}%;--c:${c};--d:${d}s;--r:${ret}">${rayos}<circle cx="0" cy="0" r="0"/></svg><i class="cohete${i > 3 ? " solo-pc" : ""}" style="left:${x}%;top:${y}%;--c:${c};--d:${d}s;--r:${ret}"></i>`;
      })}
      ${cae(16, 37, ["✦", "✧", "★", "·"], { min: 8, max: 18, dur: [8, 16] }).replace(/class="et-cae/g, 'class="dorado et-cae')}
      ${ciudad("#0b1023", "#fde68a")}
    </div>`,
  }),

  // 🌸 Primavera: amanecer, colinas, flores que se mecen, pétalos que caen y mariposas
  primavera: () => ({
    css: "background:linear-gradient(180deg,#bae6fd 0%,#fbcfe8 45%,#fef3c7 70%,#bbf7d0 100%)",
    html: `<div class="et et-prima">
      <style>
      .et-prima .et-cae{color:#f472b6;text-shadow:0 0 4px #fff}
      .et-prima .sol{left:12%;top:10%;width:90px;height:90px;border-radius:50%;background:radial-gradient(circle,#fffbeb,#fde68a 60%,#fbbf24);box-shadow:0 0 60px 20px rgba(253,230,138,.6)}
      .et-prima .nube{height:34px;border-radius:40px;background:rgba(255,255,255,.85);box-shadow:30px -14px 0 4px rgba(255,255,255,.85),60px 0 0 rgba(255,255,255,.85);animation:etDeriva linear infinite}
      .et-prima .flor{bottom:2vh;font-size:30px;transform-origin:50% 100%;animation:etMece 3.5s ease-in-out infinite alternate}
      @keyframes etMece{from{transform:rotate(-8deg)}to{transform:rotate(8deg)}}
      .et-prima .mari{font-size:26px;animation:etMari 14s ease-in-out infinite}
      .et-prima .mari span{display:inline-block;animation:etAlas .25s ease-in-out infinite alternate}
      @keyframes etAlas{to{transform:scaleX(.45)}}
      @keyframes etMari{0%{transform:translate(0,0)}25%{transform:translate(18vw,-8vh)}50%{transform:translate(34vw,4vh)}75%{transform:translate(12vw,10vh)}100%{transform:translate(0,0)}}
      </style>
      <i class="sol"></i>
      ${regar(4, 44, (i, r) => `<i class="nube" style="top:${(6 + r() * 20).toFixed(0)}%;width:${(70 + r() * 60).toFixed(0)}px;animation-duration:${(50 + r() * 40).toFixed(0)}s;animation-delay:-${(r() * 80).toFixed(0)}s"></i>`)}
      ${colinas("#86efac", "#4ade80", "#22c55e")}
      ${regar(12, 52, (i, r) => `<i class="flor${i > 7 ? " solo-pc" : ""}" style="left:${(2 + i * 8.2 + r() * 3).toFixed(1)}%;animation-delay:-${(r() * 3.5).toFixed(1)}s;font-size:${(24 + r() * 16).toFixed(0)}px">${["🌷", "🌼", "🌸", "🌻", "🌺"][i % 5]}</i>`)}
      ${cae(18, 63, ["🌸", "❀", "✿"], { min: 10, max: 20, dur: [10, 20] })}
      ${regar(3, 66, (i, r) => `<i class="mari${i ? " solo-pc" : ""}" style="left:${(10 + r() * 60).toFixed(0)}%;top:${(25 + r() * 30).toFixed(0)}%;animation-delay:-${(r() * 14).toFixed(0)}s"><span>🦋</span></i>`)}
    </div>`,
  }),

  // 🪁 Agosto, mes de las cometas: cielo con viento, nubes, cometas de colores que se mecen y líneas de viento
  cometas: () => ({
    css: "background:linear-gradient(180deg,#0ea5e9 0%,#7dd3fc 50%,#e0f2fe 85%,#bbf7d0 100%)",
    html: `<div class="et et-cometas">
      <style>
      .et-cometas .nube{height:40px;border-radius:40px;background:rgba(255,255,255,.9);box-shadow:34px -16px 0 6px rgba(255,255,255,.9),70px 0 0 rgba(255,255,255,.9);animation:etDeriva linear infinite}
      .et-cometas .cometa{transform-origin:50% 100%;animation:etCometa ease-in-out infinite alternate}
      .et-cometas .cometa svg{position:static;width:100%;height:auto}
      @keyframes etCometa{0%{transform:translate(0,0) rotate(-8deg)}50%{transform:translate(20px,-18px) rotate(6deg)}100%{transform:translate(-14px,10px) rotate(-3deg)}}
      .et-cometas .viento{height:2px;border-radius:2px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.9),transparent);animation:etViento linear infinite}
      @keyframes etViento{from{transform:translateX(-30vw)}to{transform:translateX(130vw)}}
      </style>
      ${regar(5, 74, (i, r) => `<i class="nube" style="top:${(8 + r() * 40).toFixed(0)}%;width:${(80 + r() * 80).toFixed(0)}px;animation-duration:${(26 + r() * 30).toFixed(0)}s;animation-delay:-${(r() * 50).toFixed(0)}s"></i>`)}
      ${regar(10, 77, (i, r) => `<i class="viento" style="top:${(10 + r() * 70).toFixed(0)}%;width:${(80 + r() * 160).toFixed(0)}px;animation-duration:${(3 + r() * 4).toFixed(1)}s;animation-delay:-${(r() * 6).toFixed(1)}s"></i>`)}
      ${regar(4, 83, (i, r) => { const c = [["#ef4444", "#facc15"], ["#22c55e", "#3b82f6"], ["#a855f7", "#f472b6"], ["#f97316", "#22d3ee"]][i]; return `<i class="cometa${i > 1 ? " solo-pc" : ""}" style="left:${[12, 58, 34, 80][i]}%;top:${[16, 10, 30, 26][i]}%;width:${(70 + r() * 40).toFixed(0)}px;animation-duration:${(3 + r() * 3).toFixed(1)}s;animation-delay:-${(r() * 3).toFixed(1)}s"><svg viewBox="0 0 100 220"><path d="M50 0 L95 50 L50 120 L5 50Z" fill="${c[0]}"/><path d="M50 0 L95 50 L50 60Z M50 60 L5 50 L50 120Z" fill="${c[1]}"/><path d="M50 120 C 40 140 60 155 48 175 C 38 190 58 200 50 220" fill="none" stroke="#1e293b" stroke-width="2"/>${[140, 165, 190].map((y, k) => `<path d="M${k % 2 ? 56 : 42} ${y} l8 -6 l0 12z" fill="${c[k % 2]}"/>`).join("")}</svg></i>`; })}
      ${colinas("#86efac", "#4ade80", "#16a34a")}
    </div>`,
  }),

  // 🦉 Noches de estudio (noviembre): cielo estrellado, estrellas fugaces, búho que parpadea y código que flota
  noches: () => ({
    css: "background:radial-gradient(90% 70% at 50% 0%,#1e3a8a 0%,#0f172a 55%,#020617 100%)",
    html: `<div class="et et-noches">
      <style>
      .et-noches .fugaz{width:120px;height:2px;background:linear-gradient(90deg,#fff,transparent);transform:rotate(-25deg);animation:etFugaz 6s ease-in infinite;opacity:0}
      @keyframes etFugaz{0%,80%{opacity:0;transform:translate(0,0) rotate(-25deg)}84%{opacity:1}100%{opacity:0;transform:translate(-40vw,20vh) rotate(-25deg)}}
      .et-noches .luna{right:10%;top:8%;width:80px;height:80px;border-radius:50%;box-shadow:-18px 10px 0 0 #fef3c7;filter:drop-shadow(0 0 20px rgba(254,243,199,.6))}
      .et-noches .rama{left:-2%;bottom:24vh;width:min(48vw,360px);height:16px;border-radius:8px;background:#3b2412;transform:rotate(-4deg)}
      .et-noches .buho{left:12%;bottom:calc(24vh + 10px);font-size:58px;animation:etFlota 4s ease-in-out infinite}
      .et-noches .parpado{position:absolute;left:12%;bottom:calc(24vh + 46px);width:62px;height:16px;background:transparent;animation:etParpado 5s steps(1) infinite}
      @keyframes etParpado{0%,94%{background:transparent}95%,98%{background:#3b2412}}
      .et-noches .cod{font:700 14px ui-monospace,monospace;color:#93c5fd;text-shadow:0 0 8px #3b82f6;animation:etSubeCod linear infinite;opacity:.7}
      @keyframes etSubeCod{from{transform:translateY(0);opacity:0}15%{opacity:.75}to{transform:translateY(-70vh);opacity:0}}
      .et-noches .lampara{right:6%;bottom:0;width:min(40vw,280px);height:50vh;background:radial-gradient(ellipse at 70% 100%,rgba(253,224,71,.22),transparent 65%)}
      </style>
      ${estrellas(110, 101, 80)}
      ${regar(3, 103, (i, r) => `<i class="fugaz" style="left:${(50 + r() * 45).toFixed(0)}%;top:${(5 + r() * 25).toFixed(0)}%;animation-delay:-${(i * 2.1).toFixed(1)}s;animation-duration:${(6 + r() * 4).toFixed(1)}s"></i>`)}
      <i class="luna"></i><i class="lampara"></i>
      ${regar(12, 107, (i, r) => `<i class="cod${i > 7 ? " solo-pc" : ""}" style="left:${(30 + r() * 65).toFixed(0)}%;bottom:${(r() * 20).toFixed(0)}%;animation-duration:${(10 + r() * 10).toFixed(1)}s;animation-delay:-${(r() * 20).toFixed(1)}s">${["</>", "{ }", "=>", "def", "01", "fn()", "#", ";"][i % 8]}</i>`)}
      ${colinas("#0b1226", "#070c1b", "#030712")}
      <i class="rama"></i><i class="buho">🦉</i><i class="parpado"></i>
    </div>`,
  }),
};

/** Escena animada de una etapa del año (o null). */
export function escenaTemporada(id) {
  const e = ESCENAS[id];
  if (!e) return null;
  const { css, html } = e();
  return { css, html: `<style>${BASE}</style>${html}` };
}

export const ESCENAS_TEMPORADA = Object.keys(ESCENAS);
