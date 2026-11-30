"""Todos los archivos JS del frontend deben compilar como módulos (un error de sintaxis deja la página en negro)."""
import glob
import os
import shutil
import subprocess
import tempfile
import unittest

RAIZ = os.path.join(os.path.dirname(__file__), "..", "..", "frontend", "js")


@unittest.skipUnless(shutil.which("node"), "falta node")
class SintaxisJSTest(unittest.TestCase):
    def test_todos_compilan_como_modulo(self):
        malos = []
        with tempfile.TemporaryDirectory() as tmp:
            for f in sorted(glob.glob(os.path.join(RAIZ, "**", "*.js"), recursive=True)):
                copia = os.path.join(tmp, "x.mjs")
                shutil.copy(f, copia)
                r = subprocess.run(["node", "--check", copia], capture_output=True, text=True)
                if r.returncode:
                    malos.append(f"{os.path.relpath(f, RAIZ)}: {r.stderr.strip().splitlines()[-1] if r.stderr.strip() else ''}")
        self.assertEqual(malos, [], "\n".join(malos))
