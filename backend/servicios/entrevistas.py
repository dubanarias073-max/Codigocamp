"""Entrevistas de trabajo simuladas con Codi (programación, ingeniería de sistemas y afines).

Funciona SIEMPRE:
  · Con IA (la configurada en backend/.env): Codi adapta preguntas a la vacante y tecnologías, repregunta como un
    entrevistador real cuando la respuesta queda corta, y al final escribe un informe detallado.
  · Sin IA: usa este banco de preguntas con criterios (palabras clave, método STAR, respuesta modelo) y repreguntas fijas.
El reto de código en vivo usa los retos de Práctica (pruebas ocultas incluidas).

Pregunta: {id, tipo, texto, claves[], modelo, consejo, nivel (0 practicante · 1 junior · 2 semi-senior), repregunta}
tipo: presentacion | conductual | tecnica | situacional | codigo | cierre | repregunta
"""
import random
import re
import unicodedata

ROLES = {
    "backend": ("🛠️", "Desarrollador backend", "APIs, bases de datos y lógica del servidor"),
    "frontend": ("🎨", "Desarrollador frontend", "Interfaces web con HTML, CSS y JavaScript"),
    "fullstack": ("🧩", "Desarrollador full-stack", "De la base de datos a la pantalla"),
    "movil": ("📱", "Desarrollador móvil", "Apps Android, iOS o multiplataforma"),
    "datos": ("📊", "Analista de datos / BI", "SQL, Python, reportes y tableros"),
    "qa": ("🧪", "QA / Pruebas de software", "Casos de prueba, bugs y automatización"),
    "soporte": ("🧑‍💻", "Soporte TI / Mesa de ayuda", "Ingeniería de sistemas: usuarios, equipos y tickets"),
    "redes": ("🌐", "Infraestructura y redes", "Servidores, redes, seguridad y respaldos"),
    "devops": ("☁️", "DevOps / Cloud", "Despliegues, contenedores, CI/CD y nube"),
    "practicante": ("🎓", "Practicante / Aprendiz SENA", "Tu primera práctica o pasantía en tecnología"),
}
NIVELES = {0: ("Practicante / aprendiz", "Sin experiencia laboral o en etapa productiva"),
           1: ("Junior", "0 a 2 años de experiencia"),
           2: ("Semi-senior", "2 a 4 años de experiencia")}
TIPOS = {
    "completa": ("🎯", "Completa", "Como un proceso real: presentación, recursos humanos, técnica y código"),
    "tecnica": ("⚙️", "Técnica", "Conceptos de tu cargo, casos reales y un reto de código"),
    "rrhh": ("🤝", "Recursos humanos", "Preguntas de comportamiento, trabajo en equipo y motivación"),
    "codigo": ("⌨️", "Código en vivo", "Resuelve retos con el reloj corriendo, como en una prueba técnica"),
}
DURACIONES = {"corta": ("15 min", 8), "normal": ("30 min", 12)}
ROLES_CON_CODIGO = {"backend", "frontend", "fullstack", "movil", "datos", "qa", "devops", "practicante"}
REPREGUNTA_GENERICA = "¿Me puedes dar un ejemplo concreto de una vez que te pasó? ¿Qué hiciste tú exactamente y cómo terminó?"

# La empresa de práctica: «CódigoCamp Labs» (no existe de verdad). Cada cargo es para un equipo distinto de ella.
EMPRESA = "CódigoCamp Labs"
EMPRESAS = {
    "backend": (EMPRESA, "el equipo de CodiPay, la app de pagos con la que las tiendas de barrio cobran con el celular"),
    "frontend": (EMPRESA, "el equipo de la tienda en línea de CódigoCamp, que recibe miles de visitas al día"),
    "fullstack": (EMPRESA, "el equipo de CodiAula, la plataforma con la que los colegios dan clases de programación"),
    "movil": (EMPRESA, "el equipo de la app de CódigoCamp para Android y iPhone"),
    "datos": (EMPRESA, "el equipo de datos, que mide qué lecciones ayudan más a aprender"),
    "qa": (EMPRESA, "el equipo de calidad, que prueba todo antes de que llegue a los estudiantes"),
    "soporte": (EMPRESA, "la mesa de ayuda, que atiende a 300 empleados en 4 sedes"),
    "redes": (EMPRESA, "el equipo de infraestructura, que conecta las oficinas y los servidores de 3 ciudades"),
    "devops": (EMPRESA, "el equipo de plataforma, que mantiene los servidores en la nube y los despliegues"),
    "practicante": (EMPRESA, "el programa de practicantes, donde formamos aprendices con proyectos reales"),
}

# (nombre, cargo, personaje): cada entrevista la hace uno de los personajes de CódigoCamp (js/corredores.js)
ENTREVISTADORES = [("Codi", "Líder técnico", "codi"), ("Chip", "Líder técnico", "chip"), ("Llaves", "Reclutadora de tecnología", "llaves"),
                   ("Compi", "Gerente de ingeniería", "compi"), ("Debug", "Líder de calidad (QA)", "debug"), ("Terminal", "Ingeniero de backend", "terminal"),
                   ("Monitor", "Líder de frontend", "monitor"), ("Caché", "Arquitecto de datos", "cache"), ("Nube", "Ingeniera de la nube (DevOps)", "nube")]
# Quién te entrevista según el cargo al que aspiras (si no hay uno especial, se sortea)
POR_ROL = {"frontend": ("monitor", "chip", "llaves"), "backend": ("terminal", "compi", "chip"), "datos": ("cache", "chip", "llaves"),
           "qa": ("debug", "llaves", "compi"), "devops": ("nube", "terminal", "compi"), "movil": ("monitor", "compi", "llaves"),
           "fullstack": ("compi", "chip", "monitor"), "soporte": ("llaves", "terminal", "nube"), "redes": ("nube", "terminal", "chip"),
           "practicante": ("codi", "llaves", "compi")}


def entrevistador_de(e):
    """El personaje que hace esta entrevista: fijo para cada entrevista y acorde al cargo."""
    import random as _r
    azar = _r.Random(e.id)
    rol = str(getattr(e, "rol", "") or "")
    clave = next((v for k, v in POR_ROL.items() if k in rol), None)
    if clave:
        p = azar.choice(clave)
        return next(x for x in ENTREVISTADORES if x[2] == p)
    return azar.choice(ENTREVISTADORES)


def _q(id_, tipo, texto, claves, modelo, consejo, nivel=0, repregunta=None):
    return {"id": id_, "tipo": tipo, "texto": texto, "claves": claves, "modelo": modelo, "consejo": consejo, "nivel": nivel,
            "repregunta": repregunta}


PRESENTACION = _q(
    "presentacion", "presentacion",
    "Para empezar, cuéntame un poco sobre ti: quién eres, qué has estudiado o hecho en tecnología y por qué te interesa este cargo.",
    ["estudi", "proyecto", "aprend", "experiencia", "interes", "equipo", "tecnolog", "logr"],
    "Soy [nombre], estudié [programa] en [institución]. En los últimos meses construí [proyecto concreto] con [tecnologías], donde "
    "me encargué de [tu parte] y logré [resultado medible]. Me interesa este cargo porque [conexión con la empresa o el rol] y "
    "quiero seguir creciendo en [área].",
    "Usa la fórmula presente → pasado → futuro en 1 a 2 minutos. Menciona UN proyecto concreto con un resultado. Evita contar toda tu vida.",
    repregunta="De ese proyecto que mencionas, ¿qué parte hiciste tú y qué fue lo más difícil?")

ROMPEHIELO = _q(
    "rompehielo", "rompehielo",
    "Antes de empezar, ¿cómo estás hoy? ¿Pudiste conectarte sin problema?",
    ["bien", "gracias", "gusto", "contento", "emocion", "listo"],
    "«¡Muy bien, gracias! Con muchas ganas de conocerlos y de contarles sobre mí. ¿Y tú cómo estás?»",
    "Es para romper el hielo: responde corto, amable y con energía. Devolver la pregunta («¿y tú?») causa buena impresión.")

PROYECTO = _q(
    "proyecto", "conductual",
    "Háblame del proyecto del que estés más orgulloso: qué hacía, qué parte hiciste tú, qué tecnologías usaste y qué fue lo más difícil.",
    ["proyecto", "tecnolog", "me encargue", "dificil", "resolvi", "resultado", "usuario", "aprend", "equipo"],
    "En el SENA hicimos un sistema de asistencia con Flask y MySQL. Yo me encargué del inicio de sesión y de los reportes. Lo más "
    "difícil fue que los reportes tardaban mucho: agregué índices y paginé los resultados, y bajaron de 8 a 1 segundo. Hoy lo usan "
    "los instructores de mi ficha.",
    "Lleva preparado UN proyecto que conozcas a fondo. Di qué hiciste TÚ, un problema que resolviste y un resultado con números si puedes.",
    repregunta="Si tuvieras que volver a hacer ese proyecto, ¿qué harías diferente?")

CONDICIONES = [
    _q("salario", "condiciones", "Hablemos de condiciones: ¿cuál es tu aspiración salarial para este cargo?",
       ["rango", "investig", "mercado", "negociable", "beneficio", "abierto", "aprend", "cargo"],
       "«Investigué el mercado para cargos [junior] en [ciudad] y mi aspiración está en un rango entre [X] y [Y]. Igual estoy "
       "abierto a conversarlo según los beneficios y las oportunidades de aprendizaje que ofrezca la empresa.»",
       "Investiga antes cuánto pagan ese cargo en tu ciudad y da un RANGO, no un número exacto. Nunca digas «lo que me quieran "
       "pagar»: parece que no conoces tu valor. Si es una práctica del SENA, pregunta por el apoyo de sostenimiento."),
    _q("disponibilidad", "condiciones", "¿Qué disponibilidad tienes para empezar y qué horario o modalidad (presencial, remoto, híbrido) te queda mejor?",
       ["inmediat", "semana", "horario", "presencial", "remoto", "hibrido", "disponib", "flexib"],
       "«Puedo empezar en dos semanas. Prefiero modalidad híbrida, pero me adapto a lo que necesite el equipo; tengo buena "
       "conexión y un espacio para trabajar desde casa.»",
       "Sé claro y honesto con las fechas. Mostrar flexibilidad suma, pero no prometas lo que no puedes cumplir."),
]

