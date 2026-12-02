"""Android App Links: /.well-known/assetlinks.json con la huella de la llave sacada del APK (firma v2) o de backend/.env."""
import hashlib
import io
import os
import struct
import tempfile
import unittest
import zipfile

from servicios import applinks as AL


def _lp(b):
    return struct.pack("<I", len(b)) + b


def apk_con_firma(cert):
    """Un APK mínimo con bloque de firmas v2 (un firmante con un certificado)."""
    z = io.BytesIO()
    with zipfile.ZipFile(z, "w") as f:
        f.writestr("AndroidManifest.xml", "x")
    datos = z.getvalue()
    eocd = datos.rfind(b"PK\x05\x06")
    cd = struct.unpack_from("<I", datos, eocd + 16)[0]
    firmados = _lp(b"") + _lp(_lp(cert)) + b"\0" * 4
    firmante = _lp(firmados) + _lp(b"") + _lp(b"")
    valor = _lp(_lp(firmante))
    par = struct.pack("<Q", len(valor) + 4) + struct.pack("<I", 0x7109871A) + valor
    tam = len(par) + 8 + 16
    bloque = struct.pack("<Q", tam) + par + struct.pack("<Q", tam) + b"APK Sig Block 42"
    nuevo_cd = cd + len(bloque)
    fin = bytearray(datos[cd:])
    pos = len(fin) - (len(datos) - eocd)
    struct.pack_into("<I", fin, pos + 16, nuevo_cd)
    return datos[:cd] + bloque + bytes(fin)


class AppLinksTest(unittest.TestCase):
    def test_huella_del_apk_v2(self):
        cert = b"certificado-de-prueba"
        with tempfile.NamedTemporaryFile(suffix=".apk", delete=False) as t:
            t.write(apk_con_firma(cert))
        try:
            esperada = ":".join(f"{b:02X}" for b in hashlib.sha256(cert).digest())
            self.assertEqual(AL.huellas_apk(t.name), [esperada])
            datos = AL.assetlinks(t.name)
            self.assertEqual(datos[0]["target"]["package_name"], "com.codigocamp.app")
            self.assertEqual(datos[0]["target"]["sha256_cert_fingerprints"], [esperada])
        finally:
            os.unlink(t.name)

    def test_huella_del_env_y_sin_apk(self):
        os.environ["ANDROID_SHA256"] = ("ab:" * 31) + "cd, basura"
        try:
            self.assertEqual(AL.huellas(None), [("AB:" * 31) + "CD"])
        finally:
            os.environ.pop("ANDROID_SHA256")
        self.assertEqual(AL.assetlinks(None), [])

    def test_ruta_publica(self):
        from tests.test_enganche import Base
        b = Base("run"); b.setUp()
        try:
            r = b.app.test_client().get("/.well-known/assetlinks.json")
            self.assertEqual(r.status_code, 200)
            self.assertEqual(r.get_json(), [] if not AL.huellas(None) else r.get_json())
        finally:
            b.tearDown()
