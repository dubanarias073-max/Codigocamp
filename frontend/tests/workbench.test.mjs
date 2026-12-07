import test from "node:test";
import assert from "node:assert/strict";
import { ejecutarTarea, lanzarConfiguracion, normalizarWorkspace, plantillaLaunch, plantillaTasks } from "../js/trabajo/workbench.js";

test("workspace lee launch, tasks y settings", () => {
  const cfg = normalizarWorkspace({
    ".vscode/launch.json": '{"version":"0.2.0","configurations":[{"name":"Web","type":"node","request":"launch","program":"${file}"}]}',
    ".vscode/tasks.json": '{"version":"2.0.0","tasks":[{"label":"test","command":"npm test"}]}',
    ".vscode/settings.json": '{"editor.fontSize":16}',
  });
  assert.equal(cfg.launch.configurations[0].name, "Web");
  assert.equal(cfg.tasks.tasks[0].command, "npm test");
  assert.equal(cfg.settings["editor.fontSize"], 16);
});

test("plantillas crean configuraciones de Python, Node y tareas", () => {
  assert.equal(plantillaLaunch("main.py").configurations[0].type, "python");
  assert.equal(plantillaLaunch("app.js").configurations[0].type, "node");
  assert.equal(plantillaTasks("main.py").tasks[0].command, "python ${file}");
});

test("launch y tasks reemplazan variables", () => {
  const launch = lanzarConfiguracion(
    { name: "actual", type: "python", request: "launch", program: "${file}", cwd: "." },
    { file: "src/main.py" },
  );
  assert.equal(launch, "cd '.' && python src/main.py");
  const tarea = ejecutarTarea(
    { label: "test", command: "python ${file}", options: { cwd: "backend" } },
    { file: "tests/test.py" },
  );
  assert.equal(tarea, "cd 'backend' && python tests/test.py");
});