POR_QUE_TU = _q(
    "por_que_tu", "conductual", "Hay varias personas para este cargo. ¿Por qué deberíamos elegirte a ti?",
    ["aport", "aprend", "proyecto", "experiencia", "compromis", "equipo", "resultado", "rapido"],
    "«Porque ya construí proyectos reales con las tecnologías que usan, aprendo rápido (aprendí React en dos semanas para un "
    "proyecto) y me tomo en serio la calidad: escribo pruebas y documento. Quiero crecer aquí y aportar desde el primer mes.»",
    "Une tres cosas: lo que sabes hacer, una prueba concreta de ello y lo que vas a aportar a ESTA empresa.")

CONDUCTUALES = [
    _q("conflicto", "conductual", "Cuéntame de una vez que tuviste un desacuerdo con un compañero de equipo. ¿Cómo lo resolviste?",
       ["escuch", "convers", "acuerd", "propus", "resultado", "equipo", "entend", "respet"],
       "En un proyecto del SENA, un compañero quería usar otra base de datos. Lo hablamos en privado, escuché sus razones, "
       "comparamos ventajas con una prueba pequeña y elegimos juntos. Entregamos a tiempo y aprendí a decidir con datos, no con opiniones.",
       "Responde con el método STAR: Situación, Tarea, Acción (lo que hiciste TÚ) y Resultado. No hables mal del compañero."),
    _q("error", "conductual", "Háblame de un error que hayas cometido trabajando o estudiando. ¿Qué pasó y qué aprendiste?",
       ["error", "aprend", "corregi", "asum", "respons", "mejor", "ahora", "proceso"],
       "Una vez borré datos de prueba que un compañero necesitaba porque no revisé el entorno. Lo avisé de inmediato, los "
       "recuperé del respaldo y desde entonces siempre verifico dónde estoy conectado y hago copia antes de borrar.",
       "Elige un error real pero no grave. Muestra que asumiste la responsabilidad y qué cambiaste después. Nunca digas «no cometo errores»."),
    _q("presion", "conductual", "Cuéntame de una vez que tuviste que entregar algo con muy poco tiempo. ¿Cómo te organizaste?",
       ["priori", "organic", "plan", "tiempo", "entreg", "lista", "pedí ayuda", "comunic"],
       "Teníamos que presentar el proyecto en dos días. Hice una lista de lo indispensable, dejé lo bonito para después, "
       "avisé al equipo qué iba a quedar pendiente y entregamos la versión que funcionaba. Luego terminamos los detalles.",
       "Muestra que priorizas y comunicas. Habla de una herramienta (lista, tablero, calendario) y del resultado."),
    _q("aprender", "conductual", "Cuéntame de algo que hayas tenido que aprender rápido y por tu cuenta. ¿Cómo lo hiciste?",
       ["document", "tutorial", "practi", "proyecto", "curso", "pregunt", "aprend", "semana"],
       "Para un proyecto necesitaba React y no lo sabía. Leí la documentación oficial, hice una mini app en un fin de semana y "
       "le pedí a alguien con experiencia que revisara mi código. A la semana ya estaba aportando al proyecto.",
       "Las empresas valoran que aprendas solo. Menciona fuentes (documentación, cursos), práctica y en cuánto tiempo lo lograste."),
    _q("equipo", "conductual", "¿Cómo te gusta trabajar en equipo y qué rol sueles tomar?",
       ["comunic", "apoy", "rol", "tarea", "reunion", "git", "ayud", "organiz"],
       "Me gusta dividir el trabajo en tareas claras y usar Git con ramas para no pisarnos. Suelo tomar el rol de organizar "
       "el tablero y revisar el código de los demás, pero también pido ayuda cuando me trabo.",
       "Da un ejemplo concreto. Menciona herramientas reales (Git, Trello/Jira, reuniones cortas)."),
    _q("fortaleza", "conductual", "¿Cuál dirías que es tu mayor fortaleza y cuál algo que estás mejorando?",
       ["fortaleza", "mejor", "aprend", "ejemplo", "trabaj", "debil", "practic"],
       "Mi fortaleza es que no me rindo con un error: lo divido en partes hasta encontrarlo. Estoy mejorando en pedir ayuda "
       "más temprano; ahora me pongo un límite de una hora antes de preguntar.",
       "Para la debilidad elige algo real que ya estés mejorando y di CÓMO. Evita clichés como «soy perfeccionista»."),
    _q("porque_empresa", "conductual", "¿Por qué quieres trabajar con nosotros y en este cargo en particular?",
       ["empresa", "product", "aprend", "crec", "aport", "cargo", "tecnolog", "equipo"],
       "Revisé lo que hacen y me gusta que [producto/servicio de la empresa]. En este cargo puedo aportar lo que ya sé de "
       "[tecnologías] y aprender de un equipo con experiencia en [área].",
       "Investiga la empresa antes. Habla de qué puedes APORTAR, no solo de lo que quieres recibir."),
    _q("futuro", "conductual", "¿Dónde te ves en dos o tres años?",
       ["aprend", "crec", "especial", "lider", "aport", "empresa", "tecnolog"],
       "Me veo como desarrollador con más autonomía, dominando [área] y ayudando a los nuevos del equipo. Me gustaría "
       "crecer dentro de una empresa como esta.",
       "Muestra ambición realista y relacionada con el cargo. No digas que piensas irte pronto."),
    _q("cliente", "conductual", "Cuéntame de una vez que tuviste que explicarle algo técnico a alguien que no sabe de tecnología.",
       ["explic", "ejemplo", "sencill", "entend", "paciencia", "dibuj", "compar"],
       "Mi mamá no entendía por qué su celular estaba lento. Le expliqué con una comparación (una mochila llena) y le mostré "
       "cómo liberar espacio. Ahora lo hace sola.",
       "Muestra que adaptas el lenguaje, usas comparaciones y verificas que la persona entendió."),
]

SITUACIONALES = {
    "general": [
        _q("bug_produccion", "situacional", "Imagina que es viernes en la tarde y un usuario reporta que la aplicación no deja iniciar sesión. ¿Qué haces paso a paso?",
           ["log", "reproduc", "avis", "equipo", "priori", "revis", "cambio", "despliegue", "solucion", "document"],
           "Primero confirmo y reproduzco el error, reviso los logs y el último cambio desplegado. Aviso al equipo y al líder. "
           "Si un despliegue lo causó, lo revierto para que los usuarios vuelvan a entrar y luego busco la causa con calma. Al "
           "final documento qué pasó y cómo evitarlo.",
           "Muestra orden: reproducir → revisar logs → comunicar → mitigar (revertir) → arreglar la causa → documentar."),
        _q("no_se", "situacional", "Te asignan una tarea con una tecnología que nunca has usado y la entrega es en una semana. ¿Qué haces?",
           ["document", "investig", "pregunt", "prueba", "pequeñ", "avis", "plan", "tiempo"],
           "Divido la tarea, dedico el primer día a la documentación y a un ejemplo pequeño, pregunto al equipo si alguien ya "
           "la usó y aviso pronto si veo que el tiempo no alcanza.",
           "Lo importante es mostrar que aprendes rápido y que avisas a tiempo si hay riesgo."),
    ],
    "soporte": [
        _q("pc_lenta", "situacional", "Un usuario llama porque su computador está muy lento y tiene una reunión en 10 minutos. ¿Cómo lo atiendes?",
           ["calma", "pregunt", "reinici", "administrador de tareas", "proceso", "disco", "memoria", "ticket", "seguimiento", "remoto"],
           "Lo calmo y priorizo que llegue a la reunión: reviso por acceso remoto el administrador de tareas, cierro procesos "
           "que consumen mucho y, si hace falta, reinicio. Después de la reunión reviso con calma disco, memoria, "
           "actualizaciones y malware, y dejo todo registrado en el ticket.",
           "Primero resuelve lo urgente (que el usuario trabaje) y luego la causa. Siempre registra en el ticket."),
        _q("impresora", "situacional", "Varias personas dicen que no pueden imprimir en la impresora de red. ¿Cómo diagnosticas el problema?",
           ["ping", "ip", "cola", "red", "cable", "driver", "controlador", "servicio", "spooler", "prueba"],
           "Como son varias personas, sospecho de la impresora o la red. Verifico que esté encendida y sin errores, hago ping a "
           "su IP, reviso la cola de impresión en el servidor y reinicio el servicio de cola (spooler) si está atascado. Pruebo "
           "imprimir y aviso a los usuarios.",
           "Piensa en capas: ¿le pasa a uno o a todos? Equipo → red → servidor/cola → controlador."),
        _q("contrasena", "situacional", "Un usuario te pide por teléfono que le restablezcas la contraseña de su correo. ¿Qué haces?",
           ["verific", "identidad", "seguridad", "política", "temporal", "cambiar", "ticket", "phishing"],
           "Antes de nada verifico su identidad según la política (datos del empleado, devolución de llamada o confirmación del "
           "jefe). Luego le asigno una contraseña temporal que debe cambiar al entrar y dejo registro en el ticket.",
           "La seguridad es lo primero: nunca restablezcas sin verificar identidad (ingeniería social)."),
    ],
    "redes": [
        _q("sin_internet", "situacional", "Toda una oficina se quedó sin internet, pero la red interna funciona. ¿Cómo lo diagnosticas?",
           ["ping", "gateway", "puerta de enlace", "dns", "router", "isp", "proveedor", "traceroute", "firewall"],
           "Si la red interna funciona, el problema está en la salida. Hago ping a la puerta de enlace, luego a una IP pública "
           "(8.8.8.8) y a un dominio para separar DNS de conectividad. Reviso el router y el firewall, y si todo está bien llamo "
           "al proveedor con las pruebas hechas.",
           "Usa el modelo OSI de abajo hacia arriba y separa conectividad (IP) de resolución de nombres (DNS)."),
        _q("respaldo", "situacional", "El servidor de archivos de la empresa se dañó. ¿Cómo debería estar preparada la empresa y qué haces ahora?",
           ["respaldo", "backup", "restaur", "3-2-1", "copia", "fuera", "nube", "prueba", "comunic"],
           "Lo ideal es la regla 3-2-1: tres copias, en dos medios distintos y una fuera de la oficina, y probar la restauración "
           "con frecuencia. Ahora aviso a los usuarios, restauro el último respaldo bueno en otro equipo y reviso qué datos "
           "se perdieron desde ese respaldo.",
           "Menciona la regla 3-2-1 y que un respaldo que nunca se probó no sirve."),
    ],
}

