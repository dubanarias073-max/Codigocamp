"""Más preguntas para las entrevistas y otras formas de hacer las de siempre (para que ninguna entrevista sea igual).

VARIANTES: textos alternativos de las preguntas fijas (rompehielo, «háblame de ti», tu proyecto, por qué tú, salario,
disponibilidad y cierre). Se evalúan con los mismos criterios; solo cambia cómo las dice el entrevistador.
CONDUCTUALES_EXTRA, SITUACIONALES_EXTRA y TECNICAS_EXTRA se suman a los bancos de servicios/entrevistas.py.
"""


def _q(id_, tipo, texto, claves, modelo, consejo, nivel=0, repregunta=None):
    return {"id": id_, "tipo": tipo, "texto": texto, "claves": claves, "modelo": modelo, "consejo": consejo, "nivel": nivel,
            "repregunta": repregunta}


VARIANTES = {
    "rompehielo": [
        "Antes de empezar, ¿cómo estás hoy? ¿Pudiste conectarte sin problema?",
        "¡Bienvenido! ¿Qué tal tu día hasta ahora?",
        "Hola, gracias por sacar el tiempo. ¿Cómo te sientes antes de empezar?",
        "Antes de entrar en materia: ¿cómo va tu semana?",
        "¿Todo bien con el audio y la conexión? ¿Cómo estás?",
    ],
    "presentacion": [
        "Para empezar, cuéntame un poco sobre ti: quién eres, qué has estudiado o hecho en tecnología y por qué te interesa este cargo.",
        "Me gustaría conocerte: ¿cómo llegaste a la programación y qué has construido hasta ahora?",
        "Si tuvieras que presentarte en dos minutos a tu futuro equipo, ¿qué les contarías de ti?",
        "Tengo tu hoja de vida, pero prefiero escucharte: ¿qué te trae a esta entrevista y qué has hecho en tecnología?",
        "Cuéntame tu historia en tecnología: qué estudiaste, qué te gusta hacer y qué estás buscando ahora.",
    ],
    "proyecto": [
        "Háblame del proyecto del que estés más orgulloso: qué hacía, qué parte hiciste tú, qué tecnologías usaste y qué fue lo más difícil.",
        "Escoge un proyecto tuyo y llévame por dentro: cómo estaba organizado, qué decisiones tomaste y por qué.",
        "¿Cuál ha sido el problema técnico más difícil que resolviste en un proyecto? Explícame cómo lo encontraste y cómo lo solucionaste.",
        "Cuéntame de un proyecto donde hayas trabajado con otras personas: cómo se repartieron el trabajo y qué te tocó a ti.",
        "Si abro el repositorio de tu mejor proyecto, ¿qué voy a encontrar? Explícame su arquitectura y lo que más te costó.",
    ],
    "por_que_tu": [
        "Hay varias personas para este cargo. ¿Por qué deberíamos elegirte a ti?",
        "¿Qué te diferencia de otros candidatos con un perfil parecido al tuyo?",
        "Si te contratamos, ¿qué vas a aportar en tus primeros tres meses?",
        "Convénceme en un minuto: ¿por qué eres la persona para este cargo?",
    ],
    "salario": [
        "Hablemos de condiciones: ¿cuál es tu aspiración salarial para este cargo?",
        "¿Qué rango salarial tienes en mente para esta posición?",
        "Para avanzar en el proceso necesito saber tus expectativas económicas. ¿Cuáles son?",
    ],
    "disponibilidad": [
        "¿Qué disponibilidad tienes para empezar y qué horario o modalidad (presencial, remoto, híbrido) te queda mejor?",
        "Si todo sale bien, ¿cuándo podrías empezar? ¿Prefieres trabajo presencial, remoto o híbrido?",
        "¿Tienes algún compromiso de horario que debamos tener en cuenta? ¿Desde cuándo estarías disponible?",
    ],
    "cierre": [
        "Ya casi terminamos. ¿Tienes alguna pregunta para nosotros sobre el cargo o la empresa?",
        "Esa fue mi última pregunta. Ahora es tu turno: ¿qué te gustaría saber de nosotros?",
        "Antes de despedirnos, ¿hay algo que quieras preguntarme sobre el equipo o el trabajo?",
        "Nos queda un momento: ¿qué dudas tienes sobre el cargo, el equipo o los siguientes pasos?",
    ],
}

