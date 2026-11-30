"""Varios proveedores de IA: Gemini (el de siempre) y también OpenAI, Claude (Anthropic), DeepSeek, Groq, Mistral,
OpenRouter, Ollama (IA en tu propio PC, gratis) o cualquier servicio compatible con la API de OpenAI.

backend/.env (solo necesitas la clave del que uses):

    IA_PROVEEDOR=gemini          # gemini | openai | anthropic | deepseek | groq | mistral | openrouter | ollama | personalizado
    IA_MODELO=                   # opcional: el modelo de ese proveedor (si no, uno bueno y barato por defecto)
    IA_RESPALDO=groq,gemini      # opcional: si el principal falla o se queda sin cuota, se prueban estos en orden

    GEMINI_API_KEY=...   OPENAI_API_KEY=...   ANTHROPIC_API_KEY=...   DEEPSEEK_API_KEY=...   GROQ_API_KEY=...
    MISTRAL_API_KEY=...  OPENROUTER_API_KEY=...   OLLAMA_URL=http://localhost:11434
    IA_URL=https://.../v1   IA_API_KEY=...       (para «personalizado»)

Todo CódigoCamp le habla a la IA en el formato de Gemini; aquí se traduce al formato de cada proveedor y la respuesta
se devuelve como si viniera de Gemini, así que el tutor, Codi, el autocompletado y el antivirus funcionan con cualquiera.
"""
import io
import json
import os
import urllib.error
import urllib.request

# nombre: (formato, URL base, variable de la clave, modelo por defecto, nombre bonito)
PROVEEDORES = {
    "gemini": ("gemini", "", "GEMINI_API_KEY", "", "Gemini"),
    "openai": ("openai", "https://api.openai.com/v1", "OPENAI_API_KEY", "gpt-4o-mini", "OpenAI (ChatGPT)"),
    "anthropic": ("anthropic", "https://api.anthropic.com/v1", "ANTHROPIC_API_KEY", "claude-haiku-4-5", "Claude (Anthropic)"),
    "deepseek": ("openai", "https://api.deepseek.com/v1", "DEEPSEEK_API_KEY", "deepseek-chat", "DeepSeek"),
    "groq": ("openai", "https://api.groq.com/openai/v1", "GROQ_API_KEY", "llama-3.3-70b-versatile", "Groq"),
    "mistral": ("openai", "https://api.mistral.ai/v1", "MISTRAL_API_KEY", "mistral-small-latest", "Mistral"),
    "openrouter": ("openai", "https://openrouter.ai/api/v1", "OPENROUTER_API_KEY", "openrouter/auto", "OpenRouter"),
    "ollama": ("openai", "", "", "llama3.1", "Ollama (en tu PC)"),
    "personalizado": ("openai", "", "IA_API_KEY", "", "IA personalizada"),
}
SINONIMOS = {"claude": "anthropic", "chatgpt": "openai", "gpt": "openai", "google": "gemini", "local": "ollama"}
MAX_TOKENS = 8192


def _env(nombre, defecto=""):
    return os.getenv(nombre, defecto).strip().strip('"').strip("'")


def _normal(p):
    p = str(p or "").strip().lower()
    return SINONIMOS.get(p, p)


def clave(p):
    p = _normal(p)
    if p == "ollama":
        return "ollama"                     # no necesita clave
    var = PROVEEDORES.get(p, ("", "", "", "", ""))[2]
    return _env(var) if var else ""


def activo():
    """El proveedor elegido en IA_PROVEEDOR; si no hay, Gemini (o el primero que tenga clave)."""
    p = _normal(_env("IA_PROVEEDOR"))
    if p in PROVEEDORES:
        return p
    if clave("gemini"):
        return "gemini"
    return next((x for x in PROVEEDORES if x not in ("ollama", "personalizado") and clave(x)), "gemini")


def cadena():
    """Proveedores a probar en orden: el activo y luego los de IA_RESPALDO que tengan clave."""
    lista = [activo()] + [_normal(x) for x in _env("IA_RESPALDO").split(",") if x.strip()]
    return [p for p in dict.fromkeys(lista) if p in PROVEEDORES and (clave(p) or p == lista[0])]