TECNICAS = {
    "comun": [
        _q("git", "tecnica", "¿Qué es Git y cuál es la diferencia entre commit, push, pull y una rama (branch)?",
           ["version", "historial", "commit", "push", "pull", "rama", "remoto", "local", "merge", "github"],
           "Git es un sistema de control de versiones. Un commit guarda una foto de los cambios en mi historial local; push "
           "envía mis commits al repositorio remoto (como GitHub); pull trae los cambios de los demás. Una rama es una línea "
           "de trabajo aparte para desarrollar algo sin afectar la principal; luego se une con merge o una pull request.",
           "Explica con un flujo real: rama nueva → commits → push → pull request → merge."),
        _q("poo", "tecnica", "Explícame la programación orientada a objetos y sus pilares con un ejemplo.",
           ["clase", "objeto", "encapsul", "herencia", "polimorf", "abstrac", "atribut", "metodo"],
           "Organiza el código en clases (moldes) y objetos (instancias). Pilares: encapsulamiento (ocultar datos internos), "
           "herencia (una clase Perro hereda de Animal), polimorfismo (cada animal implementa hablar() a su manera) y "
           "abstracción (exponer solo lo necesario).",
           "Da un ejemplo propio y concreto; no recites solo definiciones."),
        _q("sql_join", "tecnica", "¿Qué es un JOIN en SQL y qué diferencia hay entre INNER JOIN y LEFT JOIN?",
           ["tabla", "relacion", "inner", "left", "coincid", "todas", "null", "clave", "foranea"],
           "Un JOIN combina filas de dos tablas relacionadas por una columna (normalmente una clave foránea). INNER JOIN solo "
           "devuelve las filas que coinciden en ambas; LEFT JOIN devuelve todas las de la tabla izquierda y, si no hay "
           "coincidencia, llena con NULL. Ej: clientes LEFT JOIN pedidos muestra también clientes sin pedidos.",
           "Usa un ejemplo de dos tablas (clientes y pedidos) para explicarlo."),
        _q("complejidad", "tecnica", "¿Qué significa que un algoritmo sea O(n) o O(n²)? Dame un ejemplo de cada uno.",
           ["crec", "entrada", "tiempo", "recorr", "bucle", "anidad", "lineal", "cuadrat"],
           "Describe cómo crece el tiempo cuando crece la entrada. O(n) es lineal: recorrer una lista una vez para buscar el "
           "mayor. O(n²) es cuadrático: dos bucles anidados, como comparar cada elemento con todos los demás. Con 1000 datos, "
           "O(n²) hace un millón de operaciones.",
           "Relaciona con bucles: un bucle ≈ O(n); bucles anidados ≈ O(n²).", nivel=1),
        _q("api_rest", "tecnica", "¿Qué es una API REST y qué hacen los métodos GET, POST, PUT y DELETE?",
           ["http", "recurso", "get", "post", "put", "delete", "json", "estado", "endpoint", "cliente", "servidor"],
           "Es una forma de comunicar cliente y servidor por HTTP usando recursos (URLs). GET consulta, POST crea, PUT "
           "actualiza y DELETE elimina; normalmente se envía JSON y se responde con códigos como 200, 201, 404 o 500.",
           "Menciona códigos de estado HTTP: suma puntos."),
    ],
    "backend": [
        _q("auth", "tecnica", "¿Cómo guardarías las contraseñas de los usuarios en una base de datos?",
           ["hash", "bcrypt", "argon", "sal", "salt", "nunca", "texto plano", "pbkdf2"],
           "Nunca en texto plano ni con cifrado reversible. Se guarda un hash lento con sal, usando bcrypt, Argon2 o PBKDF2. "
           "Al iniciar sesión se calcula el hash de lo que escribe el usuario y se compara.",
           "Las palabras clave son: hash, sal y algoritmos lentos (bcrypt/Argon2)."),
        _q("sql_injection", "tecnica", "¿Qué es una inyección SQL y cómo la evitas?",
           ["consulta", "parametr", "orm", "concaten", "valid", "escap", "prepar"],
           "Es cuando un atacante mete código SQL en un dato de entrada porque la consulta se arma concatenando texto. Se "
           "evita con consultas parametrizadas o un ORM, validando las entradas y dando a la base de datos los mínimos permisos.",
           "Di claramente «consultas parametrizadas» y da un ejemplo de lo que NO se debe hacer."),
        _q("indices", "tecnica", "Una consulta a una tabla con millones de filas se volvió muy lenta. ¿Qué revisarías?",
           ["indice", "explain", "where", "select *", "paginar", "cache", "consulta", "n+1"],
           "Miro el plan de ejecución con EXPLAIN, reviso si las columnas del WHERE y los JOIN tienen índice, evito SELECT *, "
           "pagino resultados y busco consultas repetidas (problema N+1). Si los datos cambian poco, pongo caché.",
           "Menciona EXPLAIN e índices: es lo que más esperan escuchar.", nivel=1),
        _q("transaccion", "tecnica", "¿Qué es una transacción en una base de datos y qué significa ACID?",
           ["atomic", "consisten", "aisla", "durab", "commit", "rollback", "todo o nada"],
           "Una transacción agrupa operaciones que se hacen todas o ninguna (por ejemplo, descontar de una cuenta y sumar a "
           "otra). ACID: Atomicidad (todo o nada), Consistencia, Aislamiento entre transacciones y Durabilidad. Se confirma con "
           "COMMIT o se deshace con ROLLBACK.",
           "Usa el ejemplo de la transferencia bancaria.", nivel=1),
        _q("escalar", "tecnica", "Tu API pasó de 100 a 100.000 usuarios. ¿Qué cambiarías en la arquitectura?",
           ["balance", "horizontal", "cache", "redis", "cola", "replica", "cdn", "monitor", "stateless"],
           "La haría sin estado para poder poner varias instancias detrás de un balanceador, agregaría caché (Redis) para lo "
           "más consultado, réplicas de lectura en la base de datos, colas para tareas pesadas, CDN para archivos estáticos y "
           "monitoreo para encontrar los cuellos de botella.",
           "Piensa en capas: servidor, datos, tareas lentas y monitoreo.", nivel=2),
    ],
    "frontend": [
        _q("dom", "tecnica", "¿Qué es el DOM y cómo cambias algo de la página con JavaScript?",
           ["arbol", "document", "nodo", "querySelector", "getElementById", "evento", "elemento", "textContent"],
           "El DOM es el árbol de objetos que representa la página. Con JavaScript selecciono un elemento "
           "(document.querySelector) y cambio su contenido, estilos o atributos, normalmente como respuesta a un evento "
           "(addEventListener).",
           "Menciona un ejemplo: un botón que al hacer clic cambia un texto."),
        _q("responsive", "tecnica", "¿Cómo haces que una página se vea bien en celular y en computador?",
           ["media", "flex", "grid", "viewport", "relativ", "mobile first", "rem", "%"],
           "Con diseño responsive: la etiqueta meta viewport, unidades relativas, Flexbox o Grid, imágenes flexibles y media "
           "queries. Prefiero empezar por el celular (mobile first) y ampliar para pantallas grandes.",
           "Nombra media queries, Flexbox/Grid y mobile first."),
        _q("let_const", "tecnica", "En JavaScript, ¿cuál es la diferencia entre var, let y const?",
           ["bloque", "funcion", "reasign", "hoisting", "alcance", "scope", "constante"],
           "var tiene alcance de función y se eleva (hoisting); let y const tienen alcance de bloque. const no se puede "
           "reasignar (aunque un objeto const sí puede cambiar por dentro). Hoy se usa const por defecto y let cuando hace falta.",
           "Di «alcance de bloque» y aclara lo de los objetos con const."),
        _q("async", "tecnica", "¿Qué es una promesa en JavaScript y para qué sirven async y await?",
           ["asincron", "promesa", "then", "await", "fetch", "esper", "catch", "error"],
           "Una promesa representa un valor que llegará después (por ejemplo, la respuesta de fetch). async/await permite "
           "escribir ese código como si fuera secuencial: await espera la promesa sin bloquear la página, y los errores se "
           "atrapan con try/catch.",
           "Da el ejemplo de fetch y menciona el manejo de errores.", nivel=1),
        _q("rendimiento_web", "tecnica", "Una página tarda mucho en cargar. ¿Qué revisarías para hacerla más rápida?",
           ["imagen", "comprim", "lazy", "cache", "minif", "cdn", "lighthouse", "bundle", "peticiones"],
           "Mediría con Lighthouse o las herramientas del navegador. Luego: imágenes comprimidas y en formato moderno con "
           "carga diferida (lazy), minificar y dividir el JavaScript, usar caché y CDN, y reducir peticiones.",
           "Empieza por medir (Lighthouse) y luego las imágenes: es lo que más pesa.", nivel=1),
        _q("estado", "tecnica", "En una app grande de React (o similar), ¿cómo manejas el estado compartido entre componentes?",
           ["props", "context", "estado", "store", "redux", "zustand", "elevar", "global"],
           "Primero elevo el estado al componente padre común y lo paso por props. Si muchos componentes lejanos lo necesitan, "
           "uso Context o una librería de estado (Redux, Zustand). Para datos del servidor uso una caché como React Query.",
           "Muestra que eliges la herramienta según el tamaño del problema.", nivel=2),
    ],
    "movil": [
        _q("ciclo", "tecnica", "¿Qué es el ciclo de vida de una pantalla en una app móvil y por qué importa?",
           ["crear", "pausa", "reanud", "destru", "memoria", "estado", "onCreate", "onResume", "segundo plano"],
           "Una pantalla pasa por estados: se crea, se muestra, se pausa cuando sale una llamada, se reanuda y se destruye. "
           "Importa para guardar el estado del usuario, liberar recursos y no gastar batería en segundo plano.",
           "Da un ejemplo: guardar lo que el usuario escribió si llega una llamada."),
        _q("offline", "tecnica", "¿Cómo harías que una app móvil funcione sin internet?",
           ["local", "sqlite", "cache", "sincroniz", "cola", "conflicto", "almacen", "async storage"],
           "Guardo los datos en una base local (SQLite o similar), muestro primero lo que hay guardado, pongo en cola lo que el "
           "usuario hace sin red y lo sincronizo al volver la conexión, resolviendo conflictos con una regla clara.",
           "Menciona almacenamiento local, cola de sincronización y conflictos.", nivel=1),
        _q("nativo", "tecnica", "¿Qué diferencias hay entre una app nativa y una multiplataforma (Flutter, React Native)?",
           ["rendimiento", "codigo", "plataforma", "android", "ios", "costo", "acceso", "nativ"],
           "La nativa se hace por separado para Android (Kotlin) e iOS (Swift): mejor rendimiento y acceso total al sistema. "
           "La multiplataforma usa un solo código para ambas: más rápida y barata de desarrollar, con algo menos de control.",
           "Termina diciendo cuándo elegirías cada una."),
    ],
    "datos": [
        _q("group_by", "tecnica", "¿Para qué sirve GROUP BY en SQL y en qué se diferencian WHERE y HAVING?",
           ["agrup", "count", "sum", "avg", "having", "where", "filtr", "antes", "despues"],
           "GROUP BY agrupa filas para calcular agregados como COUNT, SUM o AVG por grupo (ventas por ciudad). WHERE filtra "
           "filas antes de agrupar; HAVING filtra los grupos después (ciudades con más de 100 ventas).",
           "Da un ejemplo con ventas por ciudad."),
        _q("limpieza", "tecnica", "Te llega un Excel con datos sucios: vacíos, duplicados y fechas en distintos formatos. ¿Qué haces?",
           ["duplic", "vacio", "nulo", "formato", "pandas", "normaliz", "valid", "tipo", "documentar"],
           "Primero exploro los datos, luego elimino duplicados, decido qué hacer con los vacíos (borrar, rellenar o marcar), "
           "unifico formatos de fechas y textos, corrijo tipos de datos y documento cada paso. Con Python uso pandas para que "
           "sea repetible.",
           "Muestra un proceso ordenado y repetible (pandas o Power Query)."),
        _q("kpi", "tecnica", "Un gerente te pide «un tablero de ventas». ¿Qué preguntas le harías antes de empezar?",
           ["objetivo", "decision", "indicador", "kpi", "frecuencia", "fuente", "usuario", "periodo"],
           "¿Qué decisiones quiere tomar con él? ¿Qué indicadores le importan (ventas, margen, clientes nuevos)? ¿Por qué "
           "periodo y con qué frecuencia lo revisará? ¿De dónde salen los datos? ¿Quién más lo usará?",
           "Lo clave es entender la decisión de negocio antes de tocar los datos.", nivel=1),
        _q("correlacion", "tecnica", "¿Qué diferencia hay entre correlación y causalidad? Dame un ejemplo.",
           ["relacion", "causa", "variable", "experimento", "coincid", "tercera"],
           "Que dos cosas suban juntas (correlación) no significa que una cause la otra. Ejemplo: en verano suben las ventas "
           "de helados y los ahogamientos; la causa de ambos es el calor. Para probar causalidad se necesitan experimentos.",
           "El ejemplo clásico de los helados funciona muy bien.", nivel=1),
    ],
    "qa": [
        _q("caso_prueba", "tecnica", "¿Qué debe tener un buen caso de prueba? Dame uno para un formulario de inicio de sesión.",
           ["paso", "dato", "esperado", "precondicion", "id", "resultado", "negativ", "positiv"],
           "Un identificador, precondiciones, pasos claros, datos de prueba y el resultado esperado. Ej: «Iniciar sesión con "
           "contraseña incorrecta»: usuario existente, escribir clave errada, clic en Entrar; resultado esperado: mensaje de "
           "error y sin acceso. También probaría casos positivos, campos vacíos y bloqueo tras varios intentos.",
           "Incluye casos positivos y negativos."),
        _q("bug_reporte", "tecnica", "¿Cómo reportas un bug para que el desarrollador lo pueda arreglar rápido?",
           ["paso", "reproduc", "esperado", "actual", "evidencia", "captura", "entorno", "severidad", "prioridad"],
           "Con un título claro, pasos exactos para reproducirlo, resultado esperado y resultado actual, entorno (navegador, "
           "versión, dispositivo), evidencia (captura, video, logs) y severidad o prioridad.",
           "Lo más importante: pasos para reproducir, esperado vs. actual y evidencia."),
        _q("tipos_prueba", "tecnica", "¿Qué diferencia hay entre pruebas unitarias, de integración y de extremo a extremo (E2E)?",
           ["unitari", "funcion", "integra", "modulo", "e2e", "usuario", "piramide", "automatiz"],
           "Las unitarias prueban una función aislada; las de integración, que varias partes funcionen juntas (por ejemplo, la "
           "API con la base de datos); las E2E, el flujo completo como lo haría un usuario. Según la pirámide de pruebas, se "
           "hacen muchas unitarias y pocas E2E porque son más lentas.",
           "Menciona la pirámide de pruebas.", nivel=1),
        _q("automatizar", "tecnica", "¿Qué pruebas automatizarías primero y con qué herramientas?",
           ["regresion", "repet", "critic", "selenium", "playwright", "cypress", "pytest", "ci"],
           "Las que se repiten mucho y son críticas: el flujo de inicio de sesión, el de pago y las de regresión. Usaría "
           "Playwright o Cypress para la web y pytest o Jest para unidades, y las correría en CI en cada cambio.",
           "Prioriza por valor: lo crítico y repetitivo primero.", nivel=2),
    ],
    "soporte": [
        _q("ip_dns", "tecnica", "¿Qué es una dirección IP, qué es DNS y qué es DHCP?",
           ["direccion", "identific", "nombre", "traduc", "dominio", "automatic", "asigna", "red"],
           "La IP identifica un equipo en la red. DNS traduce nombres (google.com) a direcciones IP. DHCP asigna IP "
           "automáticamente a los equipos que se conectan, junto con la puerta de enlace y el DNS.",
           "Usa la comparación con una agenda telefónica para el DNS."),
        _q("ticket", "tecnica", "¿Qué es un sistema de tickets y cómo priorizas varios casos al mismo tiempo?",
           ["registro", "impacto", "urgencia", "sla", "prioridad", "seguimiento", "categor", "itil"],
           "Es una herramienta para registrar, asignar y dar seguimiento a cada solicitud. Priorizo por impacto (a cuántos "
           "afecta) y urgencia, respetando los tiempos acordados (SLA). Un servidor caído va antes que un cambio de fondo de "
           "pantalla.",
           "Menciona impacto × urgencia y SLA (buenas prácticas ITIL)."),
        _q("malware", "tecnica", "Sospechas que un computador tiene un virus. ¿Qué haces?",
           ["aisl", "desconect", "red", "antivirus", "escane", "respaldo", "contrase", "report", "format"],
           "Lo aíslo de la red para que no se propague, escaneo con el antivirus actualizado, reviso programas de inicio y "
           "procesos raros, cambio contraseñas desde otro equipo y aviso al área de seguridad. Si no se limpia, respaldo los "
           "datos y reinstalo el sistema.",
           "Lo primero es aislar el equipo de la red."),
        _q("ad", "tecnica", "¿Qué es Active Directory (o un directorio de usuarios) y para qué se usa en una empresa?",
           ["usuario", "grupo", "permiso", "dominio", "polit", "centraliz", "contrase", "gpo"],
           "Es un directorio que centraliza usuarios, equipos y permisos de la empresa. Permite que cada persona inicie sesión "
           "con la misma cuenta en cualquier equipo, organizar por grupos y aplicar políticas (GPO), como el bloqueo de "
           "pantalla o la instalación de programas.",
           "Menciona usuarios, grupos, permisos y políticas.", nivel=1),
    ],
    "redes": [
        _q("osi", "tecnica", "Explícame el modelo OSI o el modelo TCP/IP y en qué capa trabajan un switch y un router.",
           ["capa", "fisica", "enlace", "red", "transporte", "aplicacion", "switch", "router", "mac", "ip"],
           "El modelo OSI tiene 7 capas: física, enlace, red, transporte, sesión, presentación y aplicación. Un switch trabaja "
           "en la capa 2 con direcciones MAC dentro de la red local; un router en la capa 3 con direcciones IP, uniendo redes "
           "distintas.",
           "Lo que más preguntan: switch = capa 2 (MAC), router = capa 3 (IP)."),
        _q("tcp_udp", "tecnica", "¿Cuál es la diferencia entre TCP y UDP? ¿Cuándo usarías cada uno?",
           ["confiable", "orden", "conexion", "rapido", "perdida", "video", "juego", "web", "acuse"],
           "TCP establece conexión y garantiza que los datos lleguen completos y en orden (web, correo, archivos). UDP no "
           "garantiza la entrega pero es más rápido (videollamadas, juegos en línea, DNS).",
           "Da un ejemplo de cada uno."),
        _q("vlan", "tecnica", "¿Qué es una VLAN y para qué sirve?",
           ["virtual", "segment", "separa", "segur", "switch", "trafico", "departamento", "broadcast"],
           "Es una red local virtual: divide un mismo switch en redes separadas, por ejemplo, contabilidad y visitantes. Mejora "
           "la seguridad y reduce el tráfico de difusión (broadcast).",
           "Usa el ejemplo de separar la red de visitantes.", nivel=1),
        _q("firewall", "tecnica", "¿Cómo protegerías la red de una pequeña empresa?",
           ["firewall", "contrase", "actualiz", "vpn", "segment", "respaldo", "antivirus", "capacit", "wifi"],
           "Firewall con reglas mínimas, red de invitados separada, Wi-Fi con WPA2/WPA3, equipos actualizados, antivirus, VPN "
           "para el acceso remoto, contraseñas fuertes con doble factor, respaldos 3-2-1 y capacitación a los empleados sobre "
           "phishing.",
           "Incluye a las personas: la capacitación contra el phishing cuenta mucho.", nivel=2),
    ],
    "devops": [
        _q("docker", "tecnica", "¿Qué es Docker y qué diferencia hay entre una imagen y un contenedor?",
           ["contenedor", "imagen", "plantilla", "aisl", "dependencia", "dockerfile", "ejecut", "virtual"],
           "Docker empaqueta una aplicación con todo lo que necesita para que corra igual en cualquier lugar. La imagen es la "
           "plantilla (se construye con un Dockerfile) y el contenedor es una instancia en ejecución de esa imagen. Es más "
           "liviano que una máquina virtual porque comparte el núcleo del sistema.",
           "Compara con una máquina virtual."),
        _q("ci_cd", "tecnica", "¿Qué es CI/CD y cómo sería un pipeline sencillo?",
           ["integracion", "continua", "despliegue", "prueba", "automat", "build", "github actions", "pipeline"],
           "La integración continua (CI) corre automáticamente las pruebas y el build en cada cambio; el despliegue continuo "
           "(CD) publica en producción si todo pasa. Un pipeline sencillo en GitHub Actions: instalar dependencias → lint → "
           "pruebas → construir la imagen → desplegar.",
           "Describe los pasos del pipeline en orden."),
        _q("monitoreo", "tecnica", "Tu aplicación en la nube se cae de vez en cuando por la noche. ¿Cómo lo investigas y lo previenes?",
           ["log", "metric", "alerta", "memoria", "cpu", "monitor", "reinici", "escal", "causa"],
           "Reviso logs y métricas (CPU, memoria, disco) a esa hora, busco tareas programadas o picos de tráfico, configuro "
           "alertas y un health check que reinicie el servicio, y corrijo la causa: una fuga de memoria, falta de recursos o "
           "una tarea pesada.",
           "Logs + métricas + alertas, y luego la causa raíz.", nivel=1),
    ],
    "practicante": [
        _q("lenguaje_fav", "tecnica", "¿Cuál es el lenguaje que más conoces y qué has construido con él?",
           ["proyecto", "constru", "funcion", "base de datos", "aprend", "lenguaje", "uso"],
           "Python: hice un sistema de inventario con Flask y MySQL para un proyecto formativo, con registro de productos, "
           "búsqueda y reportes. Aprendí a organizar el código en módulos y a usar Git en equipo.",
           "Habla de un proyecto real con detalles, aunque sea académico."),
        _q("variable_funcion", "tecnica", "Explícame con tus palabras qué es una variable, una función y un ciclo, con un ejemplo.",
           ["guard", "valor", "nombre", "reutiliz", "parametro", "retorn", "repet", "for", "while"],
           "Una variable guarda un valor con un nombre (edad = 18). Una función es un bloque reutilizable que recibe parámetros "
           "y devuelve un resultado (sumar(a, b)). Un ciclo repite instrucciones, como un for que recorre una lista de notas "
           "para sacar el promedio.",
           "Un ejemplo que conecte los tres conceptos impresiona más."),
    ],
}
TECNICAS["fullstack"] = TECNICAS["backend"][:3] + TECNICAS["frontend"][:3] + TECNICAS["backend"][3:] + TECNICAS["frontend"][3:]