CONDUCTUALES_EXTRA = [
    _q("critica", "conductual", "Cuéntame de una vez que recibiste una crítica fuerte a tu trabajo (por ejemplo en una revisión de código). ¿Cómo reaccionaste?",
       ["escuch", "pregunt", "mejor", "corregi", "aprend", "revis", "agradec", "cambi"],
       "En una revisión me dijeron que mi función era muy larga y difícil de probar. Al principio me incomodó, pero pregunté "
       "qué esperaban, la partí en funciones pequeñas y agregué pruebas. Desde entonces pido revisión antes de terminar.",
       "Muestra que separas la crítica de tu persona: escuchaste, preguntaste y cambiaste algo concreto."),
    _q("iniciativa", "conductual", "Cuéntame de algo que hayas mejorado sin que nadie te lo pidiera.",
       ["propus", "mejor", "automat", "tiempo", "equipo", "resultado", "idea", "implement"],
       "Notaba que cada semana copiábamos a mano las notas a una hoja. Hice un script que las exportaba solo; ahorró una hora "
       "semanal al equipo y el instructor lo empezó a usar con otras fichas.",
       "Elige algo pequeño pero real, con un resultado medible (tiempo, errores, usuarios)."),
    _q("compañero_no_aporta", "conductual", "¿Qué harías si un compañero de tu equipo no está haciendo su parte y la entrega se acerca?",
       ["hablar", "privado", "entend", "ayud", "acuerd", "lider", "avis", "plan"],
       "Primero hablaría con él en privado para entender qué le pasa; a veces está trabado o tiene un problema. Le ofrezco ayuda "
       "y acordamos un plan. Si aun así no avanza, aviso con tiempo al líder para reorganizar, sin culparlo frente a todos.",
       "Muestra empatía primero y luego responsabilidad: no lo ignoras ni lo acusas en público."),
    _q("fracaso", "conductual", "Háblame de un proyecto o una meta que no salió como esperabas. ¿Qué pasó?",
       ["aprend", "error", "plan", "tiempo", "cambi", "result", "siguiente", "respons"],
       "Quise terminar una app en un mes y solo logré la mitad porque subestimé el diseño de la base de datos. Aprendí a "
       "planear por partes pequeñas y entregar primero lo esencial; mi siguiente proyecto sí lo entregué a tiempo.",
       "Lo importante es lo que aprendiste y cómo lo aplicaste después."),
    _q("prioridades", "conductual", "Si te piden tres tareas urgentes al mismo tiempo, ¿cómo decides cuál hacer primero?",
       ["priori", "impacto", "urgencia", "pregunt", "lider", "comunic", "plan", "tiempo"],
       "Las comparo por impacto y urgencia, pregunto al líder si hay duda sobre cuál pesa más y comunico qué voy a hacer y "
       "cuándo. Así nadie se queda esperando sin saber.",
       "Habla de criterios (impacto, urgencia, dependencias) y de comunicar tu decisión."),
    _q("motivacion", "conductual", "¿Qué es lo que más te motiva de programar? ¿Y lo que menos te gusta?",
       ["resolver", "crear", "aprend", "usuario", "problema", "equipo", "paciencia", "mejor"],
       "Me motiva ver a alguien usar algo que construí y resolver problemas difíciles. Lo que menos me gusta es la "
       "documentación, pero aprendí que ahorra tiempo al equipo, así que la hago desde el principio.",
       "Sé genuino. Si dices algo que no te gusta, muestra cómo lo manejas."),
    _q("ambiguo", "conductual", "Cuéntame de una vez que te dieron una tarea poco clara. ¿Qué hiciste?",
       ["pregunt", "aclar", "ejemplo", "suposic", "confirm", "document", "entreg", "avis"],
       "Me pidieron «mejorar el reporte» sin más detalles. Pregunté quién lo usaba y para qué, escribí lo que entendí y lo "
       "confirmé antes de empezar. Así no rehíce el trabajo.",
       "Muestra que preguntas y confirmas antes de construir, en vez de adivinar."),
]

