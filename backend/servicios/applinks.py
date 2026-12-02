"""Enlaces de CódigoCamp que se abren en la app de Android (Android App Links).

Para que Android abra https://<servidor>/pages/... directo en la app (sin preguntar «¿Abrir con?») el servidor
publica /.well-known/assetlinks.json con el paquete de la app y la huella SHA-256 de la llave con la que se firmó.

La huella se saca SOLA del APK que está en frontend/descargas/CodigoCamp.apk (el que se descarga desde CódigoCamp).
Si quieres ponerla a mano (por ejemplo, otra llave), en backend/.env:
    ANDROID_SHA256=AA:BB:CC:...        (puedes poner varias separadas por coma)
La sacas con:  keytool -list -v -keystore tu-llave.jks   (línea «SHA256:»)
"""
import hashlib
import io
import os
import re
import struct
import zipfile

PAQUETE = "com.codigocamp.app"
_cache = {}   # (ruta, mtime, tamaño) -> huellas


def _formato(digest):
    return ":".join(f"{b:02X}" for b in digest)


def _seq(datos):
    """Lista de elementos con prefijo de largo (uint32) del bloque de firmas del APK."""
    i, salida = 0, []
    while i + 4 <= len(datos):
        n = struct.unpack_from("<I", datos, i)[0]
        i += 4
        salida.append(datos[i:i + n])
        i += n
    return salida


def _certs_v2(apk):
    """Certificados del bloque de firmas v2/v3 (el que usan las apps con minSdk 24 o más)."""
    fin = apk[-(65535 + 22):]
    pos = fin.rfind(b"PK\x05\x06")
    if pos < 0:
        return []
    eocd = len(apk) - len(fin) + pos
    cd = struct.unpack_from("<I", apk, eocd + 16)[0]
    if cd < 24 or apk[cd - 16:cd] != b"APK Sig Block 42":
        return []
    tam = struct.unpack_from("<Q", apk, cd - 24)[0]
    inicio = cd - tam - 8
    if inicio < 0:
        return []
    i, certs = inicio + 8, []
    while i + 12 <= cd - 24:
        largo = struct.unpack_from("<Q", apk, i)[0]
        ident = struct.unpack_from("<I", apk, i + 8)[0]
        valor = apk[i + 12:i + 8 + largo]
        if ident in (0x7109871A, 0xF05368C0):   # v2 y v3
            for firmante in _seq(_seq(valor)[0] if valor else b""):
                datos_firmados = _seq(firmante)[0]
                partes = _seq(datos_firmados)
                if len(partes) >= 2:
                    certs.extend(_seq(partes[1]))
        i += 8 + largo
    return certs


def _certs_v1(apk):
    """Firma v1 (META-INF/*.RSA): las apps viejas o con minSdk menor a 24."""
    try:
        from cryptography.hazmat.primitives.serialization import Encoding, pkcs7
    except ImportError:
        return []
    certs = []
    with zipfile.ZipFile(io.BytesIO(apk)) as z:
        for n in z.namelist():
            if re.fullmatch(r"META-INF/[^/]+\.(RSA|DSA|EC)", n, re.I):
                try:
                    certs += [c.public_bytes(Encoding.DER) for c in pkcs7.load_der_pkcs7_certificates(z.read(n))]
                except Exception:  # noqa: BLE001
                    pass
    return certs


def huellas_apk(ruta):
    try:
        st = os.stat(ruta)
    except OSError:
        return []
    clave = (str(ruta), st.st_mtime_ns, st.st_size)
    if clave not in _cache:
        try:
            with open(ruta, "rb") as f:
                apk = f.read()
            certs = _certs_v2(apk) or _certs_v1(apk)
        except Exception:  # noqa: BLE001  (APK dañado: sin huella)
            certs = []
        _cache.clear()
        _cache[clave] = sorted({_formato(hashlib.sha256(c).digest()) for c in certs})
    return _cache[clave]


def huellas(ruta_apk=None):
    """Huellas SHA-256 de la app: las de backend/.env y las del APK que se descarga."""
    propias = [h.strip().upper() for h in (os.getenv("ANDROID_SHA256") or "").split(",") if h.strip()]
    propias = [h for h in propias if re.fullmatch(r"([0-9A-F]{2}:){31}[0-9A-F]{2}", h)]
    del_apk = huellas_apk(ruta_apk) if ruta_apk else []
    return list(dict.fromkeys(propias + del_apk))


def assetlinks(ruta_apk=None):
    hs = huellas(ruta_apk)
    if not hs:
        return []
    return [{"relation": ["delegate_permission/common.handle_all_urls", "delegate_permission/common.get_login_creds"],
             "target": {"namespace": "android_app", "package_name": PAQUETE, "sha256_cert_fingerprints": hs}}]