CODIGO_POR_NIVEL = {0: ["suma", "par", "invertir", "vocales", "tabla", "palindromo"],
                    1: ["fizzbuzz", "palindromo", "primo", "frecuencia", "anagrama", "capitalizar", "dos_suma"],
                    2: ["parentesis", "romanos", "comprimir", "dos_suma", "fibonacci", "anagrama"]}

CIERRE = _q("cierre", "cierre", "Ya casi terminamos. ¿Tienes alguna pregunta para nosotros sobre el cargo o la empresa?",
            ["equipo", "dia", "proyecto", "aprend", "crec", "proceso", "tecnolog", "esper", "mentor"],
            "«¿Cómo es un día normal en este cargo?», «¿Qué tecnologías usa el equipo?», «¿Cómo es el acompañamiento a los "
            "nuevos?», «¿Cuáles son los siguientes pasos del proceso?»",
            "Siempre ten 2 o 3 preguntas preparadas. Decir «no, ninguna» se ve como poco interés. No preguntes primero por el salario.")

# Más preguntas y otras formas de decir las de siempre (servicios/entrevistas_banco.py)
from servicios.entrevistas_banco import CONDUCTUALES_EXTRA, SITUACIONALES_EXTRA, TECNICAS_EXTRA, VARIANTES  # noqa: E402

