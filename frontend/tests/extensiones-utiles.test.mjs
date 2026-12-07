import test from "node:test";
import assert from "node:assert/strict";
import { configurarExtension, extensionConfigurada } from "../js/trabajo/extensiones-utiles.js";

test("EditorConfig agrega solo el archivo curado, también dentro de un workspace", () => {
  const files = {};
  const r = configurarExtension(files, "editorconfig", "apps/web");
  assert.deepEqual(Object.keys(r.cambios), ["apps/web/.editorconfig"]);
  assert.match(r.cambios["apps/web/.editorconfig"], /insert_final_newline = true/);
  assert.equal(r.comando, null);
});

test("Prettier conserva scripts y prepara la instalación explícita de su dependencia", () => {
  const files = { "package.json": JSON.stringify({ name: "demo", scripts: { start: "vite" } }) };
  const r = configurarExtension(files, "prettier");
  const pkg = JSON.parse(r.cambios["package.json"]);
  assert.deepEqual(pkg.scripts, { start: "vite", format: "prettier --write .", "format:check": "prettier --check ." });
  assert.equal(r.comando, "npm install --save-dev prettier");
  assert.equal(extensionConfigurada({ ...files, ...r.cambios }, "prettier"), true);
  assert.equal(files["package.json"], JSON.stringify({ name: "demo", scripts: { start: "vite" } }), "no muta el proyecto al planear");
});

test("paquete anidado conserva su ruta al preparar el comando de instalación", () => {
  const r = configurarExtension({}, "prettier", "apps/web & ui");
  assert.equal(r.comando, 'cd "/workspace/apps/web & ui" && npm install --save-dev prettier');
});

test("no sobrescribe configuraciones ajenas ni scripts existentes", () => {
  assert.throws(() => configurarExtension({ ".prettierrc.json": "{}" }, "prettier"), /Ya existe/);
  assert.throws(() => configurarExtension({ "package.json": JSON.stringify({ scripts: { lint: "custom" } }) }, "eslint"), /script "lint" ya existe/);
  assert.throws(() => configurarExtension({ "package.json": JSON.stringify({ scripts: [] }) }, "eslint"), /scripts.*objeto/);
});

test("rechaza extensiones fuera del catálogo", () => {
  assert.throws(() => configurarExtension({}, "paquete-arbitrario"), /catálogo confiable/);
});
