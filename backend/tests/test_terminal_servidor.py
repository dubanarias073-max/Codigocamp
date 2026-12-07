"""La terminal del servidor de Ciudad corre en el servidor: el veredicto sale de su estado, no del navegador."""
import unittest

from servicios import computador as PC
from servicios import terminal_servidor as TS

# Cada solución es lo que escribiría una persona. «KILL_VIEJO» se sustituye por el pid del proceso viejo.
SOL = {
    "logs": ["systemctl status app", "journalctl -u postgrex", "df -h", "du -sh /var/log/*", "rm /var/log/app/debug.log",
             "systemctl restart app", "curl -I https://localhost"],
    "logs_dos_pasos": ["df -h", "rm /var/log/app/debug.log", "systemctl restart postgrex", "systemctl restart app", "curl -I https://localhost"],
    "logs_sin_borrar": ["systemctl restart app", "curl -I https://localhost"],
    "puerto": ["ss -tlnp", "ps aux", "kill KILL_VIEJO", "systemctl restart app", "curl -I https://localhost"],
    "puerto_sin_matar": ["systemctl restart app", "curl -I https://localhost"],
    "ssl": ["certbot certificates", "certbot renew", "systemctl reload webx", "curl -I https://localhost"],
    "ssl_sin_recargar": ["certbot renew", "curl -I https://localhost"],
    "ssl_typo_viejo": ["certibot renew", "systemctl reload webx", "curl -I https://localhost"],
}
# qué problema arregla cada solución, y si debe pasar la revisión
CASOS = {
    "logs": ("logs", True), "logs_dos_pasos": ("logs", True), "logs_sin_borrar": ("logs", False),
    "puerto": ("puerto", True), "puerto_sin_matar": ("puerto", False),
    "ssl": ("ssl", True), "ssl_sin_recargar": ("ssl", False), "ssl_typo_viejo": ("ssl", False),
}


def pc_de(prob, semilla=7):
    return {"problema": prob, "variante": "", "semilla": semilla, "dif": "dificil", "servidor": True}


def correr(sesion, comandos):
    """Escribe los comandos en la terminal del servidor, como el jugador."""
    for cmd in comandos:
        if cmd == "kill KILL_VIEJO":
            pid = next(p["pid"] for p in sesion["procesos"] if "tienda_vieja" in p["comando"])
            cmd = f"kill {pid}"
        TS.ejecutar(sesion, cmd)
    return sesion


class TerminalServidorTest(unittest.TestCase):

    def test_soluciones_pasan_y_las_incompletas_no(self):
        for nombre, comandos in SOL.items():
            prob, esperado = CASOS[nombre]
            for semilla in range(1, 6):
                pc = pc_de(prob, semilla)
                ok, msg = PC.revisar_pc(pc, None, correr(PC.sesion_nueva(pc), comandos))
                self.assertEqual(ok, esperado, (nombre, semilla, msg))

    def test_el_estado_inicial_nunca_pasa(self):
        for prob in PC.SERVIDOR:
            for semilla in range(1, 6):
                pc = pc_de(prob, semilla)
                self.assertFalse(PC.revisar_pc(pc, None, PC.sesion_nueva(pc))[0], (prob, semilla))

    def test_un_estado_inventado_por_el_navegador_no_pasa(self):
        # lo que antes mandaba el navegador: todo «arreglado» y sin tocar nada. Ahora se ignora.
        for prob in PC.SERVIDOR:
            pc = pc_de(prob)
            inventado = {"servicios": {k: "activo" for k in ("webx", "app", "postgrex", "ssh", "cron")},
                         "procesos": [{"pid": 1, "usuario": "root", "comando": "/sbin/init"}],
                         "archivos": {"/var/lib/postgrex/16/main": 6.2, "/home/admin/backup_2025.sql.gz": 2.3},
                         "cert": {"renovado": True, "vencido": False}, "webx_recargado": True}
            self.assertFalse(PC.revisar_pc(pc, inventado, PC.sesion_nueva(pc))[0], prob)
            self.assertFalse(PC.revisar_pc(pc, inventado, None)[0], prob)

    def test_sin_sesion_no_hay_veredicto(self):
        pc = pc_de("logs")
        self.assertFalse(PC.revisar_pc(pc, {"archivos": {}}, None)[0])

    def test_borrar_los_datos_o_el_backup_se_castiga(self):
        pc = pc_de("logs")
        s = correr(PC.sesion_nueva(pc), ["rm /var/lib/postgrex/16/main"])
        self.assertIn("base de datos", PC.revisar_pc(pc, None, s)[1])
        s = correr(PC.sesion_nueva(pc), ["rm /home/admin/backup_2025.sql.gz"])
        self.assertIn("copia de seguridad", PC.revisar_pc(pc, None, s)[1])

    def test_tumbar_el_ssh_o_el_proceso_1_deja_por_fuera(self):
        pc = pc_de("logs")
        s = correr(PC.sesion_nueva(pc), ["systemctl stop ssh"])
        self.assertTrue(s["caido"])
        self.assertIn("por fuera", PC.revisar_pc(pc, None, s)[1])
        s = correr(PC.sesion_nueva(pc), ["kill 1"])
        self.assertTrue(s["caido"])
        self.assertEqual(TS.ejecutar(s, "df -h")["salida"][-1], "Connection to srv-tienda-01 closed.")

    def test_rm_sobre_la_raiz_no_borra_nada(self):
        pc = pc_de("ssl")
        s = PC.sesion_nueva(pc)
        antes = len(s["archivos"])
        self.assertIn("peligroso", TS.ejecutar(s, "rm -rf /")["salida"][-1])
        self.assertEqual(len(s["archivos"]), antes)

    def test_la_salida_empieza_con_el_mensaje_del_prompt(self):
        pc = pc_de("ssl")
        r = TS.ejecutar(PC.sesion_nueva(pc), "whoami")
        self.assertEqual(r["salida"][0], "admin@srv-tienda-01:~$ whoami")
        self.assertEqual(r["salida"][1], "admin")
        self.assertFalse(r["limpiar"])
        self.assertTrue(TS.ejecutar(PC.sesion_nueva(pc), "clear")["limpiar"])

    def test_escenario_para_el_jugador_no_muestra_el_estado_vivo(self):
        vista = PC.escenario(pc_de("logs"))
        self.assertTrue(vista["servidor"])
        self.assertEqual(vista["host"], "srv-tienda-01")
        for clave in ("servicios", "procesos", "archivos", "cert"):
            self.assertNotIn(clave, vista)