CONDUCTUALES = CONDUCTUALES + CONDUCTUALES_EXTRA
SITUACIONALES = {**SITUACIONALES, "general": SITUACIONALES["general"] + SITUACIONALES_EXTRA}
for _rol, _lista in TECNICAS_EXTRA.items():
    TECNICAS[_rol] = TECNICAS.get(_rol, []) + _lista

TRANSICIONES = ["Gracias.", "Entiendo, gracias.", "Muy bien.", "Perfecto, gracias por contarlo.", "Bien, sigamos.", "De acuerdo."]


# ------------------------------------------------------------------------------------------------ plan ----
def _variar(q, rnd, evitar):
    """La misma pregunta dicha de otra forma (sin repetir la que la persona ya escuchó hace poco)."""
    textos = VARIANTES.get(q["id"])
    if not textos:
        return dict(q)
    opciones = [k for k in range(len(textos)) if f"{q['id']}#{k}" not in evitar] or list(range(len(textos)))
    k = rnd.choice(opciones)
    return {**q, "texto": textos[k], "variante": k}


def _primero_nuevas(lista, evitar):
    """Deja al final las preguntas que la persona ya respondió en sus últimas entrevistas (el orden al azar se mantiene)."""
    return sorted(lista, key=lambda q: q["id"] in evitar)


