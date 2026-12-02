"""Hoja de vida: sacar el texto (PDF, Word o texto), revisarla (con IA si hay; si no, con reglas) y armar preguntas de
entrevista sobre lo que la persona escribió."""
import io
import re

TECNOLOGIAS = ["python", "javascript", "typescript", "java", "c#", "c++", "php", "ruby", "go", "rust", "kotlin", "swift", "sql", "mysql",
               "postgresql", "mongodb", "html", "css", "react", "angular", "vue", "node", "express", "django", "flask", "fastapi",
               "spring", "laravel", "git", "github", "docker", "linux", "aws", "azure", "figma", "excel", "power bi", "react native", "flutter"]
SECCIONES = {"perfil": r"perfil|resumen|sobre m[ií]|acerca de", "experiencia": r"experiencia|trabajo|laboral|pr[aá]cticas",
             "educacion": r"educaci[oó]n|formaci[oó]n|estudios|acad[eé]mic", "habilidades": r"habilidades|competencias|conocimientos|tecnolog[ií]as|skills",
             "proyectos": r"proyectos|portafolio|portfolio", "idiomas": r"idiomas|ingl[eé]s"}
VERBOS = r"\b(desarroll|cre[eé]|dise[ñn]|implement|lider|mejor|automatic|optimic|constru|program|coordin|gestion|logr|reduj|aument)"


def extraer_texto(datos, nombre):
    nombre = (nombre or "").lower()
    if nombre.endswith(".pdf") or datos[:5] == b"%PDF-":
        from pypdf import PdfReader
        lector = PdfReader(io.BytesIO(datos))
        return "\n".join((p.extract_text() or "") for p in lector.pages[:6])
    if nombre.endswith(".docx") or datos[:2] == b"PK":
        import docx
        d = docx.Document(io.BytesIO(datos))
        partes = [p.text for p in d.paragraphs]
        for t in d.tables:
            for fila in t.rows:
                partes.append(" | ".join(c.text for c in fila.cells))
        return "\n".join(partes)
    return datos.decode("utf-8", errors="ignore")


def tecnologias_de(texto):
    t = texto.lower()
    return [x for x in TECNOLOGIAS if re.search(rf"(?<![\w#+]){re.escape(x)}(?![\w#+])", t)]


def revision_local(texto):
    """Revisión sin IA: secciones, contacto, logros con números, verbos de acción y largo."""
    t = texto.lower()
    secciones = {k: bool(re.search(v, t)) for k, v in SECCIONES.items()}
    correo = bool(re.search(r"[\w.+-]+@[\w-]+\.[\w.]+", texto))
    telefono = bool(re.search(r"(\+?\d[\d\s-]{7,}\d)", texto))
    enlaces = bool(re.search(r"github\.com|linkedin\.com|gitlab\.com", t))
    numeros = len(re.findall(r"\b\d+\s?%|\b\d{2,}\b\s?(usuarios|clientes|horas|personas|proyectos)", t))
    verbos = len(re.findall(VERBOS, t))
    palabras = len(re.findall(r"\w+", texto))
    techs = tecnologias_de(texto)
    puntaje, fortalezas, mejorar = 40, [], []
    for k, ok in secciones.items():
        if ok:
            puntaje += 6
        elif k in ("experiencia", "educacion", "habilidades", "proyectos"):
            mejorar.append({"seccion": k.capitalize(), "problema": f"No encuentro la sección de {k}.",
                            "sugerencia": "Agrégala con un título claro. Si no tienes experiencia laboral, pon tus proyectos (de clase o personales)." if k == "experiencia"
                            else f"Agrega una sección «{k.capitalize()}» con lo más importante."})
    if correo and telefono:
        puntaje += 6; fortalezas.append("Tiene tus datos de contacto (correo y teléfono).")
    else:
        mejorar.append({"seccion": "Contacto", "problema": "Faltan datos de contacto.", "sugerencia": "Pon arriba tu correo, tu teléfono y tu ciudad."})
    if enlaces:
        puntaje += 6; fortalezas.append("Enlaza GitHub o LinkedIn: así pueden ver tu trabajo.")
    else:
        mejorar.append({"seccion": "Enlaces", "problema": "No hay enlace a GitHub ni LinkedIn.", "sugerencia": "Agrega tu GitHub con tus proyectos: para un cargo de programación es lo primero que miran."})
    if numeros >= 2:
        puntaje += 8; fortalezas.append("Muestras resultados con números.")
    else:
        mejorar.append({"seccion": "Logros", "problema": "Casi no hay resultados medibles.", "sugerencia": "Usa números: «reduje el tiempo de carga un 40 %», «app usada por 200 estudiantes»."})
    if verbos >= 4:
        puntaje += 6; fortalezas.append("Usas verbos de acción (desarrollé, implementé…).")
    else:
        mejorar.append({"seccion": "Redacción", "problema": "Faltan verbos de acción.", "sugerencia": "Empieza cada punto con un verbo: desarrollé, diseñé, automaticé, mejoré."})
    if len(techs) >= 4:
        fortalezas.append(f"Menciona tecnologías concretas: {', '.join(techs[:6])}.")
    else:
        mejorar.append({"seccion": "Habilidades", "problema": "Pocas tecnologías concretas.", "sugerencia": "Lista lenguajes, frameworks y herramientas que sí sabes usar (y en qué proyecto los usaste)."})
    if palabras < 150:
        mejorar.append({"seccion": "Largo", "problema": "Es muy corta.", "sugerencia": "Describe 2 o 3 proyectos con qué hiciste tú, con qué tecnologías y qué resultado tuvo."})
    elif palabras > 900:
        puntaje -= 6
        mejorar.append({"seccion": "Largo", "problema": "Es muy larga.", "sugerencia": "Déjala en una página: quita lo que no tenga que ver con el cargo."})
    return {"puntaje": max(10, min(100, puntaje)), "resumen": "Revisión automática (sin IA): estructura, contacto, logros y tecnologías.",
            "fortalezas": fortalezas[:6], "mejorar": mejorar[:8], "tecnologias": techs,
            "preguntas": [{"texto": f"En tu hoja de vida mencionas {x}. ¿En qué proyecto lo usaste y qué hiciste tú exactamente con eso?",
                           "claves": [re.sub(r"[^a-z0-9]", "", x)[:12], "proyecto", "hice", "problema", "result"], "modelo": "", "consejo": "Responde con un proyecto concreto: qué era, qué hiciste tú y qué resultado tuvo."}
                          for x in techs[:3]], "ia": False}