def clave_activa():
    return clave(activo())


def nombre(p=None):
    return PROVEEDORES.get(_normal(p) if p else activo(), ("", "", "", "", "la IA"))[4]


def modelo(p):
    p = _normal(p)
    if p == activo() and _env("IA_MODELO"):
        return _env("IA_MODELO")
    return PROVEEDORES[p][3] or _env("IA_MODELO") or "default"


def _base(p):
    if p == "ollama":
        return _env("OLLAMA_URL", "http://localhost:11434").rstrip("/").removesuffix("/v1") + "/v1"
    if p == "personalizado":
        return _env("IA_URL").rstrip("/")
    return PROVEEDORES[p][1]


def admite_archivo(p, mime):
    """Qué adjuntos entiende cada uno (Gemini entiende casi todo; los demás, imágenes)."""
    if _normal(p) == "gemini":
        return True
    return str(mime).startswith("image/") and mime in ("image/png", "image/jpeg", "image/webp", "image/gif")


# ------------------------------------------------------------------------------------------- traducción ----
def _desde_gemini(payload):
    """payload de Gemini (bytes o dict) -> (sistema, mensajes [(rol, [partes])], temperatura, tokens, json)."""
    d = json.loads(payload) if isinstance(payload, (bytes, bytearray, str)) else dict(payload)
    sistema = "\n".join(p.get("text", "") for p in (d.get("systemInstruction") or d.get("system_instruction") or {}).get("parts", []))
    mensajes = []
    for c in d.get("contents") or []:
        rol = "assistant" if c.get("role") == "model" else "user"
        partes = []
        for p in c.get("parts") or []:
            if "text" in p and not p.get("thought"):
                partes.append(("texto", p["text"]))
            elif "inline_data" in p or "inlineData" in p:
                x = p.get("inline_data") or p.get("inlineData")
                tipo = x.get("mime_type") or x.get("mimeType")
                partes.append(("imagen", (tipo, x.get("data"))) if admite_archivo("openai", tipo) else ("texto", f"(Archivo adjunto {tipo}: este modelo no puede verlo.)"))
            elif "file_data" in p or "fileData" in p:
                partes.append(("texto", "(Archivo adjunto grande: este modelo no puede abrirlo.)"))
        if partes:
            mensajes.append((rol, partes))
    g = d.get("generationConfig") or {}
    tokens = min(int(g.get("maxOutputTokens") or 2048), int(_env("IA_MAX_TOKENS", str(MAX_TOKENS)) or MAX_TOKENS))
    return sistema, mensajes, g.get("temperature"), tokens, g.get("responseMimeType") == "application/json"


def _a_gemini(texto, fin="STOP"):
    return {"candidates": [{"content": {"parts": [{"text": texto}], "role": "model"}, "finishReason": fin}]}


def _peticion(url, datos, cabeceras, timeout):
    req = urllib.request.Request(url, data=json.dumps(datos).encode(), headers={"Content-Type": "application/json", **cabeceras}, method="POST")
    return urllib.request.urlopen(req, timeout=timeout)


def _cuerpo_openai(p, payload, stream=False):
    sistema, mensajes, temp, tokens, como_json = _desde_gemini(payload)
    salida = [{"role": "system", "content": sistema}] if sistema else []
    for rol, partes in mensajes:
        if all(t == "texto" for t, _ in partes):
            salida.append({"role": rol, "content": "\n".join(v for _, v in partes)})
        else:
            salida.append({"role": rol, "content": [{"type": "text", "text": v} if t == "texto" else
                                                     {"type": "image_url", "image_url": {"url": f"data:{v[0]};base64,{v[1]}"}} for t, v in partes]})
    cuerpo = {"model": modelo(p), "messages": salida, "max_tokens": tokens, "stream": stream}
    if temp is not None:
        cuerpo["temperature"] = temp
    if como_json and p in ("openai", "deepseek", "groq", "mistral"):
        cuerpo["response_format"] = {"type": "json_object"}
    cab = {"Authorization": f"Bearer {clave(p)}"} if clave(p) and p != "ollama" else {}
    if p == "openrouter":
        cab.update({"HTTP-Referer": "https://codigocamp.app", "X-Title": "CodigoCamp"})
    return cuerpo, cab