def armar_plan(rol, nivel, tipo, duracion, semilla=None, codigo=None, evitar=()):
    """Lista de preguntas de la entrevista (sin la IA). Determinista con la misma semilla.

    Como una entrevista real: rompehielo → «háblame de ti» → tu mejor proyecto → comportamiento → técnica → caso real →
    (reto de código, opcional) → aspiración salarial y disponibilidad → tus preguntas para la empresa.
    codigo: True/False para incluir el reto de código; None = según el tipo (técnica y código sí; completa y RR. HH. no).
    """
    from servicios import katas as kt
    from servicios import depurar as DP
    rnd = random.Random(semilla)
    corta = duracion == "corta"
    validas = lambda lista: [q for q in lista if q["nivel"] <= nivel]
    tecnicas = validas(TECNICAS.get(rol, []))
    comunes = [] if rol in ("soporte", "redes") else validas(TECNICAS["comun"])
    evitar = set(evitar or ())
    rnd.shuffle(tecnicas)
    rnd.shuffle(comunes)
    # técnicas del cargo y comunes mezcladas (no siempre primero las mismas), las ya vistas al final
    tecnicas = _primero_nuevas(tecnicas, evitar)
    comunes = _primero_nuevas(comunes, evitar)
    mezcla = []
    while tecnicas or comunes:
        if tecnicas:
            mezcla.append(tecnicas.pop(0))
        if tecnicas and rnd.random() < .6:
            mezcla.append(tecnicas.pop(0))
        if comunes:
            mezcla.append(comunes.pop(0))
    tecnicas = _primero_nuevas(mezcla, evitar)
    conductuales = CONDUCTUALES[:]
    rnd.shuffle(conductuales)
    conductuales = _primero_nuevas(conductuales, evitar)
    propias = SITUACIONALES.get(rol, [])[:]
    rnd.shuffle(propias)
    generales = SITUACIONALES["general"][:]
    rnd.shuffle(generales)
    situ = _primero_nuevas(propias, evitar) + _primero_nuevas(generales, evitar)
    # como en un proceso real: si el cargo es de desarrollo, por defecto hay prueba técnica (salvo en recursos humanos)
    hay_codigo = rol in ROLES_CON_CODIGO and (codigo if codigo is not None else tipo != "rrhh")
    if tipo == "codigo" and rol in ROLES_CON_CODIGO:
        hay_codigo = True
    katas = [k for k in CODIGO_POR_NIVEL.get(nivel, CODIGO_POR_NIVEL[1]) if k in kt.POR_CLAVE]
    rnd.shuffle(katas)
    katas.sort(key=lambda k: f"codigo_{k}" in evitar)

    malos = [k for k in DP.POR_NIVEL.get(nivel, DP.POR_NIVEL[1]) if k in kt.POR_CLAVE]
    rnd.shuffle(malos)
    malos.sort(key=lambda k: f"depurar_{k}" in evitar)

    def depurar(i):
        """Prueba de software: código de un «compañero» que falla; hay que encontrar los errores y corregirlo."""
        usadas = {q.get("kata") for q in plan}
        clave = next((c for c in malos if c not in usadas), malos[i % len(malos)])
        k = kt.POR_CLAVE[clave]
        return {"id": f"depurar_{clave}", "tipo": "codigo", "kata": clave, "depurar": True, "nivel": nivel,
                "texto": f"Ahora una prueba de software. Un compañero escribió esta función y en revisión de código no pasó las pruebas. "
                         f"Lo que debe hacer: {k['enunciado']} Encuentra los errores y corrígelos; si quieres, deja un comentario en el código explicando el cambio.",
                "claves": [], "repregunta": None, "modelo": DP.DEPURAR[clave]["errores"],
                "consejo": "Primero reproduce el fallo con «Correr pruebas», luego lee el código buscando casos borde (vacío, 0, 1, mayúsculas, "
                           "el último elemento). Cambia lo mínimo necesario: en un equipo real no se reescribe todo."}

    def reto(i):
        k = kt.POR_CLAVE[katas[i % len(katas)]]
        return {"id": f"codigo_{k['clave']}", "tipo": "codigo", "kata": k["clave"], "nivel": nivel,
                "texto": f"Ahora un ejercicio práctico. {k['enunciado']} Puedes usar Python o JavaScript.", "claves": [], "repregunta": None,
                "modelo": "", "consejo": "Piensa en voz alta: explica tu idea antes de escribir. Prueba con los ejemplos antes de entregar y cuida los casos borde (vacío, cero, negativos)."}

    plan = [ROMPEHIELO, PRESENTACION]
    # QA y soporte de calidad: la prueba práctica es depurar; en desarrollo alterna entre escribir y depurar
    practica = (lambda: depurar(0)) if rol == "qa" or (rnd.random() < .5 and malos) else (lambda: reto(0))
    if tipo == "rrhh":
        plan += [PROYECTO] + conductuales[: 1 if corta else 3] + ([] if corta else [POR_QUE_TU]) + situ[:1] + CONDICIONES[: 1 if corta else 2]
    elif tipo == "tecnica":
        plan += [PROYECTO] + tecnicas[: 2 if corta else 3] + situ[: 1 if corta else 2]
        if hay_codigo:
            plan += [practica()] if corta else [reto(0)]
            if not corta and malos:
                plan.append(depurar(0))
    elif tipo == "codigo" and hay_codigo:
        plan += [reto(0)] + tecnicas[:1] + ([depurar(0)] if malos else []) + ([] if corta else [reto(1)] + tecnicas[1:2])
    else:   # completa: como un proceso real de selección
        if corta:
            plan += [PROYECTO] + conductuales[:1] + tecnicas[:1] + ([practica()] if hay_codigo else situ[:1]) + CONDICIONES[:1]
        else:
            plan += [PROYECTO] + conductuales[:2] + tecnicas[:2] + situ[:1] + ([practica()] if hay_codigo else []) + [POR_QUE_TU] + CONDICIONES
    plan.append(CIERRE)
    vistos, salida = set(), []
    for q in plan:
        if q["id"] not in vistos:
            vistos.add(q["id"])
            salida.append(_variar(q, rnd, evitar))
    return salida


def vistas_de(planes):
    """Ids (y variantes) de las preguntas de entrevistas anteriores, para no repetirlas en la siguiente."""
    out = set()
    for plan in planes:
        for q in plan or []:
            if isinstance(q, dict) and q.get("id"):
                out.add(q["id"])
                if "variante" in q:
                    out.add(f"{q['id']}#{q['variante']}")
    return out


# -------------------------------------------------------------------------------------- evaluación local ----
def _plano(t):
    t = unicodedata.normalize("NFD", str(t or "").lower())
    return "".join(c for c in t if unicodedata.category(c) != "Mn")


STAR = {"situacion": ["cuando", "una vez", "en un proyecto", "en el sena", "en mi practica", "en el colegio", "trabajaba", "estaba"],
        "accion": ["hice", "decidi", "propuse", "organice", "hable", "investigue", "cree", "implemente", "me encargue", "lidere", "resolvi"],
        "resultado": ["logr", "result", "termin", "entregamos", "funciono", "aprendi", "mejor", "redujo", "aumento", "%"]}
DUDAS = ["no se", "ni idea", "no tengo idea", "no recuerdo", "paso", "no lo se"]


RAICES = {"aprend": "aprendizaje", "estudi": "estudios", "interes": "interés", "tecnolog": "tecnologías", "logr": "logros",
          "escuch": "escuchar", "convers": "conversar", "acuerd": "acuerdo", "propus": "propuesta", "entend": "entender",
          "respet": "respeto", "priori": "priorizar", "organic": "organizar", "comunic": "comunicación", "document": "documentación",
          "practi": "práctica", "pregunt": "preguntar", "apoy": "apoyo", "crec": "crecer", "aport": "aportar", "explic": "explicar",
          "reproduc": "reproducir", "revis": "revisar", "investig": "investigar", "encapsul": "encapsulamiento", "polimorf": "polimorfismo",
          "abstrac": "abstracción", "parametr": "consultas parametrizadas", "indice": "índices", "monitor": "monitoreo", "valid": "validar",
          "segment": "segmentar", "automat": "automatizar", "sincroniz": "sincronizar", "normaliz": "normalizar", "verific": "verificar",
          "actualiz": "actualizar", "capacit": "capacitación", "corregi": "corregir", "asum": "asumir", "respons": "responsabilidad",
          "mejor": "mejora", "plan": "planear", "result": "resultado", "equipo": "equipo", "especial": "especializarme", "lider": "liderar",
          "sencill": "sencillo", "compar": "comparación", "dibuj": "dibujo", "avis": "avisar", "solucion": "solución", "relacion": "relación",
          "coincid": "coincidencias", "foranea": "clave foránea", "recorr": "recorrer", "anidad": "bucles anidados", "cuadrat": "cuadrático",
          "lineal": "lineal", "concaten": "concatenar", "escap": "escapar", "prepar": "consultas preparadas", "atomic": "atomicidad",
          "consisten": "consistencia", "aisla": "aislamiento", "durab": "durabilidad", "balance": "balanceador", "replica": "réplicas",
          "arbol": "árbol", "relativ": "unidades relativas", "reasign": "reasignar", "asincron": "asíncrono", "comprim": "comprimir",
          "minif": "minificar", "elevar": "elevar el estado", "crear": "crear", "reanud": "reanudar", "destru": "destruir", "nativ": "nativo",
          "agrup": "agrupar", "filtr": "filtrar", "duplic": "duplicados", "vacio": "vacíos", "nulo": "nulos", "objetivo": "objetivo",
          "decision": "decisión", "causa": "causa", "experimento": "experimento", "precondicion": "precondiciones", "negativ": "casos negativos",
          "positiv": "casos positivos", "evidencia": "evidencia", "unitari": "unitarias", "integra": "integración", "piramide": "pirámide de pruebas",
          "regresion": "regresión", "repet": "repetitivas", "critic": "críticas", "direccion": "dirección", "identific": "identificar",
          "traduc": "traducir", "automatic": "automático", "asigna": "asignar", "registro": "registro", "impacto": "impacto", "urgencia": "urgencia",
          "categor": "categorías", "aisl": "aislar", "desconect": "desconectar", "escane": "escanear", "contrase": "contraseñas",
          "report": "reportar", "format": "formatear", "centraliz": "centralizar", "polit": "políticas", "fisica": "física",
          "confiable": "confiable", "rapido": "rápido", "perdida": "pérdida", "acuse": "acuse de recibo", "virtual": "virtual",
          "separa": "separar", "segur": "seguridad", "trafico": "tráfico", "departamento": "departamentos", "contenedor": "contenedor",
          "plantilla": "plantilla", "dependencia": "dependencias", "ejecut": "ejecutar", "continua": "continua", "metric": "métricas",
          "reinici": "reiniciar", "escal": "escalar", "constru": "construir", "funcion": "funciones", "guard": "guardar", "reutiliz": "reutilizar",
          "retorn": "retornar", "calma": "calma", "proceso": "procesos", "memoria": "memoria", "seguimiento": "seguimiento", "remoto": "remoto",
          "controlador": "controlador", "identidad": "identidad", "temporal": "temporal", "proveedor": "proveedor", "restaur": "restaurar",
          "copia": "copia", "fuera": "copia fuera de la oficina", "dia": "un día normal", "mentor": "mentoría", "esper": "expectativas",
          "atribut": "atributos", "automatiz": "automatizar", "practic": "practicar", "trabaj": "trabajar", "reunion": "reuniones",
          "almacen": "almacenamiento local", "documentar": "documentar"}


def legible(clave, modelo):
    """Las claves son raíces («estudi», «aprend»): para mostrarlas se busca la palabra completa en la respuesta modelo."""
    raiz = _plano(clave)
    if raiz in RAICES:
        return RAICES[raiz]
    for palabra in re.findall(r"[\wáéíóúñÁÉÍÓÚÑ.+#-]+", modelo or ""):
        if _plano(palabra).startswith(raiz) and len(palabra) >= len(raiz):
            return palabra.strip(".,;:").lower() if not palabra.isupper() else palabra
    return clave if re.search(r"\w", clave) else None


