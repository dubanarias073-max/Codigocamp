// Intérprete de comandos de la terminal de Trabajo.
// Es una shell «de verdad» sobre el proyecto: comillas, variables, comodines, pipes (|), encadenado (; && ||)
// y redirecciones (> >>). Los comandos actúan sobre los archivos reales del proyecto (el sistema de archivos virtual).
// No toca el DOM: la terminal le pasa una «sesión» con funciones para escribir y leer.
import { color, quitarAnsi } from "./ansi.js";
import { buscarArchivoApp, moduloDeArchivo } from "./servidorpy.js";
import { activar as activarVenv, almacenDeVenv, crearVenv, desactivar as desactivarVenv, esVenv, rutaActivacion } from "./venv.js";
import * as FS from "./fs.js";
import { ejecutarGit } from "./git.js";
import { esMarcador, leerMarcador, formatoBytes } from "./archivos.js";
import { LEE_ENTRADA } from "./entradateclado.js";
import * as BASH from "./bash.js";
import { instalarComandos } from "./comandos-extra.js";
import { instalarServidoresDev } from "./servidores-dev.js";
import { archivosParaServidor, necesitaServidor } from "./pyservidor.js";
import { importarEn } from "./importar.js";
import { comandoSqlite } from "./sqlite.js";
import { ClienteBD, comandoMysql, comandoPuente } from "./bd.js";
import { comandoMongo, comandoPsql, comandoRedis } from "./bdclientes.js";

// ---------------------------------------------------------------- análisis ----
function expandirVariable(linea, i, vars) {
  // linea[i] === "$"
  const resto = linea.slice(i + 1);
  let m = /^\{([A-Za-z_]\w*)\}/.exec(resto) || /^([A-Za-z_]\w*)/.exec(resto);
  if (m) return [vars[m[1]] ?? "", m[0].length + 1];
  if (resto[0] === "?") return [String(vars["?"] ?? 0), 2];
  return ["$", 1];
}

/** Divide una línea en palabras y operadores. Devuelve { tokens } o { error }. */
export function tokenizar(linea, vars = {}) {
  const tokens = [];
  let actual = null;
  const cerrar = () => { if (actual) { tokens.push({ t: "w", v: actual.v, glob: actual.glob }); actual = null; } };
  const anadir = (txt, glob = false) => { actual ??= { v: "", glob: false }; actual.v += txt; if (glob) actual.glob = true; };
  let i = 0;
  while (i < linea.length) {
    const c = linea[i];
    if (c === "'") {
      const j = linea.indexOf("'", i + 1);
      if (j < 0) return { error: "comillas simples sin cerrar" };
      anadir(linea.slice(i + 1, j));
      i = j + 1;
    } else if (c === '"') {
      let j = i + 1;
      let txt = "";
      while (j < linea.length && linea[j] !== '"') {
        if (linea[j] === "\\" && '"\\$`'.includes(linea[j + 1] ?? "\0")) { txt += linea[j + 1]; j += 2; }
        else if (linea[j] === "$") { const [v, largo] = expandirVariable(linea, j, vars); txt += v; j += largo; }
        else { txt += linea[j]; j += 1; }
      }
      if (j >= linea.length) return { error: "comillas dobles sin cerrar" };
      anadir(txt);
      i = j + 1;
    } else if (c === "\\") {
      anadir(linea[i + 1] ?? "");
      i += 2;
    } else if (c === "$") {
      const [v, largo] = expandirVariable(linea, i, vars);
      anadir(v);
      i += largo;
    } else if (/\s/.test(c)) {
      cerrar();
      i += 1;
    } else if (c === "#" && !actual) {
      break;
    } else if (c === "&" || c === "|" || c === ";" || c === ">" || c === "<") {
      cerrar();
      const doble = linea.slice(i, i + 2);
      if (doble === "&&" || doble === "||" || doble === ">>") { tokens.push({ t: "op", v: doble }); i += 2; }
      else if (c === "&") return { error: "los procesos en segundo plano (&) no están disponibles" };
      else { tokens.push({ t: "op", v: c }); i += 1; }
    } else {
      anadir(c, c === "*" || c === "?");
      i += 1;
    }
  }
  cerrar();
  return { tokens };
}

/** Agrupa los tokens en [{ conector, etapas: [{ palabras, redir }] }]. */
function analizar(tokens) {
  const lista = [];
  let conector = ";";
  let etapas = [{ palabras: [], redir: null }];
  const vacia = (e) => !e.palabras.length;
  for (let i = 0; i < tokens.length; i += 1) {
    const tk = tokens[i];
    const etapa = etapas[etapas.length - 1];
    if (tk.t === "w") etapa.palabras.push(tk);
    else if (tk.v === "|") {
      if (vacia(etapa)) return { error: "error de sintaxis cerca de «|»" };
      etapas.push({ palabras: [], redir: null });
    } else if (tk.v === "<") {
      const origen = tokens[i + 1];
      if (!origen || origen.t !== "w") return { error: "error de sintaxis: falta el archivo después de «<»" };
      etapa.desde = origen;
      i += 1;
    } else if (tk.v === ">" || tk.v === ">>") {
      const destino = tokens[i + 1];
      if (!destino || destino.t !== "w") return { error: `error de sintaxis: falta el archivo después de «${tk.v}»` };
      etapa.redir = { anexar: tk.v === ">>", palabra: destino };
      i += 1;
    } else {
      if (vacia(etapa)) return { error: `error de sintaxis cerca de «${tk.v}»` };
      lista.push({ conector, etapas });
      conector = tk.v;
      etapas = [{ palabras: [], redir: null }];
    }
  }
  const ultima = etapas[etapas.length - 1];
  if (vacia(ultima)) {
    if (etapas.length > 1 || ultima.redir || (conector !== ";" && lista.length)) return { error: "error de sintaxis: línea incompleta" };
  } else lista.push({ conector, etapas });
  return { lista };
}

// ------------------------------------------------------------------ utilidades ----
const NO_EXISTE = "No existe el archivo o el directorio";
const sinColor = (t) => quitarAnsi(t);
const largoVisible = (t) => sinColor(t).length;
const nombreDir = (n) => color.azul(n);

/** Acomoda nombres en columnas como hace `ls`. */
export function enColumnas(nombres, ancho = 80) {
  if (!nombres.length) return "";
  const anchos = nombres.map(largoVisible);
  for (let cols = Math.min(nombres.length, Math.max(1, Math.floor(ancho / 3))); cols >= 1; cols -= 1) {
    const filas = Math.ceil(nombres.length / cols);
    const anchoCol = [];
    for (let c = 0; c < cols; c += 1) {
      let max = 0;
      for (let f = 0; f < filas; f += 1) { const k = c * filas + f; if (k < nombres.length) max = Math.max(max, anchos[k]); }
      anchoCol.push(max + 2);
    }
    if (cols > 1 && anchoCol.reduce((a, b) => a + b, 0) - 2 > ancho) continue;
    const lineas = [];
    for (let f = 0; f < filas; f += 1) {
      let linea = "";
      for (let c = 0; c < cols; c += 1) {
        const k = c * filas + f;
        if (k >= nombres.length) continue;
        linea += nombres[k] + (c < cols - 1 ? " ".repeat(anchoCol[c] - anchos[k]) : "");
      }
      lineas.push(linea.trimEnd());
    }
    return lineas.join("\n");
  }
  return nombres.join("\n");
}

/** Ruta de `hasta` vista desde la carpeta `desde` (ambas relativas a la raíz del proyecto). */
export function relativa(desde, hasta) {
  const a = desde.split("/").filter(Boolean);
  const b = hasta.split("/").filter(Boolean);
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
  return [...Array(a.length - i).fill(".."), ...b.slice(i)].join("/") || ".";
}

/** Comando que escribe «Ejecutar» para un archivo, o null si se abre en la vista previa. */
export function comandoParaArchivo(ruta, cwd = "") {
  const r = relativa(cwd, ruta);
  const base = FS.nombreBase(ruta).replace(/\.[^.]+$/, "");
  const salida = relativa(cwd, FS.unir(FS.carpetaDe(ruta), base));
  const bin = salida.startsWith("..") ? salida : `./${salida}`;
  const nombre = FS.nombreBase(ruta).toLowerCase();
  const dirRel = relativa(cwd, FS.carpetaDe(ruta)) || ".";
  if (nombre === "dockerfile") {
    const tag = (FS.nombreBase(FS.carpetaDe(ruta)) || "miapp").toLowerCase().replace(/[^a-z0-9_.-]+/g, "-").replace(/^[^a-z0-9]+/, "") || "miapp";
    return `docker build -t ${tag} -f ${r} ${dirRel} && docker run --rm ${tag}`;
  }
  if (/^(docker-)?compose\.ya?ml$/.test(nombre)) return `${dirRel === "." ? "" : `cd ${dirRel} && `}docker compose up -d && docker compose ps`;
  switch (FS.extension(ruta)) {
    case "js": case "mjs": case "cjs": return `node ${r}`;
    case "ts": return `ts-node ${r}`;
    case "py": return `python ${r}`;
    case "java": return `java ${r}`;
    case "c": return `gcc ${r} -o ${salida} && ${bin}`;
    case "cpp": case "cc": return `g++ ${r} -o ${salida} && ${bin}`;
    case "cs": return `dotnet run ${r}`;
    case "php": return `php ${r}`;
    case "go": return `go run ${r}`;
    case "rs": return `rustc ${r} -o ${salida} && ${bin}`;
    case "swift": return `swift ${r}`;
    case "kt": return `kotlinc ${r} -include-runtime -d ${salida}.jar && java -jar ${salida}.jar`;
    case "rb": return `ruby ${r}`;
    case "sql": return `sqlite3 ${r}`;
    case "sh": case "bash": return `bash ${r}`;
    case "lua": return `lua ${r}`;
    case "pl": return `perl ${r}`;
    case "r": return `Rscript ${r}`;
    case "scala": return `scala ${r}`;
    case "hs": return `runghc ${r}`;
    case "exs": return `elixir ${r}`;
    case "jl": return `julia ${r}`;
    case "groovy": return `groovy ${r}`;
    case "cr": return `crystal ${r}`;
    case "nim": return `nim ${r}`;
    case "ml": return `ocaml ${r}`;
    case "d": return `rdmd ${r}`;
    case "pas": return `fpc ${r}`;
    case "zig": return `zig ${r}`;
    case "lisp": return `sbcl ${r}`;
    case "ex": return `elixir ${r}`;
    default: return null;
  }
}

const LENGUAJE_SERVIDOR = { java: "java", c: "c", cpp: "cpp", cc: "cpp", cs: "csharp", php: "php", go: "go", rs: "rust", swift: "swift", kt: "kotlin", rb: "ruby",
lua: "lua", pl: "perl", r: "r", scala: "scala", hs: "haskell", exs: "elixir", ex: "elixir", jl: "julia", groovy: "groovy", cr: "crystal", nim: "nim", ml: "ocaml", d: "d", pas: "pascal", zig: "zig", lisp: "lisp" };
const NO_DISPONIBLE = ["apt", "apt-get", "brew", "sudo", "curl", "wget", "ssh", "make", "cmake", "composer", "gem", "bundle", "chown", "top"];

export const NOMBRES_COMANDOS = [
  "cat", "cd", "clear", "cls", "code", "cp", "date", "echo", "env", "exit", "export", "find", "gcc", "g++", "gh", "git", "go", "grep", "head", "help",
  "history", "true", "false", "printf", "docker", "docker-compose", "test", "read", "alias", "unalias", "unset", "let", "expr", "shift", "local", "break", "continue", "return", "seq", "sleep", "sort", "uniq", "cut", "tr", "sed", "awk", "rev", "tac", "nl", "basename", "dirname", "tee", "diff", "xargs", "time", "du", "stat", "chmod", "bash", "sh", "nano", "vim", "less", "more", "man", "cal", "uname", "lua", "lua5.4", "luajit", "perl", "Rscript", "scala", "scala-cli", "runghc", "runhaskell", "ghc", "elixir", "julia", "groovy", "crystal", "nim", "ocaml", "rdmd", "dmd", "ldc2", "fpc", "zig", "sbcl", "clisp", "java", "javac", "kotlinc", "ls", "vite", "mkdir", "mv", "node", "npm", "npx", "php", "pip", "pip3", "pwd", "python", "python3", "django-admin", "rm", "rmdir", "ruby", "run", "rustc", "sqlite3", "mysql", "mariadb", "psql", "mongosh", "mongo", "redis-cli", "bd-puente",
  "swift", "tail", "tree", "touch", "ts-node", "wc", "whoami", "dotnet", "py", "dir", "type", "ll", "virtualenv", "deactivate", "source", "which", "where", "fastapi", "uvicorn", "flask",
];

const AYUDA = [
  color.negrita("Terminal de CódigoCamp") + " — trabaja sobre los archivos de tu proyecto (/workspace).",
  "",
  color.azul("Archivos") + "   ls  cd  pwd  cat  touch  mkdir  rm  rmdir  mv  cp  tree  find  head  tail  wc  grep  echo  code <archivo>",
  color.azul("Shell") + "      comillas, $VARIABLES, comodines (*.js), pipes ( | ), encadenar ( && ; || ) y redirigir ( > >> )",
  color.azul("Git") + "        git init | status | add | commit -m | log | diff | restore | branch | switch -c | remote | push · git clone <url> [carpeta|.]",
  color.azul("GitHub") + "     gh auth login | status | logout  (git push abre «Iniciar sesión con GitHub» si hace falta)",
  color.azul("Ejecutar") + "   node archivo.js      python archivo.py      ts-node archivo.ts",
  color.azul("Bases") + "      sqlite3 tienda.db (consola; .help) · sqlite3 tienda.db < esquema.sql · mysql -u root mi_base (MySQL/XAMPP) · psql -U postgres · mongosh · redis-cli · bd-puente (si CódigoCamp está en internet)",
  color.azul("Paquetes") + "   pip install numpy      npm install dayjs react bootstrap… (se usan con import)      npm run <script>      npm init -y",
  color.azul("APIs") + "       fastapi dev main.py · uvicorn main:app --reload · flask --app app run --debug   (la vista previa abre http://127.0.0.1:8000/docs)",
  color.azul("venv") + "       python -m venv .venv → source .venv/bin/activate (o .venv\\Scripts\\activate) → pip install … → deactivate",
  color.azul("React") + "      npm create vite@latest mi-app -- --template react   (o react-ts, vanilla, preact) → cd mi-app → npm run dev",
  color.azul("Servidores") + " node server.js (Express/http) · nodemon app.js · node --watch · npm start/run dev · yarn/pnpm dev · php -S localhost:8000\n" +
  "            python -m http.server · npx serve · http-server · live-server · npx expo start (web + celular con Expo Go)\n" +
  "            Con Docker: next dev · ng serve · nuxi dev · astro dev · php artisan serve · rails s · mvn spring-boot:run · go run (web) · dotnet run (web)\n" +
  "            Todos aparecen en el panel PUERTOS (junto a TERMINAL) y se abren en la vista previa.",
  "            go run · php · ruby · swift · java Archivo.java · gcc/g++ archivo -o prog && ./prog · rustc · kotlinc   (se ejecutan en el servidor)",
  color.azul("Docker") + "     docker build -t app . · docker run --rm app · docker run -d -p 8080:80 app · docker ps · logs · exec · stop · rm · docker compose up -d | ps | logs | down",
  color.azul("Varios") + "     pega varias líneas y se ejecutan en orden · printf 'Ana\\n17\\n' | python pide.py",
  color.azul("Atajos") + "     Ctrl+Ñ abrir/cerrar · Ctrl+Shift+Ñ terminal nueva · ↑/↓ historial · Ctrl+R buscar en el historial · Tab completar · Ctrl+C cancelar · Ctrl+L limpiar · Ctrl+A/E inicio/fin · Ctrl+U/K/W borrar · Ctrl+D salir",
  color.azul("Bash") + "       for/while/until/if/case, funciones f() { … }, $((2+3)), $(comando), $1 $# $@, ${var^^}, [ -f x ], read, alias, bash script.sh, ./script.sh",
  color.azul("Filtros") + "    sort · uniq · cut · tr · sed · awk · seq · rev · tac · nl · tee · diff · xargs · basename · dirname · du · time · sleep",
  "",
  color.gris("No es un sistema operativo real: sudo, curl, ssh y editores de terminal no están disponibles (Docker sí: corre en el servidor)."),
].join("\n");