def _cuerpo_anthropic(payload, stream=False):
    sistema, mensajes, temp, tokens, _j = _desde_gemini(payload)
    salida = []
    for rol, partes in mensajes:
        bloques = [{"type": "text", "text": v or "…"} if t == "texto" else
                   {"type": "image", "source": {"type": "base64", "media_type": v[0], "data": v[1]}} for t, v in partes]
        if salida and salida[-1]["role"] == rol:        # Claude pide turnos alternados
            salida[-1]["content"] += bloques
        else:
            salida.append({"role": rol, "content": bloques})
    if salida and salida[0]["role"] != "user":
        salida.insert(0, {"role": "user", "content": [{"type": "text", "text": "Hola"}]})
    cuerpo = {"model": modelo("anthropic"), "max_tokens": tokens, "messages": salida, "stream": stream}
    if sistema:
        cuerpo["system"] = sistema
    if temp is not None:
        cuerpo["temperature"] = min(1.0, float(temp))
    return cuerpo, {"x-api-key": clave("anthropic"), "anthropic-version": "2023-06-01"}


def generar(p, payload, timeout=120):
    """Respuesta completa, en formato Gemini. Lanza urllib.error.HTTPError/URLError como la de Gemini."""
    p = _normal(p)
    formato = PROVEEDORES[p][0]
    if not clave(p):
        raise urllib.error.HTTPError(p, 401, f"Falta la clave de {nombre(p)}", None, io.BytesIO(b'{"error":"api key not valid"}'))
    if formato == "anthropic":
        cuerpo, cab = _cuerpo_anthropic(payload)
        with _peticion(f"{_base(p)}/messages", cuerpo, cab, timeout) as r:
            d = json.load(r)
        texto = "".join(b.get("text", "") for b in d.get("content", []) if b.get("type") == "text")
        return _a_gemini(texto, "MAX_TOKENS" if d.get("stop_reason") == "max_tokens" else "STOP")
    cuerpo, cab = _cuerpo_openai(p, payload)
    with _peticion(f"{_base(p)}/chat/completions", cuerpo, cab, timeout) as r:
        d = json.load(r)
    eleccion = (d.get("choices") or [{}])[0]
    return _a_gemini((eleccion.get("message") or {}).get("content") or "", "MAX_TOKENS" if eleccion.get("finish_reason") == "length" else "STOP")


def trozos(p, payload, timeout=120):
    """Respuesta EN VIVO (palabra por palabra): va devolviendo trozos de texto."""
    p = _normal(p)
    formato = PROVEEDORES[p][0]
    if not clave(p):
        raise urllib.error.HTTPError(p, 401, f"Falta la clave de {nombre(p)}", None, io.BytesIO(b'{"error":"api key not valid"}'))
    if formato == "anthropic":
        cuerpo, cab = _cuerpo_anthropic(payload, stream=True)
        url = f"{_base(p)}/messages"
    else:
        cuerpo, cab = _cuerpo_openai(p, payload, stream=True)
        url = f"{_base(p)}/chat/completions"
    with _peticion(url, cuerpo, cab, timeout) as r:
        for linea in r:
            linea = linea.decode("utf-8", "replace").strip()
            if not linea.startswith("data:"):
                continue
            dato = linea[5:].strip()
            if dato == "[DONE]":
                break
            try:
                d = json.loads(dato)
            except ValueError:
                continue
            if formato == "anthropic":
                texto = (d.get("delta") or {}).get("text", "") if d.get("type") == "content_block_delta" else ""
            else:
                texto = ((d.get("choices") or [{}])[0].get("delta") or {}).get("content") or ""
            if texto:
                yield texto


def estado():
    """Para el panel/comandos: qué proveedor se usa y cuáles tienen clave."""
    return {"activo": activo(), "nombre": nombre(), "modelo": modelo(activo()) if activo() != "gemini" else _env("GEMINI_MODEL", "gemini"),
            "respaldo": cadena()[1:], "con_clave": [x for x in PROVEEDORES if clave(x) and x != "ollama"]}