# El dictado por voz escribe mal los nombres técnicos: se corrigen antes de buscar las palabras clave
DICTADO = [(r"\bjava\s+script\b|\byaba\s*script\b", "javascript"), (r"\bpit[oó]n\b|\bpaiton\b|\bpaito\b", "python"),
           (r"\bge\s*it\b|\bguit\b|\bgit\s+hub\b", lambda m: "github" if "hub" in m.group(0) else "git"),
           (r"\bese\s*cu\s*ele\b|\besequel\b|\bsequel\b", "sql"), (r"\bmy\s*sequel\b|\bmai\s*sql\b", "mysql"),
           (r"\bno\s+de\s+js\b|\bnode\s+yei\s*es\b|\bnodejs\b", "node"), (r"\briact\b|\brea?ct\s+js\b", "react"),
           (r"\bjei\s*son\b|\byeison\b", "json"), (r"\bapi\s+res\b|\bapi\s+rest\b", "api rest"), (r"\bdoker\b|\bdocker\b", "docker"),
           (r"\bcommits?\b|\bcomit\b|\bcomits\b", "commit"), (r"\bfront\s+end\b", "frontend"), (r"\bback\s+end\b", "backend"),
           (r"\bbase\s+de\s+datos\b", "base de datos bd"), (r"\bpull\s+request\b|\bpul\s+request\b", "pull request"),
           (r"\bbranch\b", "rama branch"), (r"\bjoin\b|\byoin\b", "join")]


def _dictado(t):
    for patron, cambio in DICTADO:
        t = re.sub(patron, cambio, t)
    return t


PIDE_REPETIR = re.compile(r"\b(repet|repit|otra vez|de nuevo|no (te |le )?(entend|escuch|oi)|mas despacio|no capte|como (asi|dijiste)|perd[oó]n\?)")


def pide_repetir(texto):
    """¿La persona pidió que le repitan la pregunta (en vez de responderla)?"""
    t = _plano(texto)
    return bool(PIDE_REPETIR.search(t)) and len(re.findall(r"\w+", t)) <= 14


def evaluar_respuesta(q, texto):
    """Puntaje 0-100 sin IA, con lo que le faltó. Para preguntas de código se usa evaluar_codigo."""
    t = _dictado(_plano(texto).strip())
    palabras = len(re.findall(r"\w+", t))
    claves = q.get("claves") or []
    tocadas = [c for c in claves if _plano(c) in t]
    faltan = [w for w in (legible(c, q.get("modelo")) for c in claves if c not in tocadas) if w]
    faltan = list(dict.fromkeys(faltan))
    if palabras == 0:
        return {"puntaje": 0, "palabras": 0, "tocadas": [], "faltan": claves[:5], "notas": ["No respondiste esta pregunta."]}
    notas = []
    if palabras < 8:
        base = 15
        notas.append("Tu respuesta fue muy corta: en una entrevista conviene desarrollar más la idea.")
    elif palabras < 25 and q.get("tipo") in ("condiciones", "cierre"):
        base = 60   # aquí una respuesta corta y clara está bien
    elif palabras < 25:
        base = 40
        notas.append("Respuesta corta: agrega un ejemplo concreto.")
    elif palabras <= 260:
        base = 60
    else:
        base = 52
        notas.append("Respuesta muy larga: intenta ir al punto (1 a 2 minutos).")
    cobertura = (len(tocadas) / max(1, min(len(claves), 5))) if claves else 0.6
    puntaje = base + int(min(1.0, cobertura) * 30)
    if q.get("tipo") in ("conductual", "presentacion"):
        star = sum(1 for lista in STAR.values() if any(p in t for p in lista))
        puntaje += star * 4
        if star < 2 and palabras >= 8:
            notas.append("Usa el método STAR: situación, tarea, lo que hiciste TÚ y el resultado.")
    if any(re.search(rf"\b{d}\b", t) for d in DUDAS) and palabras < 30:
        puntaje = min(puntaje, 25)
        notas.append("Si no sabes algo, dilo con honestidad, pero explica cómo lo averiguarías.")
    if q.get("tipo") == "rompehielo":
        amable = any(p in t for p in ("bien", "gracias", "gusto", "contento", "feliz", "emocion", "y tu", "y usted", "listo"))
        puntaje = 85 if amable else 60
        notas = [] if amable else ["Saluda con energía y devuelve la pregunta («¿y tú cómo estás?»): la primera impresión cuenta."]
    if q.get("id") == "salario" and re.search(r"lo que (me )?(quieran|quiera|sea|ustedes)|cualquier|no (lo )?se|no tengo idea", t):
        puntaje = min(puntaje, 30)
        notas.append("Nunca digas «lo que me quieran pagar»: investiga el mercado y da un rango.")
    if q.get("id") == "salario" and not re.search(r"\d", t) and "rango" not in t:
        notas.append("Da un rango con cifras: muestra que investigaste cuánto se paga el cargo.")
    if q.get("tipo") == "cierre" and "?" in str(texto):
        puntaje = max(puntaje, 70 + min(20, str(texto).count("?") * 7))
    if q.get("tipo") == "cierre" and palabras < 10 and re.search(r"\b(no|ninguna|nada)\b", t):
        puntaje = 25
        notas.append("Decir que no tienes preguntas se ve como poco interés: prepara 2 o 3.")
    return {"puntaje": max(0, min(100, puntaje)), "palabras": palabras, "tocadas": tocadas, "faltan": faltan[:5], "notas": notas}


def evaluar_codigo(pasan, total, segundos, intentos):
    if not total:
        return 0
    p = int(80 * pasan / total)
    if pasan == total:
        p += 10 + (10 if segundos and segundos < 900 else 5 if segundos and segundos < 1500 else 0)
        p -= min(10, max(0, intentos - 3) * 2)
    return max(0, min(100, p))


MULETILLAS = ["eh", "ehh", "este", "o sea", "osea", "pues", "como que", "digamos", "tipo", "bueno pues", "entonces pues", "nada", "mmm", "ajá"]


def comunicacion(respuestas):
    """Cómo hablaste: largo promedio, tiempo por respuesta, muletillas, ejemplos concretos y preguntas al final."""
    textos = [r for r in respuestas if r.get("tipo") not in ("codigo",) and r.get("respuesta")]
    palabras = [len(re.findall(r"\w+", r["respuesta"])) for r in textos]
    tiempos = [r.get("segundos", 0) for r in textos if r.get("segundos")]
    todo = " " + " ".join(_plano(r["respuesta"]) for r in textos) + " "
    muletillas = {}
    for m in MULETILLAS:
        n = len(re.findall(rf"(?<![\w]){re.escape(m)}(?![\w])", todo))
        if n:
            muletillas[m] = n
    ejemplos = sum(1 for r in textos if r.get("tipo") in ("conductual", "presentacion", "situacional")
                   and sum(1 for lista in STAR.values() if any(p in _plano(r["respuesta"]) for p in lista)) >= 2)
    conductuales = sum(1 for r in respuestas if r.get("tipo") in ("conductual", "presentacion", "situacional"))
    cierre = next((r for r in respuestas if r.get("tipo") == "cierre"), None)
    return {"palabras_promedio": round(sum(palabras) / len(palabras)) if palabras else 0,
            "segundos_promedio": round(sum(tiempos) / len(tiempos)) if tiempos else 0,
            "muletillas": dict(sorted(muletillas.items(), key=lambda x: -x[1])[:5]),
            "ejemplos": ejemplos, "preguntas_con_ejemplo": conductuales,
            "preguntas_al_final": str((cierre or {}).get("respuesta") or "").count("?")}


COMPETENCIAS = {"comunicacion": "Comunicación", "tecnica": "Conocimiento técnico", "problemas": "Resolución de problemas",
                "codigo": "Código", "actitud": "Actitud y cultura"}


def competencias_de(respuestas):
    acc = {k: [] for k in COMPETENCIAS}
    for r in respuestas:
        tipo, p = r.get("tipo"), r.get("puntaje", 0)
        if tipo in ("presentacion", "conductual", "cierre", "rompehielo", "condiciones"):
            acc["comunicacion"].append(p)
            acc["actitud"].append(p)
        elif tipo == "tecnica":
            acc["tecnica"].append(p)
            acc["comunicacion"].append(min(100, p + 5))
        elif tipo == "situacional":
            acc["problemas"].append(p)
            acc["tecnica"].append(p)
        elif tipo == "codigo":
            acc["codigo"].append(p)
            acc["problemas"].append(p)
        elif tipo == "repregunta":
            acc["comunicacion"].append(p)
    return {k: (round(sum(v) / len(v)) if v else None) for k, v in acc.items()}


def veredicto(puntaje):
    if puntaje >= 80:
        return "contratado", "🎉 ¡Pasarías a la siguiente etapa!", "Respondiste con seguridad, ejemplos y buen nivel técnico. Así se gana una entrevista."
    if puntaje >= 60:
        return "segunda", "🙂 Te tendrían en cuenta", "Vas bien, pero hay respuestas que puedes reforzar con ejemplos concretos y más detalle técnico."
    if puntaje >= 40:
        return "casi", "💪 Aún no, pero estás cerca", "Practica las preguntas donde te fue peor y vuelve a intentarlo: la diferencia se nota rápido."
    return "aun_no", "📚 Necesitas prepararte más", "Repasa los temas de tu cargo y practica respondiendo en voz alta con el método STAR."