// ----------------------------------------------------------------------- shell ----
export class Shell {
  /**
   * @param {object} o
   * @param {()=>object} o.proyecto   devuelve el proyecto actual { files, folders, git }
   * @param {(info?:object)=>void} o.cambio   se llama tras modificar archivos o Git
   * @param {string} o.usuario
   * @param {(ruta:string)=>void} o.abrir     abre un archivo en el editor (comando `code`)
   * @param {object} o.ejecutores   { node, python, ts, servidor, sql } (ver ejecucion.js)
   */
  constructor({ proyecto, cambio = () => {}, usuario = "estudiante", abrir = () => {}, ejecutores = {}, ahora = () => new Date(), github = null, paquetes = null,
    importar = (origen, opciones) => importarEn(this.proyecto(), origen, opciones), leerArchivo = null, subirArchivo = null, abrirVista = null, bd = null, gitReal = null, abrirUrl = null, credencialGitHub = null, pyServidor = null }) {
    Object.assign(this, { proyecto, cambio, usuario, abrir, ejecutores, ahora, github, paquetes, importar, leerArchivo, subirArchivo, abrirVista, abrirUrl, credencialGitHub, pyServidor });
    this.bd = bd ?? new ClienteBD();
    this.gitReal = gitReal; // () => Promise<MotorGit>: Git de verdad (isomorphic-git)
    this.tokenGitHub = null; // solo en memoria: se pierde al recargar la página y no se guarda en ningún sitio
  }

  nuevaSesion(extra = {}) {
    return { cwd: "", anterior: "", historial: [], binarios: {}, vars: { "?": 0 }, columnas: 80, senal: undefined,
      out: () => {}, err: () => {}, leerLinea: async () => null, limpiar: () => {}, cerrar: () => {}, ...extra };
  }

  /** ¿Falta texto para completar la línea? (for sin done, comillas abiertas…): la terminal pide más con «>». */
  incompleta(texto) { return BASH.incompleta(texto); }

  /** Ejecuta una línea (o un script) completa: bloques for/while/if/case, funciones y expansiones como bash. */
  async ejecutar(linea, sesion) {
    sesion.funciones ??= {};
    sesion.nivel = (sesion.nivel ?? 0) + 1;
    try {
      if (sesion.nivel > 60) { sesion.err("bash: demasiada recursión (¿una función que se llama a sí misma sin parar?)\n"); return (sesion.vars["?"] = 1); }
      let codigo = sesion.vars["?"] ?? 0;
      for (const s of BASH.sentencias(linea)) {
        if (sesion.senal?.aborted || sesion.control) break;
        codigo = await this.#sentencia(s, sesion);
        sesion.vars["?"] = codigo;
      }
      return codigo;
    } finally { sesion.nivel -= 1; }
  }

  /** Salida de un comando como texto (para $(…) y `…`): corre en una subshell. */
  async capturar(cmd, sesion) {
    let buffer = "";
    const sub = Object.create(sesion);
    sub.vars = { ...sesion.vars };
    sub.out = (t) => { buffer += t; };
    sub.control = null;
    await this.ejecutar(cmd, sub);
    return buffer;
  }