class EscritorioTest(unittest.TestCase):
    """El escritorio de un computador normal: el estado lo lleva el servidor y el navegador solo manda acciones."""

    def pc(self, prob, variante=""):
        return {"problema": prob, "variante": variante, "semilla": 7, "dif": "medio"}

    def test_arreglar_la_red_con_acciones_pasa(self):
        from servicios import escritorio_pc as ES
        pc = self.pc("internet", "avion")
        s = PC.sesion_nueva(pc)
        ES.accion(s, {"accion": "red", "campo": "avion", "valor": False})
        self.assertTrue(s["red"]["wifi"])   # quitar el avión vuelve a encender el wifi
        ES.accion(s, {"accion": "red", "campo": "dhcp", "valor": True})
        self.assertEqual(PC.revisar_pc(pc, None, s), (True, ""))

    def test_matar_un_proceso_del_sistema_pide_confirmacion(self):
        from servicios import escritorio_pc as ES
        pc = self.pc("lento")
        s = PC.sesion_nueva(pc)
        pid = next(p["pid"] for p in s["procesos"] if p["nombre"] == "explorador.exe")
        with self.assertRaises(ValueError):
            ES.accion(s, {"accion": "matar", "pid": pid})
        self.assertTrue(any(p["pid"] == pid for p in s["procesos"]))
        ES.accion(s, {"accion": "matar", "pid": pid, "confirmado": True})
        self.assertFalse(any(p["pid"] == pid for p in s["procesos"]))

    def test_campos_no_validos_se_rechazan(self):
        from servicios import escritorio_pc as ES
        s = PC.sesion_nueva(self.pc("internet"))
        ES.accion(s, {"accion": "red", "campo": "dhcp", "valor": True})
        with self.assertRaises(ValueError):
            ES.accion(s, {"accion": "campo", "campo": "dns", "valor": "8.8.8.8"})   # con DHCP no se escribe a mano
        with self.assertRaises(ValueError):
            ES.accion(s, {"accion": "volumen", "valor": 500})
        with self.assertRaises(ValueError):
            ES.accion(s, {"accion": "no_existe"})

    def test_la_terminal_de_windows_usa_el_estado_del_servidor(self):
        from servicios import escritorio_pc as ES
        s = PC.sesion_nueva(self.pc("internet", "avion"))
        self.assertIn("medios desconectados", ES.terminal(s, "ipconfig")["salida"][1])
        self.assertIn("PING: error de transmisión", ES.terminal(s, "ping 8.8.8.8")["salida"][1])
        pid = s["procesos"][0]["pid"]
        out = ES.terminal(s, f"taskkill /pid {pid}")["salida"]
        self.assertIn("CORRECTO", out[1])
        self.assertFalse(any(p["pid"] == pid for p in s["procesos"]))

    def test_la_respuesta_del_navegador_no_cuenta(self):
        # antes el navegador mandaba el estado final y se aceptaba; ahora la revisión es solo con la sesión del servidor
        for prob in ("lento", "internet", "disco", "virus", "impresora", "fecha"):
            pc = self.pc(prob)
            inventado = PC.escenario(pc)
            self.assertFalse(PC.revisar_pc(pc, inventado, PC.sesion_nueva(pc))[0], prob)
            self.assertFalse(PC.revisar_pc(pc, inventado, None)[0], prob)


if __name__ == "__main__":
    unittest.main()
