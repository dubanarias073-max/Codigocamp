// Configuracion de proyecto compatible con flujos habituales de VS Code.
export function normalizarWorkspace(files = {}) {
  return {
    settings: leerJson(files[".vscode/settings.json"], {}),
    launch: leerJson(files[".vscode/launch.json"], { version: "0.2.0", configurations: [] }),
    tasks: leerJson(files[".vscode/tasks.json"], { version: "2.0.0", tasks: [] }),
  };
}

function leerJson(texto, defecto) {
  if (typeof texto !== "string") return defecto;
  try {
    return JSON.parse(texto.replace(/^\uFEFF/, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1"));
  } catch {
    return defecto;
  }
}

export function plantillaLaunch(ruta = "") {
  const ext = String(ruta).split(".").pop()?.toLowerCase();
  const base = {
    version: "0.2.0",
    configurations: [],
  };
  if (ext === "py") base.configurations.push({
    name: "Python: archivo actual",
    type: "python",
    request: "launch",
    program: "${file}",
  });
  else if (["js", "mjs", "cjs"].includes(ext)) base.configurations.push({
    name: "Node: archivo actual",
    type: "node",
    request: "launch",
    program: "${file}",
  });
  else if (ext === "java") base.configurations.push({
    name: "Java: archivo actual",
    type: "java",
    request: "launch",
    mainClass: "${fileBasenameNoExtension}",
  });
  else base.configurations.push({
    name: "Ejecutar archivo actual",
    type: "node",
    request: "launch",
    program: "${file}",
  });
  return base;
}

export function plantillaTasks(ruta = "") {
  const ext = String(ruta).split(".").pop()?.toLowerCase();
  let tarea = "npm test";
  if (ext === "py") tarea = "python ${file}";
  else if (["js", "mjs", "cjs"].includes(ext)) tarea = "node ${file}";
  else if (ext === "html") tarea = "live-preview ${workspaceFolder}";
  return {
    version: "2.0.0",
    tasks: [{
      label: "ejecutar",
      type: "shell",
      command: tarea,
      group: "build",
      problemMatcher: [],
    }],
  };
}

export function lanzarConfiguracion(config, variables = {}) {
  const resolver = (valor) => String(valor ?? "").replace(/\$\{(file|workspaceFolder|fileBasenameNoExtension)\}/g, (_, variable) => variables[variable] ?? "");
  const destino = resolver(config.command || config.program);
  if (!destino) throw new Error("La configuracion no tiene comando ni programa.");
  let comando = destino;
  if (config.command) {
    // Comandos explícitos tienen prioridad.
  } else if (config.type === "python") comando = `python ${destino}`;
  else if (config.type === "node") comando = `node ${destino}`;
  else if (config.type === "java") comando = `java ${destino}`;
  else if (config.type === "go") comando = `go run ${destino}`;
  else if (config.type === "cpp" || config.type === "c") {
    const salida = destino.replace(/\.[^.]+$/, "");
    comando = `g++ ${destino} -o ${salida} && ./${salida}`;
  }
  if (config.cwd) return `cd ${citar(resolver(config.cwd))} && ${comando}`;
  return comando;
}

export function ejecutarTarea(tarea, variables = {}) {
  if (!tarea) throw new Error("Selecciona una tarea.");
  if (typeof tarea.command !== "string" || !tarea.command.trim()) throw new Error("La tarea no tiene comando.");
  let comando = tarea.command;
  for (const [clave, valor] of Object.entries(variables)) comando = comando.replaceAll(`\${${clave}}`, String(valor));
  if (tarea.options?.cwd) comando = `cd ${citar(tarea.options.cwd)} && ${comando}`;
  return comando;
}

function citar(valor) {
  const t = String(valor).replace(/'/g, "'\\''");
  return `'${t}'`;
}