SISTEMA = """Eres Codi, reclutador técnico con experiencia contratando programadores junior en Latinoamérica. Revisas hojas de vida con
honestidad y das consejos concretos y accionables, en español de «tú». No inventes datos que no estén en el texto."""


def revisar_ia(texto, rol=""):
    from rutas.entrevistas import _ia, _json_de
    prompt = (f"Cargo al que aspira (puede estar vacío): {rol}\nHoja de vida:\n«{texto[:9000]}»\n\n"
              "Responde SOLO un JSON con: \"puntaje\" (0-100, qué tan lista está para aplicar), \"resumen\" (2 frases), "
              "\"fortalezas\" (3 a 5 frases cortas), \"mejorar\" (4 a 8 objetos {\"seccion\", \"problema\", \"sugerencia\"} con un ejemplo de cómo reescribirlo), "
              "\"tecnologias\" (lista de tecnologías que menciona), \"palabras_clave\" (5 a 8 palabras que le faltan para el cargo) y "
              "\"preguntas\" (3 objetos {\"texto\", \"claves\", \"modelo\", \"consejo\"}: preguntas de entrevista sobre COSAS CONCRETAS de esta hoja de vida, "
              "\"claves\" = 5 raíces cortas sin tildes que una buena respuesta mencionaría).")
    d = _json_de(_ia(prompt, SISTEMA, tokens=2200, temperatura=0.4, timeout=40))
    if not isinstance(d, dict) or "puntaje" not in d:
        raise ValueError("La IA no devolvió una revisión válida.")
    limpio = lambda x, n=300: str(x or "")[:n]
    return {"puntaje": max(0, min(100, int(d.get("puntaje") or 0))), "resumen": limpio(d.get("resumen"), 500),
            "fortalezas": [limpio(x) for x in (d.get("fortalezas") or [])][:6],
            "mejorar": [{"seccion": limpio(m.get("seccion"), 40), "problema": limpio(m.get("problema")), "sugerencia": limpio(m.get("sugerencia"), 500)}
                        for m in (d.get("mejorar") or []) if isinstance(m, dict)][:8],
            "tecnologias": [limpio(x, 30) for x in (d.get("tecnologias") or [])][:15],
            "palabras_clave": [limpio(x, 30) for x in (d.get("palabras_clave") or [])][:8],
            "preguntas": [{"texto": limpio(q.get("texto"), 500), "claves": [limpio(c, 30).lower() for c in (q.get("claves") or [])][:8],
                           "modelo": limpio(q.get("modelo"), 800), "consejo": limpio(q.get("consejo"))}
                          for q in (d.get("preguntas") or []) if isinstance(q, dict) and q.get("texto")][:3], "ia": True}


def preguntas_para_entrevista(hoja, nivel):
    """Preguntas sobre la hoja de vida para meter en el plan de una entrevista (tipo «cv»)."""
    if not hoja or not hoja.texto.strip():
        return []
    analisis = hoja.analisis or revision_local(hoja.texto)
    out = []
    for i, q in enumerate((analisis.get("preguntas") or [])[:2]):
        out.append({"id": f"cv_{i}", "tipo": "conductual", "texto": q["texto"], "claves": q.get("claves") or [], "modelo": q.get("modelo") or "",
                    "consejo": q.get("consejo") or "Habla de algo concreto de tu hoja de vida: qué hiciste tú y qué resultado tuvo.", "nivel": nivel, "repregunta": None})
    return out