  async #bucle(sesion, cuerpo, paso) {
    // Devuelve "romper" para salir del bucle. break/continue N se propagan a los bucles de afuera.
    const codigo = await this.ejecutar(cuerpo, sesion);
    paso.codigo = codigo;
    const c = sesion.control;
    if (c && (c.tipo === "break" || c.tipo === "continue")) {
      if (c.n > 1) { c.n -= 1; return "romper"; }
      sesion.control = null;
      return c.tipo === "break" ? "romper" : "seguir";
    }
    if (c) return "romper";   // return / exit
    if (++paso.vueltas % 200 === 0) await new Promise((r) => setTimeout(r, 0));   // la página no se congela
    if (paso.vueltas > 100000) { sesion.err("bash: el bucle dio más de 100 000 vueltas: se detuvo (¿falta cambiar la condición?)\n"); return "romper"; }
    return sesion.senal?.aborted ? "romper" : "seguir";
  }

  async #palabras(texto, sesion) {
    const exp = await BASH.expandirLinea(texto, sesion.vars, (c) => this.capturar(c, sesion));
    const vars = { ...sesion.vars, PWD: FS.rutaAbsoluta(sesion.cwd), HOME: FS.RAIZ, USER: this.usuario };
    const lex = tokenizar(exp, vars);
    if (lex.error) throw new Error(lex.error);
    return this.#expandir(lex.tokens.filter((t) => t.t === "w"), sesion);
  }

  async #sentencia(texto, sesion) {
    const a = BASH.analizar(texto);
    const paso = { codigo: 0, vueltas: 0 };
    try {
      switch (a.tipo) {
        case "error": sesion.err(`bash: ${a.error}\n`); return 2;
        case "funcion": sesion.funciones[a.nombre] = a.cuerpo; return 0;
        case "grupo": return await this.ejecutar(a.cuerpo, sesion);
        case "aritmetica": {
          const exp = await BASH.expandirLinea(a.expr, sesion.vars, (c) => this.capturar(c, sesion));
          return BASH.aritmetica(exp.replace(/\$\{?([A-Za-z_]\w*)\}?/g, (_, n) => sesion.vars[n] ?? "0"), sesion.vars) !== "0" ? 0 : 1;
        }
        case "for": {
          const lista = await this.#palabras(a.lista, sesion);
          for (const w of lista) {
            sesion.vars[a.variable] = w;
            if ((await this.#bucle(sesion, a.cuerpo, paso)) === "romper") break;
          }
          return paso.codigo;
        }
        case "forc": {
          const v = sesion.vars;
          if (a.ini) BASH.aritmetica(a.ini, v);
          while (!a.cond || BASH.aritmetica(a.cond, v) !== "0") {
            if ((await this.#bucle(sesion, a.cuerpo, paso)) === "romper") break;
            if (a.paso) BASH.aritmetica(a.paso, v);
          }
          return paso.codigo;
        }
        case "while": case "until": {
          for (;;) {
            const c = await this.ejecutar(a.cond, sesion);
            if (sesion.control || sesion.senal?.aborted) break;
            if ((c === 0) !== (a.tipo === "while")) break;
            if ((await this.#bucle(sesion, a.cuerpo, paso)) === "romper") break;
          }
          return paso.codigo;
        }
        case "if": {
          for (const r of a.ramas) {
            const c = await this.ejecutar(r.cond, sesion);
            if (sesion.control) return c;
            if (c === 0) return await this.ejecutar(r.cuerpo, sesion);
          }
          return a.otro !== null ? await this.ejecutar(a.otro, sesion) : 0;
        }
        case "case": {
          const [w = ""] = await this.#palabras(a.palabra, sesion);
          for (const c of a.casos) {
            for (const p of c.patrones) {
              const [pat = ""] = (await BASH.expandirLinea(p, sesion.vars, (x) => this.capturar(x, sesion))).split(/\s+/);
              if (BASH.coincidePatron(w, pat.replace(/^["']|["']$/g, ""))) return await this.ejecutar(c.cuerpo, sesion);
            }
          }
          return 0;
        }
        default: {
          const exp = await BASH.expandirLinea(a.texto, sesion.vars, (c) => this.capturar(c, sesion));
          return await this.#simple(exp, sesion);
        }
      }
    } catch (e) {
      sesion.err(`bash: ${e.message}\n`);
      return 1;
    }
  }

  /** Una sentencia sin bloques: comandos con | && || y redirecciones. */
  async #simple(linea, sesion) {
    const vars = { ...sesion.vars, PWD: FS.rutaAbsoluta(sesion.cwd), HOME: FS.RAIZ, USER: this.usuario };
    const lex = tokenizar(linea, vars);
    if (lex.error) { sesion.err(`bash: ${lex.error}\n`); return (sesion.vars["?"] = 2); }
    if (!lex.tokens.length) return sesion.vars["?"];
    const ast = analizar(lex.tokens);
    if (ast.error) { sesion.err(`bash: ${ast.error}\n`); return (sesion.vars["?"] = 2); }
    let codigo = 0;
    for (const { conector, etapas } of ast.lista) {
      if (sesion.senal?.aborted || sesion.control) break;
      if (conector === "&&" && codigo !== 0) continue;
      if (conector === "||" && codigo === 0) continue;
      codigo = await this.#tuberia(etapas, sesion);
      sesion.vars["?"] = codigo;
    }
    return codigo;
  }

  async #comandoTexto(texto, io) {
    const sub = Object.create(io.sesion);
    sub.out = io.out; sub.err = io.err;
    const codigo = await this.ejecutar(texto, sub);
    if (sub.cwd !== io.sesion.cwd) { io.sesion.anterior = io.sesion.cwd; io.sesion.cwd = sub.cwd; }
    return codigo;
  }

  /** Llama una función de la shell con $1…$9, $#, $@ propios (el resto de variables se comparte, como en bash). */
  async #llamarFuncion(cuerpo, args, io) {
    const v = io.sesion.vars;
    const guardados = {};
    for (const n of ["#", ...Array.from({ length: 20 }, (_, i) => String(i + 1))]) guardados[n] = v[n];
    for (let i = 0; i < 20; i += 1) { if (i < args.length) v[String(i + 1)] = args[i]; else delete v[String(i + 1)]; }
    v["#"] = String(args.length);
    const sub = Object.create(io.sesion);
    sub.out = io.out; sub.err = io.err; sub.control = null;
    try {
      let codigo = await this.ejecutar(cuerpo, sub);
      if (sub.control?.tipo === "return") codigo = sub.control.codigo;
      else if (sub.control?.tipo === "exit") io.sesion.control = sub.control;
      if (sub.cwd !== io.sesion.cwd) { io.sesion.anterior = io.sesion.cwd; io.sesion.cwd = sub.cwd; }
      return codigo;
    } finally {
      for (const [n, x] of Object.entries(guardados)) { if (x === undefined) delete v[n]; else v[n] = x; }
    }
  }

  /** Ejecuta un script .sh del proyecto: en una subshell (bash archivo.sh, ./archivo.sh) o en la actual (source). */
  async correrScript(rutaScript, args, io, { mismaSesion = false } = {}) {
    const py = io.py();
    const texto = py.files[rutaScript];
    if (texto === undefined || esMarcador(texto)) { io.err(`bash: ${relativa(io.sesion.cwd, rutaScript)}: ${NO_EXISTE}\n`); return 127; }
    const sub = Object.create(io.sesion);
    if (!mismaSesion) { sub.vars = { ...io.sesion.vars }; sub.funciones = { ...(io.sesion.funciones ?? {}) }; sub.alias = { ...(io.sesion.alias ?? {}) }; }
    sub.out = io.out; sub.err = io.err; sub.control = null;
    const v = sub.vars;
    const guardados = mismaSesion ? Object.fromEntries(["0", "#", ...Array.from({ length: 20 }, (_, i) => String(i + 1))].map((n) => [n, v[n]])) : null;
    v["0"] = relativa(io.sesion.cwd, rutaScript);
    for (let i = 0; i < 20; i += 1) { if (i < args.length) v[String(i + 1)] = args[i]; else delete v[String(i + 1)]; }
    v["#"] = String(args.length);
    try {
      let codigo = await this.ejecutar(texto.replace(/^#!.*\n/, ""), sub);
      if (sub.control?.tipo === "exit" || sub.control?.tipo === "return") codigo = sub.control.codigo;
      if (mismaSesion) {   // source: lo que cambió (cd, venv, variables nuevas…) queda en tu terminal
        for (const k of Object.keys(sub)) if (!["out", "err", "control", "nivel"].includes(k)) io.sesion[k] = sub[k];
      }
      return codigo;
    } finally {
      if (guardados) for (const [n, x] of Object.entries(guardados)) { if (x === undefined) delete v[n]; else v[n] = x; }
    }
  }

  #expandir(palabras, sesion) {
    const py = this.proyecto();
    const salida = [];
    for (const p of palabras) {
      if (p.glob) {
        const coinciden = FS.expandirComodin(py, sesion.cwd, p.v);
        salida.push(...(coinciden.length ? coinciden : [p.v]));
      } else salida.push(p.v);
    }
    return salida;
  }

  async #tuberia(etapas, sesion) {
    let entrada = null;
    let codigo = 0;
    for (let i = 0; i < etapas.length; i += 1) {
      const etapa = etapas[i];
      const ultima = i === etapas.length - 1;
      const argv = this.#expandir(etapa.palabras, sesion);
      let buffer = "";
      let destino = null;
      if (etapa.redir) {
        const [d] = this.#expandir([etapa.redir.palabra], sesion);
        const ruta = FS.resolver(sesion.cwd, d);
        if (ruta === null || ruta === "") { sesion.err(`bash: ${d}: ${ruta === "" ? "Es un directorio" : "Ruta fuera del proyecto o con nombre no válido"}\n`); return 1; }
        destino = { ruta, anexar: etapa.redir.anexar, texto: d };
      }
      if (etapa.desde) {
        const [o] = this.#expandir([etapa.desde], sesion);
        const r = FS.resolver(sesion.cwd, o);
        const py = this.proyecto();
        if (r === null || !FS.tieneArchivo(py, r)) { sesion.err(`bash: ${o}: ${NO_EXISTE}\n`); return 1; }
        if (esMarcador(py.files[r])) { sesion.err(`bash: ${o}: es un archivo binario\n`); return 1; }
        entrada = py.files[r];
      }
      const alTerminal = ultima && !destino;
      const senal = sesion.senal; // la de ESTE comando: si se cancela, lo que llegue tarde se descarta
      const io = {
        sesion, entrada, py: () => this.proyecto(), aTerminal: alTerminal,
        out: (t) => { if (senal?.aborted) return; if (alTerminal) sesion.out(t); else buffer += t; },
        err: (t) => { if (!senal?.aborted) sesion.err(t); },
      };
      codigo = await this.#comando(argv, io);
      if (destino) {
        const r = FS.escribirArchivo(this.proyecto(), destino.ruta, buffer, { anexar: destino.anexar });
        if (!r.ok) { sesion.err(`bash: ${destino.texto}: ${r.error}\n`); codigo = 1; } else this.cambio({ origen: "terminal" });
        buffer = "";
      }
      entrada = buffer;
      if (sesion.senal?.aborted) break;
    }
    return codigo;
  }

  async #comando(argv, io) {
    // X=5 (asignación) y X=5 comando (variable solo para ese comando)
    let k = 0;
    const asign = {};
    while (k < argv.length && /^[A-Za-z_]\w*=/.test(argv[k])) { const i = argv[k].indexOf("="); asign[argv[k].slice(0, i)] = argv[k].slice(i + 1); k += 1; }
    if (k === argv.length) { Object.assign(io.sesion.vars, asign); return 0; }
    if (k) {
      const viejos = {};
      for (const n of Object.keys(asign)) viejos[n] = io.sesion.vars[n];
      Object.assign(io.sesion.vars, asign);
      try { return await this.#comando(argv.slice(k), io); }
      finally { for (const [n, v] of Object.entries(viejos)) { if (v === undefined) delete io.sesion.vars[n]; else io.sesion.vars[n] = v; } }
    }
    // alias (alias ll='ls -la')
    const al = io.sesion.alias?.[argv[0]];
    if (al !== undefined && !io.enAlias) {
      const extra = argv.slice(1).map((x) => `'${x.replace(/'/g, "'\\''")}'`).join(" ");
      return this.#comandoTexto(`${al} ${extra}`, io);
    }
    const [nombre, ...a] = argv;
    if (nombre === undefined) return 0;
    // Funciones definidas con nombre() { … }
    const cuerpo = io.sesion.funciones?.[nombre];
    if (cuerpo !== undefined) return this.#llamarFuncion(cuerpo, a, io);
    const fn = COMANDOS[nombre];
    try {
      if (fn) return (await conCancelacion(fn.call(this, a, io), io.sesion.senal)) ?? 0;
      const venv = rutaActivacion(nombre, this.proyecto(), io.sesion.cwd);
      if (venv !== null) return this.#activarVenv(venv, io);
      if (nombre.includes("/")) return await this.#ejecutarBinario(nombre, io, a);
      if (NO_DISPONIBLE.includes(nombre)) {
        io.err(`${nombre}: no está disponible en esta terminal.\nEs una terminal del navegador (no un sistema operativo): trabaja con tus archivos y ejecuta node, python, git y más. Escribe help.\n`);
        return 127;
      }
      io.err(`bash: ${nombre}: orden no encontrada. Escribe help para ver los comandos.\n`);
      return 127;
    } catch (error) {
      if (error?.name === "AbortError") return 130;
      io.err(`${nombre}: error inesperado: ${error?.message || error}\n`);
      return 1;
    }
  }

  #activarVenv(dir, io) {
    activarVenv(io.sesion, dir);
    io.out(`\x1b[90mEntorno virtual «${FS.nombreBase(dir)}» activado: pip install instala aquí y python usa sus paquetes. Escribe deactivate para salir.\x1b[0m\n`);
    return 0;
  }

  /** Paquetes de pip de la sesión: los del entorno virtual activo (o null = el Python global). */
  almacenVenv(io) {
    const { sesion } = io;
    if (!sesion.venv) return null;
    const py = this.proyecto();
    if (!esVenv(py, sesion.venv)) { desactivarVenv(sesion); return null; }
    return almacenDeVenv(py, sesion.venv, () => this.cambio({ origen: "terminal" }));
  }

  async #ejecutarBinario(nombre, io, args = []) {
    const { sesion } = io;
    const ruta = FS.resolver(sesion.cwd, nombre);
    const salida = ruta !== null ? sesion.binarios[ruta] : undefined;
    if (salida === undefined && ruta !== null && FS.tieneArchivo(this.proyecto(), ruta)) {
      const texto = this.proyecto().files[ruta] ?? "";
      if (/\.(sh|bash)$/i.test(ruta) || /^#!.*\b(ba)?sh\b/.test(texto)) return this.correrScript(ruta, args, io);
      const otro = /^#!.*\b(python3?|node)\b/.exec(texto)?.[1];
      if (otro) return this.#comando([otro.replace(/3$/, ""), nombre, ...args], io);
    }
    if (salida === undefined) {
      io.err(`bash: ${nombre}: ${ruta !== null && FS.tieneArchivo(this.proyecto(), ruta) ? "Permiso denegado (no es un programa compilado)" : NO_EXISTE}\n`);
      return ruta !== null && FS.tieneArchivo(this.proyecto(), ruta) ? 126 : 127;
    }
    if (salida.diferido) return enServidor(this, io, salida.diferido.lenguaje, salida.diferido.f);
    io.out(salida.texto);
    return salida.codigo;
  }

  // ------------------------------------------------------------ completado ----
  /** Devuelve { desde, opciones } para el texto antes del cursor: `desde` es dónde empieza lo que se reemplaza. */
  completar(textoAntes, sesion) {
    const py = this.proyecto();
    const m = /(\S*)$/.exec(textoAntes);
    const parcial = m[1];
    const desde = textoAntes.length - parcial.length;
    const previas = textoAntes.slice(0, desde).trim().split(/\s+/).filter(Boolean);
    if (!previas.length || /[;|&]\s*$/.test(textoAntes.slice(0, desde))) {
      return { desde, opciones: NOMBRES_COMANDOS.filter((n) => n.startsWith(parcial)).sort().map((n) => `${n} `) };
    }
    if (previas[previas.length - 1] === "git" && previas.length === 1) {
      const subs = ["add", "branch", "checkout", "clone", "commit", "config", "diff", "help", "init", "log", "push", "remote", "reset", "restore", "status", "switch"];
      return { desde, opciones: subs.filter((n) => n.startsWith(parcial)).map((n) => `${n} `) };
    }
    const barra = parcial.lastIndexOf("/");
    const dirEscrito = barra === -1 ? "" : parcial.slice(0, barra + 1);
    const base = parcial.slice(barra + 1);
    const dir = FS.resolver(sesion.cwd, dirEscrito || ".");
    if (dir === null || !FS.tieneCarpeta(py, dir)) return { desde, opciones: [] };
    const soloDirs = ["cd", "rmdir"].includes(previas[0]);
    const { dirs, files } = FS.hijos(py, dir);
    const oculto = (n) => n.startsWith(".") && !base.startsWith(".");
    const opciones = [
      ...dirs.filter((n) => n.startsWith(base) && !oculto(n)).map((n) => `${dirEscrito}${n}/`),
      ...(soloDirs ? [] : files.filter((n) => n.startsWith(base) && !oculto(n)).map((n) => `${dirEscrito}${n} `)),
    ];
    return { desde, opciones };
  }
}

/** Resuelve con 130 en cuanto se cancela (Ctrl+C / Detener), aunque el comando siga esperando algo (red, entrada...). */
function conCancelacion(promesa, senal) {
  if (!senal) return promesa;
  if (senal.aborted) return Promise.resolve(130);
  return new Promise((resolver, rechazar) => {
    const alAbortar = () => resolver(130);
    senal.addEventListener("abort", alAbortar, { once: true });
    Promise.resolve(promesa).then(resolver, rechazar).finally(() => senal.removeEventListener("abort", alAbortar));
  });
}

// -------------------------------------------------------------------- comandos ----
const sinOpciones = (a) => a.filter((x) => !(x.startsWith("-") && x.length > 1));
const opciones = (a) => a.filter((x) => x.startsWith("-") && x.length > 1).join("").replace(/-/g, "");

function ruta(io, arg) { return FS.resolver(io.sesion.cwd, arg); }

function leerArchivos(io, nombre, args) {
  const py = io.py();
  const partes = [];
  let ok = true;
  for (const arg of args) {
    const r = ruta(io, arg);
    if (r === null) { io.err(`${nombre}: ${arg}: ${NO_EXISTE}\n`); ok = false; }
    else if (FS.esCarpeta(py, r) || r === "") { io.err(`${nombre}: ${arg}: Es un directorio\n`); ok = false; }
    else if (!FS.tieneArchivo(py, r)) { io.err(`${nombre}: ${arg}: ${NO_EXISTE}\n`); ok = false; }
    else if (esMarcador(py.files[r])) { const m = leerMarcador(py.files[r]); io.err(`${nombre}: ${arg}: es un archivo binario (${m.tipo}, ${formatoBytes(m.tamano)}); ábrelo en el editor para verlo o descargarlo\n`); ok = false; }
    else partes.push({ nombre: arg, ruta: r, texto: py.files[r] });
  }
  return { partes, ok };
}

/** Tamaño que muestra ls -l: el real si es un archivo binario, el del texto si no. */
const tamanoTexto = (t) => leerMarcador(t)?.tamano ?? t.length;

const lineasDe = (t) => { const l = t.split("\n"); if (l[l.length - 1] === "") l.pop(); return l; };

function destinoFinal(py, io, fuente, destArg) {
  const d = ruta(io, destArg);
  if (d === null) return null;
  return FS.esCarpeta(py, d) || d === "" ? FS.unir(d, FS.nombreBase(fuente)) : d;
}

const COMANDOS = {
  help(a, io) { io.out(AYUDA + "\n"); },
  clear(a, io) { io.sesion.limpiar(); },
  cls(a, io) { io.sesion.limpiar(); },
  exit(a, io) { io.sesion.cerrar(); },
  pwd(a, io) { io.out(FS.rutaAbsoluta(io.sesion.cwd) + "\n"); },
  whoami(a, io) { io.out(this.usuario + "\n"); },
  date(a, io) { io.out(this.ahora().toLocaleString("es", { dateStyle: "full", timeStyle: "medium" }) + "\n"); },
  history(a, io) { io.out(io.sesion.historial.map((h, i) => `${String(i + 1).padStart(5)}  ${h}`).join("\n") + (io.sesion.historial.length ? "\n" : "")); },
  env(a, io) { io.out(Object.entries({ USER: this.usuario, HOME: FS.RAIZ, PWD: FS.rutaAbsoluta(io.sesion.cwd), ...io.sesion.vars }).filter(([k]) => k !== "?").map(([k, v]) => `${k}=${v}`).join("\n") + "\n"); },
  export(a, io) {
    for (const x of a) {
      const m = /^([A-Za-z_]\w*)=(.*)$/.exec(x);
      if (!m) { io.err(`export: «${x}»: usa NOMBRE=valor\n`); return 1; }
      io.sesion.vars[m[1]] = m[2];
    }
  },
  echo(a, io) {
    let nueva = true;
    let interpretar = false;
    while (a[0] === "-n" || a[0] === "-e" || a[0] === "-ne" || a[0] === "-en") {
      if (a[0].includes("n")) nueva = false;
      if (a[0].includes("e")) interpretar = true;
      a = a.slice(1);
    }
    let t = a.join(" ");
    if (interpretar) t = t.replace(/\\n/g, "\n").replace(/\\t/g, "\t").replace(/\\\\/g, "\\");
    io.out(t + (nueva ? "\n" : ""));
  },
  cd(a, io) {
    const { sesion } = io;
    const py = io.py();
    const arg = a[0] === "-" ? sesion.anterior : (a[0] ?? "");
    const r = ruta(io, arg);
    if (r === null || (r !== "" && !FS.tieneCarpeta(py, r))) {
      io.err(`bash: cd: ${a[0]}: ${r !== null && FS.tieneArchivo(py, r) ? "No es un directorio" : NO_EXISTE}\n`);
      return 1;
    }
    sesion.anterior = sesion.cwd;
    sesion.cwd = r;
    if (a[0] === "-") io.out(FS.rutaAbsoluta(r) + "\n");
  },
  ls(a, io) {
    const op = opciones(a);
    const todos = op.includes("a") || op.includes("A");
    const largo = op.includes("l");
    const uno = op.includes("1");
    const py = io.py();
    const destinos = sinOpciones(a);
    if (!destinos.length) destinos.push(".");
    let codigo = 0;
    const bloques = [];
    const lineaLarga = (nombre, esDir, tam) => `${esDir ? "d" : "-"}rw${esDir ? "x" : "-"}r-${esDir ? "x" : "-"}r-${esDir ? "x" : "-"} ${this.usuario} ${String(tam).padStart(7)} ${esDir ? nombreDir(nombre) : nombre}`;
    for (const d of destinos) {
      const r = ruta(io, d);
      if (r === null || !FS.existe(py, r)) { io.err(`ls: no se puede acceder a '${d}': ${NO_EXISTE}\n`); codigo = 2; continue; }
      if (FS.tieneArchivo(py, r)) { bloques.push({ titulo: null, texto: largo ? lineaLarga(FS.nombreBase(r), false, tamanoTexto(py.files[r])) : d }); continue; }
      const { dirs, files } = FS.hijos(py, r);
      const visibles = (n) => todos || !n.startsWith(".");
      const entradas = [...dirs.filter(visibles).map((n) => ({ n, dir: true })), ...files.filter(visibles).map((n) => ({ n, dir: false }))];
      let texto;
      if (largo) texto = [`total ${entradas.length}`, ...entradas.map((e) => lineaLarga(e.n, e.dir, e.dir ? 4096 : tamanoTexto(py.files[FS.unir(r, e.n)])))].join("\n");
      else if (uno) texto = entradas.map((e) => (e.dir ? nombreDir(e.n) : e.n)).join("\n");
      else if (io.aTerminal === false) texto = [...(todos ? [".", ".."] : []), ...entradas.map((e) => e.n)].join("\n");   // como bash: uno por línea en tuberías
      else texto = enColumnas([...(todos ? [color.azul("."), color.azul("..")] : []), ...entradas.map((e) => (e.dir ? nombreDir(e.n) : e.n))], io.sesion.columnas);
      bloques.push({ titulo: destinos.length > 1 ? d : null, texto });
    }
    bloques.sort((x, y) => (x.titulo === null ? 0 : 1) - (y.titulo === null ? 0 : 1));
    io.out(bloques.map((b) => (b.titulo ? `${b.titulo}:\n` : "") + b.texto).filter((t) => t !== "").join("\n\n") + (bloques.some((b) => b.texto !== "") ? "\n" : ""));
    return codigo;
  },
  cat(a, io) {
    const numerar = opciones(a).includes("n");
    const archivos = sinOpciones(a);
    let texto = "";
    let ok = true;
    if (!archivos.length) texto = io.entrada ?? "";
    else { const r = leerArchivos(io, "cat", archivos); ok = r.ok; texto = r.partes.map((p) => p.texto).join(""); }
    if (numerar) texto = lineasDe(texto).map((l, i) => `${String(i + 1).padStart(6)}\t${l}`).join("\n") + (texto ? "\n" : "");
    io.out(texto + (texto && !texto.endsWith("\n") ? "\n" : ""));
    return ok ? 0 : 1;
  },
  touch(a, io) {
    const py = io.py();
    let codigo = 0;
    for (const arg of sinOpciones(a)) {
      const r = ruta(io, arg);
      if (r === null || r === "") { io.err(`touch: no se puede efectuar «touch» sobre '${arg}': Nombre no válido (usa letras sin tilde, números, punto, guion y guion bajo)\n`); codigo = 1; continue; }
      if (FS.existe(py, r)) continue;
      const res = FS.crearArchivo(py, r, "");
      if (!res.ok) { io.err(`touch: '${arg}': ${res.error}\n`); codigo = 1; } else this.cambio({ origen: "terminal" });
    }
    if (!sinOpciones(a).length) { io.err("touch: falta un archivo\n"); return 1; }
    return codigo;
  },
  mkdir(a, io) {
    const py = io.py();
    const padres = opciones(a).includes("p");
    const dirs = sinOpciones(a);
    if (!dirs.length) { io.err("mkdir: falta un operando\n"); return 1; }
    let codigo = 0;
    for (const arg of dirs) {
      const r = ruta(io, arg);
      if (r === null || r === "") { io.err(`mkdir: no se puede crear el directorio '${arg}': Nombre no válido\n`); codigo = 1; continue; }
      const res = FS.crearCarpeta(py, r, { padres });
      if (!res.ok) {
        io.err(`mkdir: no se puede crear el directorio '${arg}': ${res.error === "Ya existe un archivo o carpeta con ese nombre." ? "El fichero ya existe" : res.error === "La carpeta de destino no existe." ? NO_EXISTE + " (usa -p para crear las carpetas intermedias)" : res.error}\n`);
        codigo = 1;
      } else this.cambio({ origen: "terminal" });
    }
    return codigo;
  },
  rm(a, io) {
    const py = io.py();
    const op = opciones(a);
    const recursivo = /[rR]/.test(op);
    const forzar = op.includes("f");
    const objetivos = sinOpciones(a);
    if (!objetivos.length) { if (!forzar) io.err("rm: falta un operando\n"); return forzar ? 0 : 1; }
    let codigo = 0;
    for (const arg of objetivos) {
      const r = ruta(io, arg);
      if (arg === "." || arg === ".." || arg.endsWith("/.") || arg.endsWith("/..") || r === "") { io.err(`rm: no se puede borrar '${arg}': es la carpeta raíz o una referencia a ella\n`); codigo = 1; continue; }
      if (r === null) { io.err(`rm: no se puede borrar '${arg}': está fuera del proyecto o el nombre no es válido\n`); codigo = 1; continue; }
      if (!FS.existe(py, r)) { if (!forzar) { io.err(`rm: no se puede borrar '${arg}': ${NO_EXISTE}\n`); codigo = 1; } continue; }
      if (FS.esCarpeta(py, r) && !recursivo) { io.err(`rm: no se puede borrar '${arg}': Es un directorio (usa -r)\n`); codigo = 1; continue; }
      const res = FS.borrar(py, r);
      if (FS.dentroDe(io.sesion.cwd, r)) io.sesion.cwd = FS.carpetaDe(r);
      this.cambio({ origen: "terminal", borrado: r, eliminado: res.eliminado });
    }
    return codigo;
  },
  rmdir(a, io) {
    const py = io.py();
    let codigo = 0;
    for (const arg of sinOpciones(a)) {
      const r = ruta(io, arg);
      if (r === null || !FS.esCarpeta(py, r)) { io.err(`rmdir: fallo al borrar '${arg}': ${r !== null && FS.tieneArchivo(py, r) ? "No es un directorio" : NO_EXISTE}\n`); codigo = 1; }
      else if (FS.archivosEn(py, r).length || py.folders.some((c) => c !== r && FS.dentroDe(c, r))) { io.err(`rmdir: fallo al borrar '${arg}': El directorio no está vacío\n`); codigo = 1; }
      else { FS.borrar(py, r); if (FS.dentroDe(io.sesion.cwd, r)) io.sesion.cwd = FS.carpetaDe(r); this.cambio({ origen: "terminal", borrado: r }); }
    }
    return codigo;
  },
  mv(a, io) {
    const py = io.py();
    const args = sinOpciones(a);
    if (args.length < 2) { io.err("mv: falta el archivo de destino\n"); return 1; }
    const fuentes = args.slice(0, -1);
    const destArg = args[args.length - 1];
    const dest = ruta(io, destArg);
    if (fuentes.length > 1 && !(dest !== null && (FS.esCarpeta(py, dest) || dest === ""))) { io.err(`mv: el objetivo '${destArg}' no es un directorio\n`); return 1; }
    let codigo = 0;
    for (const f of fuentes) {
      const r = ruta(io, f);
      if (r === null || r === "" || !FS.existe(py, r)) { io.err(`mv: no se puede efectuar 'stat' sobre '${f}': ${NO_EXISTE}\n`); codigo = 1; continue; }
      const fin = destinoFinal(py, io, r, destArg);
      if (fin === null) { io.err(`mv: destino no válido '${destArg}'\n`); codigo = 1; continue; }
      const res = FS.mover(py, r, fin);
      if (!res.ok) { io.err(`mv: no se puede mover '${f}' a '${destArg}': ${res.error}\n`); codigo = 1; continue; }
      if (FS.dentroDe(io.sesion.cwd, r)) io.sesion.cwd = fin + io.sesion.cwd.slice(r.length);
      this.cambio({ origen: "terminal", movido: [r, fin] });
    }
    return codigo;
  },
  cp(a, io) {
    const py = io.py();
    const recursivo = /[rR]/.test(opciones(a));
    const args = sinOpciones(a);
    if (args.length < 2) { io.err("cp: falta el archivo de destino\n"); return 1; }
    const destArg = args[args.length - 1];
    const dest = ruta(io, destArg);
    const fuentes = args.slice(0, -1);
    if (fuentes.length > 1 && !(dest !== null && (FS.esCarpeta(py, dest) || dest === ""))) { io.err(`cp: el objetivo '${destArg}' no es un directorio\n`); return 1; }
    let codigo = 0;
    for (const f of fuentes) {
      const r = ruta(io, f);
      if (r === null || r === "" || !FS.existe(py, r)) { io.err(`cp: no se puede efectuar 'stat' sobre '${f}': ${NO_EXISTE}\n`); codigo = 1; continue; }
      const fin = destinoFinal(py, io, r, destArg);
      const res = fin === null ? { ok: false, error: "destino no válido" } : FS.copiar(py, r, fin, { recursivo });
      if (!res.ok) { io.err(`cp: no se puede copiar '${f}' a '${destArg}': ${res.error}\n`); codigo = 1; } else this.cambio({ origen: "terminal" });
    }
    return codigo;
  },
  head(a, io) { return cabezaCola.call(this, a, io, true); },
  tail(a, io) { return cabezaCola.call(this, a, io, false); },
  wc(a, io) {
    const op = opciones(a);
    const archivos = sinOpciones(a);
    const fuentes = archivos.length ? leerArchivos(io, "wc", archivos) : { partes: [{ nombre: "", texto: io.entrada ?? "" }], ok: true };
    const cuenta = (t) => ({ l: (t.match(/\n/g) || []).length, p: (t.trim() ? t.trim().split(/\s+/).length : 0), c: new TextEncoder().encode(t).length });
    const cols = (op ? ["l", "w", "c"].filter((k) => op.includes(k === "w" ? "w" : k)) : ["l", "w", "c"]).map((k) => (k === "w" ? "p" : k));
    let total = { l: 0, p: 0, c: 0 };
    for (const p of fuentes.partes) {
      const c = cuenta(p.texto);
      total = { l: total.l + c.l, p: total.p + c.p, c: total.c + c.c };
      io.out(cols.map((k) => String(c[k]).padStart(6)).join("") + (p.nombre ? ` ${p.nombre}` : "") + "\n");
    }
    if (fuentes.partes.length > 1) io.out(cols.map((k) => String(total[k]).padStart(6)).join("") + " total\n");
    return fuentes.ok ? 0 : 1;
  },
  grep(a, io) {
    const op = opciones(a);
    const [patron, ...archivos] = sinOpciones(a);
    if (patron === undefined) { io.err("Uso: grep [-inrvcl] patrón [archivo...]\n"); return 2; }
    let re;
    try { re = new RegExp(op.includes("F") ? patron.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : patron, op.includes("i") ? "gi" : "g"); }
    catch { io.err(`grep: expresión regular no válida: ${patron}\n`); return 2; }
    const py = io.py();
    let fuentes = [];
    const recursivo = /[rR]/.test(op);
    if (!archivos.length && !recursivo) fuentes = [{ nombre: "(entrada estándar)", texto: io.entrada ?? "" }];
    else {
      const objetivos = archivos.length ? archivos : ["."];
      for (const o of objetivos) {
        const r = ruta(io, o);
        if (r === null || !FS.existe(py, r)) { io.err(`grep: ${o}: ${NO_EXISTE}\n`); continue; }
        if (FS.tieneArchivo(py, r)) fuentes.push({ nombre: o, texto: py.files[r] });
        else if (recursivo) FS.archivosEn(py, r).forEach((f) => fuentes.push({ nombre: relativa(io.sesion.cwd, f), texto: py.files[f] }));
        else io.err(`grep: ${o}: Es un directorio\n`);
      }
    }
    const prefijo = fuentes.length > 1 || recursivo;
    let hubo = false;
    for (const f of fuentes) {
      const coincide = [];
      lineasDe(f.texto).forEach((l, i) => { re.lastIndex = 0; if (re.test(l) !== op.includes("v")) coincide.push([i + 1, l]); });
      if (!coincide.length) continue;
      hubo = true;
      if (op.includes("l")) { io.out(f.nombre + "\n"); continue; }
      if (op.includes("c")) { io.out((prefijo ? `${f.nombre}:` : "") + coincide.length + "\n"); continue; }
      for (const [n, l] of coincide) {
        re.lastIndex = 0;
        const marcada = op.includes("v") ? l : l.replace(re, (m) => `\x1b[1;31m${m}\x1b[0m`);
        io.out(`${prefijo ? color.magenta(f.nombre) + ":" : ""}${op.includes("n") ? color.verde(String(n)) + ":" : ""}${marcada}\n`);
      }
    }
    return hubo ? 0 : 1;
  },
  tree(a, io) {
    const py = io.py();
    const r = ruta(io, sinOpciones(a)[0] ?? ".");
    if (r === null || !FS.tieneCarpeta(py, r)) { io.err(`tree: ${a[0]}: ${NO_EXISTE}\n`); return 1; }
    const todos = opciones(a).includes("a");
    let nd = 0;
    let nf = 0;
    const lineas = [nombreDir(sinOpciones(a)[0] ?? ".")];
    const rec = (carpeta, prefijo) => {
      const { dirs, files } = FS.hijos(py, carpeta);
      const items = [...dirs.map((n) => ({ n, dir: true })), ...files.map((n) => ({ n, dir: false }))].filter((e) => todos || !e.n.startsWith("."));
      items.forEach((e, i) => {
        const ultimo = i === items.length - 1;
        lineas.push(`${prefijo}${ultimo ? "└── " : "├── "}${e.dir ? nombreDir(e.n) : e.n}`);
        if (e.dir) { nd += 1; rec(FS.unir(carpeta, e.n), prefijo + (ultimo ? "    " : "│   ")); } else nf += 1;
      });
    };
    rec(r, "");
    io.out(lineas.join("\n") + `\n\n${nd} ${nd === 1 ? "directorio" : "directorios"}, ${nf} ${nf === 1 ? "archivo" : "archivos"}\n`);
  },
  find(a, io) {
    const py = io.py();
    const iN = a.indexOf("-name");
    const iT = a.indexOf("-type");
    const patron = iN >= 0 ? a[iN + 1] : null;
    const tipo = iT >= 0 ? a[iT + 1] : null;
    const inicio = a[0] && !a[0].startsWith("-") ? a[0] : ".";
    const r = ruta(io, inicio);
    if (r === null || !FS.existe(py, r)) { io.err(`find: '${inicio}': ${NO_EXISTE}\n`); return 1; }
    const re = patron ? new RegExp("^" + patron.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$") : null;
    const entradas = [
      ...(r === "" ? [{ ruta: "", dir: true }] : []),
      ...py.folders.filter((c) => FS.dentroDe(c, r)).map((c) => ({ ruta: c, dir: true })),
      ...Object.keys(py.files).filter((f) => FS.dentroDe(f, r)).map((f) => ({ ruta: f, dir: false })),
    ].filter((e) => (!re || re.test(FS.nombreBase(e.ruta))) && (!tipo || (tipo === "d") === e.dir)).sort((x, y) => x.ruta.localeCompare(y.ruta));
    const mostrar = (p) => (p === r ? inicio : inicio === "." ? "./" + relativa(io.sesion.cwd, p).replace(/^\.\//, "") : relativa(io.sesion.cwd, p));
    io.out(entradas.map((e) => mostrar(e.ruta)).join("\n") + (entradas.length ? "\n" : ""));
  },
  code(a, io) {
    const py = io.py();
    for (const arg of sinOpciones(a)) {
      const r = ruta(io, arg);
      if (r === null || r === "") continue;
      if (FS.tieneArchivo(py, r)) this.abrir(r);
      else if (FS.esCarpeta(py, r)) io.err(`code: '${arg}' es una carpeta; ábrela en el explorador.\n`);
      else {
        const res = FS.crearArchivo(py, r, "");
        if (!res.ok) { io.err(`code: ${res.error}\n`); return 1; }
        this.cambio({ origen: "terminal" });
        this.abrir(r);
      }
    }
  },
  async gh(a, io) {
    const s = this.credencialGitHub;
    const [grupo, orden] = a;
    if (grupo === "auth" && s) {
      const opcion = (n) => { const i = a.findIndex((x) => x === n || x.startsWith(`${n}=`)); if (i < 0) return null; return a[i].includes("=") ? a[i].split("=")[1] : a[i + 1] ?? ""; };
      const metodo = (d) => ({ web: "ventana de GitHub", dispositivo: "código de dispositivo", token: "token personal" }[d.metodo] || d.metodo);
      if (orden === "login") {
        // Como gh: si ya hay una cuenta, login agrega OTRA (y la deja activa).
        io.out(color.gris(s.token ? `Ya tienes la cuenta @${s.usuario}. Abriendo «Agregar otra cuenta de GitHub»…\n` : "Abriendo «Iniciar sesión con GitHub»…\n"));
        const t = s.token ? await s.agregarCuenta() : await s.obtener({ motivo: "Inicia sesión para usar git push, pull y clone con tus repositorios de GitHub." });
        if (!t) { io.err("Inicio de sesión cancelado.\n"); return 1; }
        io.out(`${color.verde("✔")} Sesión iniciada en github.com como ${color.azul("@" + s.usuario)} (cuenta activa)\n`);
        return 0;
      }
      if (orden === "switch") {
        const cuentas = s.cuentas;
        if (cuentas.length < 2) { io.err(cuentas.length ? `Solo tienes la cuenta @${s.usuario}. Agrega otra con: gh auth login\n` : "No has iniciado sesión. Usa: gh auth login\n"); return 1; }
        const quien = opcion("-u") ?? opcion("--user") ?? cuentas[(cuentas.findIndex((c) => c.activa) + 1) % cuentas.length].login;
        if (!s.usar(quien.replace(/^@/, ""))) { io.err(`No tienes la cuenta @${quien}. Tus cuentas: ${cuentas.map((c) => "@" + c.login).join(", ")}\n`); return 1; }
        this.tokenGitHub = null;
        io.out(`${color.verde("✔")} Cuenta activa de github.com: ${color.azul("@" + s.usuario)}\n`);
        return 0;
      }
      if (orden === "logout") {
        if (!s.token) { io.err("No hay ninguna sesión de GitHub iniciada.\n"); return 1; }
        if (a.includes("--all")) { const n = s.cuentas.length; s.cerrarTodas(); this.tokenGitHub = null; io.out(`${color.verde("✔")} Se cerraron las ${n} sesiones de github.com.\n`); return 0; }
        const quien = (opcion("-u") ?? opcion("--user") ?? s.usuario).replace(/^@/, "");
        if (!s.cuentas.some((c) => c.login.toLowerCase() === quien.toLowerCase())) { io.err(`No tienes la cuenta @${quien}.\n`); return 1; }
        s.cerrarSesion(quien); this.tokenGitHub = null;
        io.out(`${color.verde("✔")} Sesión de github.com cerrada (@${quien}).${s.usuario ? ` Cuenta activa ahora: @${s.usuario}.` : ""}\n`);
        return 0;
      }
      if (orden === "status" || orden === undefined) {
        const cuentas = s.cuentas;
        if (!cuentas.length) { io.out("No has iniciado sesión en GitHub. Usa: gh auth login  (o haz git push y se abrirá solo)\n"); return 1; }
        io.out("github.com\n" + cuentas.map((d) => `  ${color.verde("✓")} ${color.azul("@" + d.login)}${d.nombre && d.nombre !== d.login ? ` (${d.nombre})` : ""}${d.activa ? color.verde("  ← activa") : ""}\n    - Método: ${metodo(d)}${d.recordar ? " · recordada en este navegador" : " · solo esta pestaña"}\n${d.alcance ? `    - Permisos: ${d.alcance}\n` : ""}`).join("")
          + color.gris("  gh auth switch -u <cuenta> · gh auth login (agregar otra) · gh auth logout [-u <cuenta> | --all]\n"));
        return 0;
      }
      if (orden === "token") { if (!s.token) { io.err("No has iniciado sesión.\n"); return 1; } io.out(color.gris("(Por seguridad, CódigoCamp no muestra el token.)\n")); return 0; }
    }
    if (grupo === "auth") { io.err("gh auth no está disponible aquí.\n"); return 1; }
    io.err(`gh ${a.join(" ")}: en CódigoCamp está «gh auth login | switch | status | logout». Para el resto usa git (push, pull, clone) o gh en tu computadora.\n`);
    return 1;
  },
  async git(a, io) {
    if (this.gitReal) {
      let motor;
      try { motor = await this.gitReal(); } catch (e) { io.err(`git: no se pudo cargar Git (${e.message}).\n`); return 1; }
      return motor.ejecutar(a, { py: io.py(), cwd: io.sesion.cwd, out: io.out, err: io.err, leerLinea: io.sesion.leerLinea, cambio: () => this.cambio({ origen: "git" }) });
    }
    if (a[0] === "clone") return clonarDeGitHub.call(this, a.slice(1), io);
    const r = ejecutarGit(io.py(), a, { cwd: io.sesion.cwd, usuario: this.usuario, ahora: this.ahora });
    if (r.salida) (r.error ? io.err : io.out)(r.salida + "\n");
    if (r.cambio) this.cambio({ origen: "git" });
    if (r.empujar) return empujarAGitHub.call(this, io);
    return r.error ? 1 : 0;
  },
};
COMANDOS.dir = COMANDOS.ls;
COMANDOS.ll = function ll(a, io) { return COMANDOS.ls.call(this, ["-l", ...a], io); };
COMANDOS.type = COMANDOS.cat;

function cabezaCola(a, io, cabeza) {
  let n = 10;
  const resto = [];
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] === "-n" && /^\d+$/.test(a[i + 1] || "")) { n = Number(a[i + 1]); i += 1; }
    else if (/^-\d+$/.test(a[i])) n = Number(a[i].slice(1));
    else resto.push(a[i]);
  }
  const archivos = sinOpciones(resto);
  const fuentes = archivos.length ? leerArchivos(io, cabeza ? "head" : "tail", archivos) : { partes: [{ nombre: "", texto: io.entrada ?? "" }], ok: true };
  fuentes.partes.forEach((p, idx) => {
    const l = lineasDe(p.texto);
    if (fuentes.partes.length > 1) io.out(`${idx ? "\n" : ""}==> ${p.nombre} <==\n`);
    const tramo = cabeza ? l.slice(0, n) : l.slice(Math.max(0, l.length - n));
    io.out(tramo.join("\n") + (tramo.length ? "\n" : ""));
  });
  return fuentes.ok ? 0 : 1;
}

// ------------------------------------------------------------------ git push real ----
async function empujarAGitHub(io) {
  if (!this.github) { io.err("git push no está disponible en este entorno.\n"); return 1; }
  const { sesion } = io;
  let token = this.tokenGitHub || this.credencialGitHub?.token;
  if (!token && this.credencialGitHub) {
    io.out(color.gris("Iniciando sesión en GitHub… (se abrió un cuadro en la pantalla)\n"));
    token = await this.credencialGitHub.obtener({ motivo: `Para publicar en ${io.py().git.remote || "GitHub"} necesitas iniciar sesión.` });
    if (!token) { io.err("push cancelado: no se inició sesión en GitHub.\n"); return 1; }
  }
  if (!token) {
    io.out(color.gris("Para publicar en GitHub necesitas un token personal con permiso «Contents: Read and write» sobre este repositorio.\nSe escribe oculto, solo se usa en esta pestaña y NO se guarda en ningún sitio.\n"));
    token = (await sesion.leerLinea("Token de GitHub: ", { secreto: true }))?.trim();
    if (!token) { io.err("push cancelado: no se escribió ningún token.\n"); return 1; }
    if (/\s/.test(token)) { io.err("Ese token no es válido (no puede tener espacios).\n"); return 1; }
  }
  const g = io.py().git;
  io.out(color.gris(`Enviando a ${g.remote}…\n`));
  try {
    const r = await this.github.publicar({ py: io.py(), token, progreso: (t) => io.out(color.gris(t + "\n")), binario: this.leerArchivo });
    this.tokenGitHub = token;
    if (r.sinCambios) { io.out(`Everything up-to-date — ${r.url}\n`); for (const o of r.omitidos || []) io.out(color.amarillo(`No se publicó ${o.ruta}: ${o.motivo}.\n`)); return 0; }
    io.out(`${color.verde("✔ Publicado")} en la rama ${r.rama}${r.rama_nueva ? " (rama nueva)" : ""} · ${r.archivos} archivos\n${r.url}\n`);
    io.out(color.gris("Los archivos que borraste localmente no se borran en GitHub; hazlo allí si quieres.\n"));
    for (const o of r.omitidos || []) io.out(color.amarillo(`No se publicó ${o.ruta}: ${o.motivo}.\n`));
    return 0;
  } catch (error) {
    if (error.estado === 401) { this.tokenGitHub = null; this.credencialGitHub?.invalidar(); }
    io.err(`${error.message}\n`);
    return 1;
  }
}

// ------------------------------------------------------------------ git clone real ----
// git clone <url> [carpeta]   → copia los archivos en esa carpeta (por defecto, el nombre del repositorio), sin historial:
//                               CódigoCamp tiene UN repositorio por proyecto, en la raíz.
// git clone <url> .           → en un proyecto vacío: trae los archivos y activa Git con los últimos commits y el remoto.
async function clonarDeGitHub(args, io) {
  if (!this.github?.clonar) { io.err("git clone no está disponible en este entorno.\n"); return 1; }
  const { sesion } = io;
  let rama = null;
  const pos = [];
  for (let i = 0; i < args.length; i += 1) {
    const x = args[i];
    if (x === "-b" || x === "--branch") { rama = args[i + 1] ?? null; i += 1; }
    else if (x.startsWith("--branch=")) rama = x.slice(9);
    else if (x === "--depth" || x === "--filter" || x === "--origin" || x === "-o") i += 1;
    else if (x.startsWith("-")) { /* --single-branch, --depth=1, -q… no cambian nada aquí */ }
    else pos.push(x);
  }
  const [url, carpetaArg] = pos;
  if (!url) { io.err("uso: git clone <url> [carpeta]\n  ej.: git clone https://github.com/usuario/repositorio.git\n"); return 129; }
  if (rama !== null && !/^[A-Za-z0-9._/-]{1,80}$/.test(rama)) { io.err(`fatal: '${rama}' no es un nombre de rama válido.\n`); return 128; }
  const nombreRepo = (/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/.exec(url) || [])[1] || "repositorio";
  const py = io.py();
  const destino = FS.resolver(sesion.cwd, carpetaArg ?? nombreRepo);
  if (destino === null) { io.err(`fatal: '${carpetaArg ?? nombreRepo}' no es un nombre de carpeta válido aquí.\n`); return 128; }
  const enRaiz = destino === "";
  if (FS.tieneArchivo(py, destino)) { io.err(`fatal: la ruta de destino '${carpetaArg ?? nombreRepo}' ya existe y no es un directorio.\n`); return 128; }
  const ocupado = enRaiz ? Object.keys(py.files).length > 0 || py.folders.length > 0 : FS.archivosEn(py, destino).length > 0 || py.folders.some((c) => c.startsWith(destino + "/"));
  if (ocupado) {
    io.err(`fatal: la ruta de destino '${carpetaArg ?? nombreRepo}' ya existe y no es un directorio vacío.\n`);
    if (enRaiz) io.err(color.gris("Para clonar en la raíz, el proyecto debe estar vacío (rm -r * .gitignore). O clónalo en una carpeta: git clone <url>\n"));
    return 128;
  }
  if (enRaiz && py.git.initialized && py.git.commits.length) {
    io.err("fatal: este proyecto ya tiene un repositorio con commits. Clónalo en una carpeta: git clone <url> <carpeta>\n");
    return 128;
  }

  io.out(`Clonando en '${enRaiz ? "." : relativa(sesion.cwd, destino)}'...\n`);
  const progreso = (t) => io.out(color.gris(t + "\n"));
  let r;
  let token = this.tokenGitHub || this.credencialGitHub?.token;
  for (let intento = 0; intento < 2; intento += 1) {
    try { r = await this.github.clonar({ url, token, rama, progreso }); break; }
    catch (error) {
      if (intento === 0 && !token && (error.estado === 404 || error.estado === 401) && !sesion.senal?.aborted) {
        io.out(color.gris("Si el repositorio es privado, escribe un token personal con permiso «Contents: Read» (oculto, no se guarda). Enter para cancelar.\n"));
        token = (await sesion.leerLinea("Token de GitHub: ", { secreto: true }))?.trim();
        if (token && !/\s/.test(token)) continue;
      }
      io.err(`fatal: ${error.message}\n`);
      return 128;
    }
  }
  if (token) this.tokenGitHub = token;
  if (r.vacio) io.out(color.amarillo("warning: Parece que clonaste un repositorio vacío.\n"));

  let resultado;
  try {
    resultado = await this.importar({ archivos: r.archivos, omitidos: r.omitidos }, { destino, quitarRaiz: false, progreso, ignorar: false });
  } catch (error) { io.err(`fatal: ${error.message}\n`); return 128; }
  const { plan, escritos } = resultado;
  if (!enRaiz) FS.crearCarpeta(io.py(), destino, { padres: true });
  if (enRaiz) {
    const g = io.py().git;
    const archivos = Object.keys(io.py().files);
    Object.assign(g, {
      initialized: true, branch: r.rama, staged: [], tracked: archivos, committed: { ...io.py().files },
      commits: r.commits, remote: r.remoto, branches: { [r.rama]: r.commits[0]?.hash ?? "" },
    });
  }
  this.cambio({ origen: "git" });

  const omitidos = plan.omitidos;
  io.out(`${color.verde("✔")} ${escritos} ${escritos === 1 ? "archivo" : "archivos"} de ${r.owner}/${r.repo} (rama ${r.rama})${plan.renombrados.length ? ` · ${plan.renombrados.length} renombrados` : ""}${r.ignorados ? ` · ${r.ignorados} de .git/node_modules ignorados` : ""}\n`);
  if (omitidos.length) {
    io.out(color.amarillo(`${omitidos.length} ${omitidos.length === 1 ? "archivo no se trajo" : "archivos no se trajeron"}:\n`));
    omitidos.slice(0, 10).forEach((o) => io.out(color.gris(`  ${o.ruta} — ${o.motivo}\n`)));
    if (omitidos.length > 10) io.out(color.gris(`  … y ${omitidos.length - 10} más\n`));
  }
  plan.renombrados.slice(0, 5).forEach((x) => io.out(color.gris(`  renombrado: ${x.de} → ${x.a}\n`)));
  if (plan.renombrados.length > 5) io.out(color.gris(`  … y ${plan.renombrados.length - 5} renombrados más (sin espacios ni tildes)\n`));
  if (plan.comoArchivo?.length) io.out(color.gris(`${plan.comoArchivo.length} ${plan.comoArchivo.length === 1 ? "archivo de texto grande quedó guardado" : "archivos de texto grandes quedaron guardados"} como archivo de la cuenta: están completos y se pueden ver y descargar, pero no editar.\n`));
  if (r.truncado) io.out(color.amarillo("El repositorio es tan grande que GitHub no entregó la lista completa de archivos.\n"));
  if (enRaiz) io.out(color.gris(`Git activado: rama ${r.rama}, ${r.commits.length} commits recientes y remoto origin. Solo se trajo la última versión, no el historial completo.\n`));
  else io.out(color.gris(`Se copió sin historial (CódigoCamp tiene un solo repositorio por proyecto, en la raíz). Para trabajar con Git sobre él: en un proyecto vacío, git clone ${url} .\n`));
  return 0;
}

// ------------------------------------------------------- ejecutar programas ----
function archivoAEjecutar(shell, io, nombre, arg, extensiones) {
  const py = io.py();
  if (!arg) { io.err(`${nombre}: indica un archivo. Ejemplo: ${nombre} archivo.${extensiones[0]}\n`); return null; }
  const r = ruta(io, arg);
  if (r === null || !FS.tieneArchivo(py, r)) { io.err(`${nombre}: no se puede abrir el archivo '${arg}': ${NO_EXISTE}\n`); return null; }
  return { ruta: r, codigo: py.files[r] };
}

function contexto(shell, io) {
  const { sesion } = io;
  return {
    senal: sesion.senal, out: io.out, err: io.err, leerLinea: sesion.leerLinea, cwd: sesion.cwd,
    proyecto: shell.proyecto(), cambio: (info) => shell.cambio({ origen: "ejecucion", ...info }),
  };
}

async function ejecutorNo(io, que) {
  io.err(`${que} no está disponible en este entorno.\n`);
  return 1;
}

COMANDOS.node = async function node(a, io) {
  const ej = this.ejecutores.node;
  if (!ej) return ejecutorNo(io, "node");
  if (a[0] === "--version" || a[0] === "-v") { io.out("v22 (ejecutado en el navegador por CódigoCamp)\n"); return 0; }
  if (a[0] === "-e" || a[0] === "-p") return ej({ ...contexto(this, io), ruta: "[eval]", codigo: a[1] ?? "", args: [], imprimir: a[0] === "-p" });
  if (a.some((x) => x === "--watch" || x.startsWith("--watch-path"))) return COMANDOS.__nodeWatch.call(this, a, io);
  const env = {};
  for (const x of a.filter((y) => y.startsWith("--env-file"))) Object.assign(env, leerEnv(io, x.split("=")[1] || ".env"));
  a = a.filter((x) => !/^--(env-file|inspect|trace|enable-source-maps|experimental|no-warnings)/.test(x));
  if (!a.length) { io.err("node: el modo interactivo (REPL) no está disponible. Ejecuta un archivo: node archivo.js\n"); return 1; }
  const f = archivoAEjecutar(this, io, "node", a[0], ["js", "mjs", "cjs"]);
  return f ? ej({ ...contexto(this, io), abrir: this.abrirUrl, comando: `node ${a.join(" ")}`, ruta: f.ruta, codigo: f.codigo, args: a.slice(1), env }) : 1;
};
// node --env-file=.env: las variables quedan en process.env (dotenv también funciona)
function leerEnv(io, archivo) {
  const r = ruta(io, archivo);
  const texto = r !== null ? io.py().files[r] : undefined;
  if (typeof texto !== "string") { io.err(`node: ${archivo}: not found\n`); return {}; }
  const env = {};
  for (const l of texto.split(/\r?\n/)) { const m = /^\s*(?:export\s+)?([\w.-]+)\s*=\s*(.*?)\s*$/.exec(l); if (m && !l.trim().startsWith("#")) env[m[1]] = m[2].replace(/^(['"`])(.*)\1$/, "$2"); }
  return env;
}
COMANDOS["ts-node"] = async function tsNode(a, io) {
  const ej = this.ejecutores.ts;
  if (!ej) return ejecutorNo(io, "ts-node");
  const f = archivoAEjecutar(this, io, "ts-node", a[0], ["ts"]);
  return f ? ej({ ...contexto(this, io), ruta: f.ruta, codigo: f.codigo, args: a.slice(1) }) : 1;
};
function comandoVenv(shell, a, io, orden = "python -m venv") {
  const opciones = a.filter((x) => x.startsWith("-"));
  const destinos = a.filter((x) => !x.startsWith("-"));
  if (opciones.includes("-h") || opciones.includes("--help") || !destinos.length) {
    io[destinos.length ? "out" : "err"](`uso: ${orden} [--clear] [--system-site-packages] [--prompt NOMBRE] CARPETA\nEjemplo: ${orden} .venv   y luego   source .venv/bin/activate   (Windows: .venv\\Scripts\\activate)\n`);
    return destinos.length ? 0 : 2;
  }
  const py = io.py();
  let codigo = 0;
  for (const destino of destinos) {
    try {
      const r = crearVenv(py, io.sesion.cwd, destino, { usuario: shell.usuario, limpiar: opciones.includes("--clear"), conPaquetesSistema: opciones.includes("--system-site-packages") });
      shell.cambio({ origen: "terminal" });
      io.out(`\x1b[32m✔\x1b[0m Entorno virtual ${r.yaEra ? "actualizado" : "creado"} en ${r.nombre}/ (Python 3.12)\n  Actívalo:  \x1b[36msource ${destino}/bin/activate\x1b[0m   (CMD: ${destino}\\Scripts\\activate · PowerShell: .\\${destino}\\Scripts\\Activate.ps1)\n`);
    } catch (e) { io.err(`Error: ${e.message}\n`); codigo = 1; }
  }
  return codigo;
}
COMANDOS.virtualenv = function virtualenv(a, io) { return comandoVenv(this, a.filter((x) => !/^--(python|no-)/.test(x)), io, "virtualenv"); };
COMANDOS.deactivate = function deactivate(a, io) {
  if (!desactivarVenv(io.sesion)) { io.err("deactivate: no hay ningún entorno virtual activo\n"); return 1; }
  return 0;
};
COMANDOS.source = function source(a, io) {
  if (!a[0]) { io.err("source: se necesita un nombre de archivo\nuso: source .venv/bin/activate\n"); return 2; }
  const dir = rutaActivacion(a[0], io.py(), io.sesion.cwd);
  if (dir !== null) {
    activarVenv(io.sesion, dir);
    io.out(`\x1b[90mEntorno virtual «${FS.nombreBase(dir)}» activado: pip install instala aquí y python usa sus paquetes. Escribe deactivate para salir.\x1b[0m\n`);
    return 0;
  }
  const ruta = FS.resolver(io.sesion.cwd, a[0]);
  if (ruta === null || !FS.tieneArchivo(io.py(), ruta)) { io.err(`source: ${a[0]}: ${NO_EXISTE}\n`); return 1; }
  return this.correrScript(ruta, a.slice(1), io, { mismaSesion: true });
};
COMANDOS["."] = COMANDOS.source;
COMANDOS.which = function which(a, io) {
  let codigo = 0;
  for (const n of a) {
    const venv = io.sesion.venv ? FS.rutaAbsoluta(io.sesion.venv) : null;
    if (venv && ["python", "python3", "pip", "pip3"].includes(n)) io.out(`${venv}/bin/${n.replace(/3$/, "")}\n`);
    else if (COMANDOS[n]) io.out(`/usr/local/bin/${n}\n`);
    else codigo = 1;
  }
  return codigo;
};
COMANDOS.where = COMANDOS.which;
// ------------------------------------------------------------------ servidores de Python ----
/** Lee --opcion valor / --opcion=valor; devuelve { opciones, libres }. */
function leerOpciones(a, conValor) {
  const opciones = {}, libres = [];
  for (let i = 0; i < a.length; i += 1) {
    const m = /^--?([\w-]+)(?:=(.*))?$/.exec(a[i]);
    if (!m) { libres.push(a[i]); continue; }
    if (m[2] !== undefined) opciones[m[1]] = m[2];
    else if (conValor.includes(m[1]) && a[i + 1] !== undefined) { opciones[m[1]] = a[i + 1]; i += 1; }
    else opciones[m[1]] = true;
  }
  return { opciones, libres };
}

function servidorPy(shell, io, datos) {
  const ej = shell.ejecutores.servidorPy;
  if (!ej) return ejecutorNo(io, datos.estilo.split("-")[0]);
  const venv = shell.almacenVenv(io);
  return ej({ ...contexto(shell, io), ...(venv ? { almacenPip: venv } : {}), abrir: shell.abrirUrl, ...datos });
}

async function comandoFastapi(a, io) {
  const [sub, ...resto] = a;
  if (!sub || sub === "--help" || !["dev", "run"].includes(sub)) {
    io[sub && sub !== "--help" ? "err" : "out"]("Uso: fastapi dev [archivo.py] [--port 8000] [--host 127.0.0.1] [--app app] [--no-reload]\n     fastapi run [archivo.py]   (sin recarga automática)\n");
    return sub === "--help" ? 0 : 2;
  }
  const { opciones, libres } = leerOpciones(resto, ["port", "host", "app", "entrypoint", "e"]);
  const py = io.py();
  const archivo = libres[0] ? FS.resolver(io.sesion.cwd, libres[0]) : buscarArchivoApp(py, io.sesion.cwd);
  if (!archivo || !FS.tieneArchivo(py, archivo)) {
    io.err(libres[0] ? `Error: Path does not exist ${libres[0]}\n` : "Error: Could not find a default file to run, please provide an explicit path (por ejemplo: fastapi dev main.py)\n");
    return 1;
  }
  const { modulo, carpeta } = moduloDeArchivo(py, archivo);
  return servidorPy(this, io, {
    estilo: sub === "dev" ? "fastapi-dev" : "fastapi-run", spec: `${modulo}:${opciones.app || "app"}`, carpetaModulo: carpeta, archivo,
    puerto: opciones.port, host: opciones.host, recargar: sub === "dev" && !opciones["no-reload"],
  });
}
COMANDOS.fastapi = comandoFastapi;

async function comandoUvicorn(a, io) {
  const { opciones, libres } = leerOpciones(a, ["port", "host", "app-dir", "workers", "log-level", "root-path", "env-file", "reload-dir"]);
  if (opciones.help || !libres[0]) { io[opciones.help ? "out" : "err"]("Uso: uvicorn modulo:app [--reload] [--port 8000] [--host 127.0.0.1] [--factory]\nEjemplo: uvicorn main:app --reload\n"); return opciones.help ? 0 : 2; }
  const spec = libres[0];
  const py = io.py();
  const base = opciones["app-dir"] ? FS.resolver(io.sesion.cwd, opciones["app-dir"]) ?? io.sesion.cwd : io.sesion.cwd;
  const archivo = FS.unir(base, spec.split(":")[0].replace(/\./g, "/") + ".py");
  const paquete = FS.unir(base, spec.split(":")[0].replace(/\./g, "/") + "/__init__.py");
  if (!FS.tieneArchivo(py, archivo) && !FS.tieneArchivo(py, paquete)) { io.err(`ERROR:    Error loading ASGI app. Could not import module "${spec.split(":")[0]}".\n`); return 1; }
  return servidorPy(this, io, { estilo: "uvicorn", spec: spec.includes(":") ? spec : `${spec}:app`, carpetaModulo: base, factory: Boolean(opciones.factory), puerto: opciones.port, host: opciones.host, recargar: Boolean(opciones.reload) });
}
COMANDOS.uvicorn = comandoUvicorn;

async function comandoFlask(a, io) {
  const { opciones, libres } = leerOpciones(a, ["app", "A", "port", "p", "host", "h"]);
  const sub = libres[0];
  if (opciones.help || sub !== "run") { io[opciones.help ? "out" : "err"]("Uso: flask --app app run [--debug] [--port 5000]\n"); return opciones.help ? 0 : 2; }
  const py = io.py();
  let spec = opciones.app || opciones.A || io.sesion.vars.FLASK_APP || "";
  if (!spec) spec = ["app", "wsgi"].find((n) => FS.tieneArchivo(py, FS.unir(io.sesion.cwd, n + ".py"))) || "";
  if (!spec) { io.err("Error: Could not locate a Flask application. Use the 'flask --app' option, 'FLASK_APP' environment variable, or a 'wsgi.py' or 'app.py' file in the current directory.\n"); return 2; }
  spec = spec.replace(/\.py$/, "").replace(/\//g, ".");
  return servidorPy(this, io, { estilo: "flask", spec, puerto: opciones.port || opciones.p, host: opciones.host || opciones.h, recargar: Boolean(opciones.debug || opciones.reload || io.sesion.vars.FLASK_DEBUG === "1") });
}
COMANDOS.flask = comandoFlask;

// django-admin startproject / startapp …: el django-admin de verdad (el de tu Django instalado), dentro del Python del navegador.
COMANDOS["django-admin"] = async function djangoAdmin(a, io) {
  if (!a.length || a[0] === "help" || a[0] === "--help") { io.out("Uso: django-admin startproject <nombre> [carpeta] · django-admin startapp <nombre> · django-admin --version\n"); return a.length ? 0 : 1; }
  const codigo = [
    "import importlib.util, sys",
    "if importlib.util.find_spec('django') is None:",
    "    print('django-admin: Django no está instalado. Instálalo con: pip install django', file=sys.stderr); raise SystemExit(1)",
    "from django.core import management",
    `management.execute_from_command_line(['django-admin', *${JSON.stringify(a.map(String))}])`,
  ].join("\n");
  return COMANDOS.python.call(this, ["-c", codigo], io);
};

COMANDOS.python = async function python(a, io) {
  if (a[0] === "-m" && (a[1] === "http.server" || a[1] === "SimpleHTTPServer")) return COMANDOS.__httpServerPython.call(this, a.slice(2), io);
  if (a[0] === "-m" && a[1] === "pip") return COMANDOS.pip.call(this, a.slice(2), io);
  if (a[0] === "-m" && (a[1] === "venv" || a[1] === "virtualenv")) return comandoVenv(this, a.slice(2), io);
  if (a[0] === "-m" && a[1] === "uvicorn") return comandoUvicorn.call(this, a.slice(2), io);
  if (a[0] === "-m" && a[1] === "flask") return comandoFlask.call(this, a.slice(2), io);
  if (a[0] === "-m" && (a[1] === "fastapi" || a[1] === "fastapi_cli")) return comandoFastapi.call(this, a.slice(2), io);
  const ej = this.ejecutores.python;
  if (!ej) return ejecutorNo(io, "python");
  if (a[0] === "--version" || a[0] === "-V") { io.out("Python 3.12 (Pyodide, en el navegador)\n"); return 0; }
  if (a[0] === "-m") {
    if (a[1] === "http.server") return COMANDOS.__httpServerPython.call(this, a.slice(2), io);
    if (a[1] === "pip") return COMANDOS.pip.call(this, a.slice(2), io);
    if (a[1] === "django") return COMANDOS["django-admin"].call(this, a.slice(2), io);
    io.err(`python: el módulo -m ${a[1] ?? ""} no está disponible aquí (sí: -m pip, -m venv, -m django, -m flask, -m uvicorn, -m http.server).\n`);
    return 1;
  }
  const venv = this.almacenVenv(io);
  const extra = venv ? { almacenPip: venv } : {};
  if (a[0] === "-c") return ej({ ...contexto(this, io), ...extra, ruta: "<cadena>", codigo: a[1] ?? "", args: [] });
  if (!a.length) { io.err("python: el modo interactivo (REPL) no está disponible. Ejecuta un archivo: python archivo.py\n"); return 1; }
  const f = archivoAEjecutar(this, io, "python", a[0], ["py"]);
  if (!f) return 1;
  // python manage.py runserver [puerto]: Django, servido en la vista previa (las demás órdenes de manage.py corren normal).
  if (FS.nombreBase(f.ruta) === "manage.py" && a[1] === "runserver" && this.ejecutores.servidorPy) {
    const ajustes = /DJANGO_SETTINGS_MODULE["']\s*,\s*["']([\w.]+)["']/.exec(f.codigo)?.[1];
    if (!ajustes) { io.err("No encontré DJANGO_SETTINGS_MODULE en manage.py.\n"); return 1; }
    const dir = a.slice(2).find((x) => !x.startsWith("-")) || "8000";
    const [host, puerto] = dir.includes(":") ? dir.split(":") : ["127.0.0.1", dir];
    return servidorPy(this, io, { estilo: "django", spec: `django:${ajustes}`, carpetaModulo: FS.carpetaDe(f.ruta), cwd: FS.carpetaDe(f.ruta) || io.sesion.cwd, puerto, host: host || "127.0.0.1", recargar: !a.includes("--noreload") });
  }
  // python main.py con uvicorn.run(app) o app.run() de Flask al final: se sirve igual que uvicorn / flask run.
  const arranque = /^if\s+__name__\s*==\s*["']__main__["']\s*:[\s\S]*?\b(uvicorn\.run|app\.run|socketio\.run)\(\s*["']?([\w.:]*)/m.exec(f.codigo);
  if (arranque && this.ejecutores.servidorPy) {
    const { modulo, carpeta } = moduloDeArchivo(io.py(), f.ruta);
    const puerto = /port\s*=\s*(\d+)/.exec(f.codigo.slice(arranque.index))?.[1];
    const recargar = /reload\s*=\s*True|debug\s*=\s*True/.test(f.codigo.slice(arranque.index));
    const esFlask = arranque[1] !== "uvicorn.run";
    const variable = !esFlask && arranque[2] && !arranque[2].includes(":") ? arranque[2] : "app";
    io.out(`\x1b[90m(${FS.nombreBase(f.ruta)} inicia un servidor: CódigoCamp lo sirve como ${esFlask ? "flask run" : "uvicorn"} en la vista previa)\x1b[0m\n`);
    return servidorPy(this, io, { estilo: esFlask ? "flask" : "uvicorn", spec: arranque[2]?.includes(":") ? arranque[2] : `${modulo}:${variable}`, carpetaModulo: carpeta, puerto, recargar });
  }
  // Importa un paquete que solo está en el servidor (pip con código en C): se ejecuta allí.
  const delServidor = this.pyServidor && this.ejecutores.pythonServidor ? necesitaServidor(io.py(), f.ruta, this.pyServidor.modulos()) : null;
  if (delServidor) return pythonEnServidor(this, io, f, a.slice(1), delServidor);
  // input(): los datos se piden en la terminal (o llegan pegados / por tubería) y Python los lee en orden.
  const lee = LEE_ENTRADA.python.test(f.codigo) || [...importsLocales(io.py(), f.ruta)].some((r) => LEE_ENTRADA.python.test(io.py().files[r] ?? ""));
  // Con JSPI el programa se pausa en cada input() y escribes en la terminal (como en un editor profesional); si no, se piden antes.
  const entrada = lee && !PAUSA_PYTHON ? await pedirEntrada(io, "python", "input(") : io.entrada ?? null;
  if (io.sesion.senal?.aborted) return 130;
  return ej({ ...contexto(this, io), ...extra, ruta: f.ruta, codigo: f.codigo, args: a.slice(1), entrada });
};
// Docker de verdad: se ejecuta con el Docker del servidor de CódigoCamp (Docker Desktop si lo corres en tu PC).
const DOCKER_CON_ARCHIVOS = new Set(["build", "run", "compose", "create", "cp", "image"]);
async function comandoDocker(a, io, { compose = false } = {}) {
  const ej = this.ejecutores.docker;
  if (!ej) return ejecutorNo(io, "Docker");
  const args = compose ? ["compose", ...a] : [...a];
  const sub = args[0] ?? "help";
  const py = io.py();
  const archivos = DOCKER_CON_ARCHIVOS.has(sub)
    ? Object.keys(py.files).filter((r) => !esMarcador(py.files[r]) && !/(^|\/)(node_modules|\.git|__pycache__|\.venv|venv)\//.test(r)).map((r) => ({ ruta: r, contenido: py.files[r] }))
    : null;
  const interactivo = args.some((x) => /^-[a-zA-Z]*i[a-zA-Z]*$/.test(x) || x === "--interactive") && sub !== "build";
  const entrada = interactivo ? await pedirEntrada(io, "docker", "-i") : io.entrada ?? "";
  if (io.sesion.senal?.aborted) return 130;
  if (["build", "pull", "compose"].includes(sub)) io.err(color.gris(sub === "compose" && args[1] === "up" ? "Levantando los servicios con Docker (si hay que descargar o construir imágenes, puede tardar unos minutos)…\n" : `docker ${sub}: trabajando (puede tardar unos minutos)…\n`));
  const r = await ej({ args, archivos, entrada, cwd: io.sesion.cwd });
  const texto = r.salida && !r.salida.endsWith("\n") ? r.salida + "\n" : r.salida || "";
  (r.error ? io.err : io.out)(texto);
  const publica = (sub === "run" && args.some((x) => /^(-p|--publish)(=|$)|^-P$/.test(x))) || (sub === "compose" && /^(up|start|restart)$/.test(args.find((x, i) => i > 0 && !x.startsWith("-")) ?? "")) || sub === "start" || sub === "restart";
  if (r.puertos?.length && !r.error && publica) {
    for (const p of r.puertos) io.out(color.cian(`🌐 Tu contenedor está en http://${location.hostname}:${p}`) + color.gris("  (ábrelo en otra pestaña)\n"));
  }
  return r.error ? 1 : 0;
}
COMANDOS.docker = function docker(a, io) { return comandoDocker.call(this, a, io); };
COMANDOS["docker-compose"] = function dockerCompose(a, io) { return comandoDocker.call(this, a, io, { compose: true }); };
COMANDOS.printf = function printf(a, io) {
  if (!a.length) { io.err("printf: uso: printf formato [argumentos]\n"); return 2; }
  const escapes = (t) => t.replace(/\\(n|t|r|\\|"|'|a|b|0)/g, (x, c) => ({ n: "\n", t: "\t", r: "\r", "\\": "\\", '"': '"', "'": "'", a: "", b: "", 0: "" })[c]);
  const [formato, ...args] = a;
  const usa = /%[-+ 0#]*\d*(?:\.\d+)?[sdifxXoc]/.test(formato);
  let salida = "";
  let i = 0;
  do {
    salida += escapes(formato).replace(/%%|%([-+ 0#]*)(\d*)(?:\.(\d+))?([sdifxXoc])/g, (todo, banderas, ancho, prec, tipo) => {
      if (todo === "%%") return "%";
      const v = args[i++] ?? "";
      let t;
      if (tipo === "s") t = prec ? v.slice(0, +prec) : v;
      else if (tipo === "c") t = v.slice(0, 1);
      else if (tipo === "f") t = (parseFloat(v) || 0).toFixed(prec ? +prec : 6);
      else { const n = parseInt(v, 10) || 0; t = tipo === "x" ? n.toString(16) : tipo === "X" ? n.toString(16).toUpperCase() : tipo === "o" ? n.toString(8) : String(n); }
      if (ancho) t = banderas.includes("-") ? t.padEnd(+ancho) : t.padStart(+ancho, banderas.includes("0") && tipo !== "s" ? "0" : " ");
      return t;
    });
  } while (usa && i < args.length);
  io.out(salida);
  return 0;
};
instalarComandos(COMANDOS);
instalarServidoresDev(COMANDOS, { contexto, archivoAEjecutar, ejecutorNo, ruta });
COMANDOS.true = () => 0;
COMANDOS.false = () => 1;
COMANDOS[":"] = () => 0;
COMANDOS.python3 = COMANDOS.python;

/** .py del proyecto que importa un programa (en su misma carpeta), para saber si alguno usa input(). */
function importsLocales(py, ruta) {
  const dir = FS.carpetaDe(ruta);
  const vistos = new Set();
  const pendientes = [ruta];
  while (pendientes.length) {
    const r = pendientes.pop();
    for (const m of (py.files[r] ?? "").matchAll(/^[ \t]*(?:from[ \t]+([\w]+)|import[ \t]+([\w]+))/gm)) {
      const local = FS.unir(dir, `${m[1] ?? m[2]}.py`);
      if (FS.tieneArchivo(py, local) && !vistos.has(local)) { vistos.add(local); pendientes.push(local); }
    }
  }
  return vistos;
}

async function pythonEnServidor(shell, io, f, args, modulo) {
  const archivos = archivosParaServidor(io.py(), f.ruta);
  if ((io.entrada === null || io.entrada === undefined) && io.sesion.leerLinea && shell.ejecutores.sesionServidor
      && (LEE_ENTRADA.python.test(f.codigo) || Object.values(archivos).some?.((a) => LEE_ENTRADA.python.test(a?.contenido ?? "")))) {
    io.err(color.gris(`Ejecutando ${f.ruta} en el servidor (usa «${modulo}», instalado allí con pip)…\n`));
    const r = await shell.ejecutores.pythonServidor({ ruta: f.ruta, archivos, args, interactivo: true });
    if (r.sesion) return conversar(shell, io, r.sesion, r.salida);
    (r.error ? io.err : io.out)(r.salida && !r.salida.endsWith("\n") ? r.salida + "\n" : r.salida || "");
    return r.error ? 1 : 0;
  }
  const entrada = await pedirEntrada(io, "python", f.codigo);
  if (io.sesion.senal?.aborted) return 130;
  io.err(color.gris(`Ejecutando ${f.ruta} en el servidor (usa «${modulo}», instalado allí con pip)…\n`));
  const { salida, error } = await shell.ejecutores.pythonServidor({ ruta: f.ruta, archivos, entrada, args });
  const texto = salida && !salida.endsWith("\n") ? salida + "\n" : salida || "";
  (error ? io.err : io.out)(texto);
  const falta = /No module named '([\w.]+)'/.exec(texto)?.[1];
  if (error && falta) io.err(color.amarillo(`Instálalo con: pip install ${falta.split(".")[0]}\n`));
  return error ? 1 : 0;
}
COMANDOS.pip = async function pip(a, io) {
  if (!this.paquetes) return ejecutorNo(io, "pip");
  const venv = this.almacenVenv(io);
  return this.paquetes.pip({ args: a, proyecto: io.py(), cwd: io.sesion.cwd, out: io.out, err: io.err, ...(venv ? { almacen: venv } : {}) });
};
COMANDOS.pip3 = COMANDOS.pip;
COMANDOS.npm = async function npm(a, io) {
  if (!this.paquetes) return ejecutorNo(io, "npm");
  return this.paquetes.npm({
    args: a, proyecto: io.py(), out: io.out, err: io.err, cambio: () => this.cambio({ origen: "terminal" }),
    ejecutar: (linea) => this.ejecutar(linea, io.sesion), cwd: io.sesion.cwd, leerLinea: io.sesion.leerLinea,
  });
};
COMANDOS.vite = function vite(a, io) {
  const sub = a.find((x) => !x.startsWith("-")) ?? "dev";
  const py = io.py();
  const cwd = io.sesion.cwd;
  const pagina = FS.unir(cwd, "index.html");
  if (sub === "build") {
    io.out(color.gris("vite build empaqueta la app para publicarla. Aquí no hace falta: la vista previa ya la sirve tal cual. Para publicarla, súbela a GitHub (git push) o descárgala en .zip.\n"));
    return 0;
  }
  if (!["dev", "serve", "preview"].includes(sub)) { io.err(`vite: orden desconocida «${sub}». Usa: vite, vite build o vite preview.\n`); return 1; }
  if (!FS.tieneArchivo(py, pagina)) { io.err(`vite: no hay index.html en ${FS.rutaAbsoluta(cwd)}. Entra a la carpeta del proyecto (cd mi-app) o crea uno con: npm create vite@latest mi-app -- --template react\n`); return 1; }
  io.out(`\n  ${color.verde("VITE")} listo (simulado en CódigoCamp)\n\n  ➜  Vista previa: ${pagina}\n\n`);
  if (this.abrirVista) this.abrirVista(pagina);
  else io.out(color.gris("Abre la vista previa con el botón del ojo.\n"));
  return 0;
};
COMANDOS.npx = async function npx(a, io) {
  const [orden, ...resto] = a.filter((x) => x !== "-y" && x !== "--yes");
  if (/^create-(vite|react-app)(@.*)?$/.test(orden ?? "")) return COMANDOS.npm.call(this, ["create", orden.replace(/^create-/, ""), ...resto], io);
  if (/^vite(@.*)?$/.test(orden ?? "")) return COMANDOS.vite.call(this, resto, io);
  const real = { tsx: "ts-node" }[orden] ?? orden;
  if (orden && COMANDOS[real] && !["npm", "npx"].includes(real)) return COMANDOS[real].call(this, resto, io);
  io.err(`npx: no se puede descargar «${orden ?? ""}» en el navegador. Se pueden ejecutar con npx: ts-node, tsx, node, python y el resto de comandos de esta terminal.\n`);
  return 127;
};
COMANDOS.py = COMANDOS.python;
// yarn / pnpm / bun: lo mismo que npm (yarn dev = npm run dev, yarn add x = npm install x)
const comoNpm = (nombre) => async function (a, io) {
  const [orden, ...resto] = a;
  const npm = (args) => COMANDOS.npm.call(this, args, io);
  if (!orden || orden === "install" || orden === "i") return npm(["install", ...resto]);
  if (orden === "add") return npm(["install", ...resto.filter((x) => x !== "-D" && x !== "--dev")]);
  if (orden === "remove" || orden === "rm") return npm(["uninstall", ...resto]);
  if (orden === "create" || orden === "dlx" || orden === "x") return COMANDOS.npx.call(this, orden === "create" ? [`create-${resto[0]}`, ...resto.slice(1)] : resto, io);
  if (orden === "run") return npm(["run", ...resto]);
  if (["init", "test", "start", "list", "ls"].includes(orden)) return npm([orden, ...resto]);
  return npm(["run", orden, ...resto]);
};
COMANDOS.yarn = comoNpm("yarn"); COMANDOS.pnpm = comoNpm("pnpm"); COMANDOS.bun = comoNpm("bun"); COMANDOS.bunx = COMANDOS.pnpx = function (a, io) { return COMANDOS.npx.call(this, a, io); };
COMANDOS.sqlite3 = async function sqlite3(a, io) {
  const cargar = this.ejecutores.cargarSQL;
  if (!cargar) return ejecutorNo(io, "sqlite3");
  if (a[0] === "--version" || a[0] === "-version") { io.out("3.x (sql.js, SQLite en WebAssembly)\n"); return 0; }
  let SQL;
  try { SQL = await cargar(); } catch (e) { io.err(`${e.message}\n`); return 1; }
  return comandoSqlite({
    args: a, py: io.py(), cwd: io.sesion.cwd, out: io.out, err: io.err, leerLinea: io.sesion.leerLinea, entrada: io.entrada, SQL,
    leerArchivo: this.leerArchivo, subirArchivo: this.subirArchivo, cambio: () => this.cambio({ origen: "terminal" }),
  });
};
COMANDOS.sqlite = COMANDOS.sqlite3;
COMANDOS.mysql = function mysql(a, io) {
  return comandoMysql({ args: a, py: io.py(), cwd: io.sesion.cwd, out: io.out, err: io.err, leerLinea: io.sesion.leerLinea, entrada: io.entrada, cliente: this.bd });
};
COMANDOS.mariadb = COMANDOS.mysql;
COMANDOS.psql = function psql(a, io) {
  return comandoPsql({ args: a, py: io.py(), cwd: io.sesion.cwd, out: io.out, err: io.err, leerLinea: io.sesion.leerLinea, entrada: io.entrada, cliente: this.bd, entorno: io.sesion.vars });
};
COMANDOS.mongosh = function mongosh(a, io) {
  return comandoMongo({ args: a, py: io.py(), cwd: io.sesion.cwd, out: io.out, err: io.err, leerLinea: io.sesion.leerLinea, entrada: io.entrada, cliente: this.bd });
};
COMANDOS.mongo = COMANDOS.mongosh;
COMANDOS["redis-cli"] = function redis(a, io) {
  return comandoRedis({ args: a, out: io.out, err: io.err, leerLinea: io.sesion.leerLinea, entrada: io.entrada, cliente: this.bd });
};
COMANDOS["bd-puente"] = function puente(a, io) { return comandoPuente({ args: a, out: io.out, err: io.err, cliente: this.bd }); };

const AUXILIARES = { java: ["java"], c: ["h", "c"], cpp: ["h", "hpp", "hh", "cpp", "cc", "cxx", "c"] };

/** Los demás archivos que el compilador necesita: otras clases de Java de la carpeta, cabeceras y .c/.cpp de C/C++. */
export function archivosAuxiliares(py, lenguaje, rutaPrincipal) {
  const ext = AUXILIARES[lenguaje];
  if (!ext) return [];
  const carpeta = FS.carpetaDe(rutaPrincipal);
  const rutas = lenguaje === "java" ? FS.archivosEn(py, carpeta) : FS.archivosEn(py, carpeta).filter((r) => FS.carpetaDe(r) === carpeta);
  return rutas.filter((r) => r !== rutaPrincipal && ext.includes(FS.extension(r)) && !esMarcador(py.files[r]))
    .slice(0, 40).map((r) => ({ nombre: r, contenido: py.files[r] }));
}

/** ¿El navegador puede pausar Python mientras escribes? (JSPI: Chrome/Edge 137+, también en Android) */
export const PAUSA_PYTHON = typeof globalThis.WebAssembly?.Suspending === "function";

/** Conversa con un programa que corre en el servidor: muestra lo que imprime y le manda cada línea que escribes
 *  (como en un editor profesional). Ctrl+D = fin de la entrada; Ctrl+C = detener. */
async function conversar(shell, io, sid, inicial = "") {
  const ss = shell.ejecutores.sesionServidor;
  if (inicial) io.out(inicial);
  const { sesion } = io;
  let detenido = false, leyendo = true;
  const detener = () => { if (!detenido) { detenido = true; ss.detener(sid).catch(() => {}); } };
  sesion.senal?.addEventListener("abort", detener, { once: true });
  (async () => {
    while (leyendo) {
      const v = await sesion.leerLinea("");
      if (!leyendo) break;
      if (v === null) { if (sesion.senal?.aborted) detener(); else ss.eof(sid).catch(() => {}); break; }
      ss.entrada(sid, v + "\n").catch(() => {});
    }
  })();
  let desde = 0, fallos = 0, codigo = 0;
  for (;;) {
    let r;
    try {
      r = await ss.leer(sid, desde);
      fallos = 0;
    } catch (e) {
      if (/ya no existe/i.test(e.message)) break;
      if (++fallos > 4) { io.err(`\n${color.rojo(e.message)}\n`); codigo = 1; break; }
      await new Promise((ok) => setTimeout(ok, 700 * fallos));
      continue;
    }
    if (r.texto) io.out(r.texto.replace(/\r\n/g, "\n"));
    desde = r.desde;
    if (r.fin) { codigo = r.codigo ?? 0; break; }
  }
  leyendo = false;
  sesion.cancelarLectura?.();
  return detenido ? 130 : codigo;
}

async function pedirEntrada(io, lenguaje, codigo) {
  if (io.entrada !== null && io.entrada !== undefined) return io.entrada;   // programa < datos.txt  o  echo 5 | programa
  if (!LEE_ENTRADA[lenguaje]?.test(codigo) || !io.sesion.leerLinea) return "";
  io.err(color.gris("Este programa lee datos del teclado. Escribe cada dato y pulsa Enter; deja una línea vacía para ejecutar.\n"));
  const lineas = [];
  while (lineas.length < 200) {
    const l = await io.sesion.leerLinea(color.cian("» "));
    if (l === null || l === "" || io.sesion.senal?.aborted) break;
    lineas.push(l);
  }
  return lineas.join("\n");
}

const AVISO_EN_LINEA = new Set();
async function enServidor(shell, io, lenguaje, f, { guardarComo } = {}) {
  const ej = shell.ejecutores.servidor;
  if (!ej) return ejecutorNo(io, "La ejecución en servidor");
  const lee = (io.entrada === null || io.entrada === undefined) && io.sesion.leerLinea && shell.ejecutores.sesionServidor && LEE_ENTRADA[lenguaje]?.test(f.codigo);
  if (lee && guardarComo) {
    // gcc main.c -o main / javac Main.java: el programa lee del teclado, así que se compila y ejecuta de forma
    // interactiva cuando lo lances (./main, java Main) para que escribas mientras corre.
    io.sesion.binarios[guardarComo] = { texto: "", codigo: 0, diferido: { lenguaje, f: { ruta: f.ruta, codigo: f.codigo } } };
    return 0;
  }
  if (lee) {
    const archivos = archivosAuxiliares(io.py(), lenguaje, f.ruta);
    io.err(color.gris(`Compilando y ejecutando ${f.ruta}${archivos.length ? ` (+${archivos.length} archivo${archivos.length === 1 ? "" : "s"} del proyecto)` : ""}…\n`));
    const r = await ej({ lenguaje, codigo: f.codigo, archivos, interactivo: true });
    if (r.sesion) return conversar(shell, io, r.sesion, r.salida);
    if (!r.sinInteractivo) {   // no compiló: se muestran los errores
      (r.error ? io.err : io.out)(r.salida && !r.salida.endsWith("\n") ? r.salida + "\n" : r.salida || "");
      return r.error ? 1 : 0;
    }
    // El servidor no tiene ese compilador (se compila en línea): los datos se piden antes, como siempre.
  }
  const entrada = await pedirEntrada(io, lenguaje, f.codigo);
  if (io.sesion.senal?.aborted) return 130;
  const archivos = archivosAuxiliares(io.py(), lenguaje, f.ruta);
  io.err(color.gris(`Compilando y ejecutando ${f.ruta}${archivos.length ? ` (+${archivos.length} archivo${archivos.length === 1 ? "" : "s"} del proyecto)` : ""}…\n`));
  const { salida, error, donde } = await ej({ lenguaje, codigo: f.codigo, entrada, archivos, senal: io.sesion.senal });
  const texto = salida && !salida.endsWith("\n") ? salida + "\n" : salida || "";
  if (donde === "en_linea" && !AVISO_EN_LINEA.has(lenguaje)) {
    AVISO_EN_LINEA.add(lenguaje);
    io.err(color.gris(`(Se compiló en línea —Wandbox${lenguaje === "kotlin" ? " / Kotlin Playground" : ""}— porque el servidor de CódigoCamp no tiene este compilador instalado. Funciona sin instalar nada; no pongas contraseñas en el código.)\n`));
  }
  if (guardarComo) {
    // Compilar y ejecutar ocurren juntos en el servidor: se guarda el resultado y se muestra al lanzar el programa.
    io.sesion.binarios[guardarComo] = { texto, codigo: error ? 1 : 0 };
    return 0;
  }
  (error ? io.err : io.out)(texto);
  return error ? 1 : 0;
}

const compilador = (nombre, lenguaje, extensiones, { porDefecto = "a.out" } = {}) => async function compilar(a, io) {
  const iO = a.indexOf("-o");
  const salida = iO >= 0 ? a[iO + 1] : null;
  const fuente = a.find((x, i) => !x.startsWith("-") && a[i - 1] !== "-o" && extensiones.includes(FS.extension(x)));
  const f = archivoAEjecutar(this, io, nombre, fuente, extensiones);
  if (!f) return 1;
  const destino = ruta(io, salida ?? porDefecto);
  return enServidor(this, io, lenguaje, f, { guardarComo: destino ?? FS.unir(io.sesion.cwd, porDefecto) });
};
COMANDOS.gcc = compilador("gcc", "c", ["c"]);
COMANDOS.cc = COMANDOS.gcc;
COMANDOS["g++"] = compilador("g++", "cpp", ["cpp", "cc", "cxx"]);
COMANDOS.rustc = compilador("rustc", "rust", ["rs"], { porDefecto: "main" });
COMANDOS.kotlinc = async function kotlinc(a, io) {
  const fuente = a.find((x) => FS.extension(x) === "kt");
  const f = archivoAEjecutar(this, io, "kotlinc", fuente, ["kt"]);
  if (!f) return 1;
  const iD = a.indexOf("-d");
  const jar = iD >= 0 ? ruta(io, a[iD + 1]) : ruta(io, FS.nombreBase(f.ruta).replace(/\.kt$/, ".jar"));
  return enServidor(this, io, "kotlin", f, { guardarComo: `jar:${jar}` });
};
COMANDOS.javac = async function javac(a, io) {
  const fuente = a.find((x) => FS.extension(x) === "java");
  const f = archivoAEjecutar(this, io, "javac", fuente, ["java"]);
  if (!f) return 1;
  const clase = /public\s+(?:final\s+|abstract\s+)*(?:class|interface|enum|record)\s+(\w+)/.exec(f.codigo)?.[1] ?? FS.nombreBase(f.ruta).replace(/\.java$/, "");
  return enServidor(this, io, "java", f, { guardarComo: `clase:${clase}` });
};
COMANDOS.java = async function java(a, io) {
  if (a[0] === "-jar") {
    const jar = ruta(io, a[1] ?? "");
    const guardado = io.sesion.binarios[`jar:${jar}`];
    if (!guardado) { io.err(`Error: no se puede acceder al archivo jar ${a[1] ?? ""}. Compílalo primero con kotlinc.\n`); return 1; }
    if (guardado.diferido) return enServidor(this, io, guardado.diferido.lenguaje, guardado.diferido.f);
    io.out(guardado.texto);
    return guardado.codigo;
  }
  const arg = a.find((x) => !x.startsWith("-"));
  if (arg && FS.extension(arg) === "java") {
    const f = archivoAEjecutar(this, io, "java", arg, ["java"]);
    return f ? enServidor(this, io, "java", f) : 1;
  }
  const guardado = arg ? io.sesion.binarios[`clase:${arg}`] : null;
  if (!guardado) { io.err(`Error: no se ha encontrado o cargado la clase principal ${arg ?? ""}.\nUsa «java Archivo.java» o compila antes con javac Archivo.java\n`); return 1; }
  if (guardado.diferido) return enServidor(this, io, guardado.diferido.lenguaje, guardado.diferido.f);
  io.out(guardado.texto);
  return guardado.codigo;
};
const interpretado = (nombre, lenguaje, ext, previo = null) => async function interpretar(a, io) {
  const args = previo ? (a[0] === previo ? a.slice(1) : null) : a;
  if (args === null) { io.err(`${nombre}: solo se admite «${nombre} ${previo} archivo.${ext}»\n`); return 1; }
  const f = archivoAEjecutar(this, io, nombre, args[0], [ext]);
  return f ? enServidor(this, io, lenguaje, f) : 1;
};
const phpNormal = interpretado("php", "php", "php");
COMANDOS.php = function php(a, io) {
  if (a.includes("-S")) return COMANDOS.__phpServidor.call(this, a, io);
  if (a[0] === "artisan" && (a[1] === "serve" || a[1] === "dev")) return COMANDOS.__artisan.call(this, a.slice(2), io);
  return phpNormal.call(this, a, io);
};
COMANDOS.ruby = interpretado("ruby", "ruby", "rb");
COMANDOS.swift = interpretado("swift", "swift", "swift");
const goNormal = interpretado("go", "go", "go", "run");
COMANDOS.go = function go(a, io) {
  const py = io.py();
  const codigo = Object.entries(py.files).filter(([r]) => r.endsWith(".go")).map(([, t]) => t).join("\n");
  const m = /ListenAndServe\(\s*"[^"]*:(\d{2,5})"|\.Run\(\s*"[^"]*:(\d{2,5})"|\.Listen\(\s*"[^"]*:(\d{2,5})"/.exec(codigo);
  if (a[0] === "run" && (m || /ListenAndServe|gin\.Default|fiber\.New|echo\.New/.test(codigo))) return COMANDOS.__goServidor.call(this, a.slice(1), io, Number(m?.[1] || m?.[2] || m?.[3] || 8080));
  return goNormal.call(this, a, io);
};
const dotnetNormal = interpretado("dotnet", "csharp", "cs", "run");
COMANDOS.dotnet = function dotnet(a, io) {
  const py = io.py();
  if ((a[0] === "run" || a[0] === "watch") && Object.entries(py.files).some(([r, t]) => r.endsWith(".cs") && /WebApplication\.CreateBuilder|UseUrls|MapGet\(/.test(t))) return COMANDOS.__dotnetServidor.call(this, a.slice(1), io, 5000);
  return dotnetNormal.call(this, a, io);
};
// Más lenguajes (se ejecutan en el servidor de CódigoCamp o en línea): lua, perl, Rscript, scala, runghc, elixir, julia,
// groovy, crystal run, nim r, ocaml, rdmd, fpc, zig run, sbcl. Acepta opciones antes del archivo (nim r --hints:off x.nim).
const interpretadoFlexible = (nombre, lenguaje, exts, sub = null) => async function interpretar(a, io) {
  let args = a;
  if (sub && args[0] === sub) args = args.slice(1);
  const archivo = args.find((x) => exts.some((e) => x.toLowerCase().endsWith(`.${e}`))) ?? args.find((x) => !x.startsWith("-"));
  const f = archivoAEjecutar(this, io, nombre, archivo, exts);
  return f ? enServidor(this, io, lenguaje, f) : 1;
};
COMANDOS["lua"] = interpretadoFlexible("lua", "lua", ["lua"], null);
COMANDOS["lua5.4"] = interpretadoFlexible("lua5.4", "lua", ["lua"], null);
COMANDOS["luajit"] = interpretadoFlexible("luajit", "lua", ["lua"], null);
COMANDOS["perl"] = interpretadoFlexible("perl", "perl", ["pl"], null);
COMANDOS["Rscript"] = interpretadoFlexible("Rscript", "r", ["r"], null);
COMANDOS["scala"] = interpretadoFlexible("scala", "scala", ["scala"], null);
COMANDOS["scala-cli"] = interpretadoFlexible("scala-cli", "scala", ["scala"], "run");
COMANDOS["runghc"] = interpretadoFlexible("runghc", "haskell", ["hs"], null);
COMANDOS["runhaskell"] = interpretadoFlexible("runhaskell", "haskell", ["hs"], null);
COMANDOS["ghc"] = interpretadoFlexible("ghc", "haskell", ["hs"], null);
COMANDOS["elixir"] = interpretadoFlexible("elixir", "elixir", ["exs", "ex"], null);
COMANDOS["julia"] = interpretadoFlexible("julia", "julia", ["jl"], null);
COMANDOS["groovy"] = interpretadoFlexible("groovy", "groovy", ["groovy"], null);
COMANDOS["crystal"] = interpretadoFlexible("crystal", "crystal", ["cr"], "run");
COMANDOS["nim"] = interpretadoFlexible("nim", "nim", ["nim"], "r");
COMANDOS["ocaml"] = interpretadoFlexible("ocaml", "ocaml", ["ml"], null);
COMANDOS["rdmd"] = interpretadoFlexible("rdmd", "d", ["d"], null);
COMANDOS["dmd"] = interpretadoFlexible("dmd", "d", ["d"], null);
COMANDOS["ldc2"] = interpretadoFlexible("ldc2", "d", ["d"], null);
COMANDOS["fpc"] = interpretadoFlexible("fpc", "pascal", ["pas"], null);
COMANDOS["zig"] = interpretadoFlexible("zig", "zig", ["zig"], "run");
COMANDOS["sbcl"] = interpretadoFlexible("sbcl", "lisp", ["lisp"], null);
COMANDOS["clisp"] = interpretadoFlexible("clisp", "lisp", ["lisp"], null);


COMANDOS.run = async function run(a, io) {
  const f = archivoAEjecutar(this, io, "run", a[0], ["js"]);
  if (!f) return 1;
  const linea = comandoParaArchivo(f.ruta, io.sesion.cwd);
  if (!linea) { io.err(`run: no sé ejecutar archivos .${FS.extension(f.ruta)}. Los archivos HTML/CSS se ven con «Vista previa».\n`); return 1; }
  io.out(color.gris(`$ ${linea}\n`));
  return this.ejecutar(linea, io.sesion);
};
