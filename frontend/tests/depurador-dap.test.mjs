import test from "node:test";
import assert from "node:assert/strict";
import { ClienteDAP, ParserDAP, codificarPaqueteDAP } from "../js/trabajo/depurador-dap.js";

function decodificar(bytes) {
  const salida = [];
  new ParserDAP((mensaje) => salida.push(mensaje)).recibir(bytes);
  return salida;
}

test("DAP codifica UTF-8 y procesa mensajes fragmentados y concatenados", () => {
  const primero = codificarPaqueteDAP({ seq: 1, type: "event", event: "output", body: { output: "¡hola!" } });
  const segundo = codificarPaqueteDAP({ seq: 2, type: "event", event: "terminated" });
  const combinado = new Uint8Array(primero.length + segundo.length);
  combinado.set(primero);
  combinado.set(segundo, primero.length);
  const parser = new ParserDAP(() => {});
  const recibidos = [];
  parser.alMensaje = (mensaje) => recibidos.push(mensaje);
  parser.recibir(combinado.subarray(0, 9));
  assert.equal(recibidos.length, 0);
  parser.recibir(combinado.subarray(9));
  assert.equal(recibidos[0].body.output, "¡hola!");
  assert.equal(recibidos[1].event, "terminated");
  assert.equal(parser.buffer.length, 0);
});

test("DAP rechaza cabeceras sin longitud y cuerpos JSON inválidos", () => {
  assert.throws(() => new ParserDAP(() => {}).recibir(new TextEncoder().encode("X-Test: 1\r\n\r\n{}")), /Content-Length/);
  assert.throws(() => new ParserDAP(() => {}).recibir(new TextEncoder().encode("Content-Length: 1\r\n\r\nx")), /JSON válido/);
});

test("ClienteDAP inicializa, aplica breakpoints, lanza y desconecta", async () => {
  const cola = [];
  const comandos = [];
  let cerrada = false;
  const transporte = {
    iniciar: async (datos) => ({ iniciado: true, archivo: `C:/proyecto/${datos.ruta}`, cwd: "C:/proyecto" }),
    enviar: async (bytes) => {
      for (const mensaje of decodificar(bytes)) {
        comandos.push(mensaje.command);
        if (mensaje.type !== "request") continue;
        if (mensaje.command === "launch") {
          cola.push(codificarPaqueteDAP({ seq: 100, type: "event", event: "initialized" }));
        }
        cola.push(codificarPaqueteDAP({ seq: 101, type: "response", request_seq: mensaje.seq, command: mensaje.command, success: true, body: {} }));
      }
    },
    leer: async () => {
      if (!cola.length) await new Promise((resolve) => setTimeout(resolve, 5));
      const datos = cola.shift();
      return { datos_b64: datos ? Buffer.from(datos).toString("base64") : "", fin: false, error: "" };
    },
    cerrar: async () => { cerrada = true; },
  };
  const cliente = new ClienteDAP(transporte);
  const info = await cliente.iniciar({ lenguaje: "python", ruta: "main.py", cwd: "", puntos: [8, 2, 8] });
  assert.equal(info.archivo, "C:/proyecto/main.py");
  assert.deepEqual(comandos, ["initialize", "launch", "setBreakpoints", "configurationDone"]);
  await cliente.cerrar();
  assert.equal(comandos.at(-1), "disconnect");
  assert.equal(cerrada, true);
});