def informe_local(entrevista):
    """Informe sin IA: notas por competencia, veredicto, y por pregunta qué faltó y la respuesta modelo."""
    respuestas = entrevista.get("respuestas") or []
    puntajes = [r.get("puntaje", 0) for r in respuestas if r.get("tipo") not in ("repregunta", "rompehielo")] or [0]
    total = round(sum(puntajes) / len(puntajes))
    clave, titulo, resumen = veredicto(total)
    comp = competencias_de(respuestas)
    buenas = sorted([r for r in respuestas if r.get("puntaje", 0) >= 70], key=lambda r: -r["puntaje"])
    malas = sorted([r for r in respuestas if r.get("puntaje", 0) < 55], key=lambda r: r["puntaje"])
    fortalezas = [f"«{r['pregunta'][:70]}…»: buena respuesta." for r in buenas[:3]] or ["Te animaste a hacer la entrevista completa: eso ya es un paso."]
    mejoras = []
    for r in malas[:4]:
        if r.get("faltan"):
            mejoras.append(f"En «{r['pregunta'][:60]}…» te faltó mencionar: {', '.join(r['faltan'][:4])}.")
        elif r.get("notas"):
            mejoras.append(r["notas"][0])
    if not mejoras:
        mejoras = ["Sigue practicando con otros cargos y niveles para ganar seguridad."]
    por_pregunta = [{"pregunta": r["pregunta"], "tipo": r["tipo"], "respuesta": r.get("respuesta", ""), "respuesta_empresa": r.get("respuesta_empresa"), "puntaje": r.get("puntaje", 0),
                     "comentario": " ".join(r.get("notas") or []) or ("Bien respondida." if r.get("puntaje", 0) >= 70 else "Puedes desarrollarla mejor."),
                     "faltan": r.get("faltan", []), "modelo": r.get("modelo", ""), "consejo": r.get("consejo", ""), "depurar": bool(r.get("depurar"))} for r in respuestas]
    com = comunicacion(respuestas)
    if com["muletillas"] and sum(com["muletillas"].values()) >= 4:
        mejoras.append(f"Repetiste muletillas ({', '.join(f'«{m}» ×{n}' for m, n in com['muletillas'].items())}): haz una pausa en lugar de rellenar.")
    if com["preguntas_con_ejemplo"] and com["ejemplos"] < max(1, com["preguntas_con_ejemplo"] // 2):
        mejoras.append("Usa más ejemplos reales con el método STAR: situación, tarea, lo que hiciste tú y el resultado.")
    return {"puntaje": total, "veredicto": clave, "titulo": titulo, "resumen": resumen, "competencias": comp, "comunicacion": com,
            "fortalezas": fortalezas, "mejoras": mejoras, "preguntas": por_pregunta, "ia": False}


# ================================================================ cuando TÚ le preguntas a la empresa ====
# Respuestas del entrevistador (sin IA) a las preguntas típicas del candidato al final de la entrevista
TEMAS_CANDIDATO = [
    (r"dia normal|dia a dia|dia tipico|un dia|rutina|que har[ií]a|funciones|responsabilidad",
     "Un día normal empieza con una reunión corta del equipo (unos 15 minutos) para contar en qué estamos. Luego trabajas en tus tareas "
     "del tablero, haces revisiones de código con un compañero y, si algo te bloquea, lo hablamos en el momento. {extra_dia}"),
    (r"tecnolog|herramient|lenguaje|stack|framework|usan|trabajan con",
     "En el equipo usamos {tecnologias}, Git con ramas y revisión de código, y un tablero de tareas. No esperamos que lo domines todo: "
     "lo importante es que tengas buenas bases y ganas de aprender."),
    (r"equipo|compa[nñ]er|cuantas personas|quien(es)? trabaj",
     "El equipo es de unas seis a ocho personas: desarrolladores, una persona de pruebas y un líder técnico. Trabajamos muy de la mano "
     "y nos ayudamos bastante; nadie se queda solo con un problema."),
    (r"acompa|mentor|capacita|induc|aprend|form(acion|aran)|ense[nñ]",
     "Las primeras semanas tienes una inducción y un compañero que te acompaña como mentor. Revisamos tu código con calma y te damos tareas "
     "que van subiendo de dificultad. También damos tiempo para estudiar y cursos internos."),
    (r"crec|ascen|plan de carrera|futuro|desarroll(o|ar) profesional|mejorar",
     "Hay un plan de crecimiento: cada seis meses revisamos tus avances con tu líder y acordamos metas. Muchas personas que entraron "
     "como practicantes o junior hoy lideran proyectos."),
    (r"siguient|proximo paso|proceso|cuando (me )?(avis|respond|contest)|resultado|respuesta",
     "Los siguientes pasos: revisamos todas las entrevistas esta semana y, si sigues en el proceso, te escribimos para una última "
     "conversación con el equipo. En cualquier caso te avisamos por correo en unos días."),
    (r"remot|casa|presencial|hibrid|oficina|horario|jornada|hora",
     "Trabajamos de forma híbrida: algunos días en la oficina y otros desde casa, con un horario de oficina flexible. Lo importante es "
     "cumplir con las reuniones del equipo y entregar a tiempo."),
    (r"salar|sueldo|pago|pagan|beneficio|prestacion|contrato",
     "Sobre el salario y los beneficios, el equipo de recursos humanos te comparte la propuesta concreta si avanzas en el proceso: "
     "depende del nivel y del tipo de contrato. Además tenemos días de estudio, capacitaciones y equipo de trabajo."),
    (r"cultura|ambiente|valores|como es trabajar|clima",
     "El ambiente es tranquilo y colaborativo: celebramos los logros, aprendemos de los errores sin buscar culpables y nos gusta que "
     "la gente pregunte. Valoramos mucho la comunicación y la responsabilidad."),
    (r"evalu|desempe[nñ]o|metas|esperan de mi|que esperan|exito|primeros (meses|90|tres)",
     "En los primeros tres meses esperamos que conozcas el proyecto, entregues tus primeras tareas con acompañamiento y te integres al "
     "equipo. No esperamos perfección: esperamos constancia y que pidas ayuda cuando la necesites."),
    (r"proyecto|producto|cliente|que hacen|a que se dedica|empresa",
     "Trabajamos en {producto}. Entrarías a apoyar el desarrollo y el mantenimiento del producto, con tareas reales desde el principio."),
]


def es_pregunta_candidato(texto):
    t = _plano(texto)
    if "?" in str(texto) or "¿" in str(texto):
        return True
    if re.search(r"\b(me gustaria saber|quisiera saber|queria preguntar|quiero preguntar|tengo una pregunta|tengo (unas|dos|tres) preguntas)\b", t):
        return True
    return bool(re.match(r"\s*(si[, ]+)?(como|que|cual|cuales|cuando|donde|quien|quienes|cuanto|cuantos|hay|tienen|manejan|usan)\b", t))


def no_mas_preguntas(texto):
    t = _plano(texto)
    return len(t.split()) < 12 and bool(re.search(r"\b(no|ninguna|nada|todo claro|eso es todo|ya no|estoy bien|gracias)\b", t)) and "?" not in str(texto)


def responder_candidato_local(texto, rol="", tecnologias=None, empresa=""):
    """Responde (sin IA) a lo que preguntó el candidato: hasta 3 temas, en el orden en que los mencionó."""
    t = _plano(texto)
    tecs = ", ".join(tecnologias or []) or {"frontend": "HTML, CSS, JavaScript y React", "backend": "Python, APIs con Flask o Node y bases de datos SQL",
                                            "datos": "SQL, Python y herramientas de tableros", "movil": "React Native y Kotlin",
                                            "qa": "herramientas de pruebas automáticas y Postman", "devops": "Docker, Linux y la nube"}.get(rol, "Python, JavaScript y SQL")
    producto = {"frontend": "aplicaciones web para clientes", "backend": "servicios y APIs que usan varias aplicaciones", "datos": "reportes y tableros para tomar decisiones",
                "movil": "aplicaciones móviles", "qa": "productos de software que probamos antes de cada entrega", "devops": "la infraestructura y los despliegues de varios productos"}.get(rol, "productos de software para clientes de la región")
    extra_dia = {"qa": "Parte del día se va en diseñar y correr casos de prueba.", "datos": "Buena parte del día se va en consultas SQL y tableros.",
                 "devops": "Parte del día se va en revisar despliegues y monitoreo."}.get(rol, "")
    hallados = []
    for patron, respuesta in TEMAS_CANDIDATO:
        m = re.search(patron, t)
        if m:
            hallados.append((m.start(), respuesta.format(tecnologias=tecs, producto=producto, extra_dia=extra_dia).strip()))
    hallados.sort()
    if not hallados:
        return ("¡Buena pregunta! Te respondo con sinceridad: depende mucho del proyecto en el que entres, pero en general buscamos que "
                "aprendas rápido, trabajes en equipo y tengas a alguien que te acompañe. Si avanzas, en la siguiente etapa lo vemos con más detalle.")
    return " ".join(r for _p, r in hallados[:3])


def lo_mejor_de(respuestas):
    """Lo mejor de la entrevista, para mencionarlo en la despedida."""
    nombres = {"presentacion": "Me gustó mucho tu presentación.", "conductual": "Me gustaron los ejemplos que diste de tu experiencia.",
               "tecnica": "Me gustaron tus respuestas técnicas.", "situacional": "Me gustó cómo pensaste los casos prácticos.",
               "codigo": "Me gustó cómo resolviste el reto de código.", "cierre": "Me gustaron mucho tus preguntas al final.",
               "condiciones": "Me gustó lo claro que fuiste con tus expectativas."}
    buenas = [r for r in respuestas if r.get("tipo") in nombres and (r.get("puntaje") or 0) >= 60]
    if not buenas:
        return None
    return nombres[max(buenas, key=lambda r: r.get("puntaje") or 0)["tipo"]]
