import test from "node:test";
import assert from "node:assert/strict";
import { alternarPunto, puntosDe, trazarPython } from "../js/trabajo/depurador.js";

test("trazarPython entrega entradas como proxy y libera ambos proxies", async () => {
  let entradasUsadas, entradasLiberadas = false, funcionLiberada = false;
  const pasos = { pasos: [{ l: 1 }], salida: "ok\n", error: null, tope: false };
  const pyodide = {
    globals: { has: () => true, get: () => Object.assign((codigo, ruta, entradas) => {
      entradasUsadas = entradas;
      assert.equal(codigo, "print('ok')");
      assert.equal(ruta, "/workspace/main.py");
      return JSON.stringify(pasos);
    }, { destroy() { funcionLiberada = true; } }) },
    toPy: (valores) => ({ valores, destroy() { entradasLiberadas = true; } }),
  };
  assert.deepEqual(await trazarPython(pyodide, "print('ok')", "main.py", ["dato"]), pasos);
  assert.deepEqual(entradasUsadas.valores, ["dato"]);
  assert.equal(entradasLiberadas, true);
  assert.equal(funcionLiberada, true);
});

test("los puntos de parada se mantienen por archivo y se pueden quitar", () => {
  const ruta = "depurador.test.py";
  puntosDe(ruta).clear();
  assert.equal(alternarPunto(ruta, 3), true);
  assert.equal(alternarPunto(ruta, 8), true);
  assert.deepEqual([...puntosDe(ruta)], [3, 8]);
  assert.equal(alternarPunto(ruta, 3), false);
  assert.deepEqual([...puntosDe(ruta)], [8]);
});
