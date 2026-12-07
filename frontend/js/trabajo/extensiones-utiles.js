const JSON_EXT = {
  id: "editorconfig",
  nombre: "EditorConfig",
  categoria: "Formato",
  resumen: "Unifica finales de línea, UTF-8 y sangría para todo el equipo.",
  archivos: {
    ".editorconfig": "root = true\n\n[*]\ncharset = utf-8\nend_of_line = lf\ninsert_final_newline = true\ntrim_trailing_whitespace = true\n\n[*.{js,mjs,cjs,ts,tsx,json,css,html}]\nindent_style = space\nindent_size = 2\n\n[*.py]\nindent_style = space\nindent_size = 4\n",
  },
};

const PRETTIER = {
  id: "prettier",
  nombre: "Prettier",
  categoria: "Formato",
  resumen: "Formatea JavaScript, TypeScript, HTML, CSS y JSON con reglas compartidas.",
  archivos: {
    ".prettierrc.json": JSON.stringify({ semi: true, singleQuote: true, trailingComma: "all", printWidth: 100 }, null, 2) + "\n",
    ".prettierignore": "node_modules\n.venv\nvenv\ndist\nbuild\ncoverage\n",
  },
  paquetes: ["prettier"],
  scripts: { format: "prettier --write .", "format:check": "prettier --check ." },
};

const ESLINT = {
  id: "eslint",
  nombre: "ESLint",
  categoria: "Calidad",
  resumen: "Detecta errores comunes en JavaScript y TypeScript con reglas explícitas.",
  archivos: {
    "eslint.config.js": "import js from '@eslint/js';\n\nexport default [\n  { ignores: ['node_modules/**', 'dist/**', 'build/**', 'coverage/**'] },\n  js.configs.recommended,\n  {\n    files: ['**/*.{js,mjs,cjs}'],\n    languageOptions: { globals: { console: 'readonly', process: 'readonly', window: 'readonly', document: 'readonly' } },\n    rules: { 'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }] },\n  },\n];\n",
  },
  paquetes: ["eslint", "@eslint/js"],
  scripts: { lint: "eslint ." },
};

const VITEST = {
  id: "vitest",
  nombre: "Vitest",
  categoria: "Pruebas",
  resumen: "Ejecuta pruebas unitarias rápidas compatibles con proyectos Vite.",
  archivos: {
    "vitest.config.js": "import { defineConfig } from 'vitest/config';\n\nexport default defineConfig({\n  test: { environment: 'node', globals: true, include: ['**/*.{test,spec}.{js,ts}'] },\n});\n",
    "example.test.js": "import { describe, expect, it } from 'vitest';\n\ndescribe('proyecto', () => {\n  it('ejecuta una prueba de ejemplo', () => {\n    expect(1 + 1).toBe(2);\n  });\n});\n",
  },
  paquetes: ["vitest"],
  scripts: { test: "vitest", "test:run": "vitest run" },
};

export const EXTENSIONES_UTILES = [JSON_EXT, PRETTIER, ESLINT, VITEST];

const enRaiz = (base, ruta) => base ? `${base}/${ruta}` : ruta;

export function configurarExtension(files, id, base = "") {
  const extension = EXTENSIONES_UTILES.find((x) => x.id === id);
  if (!extension) throw new Error("La extensión seleccionada no está en el catálogo confiable.");
  const cambios = {};
  for (const [relativa, contenido] of Object.entries(extension.archivos)) {
    const ruta = enRaiz(base, relativa);
    if (typeof files[ruta] === "string" && files[ruta] !== contenido) {
      throw new Error(`Ya existe ${ruta} con otro contenido. Guarda o renombra ese archivo antes de instalar.`);
    }
    if (!(ruta in files)) cambios[ruta] = contenido;
  }
  if (extension.paquetes?.length || extension.scripts) {
    const ruta = enRaiz(base, "package.json");
    let pkg = {};
    if (files[ruta]) {
      try { pkg = JSON.parse(files[ruta]); }
      catch { throw new Error("package.json no es JSON válido; corrígelo antes de instalar esta extensión."); }
    }
    if (!pkg || typeof pkg !== "object" || Array.isArray(pkg)) throw new Error("package.json debe contener un objeto JSON.");
    const next = { ...pkg };
    if (extension.scripts) {
      if (next.scripts !== undefined && (!next.scripts || typeof next.scripts !== "object" || Array.isArray(next.scripts))) {
        throw new Error("La sección scripts de package.json debe ser un objeto JSON.");
      }
      next.scripts = { ...(next.scripts || {}) };
      for (const [nombre, comando] of Object.entries(extension.scripts)) {
        if (next.scripts[nombre] && next.scripts[nombre] !== comando) {
          throw new Error(`El script "${nombre}" ya existe en package.json; renómbralo antes de configurar ${extension.nombre}.`);
        }
        next.scripts[nombre] = comando;
      }
    }
    const resultado = `${JSON.stringify(next, null, 2)}\n`;
    if (resultado !== files[ruta]) cambios[ruta] = resultado;
  }
  return { extension, cambios, comando: extension.paquetes?.length ? `${base ? `cd "/workspace/${base}" && ` : ""}npm install --save-dev ${extension.paquetes.join(" ")}` : null };
}

export function extensionConfigurada(files, id, base = "") {
  const extension = EXTENSIONES_UTILES.find((x) => x.id === id);
  if (!extension || !Object.entries(extension.archivos).every(([ruta, contenido]) => files[enRaiz(base, ruta)] === contenido)) return false;
  if (!extension.scripts) return true;
  try {
    const scripts = JSON.parse(files[enRaiz(base, "package.json")] || "{}").scripts || {};
    return Object.entries(extension.scripts).every(([nombre, comando]) => scripts[nombre] === comando);
  } catch {
    return false;
  }
}