SITUACIONALES_EXTRA = [
    _q("borraste_datos", "situacional", "Por error ejecutaste un comando que borró datos en la base de datos de pruebas que usa todo el equipo. ¿Qué haces?",
       ["avis", "inmediat", "respaldo", "restaur", "respons", "document", "evitar", "equipo"],
       "Aviso de inmediato al equipo, sin esconderlo. Reviso si hay respaldo y lo restauro; si no, ayudo a reconstruir los "
       "datos. Después propongo una medida para que no vuelva a pasar, como permisos de solo lectura o confirmación antes de borrar.",
       "Transparencia + solución + prevención. Esconder un error es lo peor que puedes hacer."),
    _q("estimacion", "situacional", "Tu líder te pregunta cuánto te vas a demorar en una funcionalidad que nunca has hecho. ¿Qué le respondes?",
       ["divid", "tarea", "investig", "rango", "riesgo", "avis", "estim", "pregunt"],
       "Le pido un momento para dividirla en partes, investigo lo que no conozco y le doy un rango (por ejemplo 3 a 5 días) "
       "explicando los riesgos. Si en el camino veo que me voy a pasar, aviso apenas lo sepa.",
       "Nunca des un número al azar: divide, investiga, da un rango y avisa temprano si cambia."),
    _q("codigo_ajeno", "situacional", "Llegas a un proyecto con mucho código viejo, sin pruebas ni documentación, y te piden arreglar un error. ¿Cómo empiezas?",
       ["reproduc", "leer", "prueba", "pequeñ", "pregunt", "git", "historial", "document"],
       "Primero reproduzco el error. Leo solo el código relacionado, reviso el historial de Git para entender por qué está así "
       "y escribo una prueba que falle. Hago el cambio mínimo, pruebo y dejo una nota de lo que aprendí.",
       "No reescribas todo: reproduce, entiende lo justo, cubre con una prueba y cambia lo mínimo."),
    _q("cliente_cambia", "situacional", "Faltando dos días para entregar, el cliente pide un cambio grande. ¿Qué haces?",
       ["impacto", "tiempo", "lider", "priori", "negoci", "fase", "comunic", "alcance"],
       "Analizo cuánto impacta, lo comunico al líder y propongo opciones: entregar lo acordado y hacer el cambio en una segunda "
       "fase, o mover la fecha. No digo que sí sin medir el impacto.",
       "Muestra que proteges la calidad y el plazo, y negocias el alcance con datos."),
]

TECNICAS_EXTRA = {
    "comun": [
        _q("api_rest", "tecnica", "¿Qué es una API REST y qué significan los códigos de estado 200, 201, 400, 401, 404 y 500?",
           ["http", "recurso", "get", "post", "json", "estado", "cliente", "servidor", "error"],
           "Una API REST expone recursos por HTTP con métodos como GET, POST, PUT y DELETE, normalmente en JSON. 200 es éxito, 201 "
           "creado, 400 petición mal hecha, 401 sin autenticación, 404 no encontrado y 500 error del servidor.",
           "Agrupa los códigos: 2xx éxito, 4xx error del cliente, 5xx error del servidor."),
        _q("depurar_tecnica", "tecnica", "Tu programa da un resultado incorrecto pero no muestra ningún error. ¿Cómo lo depuras?",
           ["reproduc", "print", "depurador", "breakpoint", "datos", "paso", "hipotesis", "prueba"],
           "Lo reproduzco con un caso pequeño, reviso los datos de entrada, pongo puntos de interrupción o prints para ver los "
           "valores paso a paso y comparo con lo esperado. Formulo una hipótesis, la pruebo y escribo una prueba para que no vuelva.",
           "Habla de un método, no de suerte: reproducir, aislar, observar, corregir, probar."),
        _q("seguridad_basica", "tecnica", "¿Qué medidas básicas de seguridad aplicas al guardar contraseñas y al recibir datos de un formulario?",
           ["hash", "bcrypt", "sal", "valid", "escap", "inyeccion", "parametr", "https"],
           "Las contraseñas nunca se guardan en texto: se guardan con un hash lento con sal, como bcrypt. Los datos del formulario "
           "se validan en el servidor, se usan consultas parametrizadas contra la inyección SQL, se escapa lo que se muestra y todo va por HTTPS.",
           "Menciona hash con sal, validación en el servidor y consultas parametrizadas."),
        _q("pruebas", "tecnica", "¿Por qué son importantes las pruebas automatizadas? ¿Qué diferencia hay entre una prueba unitaria y una de integración?",
           ["unitari", "integra", "funcion", "componente", "regresion", "automat", "confianza", "cambio"],
           "Las pruebas dan confianza para cambiar el código sin romper lo que ya funciona. Una unitaria prueba una función aislada; "
           "una de integración prueba varias partes juntas, como la API con la base de datos.",
           "Da un ejemplo de cada una con tu propio proyecto."),
    ],
}
