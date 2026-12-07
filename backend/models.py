from datetime import datetime, timezone

from flask_login import UserMixin
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


def utcnow():
    return datetime.now(timezone.utc)



import json as _json
from sqlalchemy.dialects.mysql import LONGTEXT as _LONGTEXT
from sqlalchemy.types import Text as _Text, TypeDecorator as _TypeDecorator


class TextoJSON(_TypeDecorator):
    """JSON guardado como LONGTEXT. Evita el tipo JSON (que en MariaDB/XAMPP agrega un CHECK json_valid)
    porque MySQL Workbench se cierra al hacer el diagrama de tablas con esos CHECK."""
    impl = _Text
    cache_ok = True

    def load_dialect_impl(self, dialect):
        return dialect.type_descriptor(_LONGTEXT() if dialect.name in ("mysql", "mariadb") else _Text())

    def process_bind_param(self, value, dialect):
        return None if value is None else _json.dumps(value, ensure_ascii=False, separators=(",", ":"))

    def process_result_value(self, value, dialect):
        if value is None or value == "":
            return value if value is None else None
        if isinstance(value, (dict, list)):
            return value
        return _json.loads(value)

class User(UserMixin, db.Model):
    __tablename__ = "usuarios"

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(150), unique=True, nullable=False, index=True)
    google_id = db.Column(db.String(255), unique=True, nullable=True)
    password_hash = db.Column(db.String(255), nullable=False)
    nombre = db.Column(db.String(50), nullable=False)
    activo = db.Column(db.Boolean, nullable=False, default=True)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    profile = db.relationship("Profile", back_populates="user", uselist=False, cascade="all, delete-orphan")

    def get_id(self):
        # «usuario:sesión»: así cada inicio de sesión se puede cerrar desde otro dispositivo (seguridad.py).
        sid = getattr(self, "_sid", None)
        return f"{self.id}:{sid}" if sid else str(self.id)


class UserWorkspace(db.Model):
    __tablename__ = "espacios_trabajo"

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), unique=True, nullable=False)
    archivos = db.Column(TextoJSON, nullable=False, default=dict)
    carpetas = db.Column(TextoJSON, nullable=False, default=list)
    git = db.Column(TextoJSON, nullable=False, default=dict)
    actualizado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)
    # Clave del enlace «en vivo» (/live/<clave>/…), como Live Server: null = apagado. Se puede cambiar para cortar el acceso.
    live_clave = db.Column(db.String(24), nullable=True, index=True)


class WorkspaceFile(db.Model):
    """Archivo binario del espacio de trabajo (imagen, video, PDF…). Los bytes viven en disco
    (ALMACEN_ARCHIVOS/<usuario>/<hash[:2]>/<hash>); aquí solo sus datos. El proyecto lo referencia con un
    «marcador» de texto (ccbin:v1:<hash>:<tipo>:<bytes>), así mover, copiar o versionar con Git no duplica datos."""
    __tablename__ = "archivos_trabajo"
    __table_args__ = (db.UniqueConstraint("usuario_id", "hash", name="uq_archivos_trabajo_usuario_hash"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True)
    hash = db.Column(db.String(64), nullable=False)
    tipo = db.Column(db.String(100), nullable=False)
    tamano = db.Column(db.BigInteger, nullable=False)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class Course(db.Model):
    __tablename__ = "cursos"

    id = db.Column(db.Integer, primary_key=True)
    slug = db.Column(db.String(30), unique=True, nullable=False)
    nombre = db.Column(db.String(40), nullable=False)
    tipo = db.Column(db.Enum("web", "lenguaje", "bd", name="tipo_curso"), nullable=False, default="lenguaje")
    sigla = db.Column(db.String(6), nullable=False)
    color = db.Column(db.String(7), nullable=False, default="#4ade80")
    descripcion = db.Column(db.String(120), nullable=False, default="")
    orden = db.Column(db.SmallInteger, nullable=False, default=0)
    activo = db.Column(db.Boolean, nullable=False, default=True)
    etapas = db.relationship("Stage", back_populates="course", cascade="all, delete-orphan", order_by="Stage.orden")


class Profile(db.Model):
    __tablename__ = "perfiles"
    ROLES = {"estudiante", "cambio", "programador", "curioso"}
    NIVELES = {"cero", "probado", "basico", "avanzado"}
    IDIOMAS = {"es"}
    TEMAS = {"auto", "claro", "oscuro"}  # auto = predeterminado (sigue el tema del dispositivo)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", onupdate="CASCADE", name="fk_perfiles_usuario"), unique=True, nullable=False)
    rol = db.Column(db.String(12), nullable=False, default="")
    intereses = db.Column(TextoJSON, nullable=False, default=list)
    nivel_previo = db.Column(db.String(10), nullable=False, default="")
    curso_actual_id = db.Column(db.Integer, db.ForeignKey("cursos.id", ondelete="SET NULL", onupdate="CASCADE", name="fk_perfiles_curso_actual"), nullable=True)
    meta_minutos = db.Column(db.SmallInteger, nullable=False, default=10)
    zona_horaria = db.Column(db.String(64), nullable=True)  # la detecta el dispositivo (p. ej. America/Bogota)
    hora_habitual = db.Column(db.SmallInteger, nullable=True)  # hora local a la que suele practicar (para avisos)
    ruta_carrera = db.Column(db.String(20), nullable=True)     # «quiero ser…» (web, datos, backend…)
    premium_hasta = db.Column(db.DateTime(timezone=True), nullable=True)
    fondo = db.Column(db.String(40), nullable=True)      # fondo de pantalla propio (Premium): nombre del archivo guardado   # Premium pagado hasta esta fecha
    ia_ventana = db.Column(db.DateTime(timezone=True), nullable=True)      # cupo gratis de Codi: cuándo empezó la tanda
    ia_usados = db.Column(db.SmallInteger, nullable=True)                  # preguntas usadas en esa tanda
    onboarding_completo = db.Column(db.Boolean, nullable=False, default=False)
    tema = db.Column(db.Enum("auto", "claro", "oscuro", name="tema"), nullable=False, default="auto")
    idioma = db.Column(db.String(2), nullable=False, default="es", server_default="es")   # la app es solo en español (columna conservada por compatibilidad)
    buscable_correo = db.Column(db.Boolean, nullable=False, default=True, server_default="1")   # tus contactos te encuentran por tu correo
    alias = db.Column(db.String(20), unique=True, nullable=True)
    codigo = db.Column(db.String(8), unique=True, nullable=True)
    avatar = db.Column(db.String(8), nullable=True)  # emoji elegido en el perfil (vacío = inicial del nombre)
    xp = db.Column(db.Integer, nullable=False, default=0)
    xp_total = db.Column(db.Integer, nullable=False, default=0)
    diamante = db.Column(db.Integer, nullable=False, default=0)
    vidas = db.Column(db.SmallInteger, nullable=False, default=5)
    vidas_actualizadas = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    salvarrachas = db.Column(db.SmallInteger, nullable=False, default=0)
    racha_actual = db.Column(db.SmallInteger, nullable=False, default=0)
    racha_maxima = db.Column(db.SmallInteger, nullable=False, default=0)
    ultima_actividad = db.Column(db.Date, nullable=True)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    user = db.relationship("User", back_populates="profile")
    curso_actual = db.relationship("Course")

    @property
    def nivel(self):
        return 1 + self.xp_total // 100


class Stage(db.Model):
    """Etapa de un curso (Primeros pasos, Fundamentos...). Contiene secciones."""
    __tablename__ = "etapas"
    __table_args__ = (db.UniqueConstraint("curso_id", "orden", name="uq_etapa_orden"),)

    id = db.Column(db.Integer, primary_key=True)
    curso_id = db.Column(db.Integer, db.ForeignKey("cursos.id", ondelete="CASCADE", onupdate="CASCADE", name="fk_etapas_curso"), nullable=False)
    orden = db.Column(db.SmallInteger, nullable=False)
    titulo = db.Column(db.String(80), nullable=False)
    descripcion = db.Column(db.String(160), nullable=False, default="")
    course = db.relationship("Course", back_populates="etapas")
    secciones = db.relationship("Section", back_populates="etapa", cascade="all, delete-orphan", order_by="Section.orden")


class Section(db.Model):
    """Sección de una etapa (Tablas, Formularios...). Contiene lecciones."""
    __tablename__ = "secciones"
    __table_args__ = (db.UniqueConstraint("etapa_id", "orden", name="uq_seccion_orden"),)

    id = db.Column(db.Integer, primary_key=True)
    etapa_id = db.Column(db.Integer, db.ForeignKey("etapas.id", ondelete="CASCADE", onupdate="CASCADE", name="fk_secciones_etapa"), nullable=False)
    orden = db.Column(db.SmallInteger, nullable=False)
    titulo = db.Column(db.String(80), nullable=False)
    etapa = db.relationship("Stage", back_populates="secciones")
    niveles = db.relationship("Level", back_populates="seccion", cascade="all, delete-orphan", order_by="Level.orden")


class Level(db.Model):
    """Nodo del camino: lección con preguntas, práctica, cofre o trofeo de etapa."""
    __tablename__ = "niveles"
    __table_args__ = (db.UniqueConstraint("seccion_id", "orden", name="uq_nivel_orden"),)

    id = db.Column(db.Integer, primary_key=True)
    seccion_id = db.Column(db.Integer, db.ForeignKey("secciones.id", ondelete="CASCADE", onupdate="CASCADE", name="fk_niveles_seccion"), nullable=False)
    orden = db.Column(db.SmallInteger, nullable=False)
    titulo = db.Column(db.String(80), nullable=False)
    tipo = db.Column(db.Enum("leccion", "practica", "cofre", "trofeo", name="tipo_nivel"), nullable=False, default="leccion")
    xp = db.Column(db.SmallInteger, nullable=False, default=15)
    seccion = db.relationship("Section", back_populates="niveles")
    retos = db.relationship("Challenge", back_populates="nivel", cascade="all, delete-orphan", order_by="Challenge.orden")


class Challenge(db.Model):
    __tablename__ = "retos"
    __table_args__ = (db.UniqueConstraint("nivel_id", "orden", name="uq_reto_orden"),)

    id = db.Column(db.Integer, primary_key=True)
    nivel_id = db.Column(db.Integer, db.ForeignKey("niveles.id", ondelete="CASCADE"), nullable=False)
    orden = db.Column(db.SmallInteger, nullable=False)
    tipo = db.Column(db.String(10), nullable=False, default="opcion")
    enunciado = db.Column(db.Text, nullable=False)
    codigo = db.Column(db.Text, nullable=False, default="")
    opciones = db.Column(TextoJSON, nullable=False, default=list)
    respuesta = db.Column(db.Text, nullable=False, default="")
    explicacion = db.Column(db.Text, nullable=False, default="")
    datos = db.Column(TextoJSON, nullable=False, default=dict)
    nivel = db.relationship("Level", back_populates="retos")


class CompletedLevel(db.Model):
    __tablename__ = "niveles_completados"
    __table_args__ = (db.UniqueConstraint("usuario_id", "nivel_id", name="uq_nivel_completado"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    nivel_id = db.Column(db.Integer, db.ForeignKey("niveles.id", ondelete="CASCADE"), nullable=False)
    estrellas = db.Column(db.SmallInteger, nullable=False, default=1)
    veces = db.Column(db.SmallInteger, nullable=False, default=1)
    completado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    nivel = db.relationship("Level")


class LessonDone(db.Model):
    __tablename__ = "lecciones_hechas"
    __table_args__ = (db.UniqueConstraint("usuario_id", "curso_id", "leccion", name="uq_leccion_hecha"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    curso_id = db.Column(db.Integer, db.ForeignKey("cursos.id", ondelete="CASCADE"), nullable=False)
    leccion = db.Column(db.String(120), nullable=False)
    hecha_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    curso = db.relationship("Course")


class DailyActivity(db.Model):
    __tablename__ = "actividad_diaria"
    __table_args__ = (db.UniqueConstraint("usuario_id", "fecha", name="uq_actividad_dia"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    fecha = db.Column(db.Date, nullable=False, index=True)
    xp = db.Column(db.Integer, nullable=False, default=0)
    niveles = db.Column(db.SmallInteger, nullable=False, default=0)
    perfectos = db.Column(db.SmallInteger, nullable=False, default=0)
    lecciones = db.Column(db.SmallInteger, nullable=False, default=0)      # lecciones de Aprende
    mensajes = db.Column(db.SmallInteger, nullable=False, default=0)       # mensajes en Chats
    ia = db.Column(db.SmallInteger, nullable=False, default=0)             # preguntas al tutor de IA
    ejecuciones = db.Column(db.SmallInteger, nullable=False, default=0)    # veces que ejecutó código en Trabajo
    salvada = db.Column(db.Boolean, nullable=False, default=False)         # día sin práctica que cubrió un salvarrachas


class StreakReward(db.Model):
    """Premios de racha ya entregados (cada 10 días, semana perfecta, mes perfecto): así no se dan dos veces."""
    __tablename__ = "premios_racha"
    __table_args__ = (db.UniqueConstraint("usuario_id", "clave", name="uq_premio_racha"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    clave = db.Column(db.String(40), nullable=False)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class DailyChallenge(db.Model):
    __tablename__ = "desafios_diarios"
    __table_args__ = (db.UniqueConstraint("usuario_id", "clave", "fecha", name="uq_desafio_dia"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    clave = db.Column(db.String(30), nullable=False)
    fecha = db.Column(db.Date, nullable=False)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class Medal(db.Model):
    """Medallas del mes (como Duolingo): se ganan completando todas las experiencias de ese mes y se ven en el perfil."""
    __tablename__ = "medallas"
    __table_args__ = (db.UniqueConstraint("usuario_id", "clave", name="uq_medalla"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True)
    clave = db.Column(db.String(20), nullable=False)      # «2026-11»
    creada_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class MonthChallenge(db.Model):
    __tablename__ = "puntos_desafio"
    __table_args__ = (db.UniqueConstraint("usuario_id", "mes", name="uq_puntos_mes"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    mes = db.Column(db.Date, nullable=False)
    puntos = db.Column(db.SmallInteger, nullable=False, default=0)
    premio_dado = db.Column(db.Boolean, nullable=False, default=False)


# Nota: las enumeraciones de moneda siguen admitiendo 'cobre' y 'hierro' solo para poder leer compras antiguas.
# Hoy toda la tienda se paga con diamantes.
class StoreItem(db.Model):
    __tablename__ = "articulos_tienda"

    id = db.Column(db.Integer, primary_key=True)
    clave = db.Column(db.String(30), unique=True, nullable=False)
    nombre = db.Column(db.String(50), nullable=False)
    descripcion = db.Column(db.String(140), nullable=False)
    icono = db.Column(db.String(8), nullable=False)
    moneda = db.Column(db.Enum("cobre", "hierro", "diamante", name="moneda"), nullable=False)
    precio = db.Column(db.Integer, nullable=False)
    categoria = db.Column(db.Enum("cobre", "hierro", "diamante", name="categoria_articulo"), nullable=False)
    orden = db.Column(db.SmallInteger, nullable=False, default=0)
    activo = db.Column(db.Boolean, nullable=False, default=True)


class Purchase(db.Model):
    __tablename__ = "compras"

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    articulo_id = db.Column(db.Integer, db.ForeignKey("articulos_tienda.id", ondelete="RESTRICT"), nullable=False)
    precio = db.Column(db.Integer, nullable=False)
    moneda = db.Column(db.Enum("cobre", "hierro", "diamante", name="moneda"), nullable=False)
    creada_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    articulo = db.relationship("StoreItem")


class Friendship(db.Model):
    __tablename__ = "amistades"
    __table_args__ = (db.UniqueConstraint("de_usuario_id", "a_usuario_id", name="uq_amistad"),)

    id = db.Column(db.Integer, primary_key=True)
    de_usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    a_usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    estado = db.Column(db.Enum("pendiente", "aceptada", name="estado_amistad"), nullable=False, default="pendiente")
    creada_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    de_usuario = db.relationship("User", foreign_keys=[de_usuario_id])
    a_usuario = db.relationship("User", foreign_keys=[a_usuario_id])
    mensajes = db.relationship("Message", back_populates="amistad", cascade="all, delete-orphan", order_by="Message.id")


class Message(db.Model):
    __tablename__ = "mensajes"

    id = db.Column(db.Integer, primary_key=True)
    amistad_id = db.Column(db.Integer, db.ForeignKey("amistades.id", ondelete="CASCADE"), nullable=False)
    autor_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False)
    texto = db.Column(db.String(300), nullable=False)
    leido = db.Column(db.Boolean, nullable=False, default=False)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    # Eliminado por quien lo mandó («Eliminar para todos»): el texto y los adjuntos se borran de verdad
    borrado_en = db.Column(db.DateTime(timezone=True), nullable=True, index=True)
    amistad = db.relationship("Friendship", back_populates="mensajes")
    autor = db.relationship("User")


class ChatBorrado(db.Model):
    """«Eliminar chat» solo para quien lo pide (borrado lógico por usuario, como un arreglo deletedBy): esa persona deja
    de ver los mensajes hasta `hasta_mensaje_id`; la otra conserva todo su historial. Si la conversación sigue, los
    mensajes nuevos sí aparecen. Cuando las dos personas borraron, esos mensajes se eliminan de verdad."""
    __tablename__ = "chats_borrados"
    __table_args__ = (db.UniqueConstraint("usuario_id", "amistad_id", name="uq_chat_borrado"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True)
    amistad_id = db.Column(db.Integer, db.ForeignKey("amistades.id", ondelete="CASCADE"), nullable=False, index=True)
    hasta_mensaje_id = db.Column(db.Integer, nullable=False, default=0)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class TutorUsage(db.Model):
    __tablename__ = "uso_tutor"

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="SET NULL"), nullable=True, index=True)
    ip = db.Column(db.String(45), nullable=False, index=True)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, index=True)


class KnownDevice(db.Model):
    """Navegadores/dispositivos desde los que la persona ya inició sesión (para avisar por correo de uno nuevo)."""
    __tablename__ = "dispositivos_conocidos"
    __table_args__ = (db.UniqueConstraint("usuario_id", "huella", name="uq_dispositivos_usuario_huella"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True)
    huella = db.Column(db.String(64), nullable=False)
    nombre = db.Column(db.String(120), nullable=False, default="")
    ip = db.Column(db.String(45), nullable=False, default="")
    primero = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    ultimo = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class EmailSettings(db.Model):
    """Qué correos quiere recibir cada persona."""
    __tablename__ = "ajustes_correo"

    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), primary_key=True)
    seguridad = db.Column(db.Boolean, nullable=False, default=True)   # nuevo dispositivo, cambio de contraseña
    racha = db.Column(db.Boolean, nullable=False, default=True)       # recordatorio para no perder la racha
    novedades = db.Column(db.Boolean, nullable=False, default=False)
    ultimo_recordatorio = db.Column(db.Date, nullable=True)
    nivel_recordatorio = db.Column(db.SmallInteger, nullable=False, default=0)  # 1 = aviso de la tarde, 2 = última oportunidad


class OwnedCosmetic(db.Model):
    """Cosméticos de cada persona (comprados en la tienda o ganados en un cofre)."""
    __tablename__ = "cosmeticos_propios"
    __table_args__ = (db.UniqueConstraint("usuario_id", "clave", name="uq_cosmetico_usuario"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True)
    clave = db.Column(db.String(30), nullable=False)
    origen = db.Column(db.String(12), nullable=False, default="tienda")  # tienda | cofre
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class EquippedCosmetics(db.Model):
    """Lo que cada persona tiene puesto: un cosmético por tipo (o ninguno)."""
    __tablename__ = "cosmeticos_equipados"

    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), primary_key=True)
    fondo = db.Column(db.String(30), nullable=True)
    cursor = db.Column("puntero", db.String(30), nullable=True)  # «cursor» es palabra reservada de MySQL
    tema = db.Column(db.String(30), nullable=True)
    marco = db.Column(db.String(30), nullable=True)
    efecto = db.Column(db.String(30), nullable=True)
    dedo = db.Column(db.String(30), nullable=True)  # estela del dedo (celular)
    codi = db.Column(db.String(30), nullable=True)  # accesorio de Codi, la mascota
    teclado = db.Column(db.String(30), nullable=True)  # estilo del teclado de código del celular (Trabajo)


class OpenedChest(db.Model):
    """Cofres de recompensas ya abiertos."""
    __tablename__ = "cofres_abiertos"
    __table_args__ = (db.UniqueConstraint("usuario_id", "clave", name="uq_cofre_usuario"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True)
    clave = db.Column(db.String(30), nullable=False)
    abierto_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class ProfilePhoto(db.Model):
    """Foto de perfil subida por la persona (los bytes, en disco: ALMACEN_ARCHIVOS/<usuario>/foto-<hash>.<ext>)."""
    __tablename__ = "fotos_perfil"

    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), primary_key=True)
    hash = db.Column(db.String(64), nullable=False)
    tipo = db.Column(db.String(30), nullable=False)
    actualizada_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class Attachment(db.Model):
    """Archivo adjunto a un mensaje de chat o a una pregunta a la IA. Los bytes son los del almacén de la cuenta
    (archivos_trabajo): adjuntar no duplica nada y lo adjuntado no se borra al limpiar el proyecto."""
    __tablename__ = "adjuntos"

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True)
    mensaje_id = db.Column(db.Integer, db.ForeignKey("mensajes.id", ondelete="CASCADE"), nullable=True, index=True)
    destino = db.Column(db.String(8), nullable=False, default="chat")  # chat | ia
    hash = db.Column(db.String(64), nullable=False)
    nombre = db.Column(db.String(160), nullable=False)
    tipo = db.Column(db.String(100), nullable=False)
    tamano = db.Column(db.BigInteger, nullable=False)
    gemini_uri = db.Column(db.String(300), nullable=True)      # archivo subido a la IA (caduca a las 48 h)
    gemini_expira = db.Column(db.DateTime(timezone=True), nullable=True)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class AppliedMigration(db.Model):
    """Cambios de datos que se aplican una sola vez al actualizar CódigoCamp (p. ej. la nueva economía de diamantes)."""
    __tablename__ = "migraciones"

    clave = db.Column(db.String(40), primary_key=True)
    hecha_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class UserSession(db.Model):
    """Cada inicio de sesión (un navegador o la app en un dispositivo). Si se revoca, ese dispositivo queda fuera."""
    __tablename__ = "sesiones"

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash = db.Column(db.String(64), unique=True, nullable=False)   # SHA-256 del identificador (el original solo está en la cookie)
    dispositivo = db.Column(db.String(120), nullable=False, default="")
    ip = db.Column(db.String(45), nullable=False, default="")
    metodo = db.Column(db.String(20), nullable=False, default="contraseña")
    creada = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    ultima = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    revocada = db.Column(db.Boolean, nullable=False, default=False)


class AIConversation(db.Model):
    """Conversación guardada con la IA (como el historial de chats de Claude o ChatGPT)."""
    __tablename__ = "conversaciones_ia"

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False, index=True)
    titulo = db.Column(db.String(120), nullable=False, default="Conversación nueva")
    fijada = db.Column(db.Boolean, nullable=False, default=False)
    creada = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    actualizada = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, index=True)
    mensajes = db.relationship("AIMessage", back_populates="conversacion", cascade="all, delete-orphan", order_by="AIMessage.id")


class AIMessage(db.Model):
    __tablename__ = "mensajes_ia"

    id = db.Column(db.Integer, primary_key=True)
    conversacion_id = db.Column(db.Integer, db.ForeignKey("conversaciones_ia.id", ondelete="CASCADE"), nullable=False, index=True)
    rol = db.Column(db.String(6), nullable=False)   # yo | tutor
    texto = db.Column(db.Text().with_variant(_LONGTEXT(), "mysql"), nullable=False)
    archivos = db.Column(TextoJSON, nullable=False, default=list)   # nombres de los archivos adjuntos
    creado = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    conversacion = db.relationship("AIConversation", back_populates="mensajes")



class TermsAcceptance(db.Model):
    """Qué versión de los Términos y condiciones aceptó cada persona (onboarding o aviso de la app), cuándo y desde qué IP."""
    __tablename__ = "terminos_aceptados"

    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_terminos_usuario"), primary_key=True)
    version = db.Column(db.String(20), nullable=False)
    aceptado = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    ip = db.Column(db.String(45), nullable=False, default="")


class AppLoginCode(db.Model):
    """Código de un solo uso para volver a la app de Android después de entrar con Google en el navegador del celular.
    Google no deja iniciar sesión dentro de una app (WebView): se entra en el navegador y este código pasa la sesión a la app."""
    __tablename__ = "codigos_app"

    id = db.Column(db.Integer, primary_key=True)
    codigo_hash = db.Column(db.String(64), nullable=False, unique=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_codigos_app_usuario"), nullable=False, index=True)
    nuevo = db.Column(db.Boolean, nullable=False, default=False)
    creado = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    usado = db.Column(db.Boolean, nullable=False, default=False)
    # sha256 del secreto que guarda la app mientras espera (así entra aunque el navegador no logre volver a la app)
    espera_hash = db.Column(db.String(64), nullable=True, index=True)


class Conector(db.Model):
    """Un computador o celular que su dueño conectó a Trabajo con el Conector de CódigoCamp (codigocamp-conector.py).
    Mientras el programa está abierto en ese equipo, la terminal de Trabajo ejecuta comandos de verdad en la carpeta que
    la persona eligió. Solo se guarda la huella del token (el token completo lo tiene únicamente el equipo)."""
    __tablename__ = "conectores"

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_conectores_usuario"), nullable=False, index=True)
    token_hash = db.Column(db.String(64), nullable=False, unique=True)
    equipo = db.Column(db.String(80), nullable=False, default="Mi equipo")
    sistema = db.Column(db.String(40), nullable=False, default="")
    carpeta = db.Column(db.String(400), nullable=False, default="")
    creado = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    ultimo = db.Column(db.DateTime(timezone=True), nullable=True)


# ------------------------------------------------------------------ Panel de administrador y moderación ----
class Incidente(db.Model):
    """Algo que el escudo de CódigoCamp bloqueó a una persona (virus, comando peligroso, enlace malicioso…).
    El administrador lo ve en su panel con la gravedad calculada y decide si ignorarlo, advertir o bloquear la cuenta."""
    __tablename__ = "incidentes"

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_incidentes_usuario"), nullable=False, index=True)
    tipo = db.Column(db.String(20), nullable=False)          # archivo | comando | enlace | manual
    gravedad = db.Column(db.String(8), nullable=False)       # baja | media | alta | critica
    puntos = db.Column(db.SmallInteger, nullable=False, default=0)
    motivo = db.Column(db.String(300), nullable=False, default="")
    evidencia = db.Column(db.String(400), nullable=False, default="")   # recorte corto (comando o enlace); nunca el archivo
    origen = db.Column(db.String(60), nullable=False, default="")
    ip = db.Column(db.String(45), nullable=False, default="")
    estado = db.Column(db.String(12), nullable=False, default="pendiente")   # pendiente | ignorado | advertido | bloqueado
    explicacion = db.Column(db.String(400), nullable=False, default="")   # por qué es una infracción (va en el correo)
    correo_enviado = db.Column(db.Boolean, nullable=False, default=False)
    # enviado | sin_smtp (solo se guardó como .eml porque falta configurar SMTP) | error | limite | pendiente
    correo_estado = db.Column(db.String(12), nullable=False, default="pendiente")
    correo_detalle = db.Column(db.String(300), nullable=False, default="")
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, index=True)
    revisado_en = db.Column(db.DateTime(timezone=True), nullable=True)
    # Cuarentena: el archivo detectado no se borra; queda guardado aparte (sin acceso para la persona) hasta que el
    # administrador decida. «Ignorar» lo devuelve al proyecto. Ver servicios/cuarentena.py
    cuarentena = db.Column(db.String(64), nullable=True)
    archivo_nombre = db.Column(db.String(300), nullable=True)
    restaurado_en = db.Column(db.DateTime(timezone=True), nullable=True)


class MensajeIncidente(db.Model):
    """Conversación de un aviso del escudo: la persona explica (desde la ventana del detector, su página de avisos o
    respondiendo el correo) y el administrador le contesta desde el panel."""
    __tablename__ = "incidentes_mensajes"

    id = db.Column(db.Integer, primary_key=True)
    incidente_id = db.Column(db.Integer, db.ForeignKey("incidentes.id", ondelete="CASCADE", name="fk_incmsg_incidente"), nullable=False, index=True)
    autor = db.Column(db.String(8), nullable=False)          # usuario | admin
    via = db.Column(db.String(8), nullable=False, default="web")   # web | correo
    texto = db.Column(db.Text, nullable=False)
    adjuntos = db.Column(db.Text, nullable=True)   # JSON: [{"id", "nombre", "tipo", "bytes"}] imágenes o videos de apoyo
    leido = db.Column(db.Boolean, nullable=False, default=False)   # leído por el otro lado
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, index=True)


class ArchivoPermitido(db.Model):
    """Archivo (por su huella SHA-256) que el administrador revisó y restauró: el antivirus ya no lo vuelve a bloquear
    para esa persona."""
    __tablename__ = "archivos_permitidos"
    __table_args__ = (db.UniqueConstraint("usuario_id", "sha256", name="uq_archivos_permitidos"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_permitidos_usuario"), nullable=False, index=True)
    sha256 = db.Column(db.String(64), nullable=False)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class Bloqueo(db.Model):
    """Cuenta bloqueada por el administrador (además, usuarios.activo queda en 0)."""
    __tablename__ = "bloqueos"

    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_bloqueos_usuario"), primary_key=True)
    motivo = db.Column(db.String(300), nullable=False, default="")
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class MedallaEspecial(db.Model):
    """Medallas creadas por el administrador (además de las del mes). Se entregan a mano o al comprar un artículo."""
    __tablename__ = "medallas_especiales"

    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(50), nullable=False)
    descripcion = db.Column(db.String(160), nullable=False, default="")
    icono = db.Column(db.String(8), nullable=False, default="🏅")
    color = db.Column(db.String(7), nullable=False, default="#c4ff3d")
    diseno = db.Column(TextoJSON, nullable=True)   # forma, metal, centro (emoji o imagen/GIF), cinta, letrero, animación
    activa = db.Column(db.Boolean, nullable=False, default=True)
    # Medalla DEL MES creada por el administrador: «AAAA-MM» reemplaza el diseño y las experiencias de ese mes
    mes = db.Column(db.String(7), nullable=True, index=True)
    experiencias = db.Column(TextoJSON, nullable=True)   # [{medida, meta, diamante}]
    creada_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class MedallaOtorgada(db.Model):
    __tablename__ = "medallas_otorgadas"
    __table_args__ = (db.UniqueConstraint("usuario_id", "medalla_id", name="uq_medalla_otorgada"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_motorgada_usuario"), nullable=False, index=True)
    medalla_id = db.Column(db.Integer, db.ForeignKey("medallas_especiales.id", ondelete="CASCADE", name="fk_motorgada_medalla"), nullable=False)
    motivo = db.Column(db.String(160), nullable=False, default="")
    creada_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    medalla = db.relationship("MedallaEspecial")


class ArticuloExtra(db.Model):
    """Qué da un artículo de la tienda creado desde el panel (los de fábrica tienen su lógica en rutas/tienda.py)."""
    __tablename__ = "articulos_extra"

    articulo_id = db.Column(db.Integer, db.ForeignKey("articulos_tienda.id", ondelete="CASCADE", name="fk_extra_articulo"), primary_key=True)
    xp = db.Column(db.Integer, nullable=False, default=0)
    vidas = db.Column(db.SmallInteger, nullable=False, default=0)
    salvarrachas = db.Column(db.SmallInteger, nullable=False, default=0)
    medalla_id = db.Column(db.Integer, db.ForeignKey("medallas_especiales.id", ondelete="SET NULL", name="fk_extra_medalla"), nullable=True)
    permanente = db.Column(db.Boolean, nullable=False, default=False)   # solo se compra una vez
    imagen = db.Column(db.String(90), nullable=True)                     # imagen subida en el panel (/api/admin-img/…)
    vitrina = db.Column(db.JSON, nullable=True)                          # cómo se presenta en la tienda (3D, aura, brillo)


# ------------------------------------------------------------------ Contenido editable desde el panel ----
class AjusteArticulo(db.Model):
    """Cambios del administrador a un artículo de la tienda (también a los «de fábrica» de constantes.py/cosmeticos.py).
    Se aplican encima del código cada vez que la tienda se sincroniza, así no se pierden al reiniciar."""
    __tablename__ = "ajustes_tienda"

    clave = db.Column(db.String(40), primary_key=True)
    precio = db.Column(db.Integer, nullable=True)
    nombre = db.Column(db.String(60), nullable=True)
    descripcion = db.Column(db.String(200), nullable=True)
    rareza = db.Column(db.String(12), nullable=True)
    oculto = db.Column(db.Boolean, nullable=False, default=False)   # «eliminado» de la tienda (quien lo tiene lo conserva)


class CosmeticoAdmin(db.Model):
    """Cosmético diseñado en el panel (fondo, tema, marco, puntero, efecto, rastro o teclado). Su aspecto va en «diseno»."""
    __tablename__ = "cosmeticos_admin"

    id = db.Column(db.Integer, primary_key=True)
    clave = db.Column(db.String(40), unique=True, nullable=False)
    tipo = db.Column(db.String(10), nullable=False)
    nombre = db.Column(db.String(60), nullable=False)
    descripcion = db.Column(db.String(200), nullable=False, default="")
    precio = db.Column(db.Integer, nullable=False, default=100)
    rareza = db.Column(db.String(12), nullable=False, default="comun")
    diseno = db.Column(TextoJSON, nullable=False, default=dict)
    activo = db.Column(db.Boolean, nullable=False, default=True)
    actualizado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class CursoAdmin(db.Model):
    """Datos extra de un curso: si lo creó el administrador y si editó sus textos (la sincronización no los pisa)."""
    __tablename__ = "cursos_admin"

    curso_id = db.Column(db.Integer, db.ForeignKey("cursos.id", ondelete="CASCADE", name="fk_cursoadmin_curso"), primary_key=True)
    motor = db.Column(db.String(8), nullable=False, default="srv")   # cómo se ejecuta el código en Aprende
    creado = db.Column(db.Boolean, nullable=False, default=False)
    editado = db.Column(db.Boolean, nullable=False, default=False)


class RetoAdmin(db.Model):
    """Marca de un reto del código que el administrador editó u ocultó (sync-retos lo respeta)."""
    __tablename__ = "retos_admin"

    reto_id = db.Column(db.Integer, db.ForeignKey("retos.id", ondelete="CASCADE", name="fk_retoadmin_reto"), primary_key=True)
    editado = db.Column(db.Boolean, nullable=False, default=False)
    oculto = db.Column(db.Boolean, nullable=False, default=False)


class LeccionAprende(db.Model):
    """Lección de Aprende creada o editada en el panel. «reemplaza» = título de la lección original que sustituye."""
    __tablename__ = "lecciones_aprende"

    id = db.Column(db.Integer, primary_key=True)
    curso_slug = db.Column(db.String(30), nullable=False, index=True)
    posicion = db.Column(db.SmallInteger, nullable=True)        # dónde va (0 = primera); vacío = al final
    reemplaza = db.Column(db.String(120), nullable=True)
    oculta = db.Column(db.Boolean, nullable=False, default=False)
    datos = db.Column(TextoJSON, nullable=False, default=dict)   # t, m, x, u, p, c, h, r, e, q, a, f (como lecciones/*.js)
    actualizado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


# ================================================================== Tanda de enganche ==================================
class RepasoReto(db.Model):
    """Repaso inteligente (repetición espaciada): cada reto que fallaste vuelve a salir; si lo aciertas, vuelve más
    tarde (1, 3, 7, 14 y 30 días). Tras acertarlo en la caja 5 queda dominado y se borra."""
    __tablename__ = "repaso_retos"
    __table_args__ = (db.UniqueConstraint("usuario_id", "reto_id", name="uq_repaso_reto"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_repaso_usuario"), nullable=False, index=True)
    reto_id = db.Column(db.Integer, db.ForeignKey("retos.id", ondelete="CASCADE", name="fk_repaso_reto"), nullable=False)
    caja = db.Column(db.SmallInteger, nullable=False, default=0)
    proxima = db.Column(db.Date, nullable=False, index=True)
    fallos = db.Column(db.SmallInteger, nullable=False, default=0)
    aciertos = db.Column(db.SmallInteger, nullable=False, default=0)
    actualizado = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class LigaMiembro(db.Model):
    """Una persona en un grupo de liga durante una semana (lunes a domingo): compite por XP con hasta 30 personas."""
    __tablename__ = "liga_miembros"
    __table_args__ = (db.UniqueConstraint("usuario_id", "semana", name="uq_liga_semana"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_liga_usuario"), nullable=False, index=True)
    semana = db.Column(db.Date, nullable=False, index=True)          # lunes de esa semana
    division = db.Column(db.SmallInteger, nullable=False, default=0)
    grupo = db.Column(db.Integer, nullable=False, index=True)
    xp = db.Column(db.Integer, nullable=False, default=0)
    puesto = db.Column(db.SmallInteger, nullable=True)                # al cerrar la semana
    resultado = db.Column(db.String(10), nullable=True)               # subio | bajo | igual
    visto = db.Column(db.Boolean, nullable=False, default=False)      # ya vio el resultado


class LogroObtenido(db.Model):
    """Logros (muchos secretos hasta que los consigues)."""
    __tablename__ = "logros_obtenidos"
    __table_args__ = (db.UniqueConstraint("usuario_id", "clave", name="uq_logro"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_logro_usuario"), nullable=False, index=True)
    clave = db.Column(db.String(40), nullable=False)
    visto = db.Column(db.Boolean, nullable=False, default=False)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class EventoProgreso(db.Model):
    """XP ganado durante un evento de temporada y si ya recibió su premio exclusivo."""
    __tablename__ = "eventos_progreso"
    __table_args__ = (db.UniqueConstraint("usuario_id", "evento", name="uq_evento_usuario"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_evento_usuario"), nullable=False, index=True)
    evento = db.Column(db.String(40), nullable=False)
    xp = db.Column(db.Integer, nullable=False, default=0)
    premio = db.Column(db.Boolean, nullable=False, default=False)


class SuscripcionPush(db.Model):
    """Dónde mandarle notificaciones a una persona (un navegador o celular)."""
    __tablename__ = "suscripciones_push"

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_push_usuario"), nullable=False, index=True)
    huella = db.Column(db.String(64), nullable=False, unique=True)   # sha256 del endpoint
    endpoint = db.Column(db.Text, nullable=False)
    p256dh = db.Column(db.String(200), nullable=False)
    auth = db.Column(db.String(80), nullable=False)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class AvisoEnviado(db.Model):
    """Notificaciones ya enviadas (una de cada tipo por día)."""
    __tablename__ = "avisos_enviados"
    __table_args__ = (db.UniqueConstraint("usuario_id", "tipo", "fecha", name="uq_aviso_dia"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_aviso_usuario"), nullable=False, index=True)
    tipo = db.Column(db.String(20), nullable=False)
    fecha = db.Column(db.Date, nullable=False)


class RachaPerdida(db.Model):
    """La última racha que se perdió (para «recuperarla con diamantes» unos días después, como en Duolingo)."""
    __tablename__ = "rachas_perdidas"

    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_racha_perdida_usuario"), primary_key=True)
    racha = db.Column(db.Integer, nullable=False)              # días que tenía
    ultima = db.Column(db.Date, nullable=False)                # último día que practicó antes de perderla
    volvio = db.Column(db.Date, nullable=False)                # día en que volvió (y la racha empezó de nuevo)
    reparada = db.Column(db.Boolean, nullable=False, default=False)


class HojaDeVida(db.Model):
    """La hoja de vida de cada persona (texto) y la última revisión de Codi. Se usa también en las entrevistas."""
    __tablename__ = "hojas_de_vida"

    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_hoja_vida_usuario"), primary_key=True)
    texto = db.Column(db.Text, nullable=False, default="")
    archivo = db.Column(db.String(160), nullable=False, default="")
    analisis = db.Column(TextoJSON, nullable=True)
    actualizado = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class PerfilExtra(db.Model):
    """Lo que cada persona personaliza y acumula en los juegos: banner, frase, lenguaje favorito, logro destacado,
    título del álbum, polvo de estrella, récords de minijuegos y contadores para logros secretos (todo en JSON)."""
    __tablename__ = "perfiles_extra"

    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_perfil_extra_usuario"), primary_key=True)
    datos = db.Column(TextoJSON, nullable=False, default=dict)
    actualizado = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class CartaObtenida(db.Model):
    """Cartas del álbum: cuántas tiene de cada una (las repetidas se pueden convertir en polvo o regalar)."""
    __tablename__ = "cartas_obtenidas"
    __table_args__ = (db.UniqueConstraint("usuario_id", "clave", name="uq_carta"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_carta_usuario"), nullable=False, index=True)
    clave = db.Column(db.String(60), nullable=False)
    cantidad = db.Column(db.SmallInteger, nullable=False, default=1)
    brillante = db.Column(db.Boolean, nullable=False, default=False)   # versión holográfica (sale muy poco)
    nueva = db.Column(db.Boolean, nullable=False, default=True)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class Regalo(db.Model):
    """Un regalo entre amigos: un artículo de la tienda (lo paga quien regala) o una carta repetida del álbum."""
    __tablename__ = "regalos"

    id = db.Column(db.Integer, primary_key=True)
    de_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_regalo_de"), nullable=False, index=True)
    para_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_regalo_para"), nullable=False, index=True)
    tipo = db.Column(db.String(12), nullable=False)          # cosmetico | potenciador | carta
    clave = db.Column(db.String(60), nullable=False)
    mensaje = db.Column(db.String(140), nullable=False, default="")
    abierto = db.Column(db.Boolean, nullable=False, default=False)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class RachaAmigo(db.Model):
    """Racha compartida entre dos amigos: sube un día cada vez que LOS DOS practican ese día (como en Duolingo).
    Si uno de los dos falla un día, se apaga (y se puede volver a empezar)."""
    __tablename__ = "rachas_amigos"
    __table_args__ = (db.UniqueConstraint("a_id", "b_id", name="uq_racha_amigo"),)

    id = db.Column(db.Integer, primary_key=True)
    a_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_racha_amigo_a"), nullable=False, index=True)   # el id menor
    b_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_racha_amigo_b"), nullable=False, index=True)   # el id mayor
    invito_id = db.Column(db.Integer, nullable=False)                    # quién la propuso
    estado = db.Column(db.String(12), nullable=False, default="pendiente")   # pendiente | activa
    racha = db.Column(db.Integer, nullable=False, default=0)
    mejor = db.Column(db.Integer, nullable=False, default=0)
    ultima = db.Column(db.Date, nullable=True)                           # último día en que practicaron los dos
    creada_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class AjustesAvisos(db.Model):
    """Qué notificaciones quiere cada persona (como en Duolingo) y a qué hora le llega el recordatorio del día.
    Valen para la app de Android y para las notificaciones del navegador; los correos tienen los suyos (EmailSettings)."""
    __tablename__ = "ajustes_avisos"

    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_ajustes_avisos_usuario"), primary_key=True)
    recordatorio = db.Column(db.Boolean, nullable=False, default=True)        # recordatorio diario para practicar
    hora = db.Column(db.SmallInteger, nullable=True)                          # hora del recordatorio (None = la de siempre)
    ultimas_horas = db.Column(db.Boolean, nullable=False, default=True)       # 3, 2 y 1 hora antes de perder la racha
    encargos = db.Column(db.Boolean, nullable=False, default=True)            # encargos del día sin terminar
    repaso = db.Column(db.Boolean, nullable=False, default=True)              # preguntas falladas para repasar
    liga = db.Column(db.Boolean, nullable=False, default=True)                # la liga termina hoy
    medalla = db.Column(db.Boolean, nullable=False, default=True)             # últimos días para la medalla del mes
    premium = db.Column(db.Boolean, nullable=False, default=True)             # Premium por vencer


# ======================================================================= Tanda 2: duelos, retos y comunidad ==========
class Duelo(db.Model):
    """Duelo entre amigos (2 a 8 personas): las mismas preguntas para todos, con la dificultad que elige quien lo organiza.
    Gana quien acierta más (si empatan, el más rápido). `rival_id` es el primer invitado (se conserva por compatibilidad)."""
    __tablename__ = "duelos"

    id = db.Column(db.Integer, primary_key=True)
    retador_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_duelo_retador"), nullable=False, index=True)
    rival_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_duelo_rival"), nullable=False, index=True)
    curso_id = db.Column(db.Integer, db.ForeignKey("cursos.id", ondelete="SET NULL", name="fk_duelo_curso"), nullable=True)
    retos = db.Column(TextoJSON, nullable=False, default=list)
    estado = db.Column(db.String(12), nullable=False, default="pendiente")   # pendiente | jugando | terminado | rechazado
    ganador_id = db.Column(db.Integer, nullable=True)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    vence_en = db.Column(db.DateTime(timezone=True), nullable=False)
    terminado_en = db.Column(db.DateTime(timezone=True), nullable=True)
    dificultad = db.Column(db.String(12), nullable=True)       # facil | media | dificil | progresiva (la elige quien organiza)


class DueloJugada(db.Model):
    __tablename__ = "duelo_jugadas"
    __table_args__ = (db.UniqueConstraint("duelo_id", "usuario_id", name="uq_duelo_jugada"),)

    id = db.Column(db.Integer, primary_key=True)
    duelo_id = db.Column(db.Integer, db.ForeignKey("duelos.id", ondelete="CASCADE", name="fk_jugada_duelo"), nullable=False, index=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_jugada_usuario"), nullable=False)
    respuestas = db.Column(TextoJSON, nullable=False, default=list)    # [true/false] en orden
    aciertos = db.Column(db.SmallInteger, nullable=False, default=0)
    empezado_en = db.Column(db.DateTime(timezone=True), nullable=True)
    terminado_en = db.Column(db.DateTime(timezone=True), nullable=True)
    ms = db.Column(db.Integer, nullable=True)                              # cuánto tardó en total
    rechazado = db.Column(db.Boolean, nullable=True, default=False)       # no quiso jugar
    puesto = db.Column(db.SmallInteger, nullable=True)                     # al terminar el duelo


class RetoAmigo(db.Model):
    """«Te reto a ganar 300 XP antes del domingo»: meta compartida entre dos amigos, con premio para quien la cumpla."""
    __tablename__ = "retos_amigos"

    id = db.Column(db.Integer, primary_key=True)
    creador_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_retoamigo_creador"), nullable=False, index=True)
    amigo_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_retoamigo_amigo"), nullable=False, index=True)
    tipo = db.Column(db.String(12), nullable=False)        # xp | niveles | dias
    meta = db.Column(db.Integer, nullable=False)
    desde = db.Column(db.Date, nullable=False)
    hasta = db.Column(db.Date, nullable=False)
    estado = db.Column(db.String(12), nullable=False, default="pendiente")   # pendiente | aceptado | rechazado
    premio_creador = db.Column(db.Boolean, nullable=False, default=False)
    premio_amigo = db.Column(db.Boolean, nullable=False, default=False)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class ProyectoPublicado(db.Model):
    """Proyecto de Trabajo publicado en la Comunidad: una copia fija de sus archivos que otros ven, prueban y copian."""
    __tablename__ = "proyectos_publicados"

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_publicado_usuario"), nullable=False, index=True)
    titulo = db.Column(db.String(80), nullable=False)
    descripcion = db.Column(db.String(500), nullable=False, default="")
    lenguaje = db.Column(db.String(30), nullable=False, default="")
    archivos = db.Column(TextoJSON, nullable=False, default=dict)
    web = db.Column(db.Boolean, nullable=False, default=False)          # tiene página para ver en vivo
    me_gusta = db.Column(db.Integer, nullable=False, default=0)
    copias = db.Column(db.Integer, nullable=False, default=0)
    vistas = db.Column(db.Integer, nullable=False, default=0)
    reportes = db.Column(db.Integer, nullable=False, default=0)
    oculto = db.Column(db.Boolean, nullable=False, default=False)       # por reportes o por el administrador
    motivo_oculto = db.Column(db.String(300), nullable=True)            # lo que ve el autor
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class MeGusta(db.Model):
    __tablename__ = "me_gusta"
    __table_args__ = (db.UniqueConstraint("usuario_id", "proyecto_id", name="uq_me_gusta"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_megusta_usuario"), nullable=False)
    proyecto_id = db.Column(db.Integer, db.ForeignKey("proyectos_publicados.id", ondelete="CASCADE", name="fk_megusta_proyecto"), nullable=False, index=True)


class ReporteProyecto(db.Model):
    __tablename__ = "reportes_proyecto"
    __table_args__ = (db.UniqueConstraint("usuario_id", "proyecto_id", name="uq_reporte_proyecto"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_reporte_usuario"), nullable=False)
    proyecto_id = db.Column(db.Integer, db.ForeignKey("proyectos_publicados.id", ondelete="CASCADE", name="fk_reporte_proyecto"), nullable=False, index=True)
    motivo = db.Column(db.String(200), nullable=False, default="")
    categoria = db.Column(db.String(20), nullable=True)                 # sexual, odio, acoso, spam, copia, virus, datos, otro
    revisado = db.Column(db.Boolean, nullable=True)                     # el administrador ya decidió
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


# ============================================== Tanda 3: retos de código, proyectos guiados, certificados ============
class KataResuelta(db.Model):
    """Reto de código (kata) resuelto: la primera vez por lenguaje da premio."""
    __tablename__ = "katas_resueltas"
    __table_args__ = (db.UniqueConstraint("usuario_id", "clave", "lenguaje", name="uq_kata_resuelta"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_kata_usuario"), nullable=False, index=True)
    clave = db.Column(db.String(40), nullable=False)
    lenguaje = db.Column(db.String(12), nullable=False)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class ProyectoGuiado(db.Model):
    """Avance en un proyecto guiado: el código que lleva y en qué paso va."""
    __tablename__ = "proyectos_guiados"
    __table_args__ = (db.UniqueConstraint("usuario_id", "proyecto", name="uq_proyecto_guiado"),)

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_guiado_usuario"), nullable=False, index=True)
    proyecto = db.Column(db.String(40), nullable=False)
    codigo = db.Column(db.Text, nullable=False, default="")
    paso = db.Column(db.SmallInteger, nullable=False, default=0)        # pasos ya superados
    terminado = db.Column(db.Boolean, nullable=False, default=False)
    actualizado = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class Certificado(db.Model):
    """Certificado de una etapa o de un curso completo, con código para verificarlo en /certificado/<codigo>."""
    __tablename__ = "certificados"
    __table_args__ = (db.UniqueConstraint("usuario_id", "curso_id", "etapa_id", name="uq_certificado"),)

    id = db.Column(db.Integer, primary_key=True)
    codigo = db.Column(db.String(16), nullable=False, unique=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_cert_usuario"), nullable=False, index=True)
    curso_id = db.Column(db.Integer, db.ForeignKey("cursos.id", ondelete="CASCADE", name="fk_cert_curso"), nullable=False)
    etapa_id = db.Column(db.Integer, db.ForeignKey("etapas.id", ondelete="CASCADE", name="fk_cert_etapa"), nullable=True)
    titulo = db.Column(db.String(200), nullable=False)
    nombre = db.Column(db.String(120), nullable=False)        # el nombre de la persona cuando se emitió
    emitido_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


# ============================================== Equipos: repositorios Git compartidos (como GitHub) ==================
class Equipo(db.Model):
    """Grupo de personas que programan juntas: repositorios, tareas, solicitudes de cambio y actividad."""
    __tablename__ = "equipos"

    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(60), nullable=False)
    descripcion = db.Column(db.String(300), nullable=False, default="")
    emoji = db.Column(db.String(8), nullable=False, default="🚀")
    dueno_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_equipo_dueno"), nullable=False, index=True)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class EquipoMiembro(db.Model):
    __tablename__ = "equipo_miembros"
    __table_args__ = (db.UniqueConstraint("equipo_id", "usuario_id", name="uq_equipo_miembro"),)

    id = db.Column(db.Integer, primary_key=True)
    equipo_id = db.Column(db.Integer, db.ForeignKey("equipos.id", ondelete="CASCADE", name="fk_miembro_equipo"), nullable=False, index=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_miembro_usuario"), nullable=False, index=True)
    rol = db.Column(db.String(8), nullable=False, default="editor")          # dueno | editor | lector
    estado = db.Column(db.String(9), nullable=False, default="invitado")     # invitado | activo
    invitado_por = db.Column(db.Integer, nullable=True)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class RepoEquipo(db.Model):
    """Repositorio Git alojado en CódigoCamp (carpeta almacen_archivos/_equipos/<equipo>/<id>.git)."""
    __tablename__ = "repos_equipo"
    __table_args__ = (db.UniqueConstraint("equipo_id", "nombre", name="uq_repo_equipo"),)

    id = db.Column(db.Integer, primary_key=True)
    equipo_id = db.Column(db.Integer, db.ForeignKey("equipos.id", ondelete="CASCADE", name="fk_repo_equipo"), nullable=False, index=True)
    nombre = db.Column(db.String(60), nullable=False)
    descripcion = db.Column(db.String(300), nullable=False, default="")
    protegida = db.Column(db.Boolean, nullable=False, default=False)     # main solo cambia con solicitudes de cambio
    creado_por = db.Column(db.Integer, nullable=True)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    actualizado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class TareaEquipo(db.Model):
    """Tarea del tablero del equipo (como los issues de GitHub)."""
    __tablename__ = "tareas_equipo"

    id = db.Column(db.Integer, primary_key=True)
    equipo_id = db.Column(db.Integer, db.ForeignKey("equipos.id", ondelete="CASCADE", name="fk_tarea_equipo"), nullable=False, index=True)
    numero = db.Column(db.Integer, nullable=False)
    titulo = db.Column(db.String(120), nullable=False)
    cuerpo = db.Column(db.Text, nullable=False, default="")
    estado = db.Column(db.String(9), nullable=False, default="pendiente")    # pendiente | en_curso | hecha
    etiqueta = db.Column(db.String(12), nullable=False, default="")         # error | mejora | idea | duda
    asignado_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="SET NULL", name="fk_tarea_asignado"), nullable=True)
    autor_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="SET NULL", name="fk_tarea_autor"), nullable=True)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    actualizado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class SolicitudCambio(db.Model):
    """Solicitud de cambio (pull request): unir una rama a otra después de revisarla."""
    __tablename__ = "solicitudes_cambio"

    id = db.Column(db.Integer, primary_key=True)
    repo_id = db.Column(db.Integer, db.ForeignKey("repos_equipo.id", ondelete="CASCADE", name="fk_solicitud_repo"), nullable=False, index=True)
    numero = db.Column(db.Integer, nullable=False)
    titulo = db.Column(db.String(120), nullable=False)
    cuerpo = db.Column(db.Text, nullable=False, default="")
    rama_origen = db.Column(db.String(120), nullable=False)
    rama_destino = db.Column(db.String(120), nullable=False, default="main")
    estado = db.Column(db.String(9), nullable=False, default="abierta")      # abierta | fusionada | cerrada
    autor_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="SET NULL", name="fk_solicitud_autor"), nullable=True)
    fusionada_por = db.Column(db.Integer, nullable=True)
    aprobada_por = db.Column(TextoJSON, nullable=False, default=list)       # ids de quienes la aprobaron
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    actualizado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class ComentarioEquipo(db.Model):
    __tablename__ = "comentarios_equipo"

    id = db.Column(db.Integer, primary_key=True)
    tarea_id = db.Column(db.Integer, db.ForeignKey("tareas_equipo.id", ondelete="CASCADE", name="fk_coment_tarea"), nullable=True, index=True)
    solicitud_id = db.Column(db.Integer, db.ForeignKey("solicitudes_cambio.id", ondelete="CASCADE", name="fk_coment_solicitud"), nullable=True, index=True)
    autor_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="SET NULL", name="fk_coment_autor"), nullable=True)
    texto = db.Column(db.Text, nullable=False)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class ActividadEquipo(db.Model):
    __tablename__ = "actividad_equipo"

    id = db.Column(db.Integer, primary_key=True)
    equipo_id = db.Column(db.Integer, db.ForeignKey("equipos.id", ondelete="CASCADE", name="fk_actividad_equipo"), nullable=False, index=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="SET NULL", name="fk_actividad_usuario"), nullable=True)
    tipo = db.Column(db.String(12), nullable=False)        # push | repo | tarea | solicitud | miembro | equipo
    texto = db.Column(db.String(300), nullable=False)
    datos = db.Column(TextoJSON, nullable=False, default=dict)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, index=True)


class Entrevista(db.Model):
    """Entrevista de trabajo simulada con Codi: plan de preguntas, respuestas e informe final."""
    __tablename__ = "entrevistas"

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_entrevista_usuario"), nullable=False, index=True)
    rol = db.Column(db.String(20), nullable=False)
    nivel = db.Column(db.SmallInteger, nullable=False, default=1)
    tipo = db.Column(db.String(12), nullable=False, default="completa")
    duracion = db.Column(db.String(8), nullable=False, default="normal")
    tecnologias = db.Column(TextoJSON, nullable=False, default=list)
    vacante = db.Column(db.Text, nullable=False, default="")
    empresa = db.Column(db.String(160), nullable=False, default="")   # la empresa (ficticia o de la vacante) que presenta Codi
    con_codigo = db.Column(db.Boolean, nullable=False, default=False)
    plan = db.Column(TextoJSON, nullable=False, default=list)          # preguntas (las de la IA o del banco)
    respuestas = db.Column(TextoJSON, nullable=False, default=list)
    actual = db.Column(db.SmallInteger, nullable=False, default=0)     # índice de la pregunta en curso
    estado = db.Column(db.String(12), nullable=False, default="en_curso")   # en_curso | terminada | abandonada
    informe = db.Column(TextoJSON, nullable=False, default=dict)
    puntaje = db.Column(db.SmallInteger, nullable=True)
    con_ia = db.Column(db.Boolean, nullable=False, default=False)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, index=True)
    terminado_en = db.Column(db.DateTime(timezone=True), nullable=True)
    # borrada por la persona: ya no se ve ni guarda respuestas, pero cuenta para el límite gratis de la semana
    borrada = db.Column(db.Boolean, nullable=False, default=False)


class MensajeEquipo(db.Model):
    """Chat del equipo (se ve dentro de Trabajo mientras trabajan en un repositorio)."""
    __tablename__ = "mensajes_equipo"

    id = db.Column(db.Integer, primary_key=True)
    equipo_id = db.Column(db.Integer, db.ForeignKey("equipos.id", ondelete="CASCADE", name="fk_mensaje_equipo"), nullable=False, index=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="SET NULL", name="fk_mensaje_equipo_usuario"), nullable=True)
    texto = db.Column(db.String(1000), nullable=False)
    datos = db.Column(TextoJSON, nullable=False, default=dict)      # {archivo, linea, repo} si comparte un pedazo de código
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, index=True)


class ClaveGit(db.Model):
    """Clave personal para usar los repositorios del equipo con Git desde tu computador (como un token de GitHub).
    Solo se guarda su huella (SHA-256): la clave completa se muestra una sola vez."""
    __tablename__ = "claves_git"

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_clavegit_usuario"), nullable=False, index=True)
    nombre = db.Column(db.String(40), nullable=False, default="Mi computador")
    huella = db.Column(db.String(64), nullable=False, unique=True)
    final = db.Column(db.String(4), nullable=False)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    usado_en = db.Column(db.DateTime(timezone=True), nullable=True)


# ============================================== Tanda 5: Premium (interruptor del administrador y pagos manuales) ======
class AjusteGeneral(db.Model):
    """Ajustes del sitio que cambia el administrador desde el panel (p. ej. premium_activo)."""
    __tablename__ = "ajustes_generales"

    clave = db.Column(db.String(40), primary_key=True)
    valor = db.Column(TextoJSON, nullable=True)
    actualizado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)


class PagoPremium(db.Model):
    """Pago manual de Premium (Daviplata, Nequi, transferencia…): la persona sube el comprobante y el administrador lo aprueba."""
    __tablename__ = "pagos_premium"

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_pago_usuario"), nullable=False, index=True)
    plan = db.Column(db.String(20), nullable=False)
    dias = db.Column(db.Integer, nullable=False)
    monto = db.Column(db.Integer, nullable=False)
    moneda = db.Column(db.String(3), nullable=False, default="COP")
    metodo = db.Column(db.String(20), nullable=False, default="")
    referencia = db.Column(db.String(80), nullable=False, default="")
    comprobante = db.Column(db.String(120), nullable=True)          # archivo en almacen_archivos/_pagos
    estado = db.Column(db.String(10), nullable=False, default="pendiente")   # pendiente | aprobado | rechazado
    nota = db.Column(db.String(300), nullable=False, default="")
    pasarela_id = db.Column(db.String(80), nullable=True)           # para Mercado Pago / Wompi más adelante
    verificado = db.Column(db.Boolean, nullable=True)               # aprobado al instante: falta que el administrador lo revise
    diamantes = db.Column(db.Integer, nullable=True)                # diamantes que se regalaron (para revocar)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    revisado_por = db.Column(db.Integer, nullable=True)
    revisado_en = db.Column(db.DateTime(timezone=True), nullable=True)


class ReporteUsuario(db.Model):
    """Una persona reporta a otra (en el chat, la Comunidad, un equipo o un duelo). Le llega al administrador con el porqué."""
    __tablename__ = "reportes_usuario"

    id = db.Column(db.Integer, primary_key=True)
    reportante_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_repusr_reportante"), nullable=False, index=True)
    reportado_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_repusr_reportado"), nullable=False, index=True)
    categoria = db.Column(db.String(20), nullable=False, default="otro")
    motivo = db.Column(db.String(500), nullable=False, default="")
    donde = db.Column(db.String(20), nullable=False, default="perfil")      # chat | comunidad | equipo | duelo | perfil
    evidencia = db.Column(TextoJSON, nullable=True)                         # p. ej. los últimos mensajes del chat
    estado = db.Column(db.String(10), nullable=False, default="pendiente")  # pendiente | descartado | advertido | bloqueado
    nota = db.Column(db.String(300), nullable=True)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    revisado_en = db.Column(db.DateTime(timezone=True), nullable=True)


class CiudadPresencia(db.Model):
    """Dónde está cada persona en la Ciudad del Código en línea (se actualiza cada segundo mientras juega)."""
    __tablename__ = "ciudad_presencia"

    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_ciudadpres_usuario"), primary_key=True)
    x = db.Column(db.Float, nullable=False, default=0)
    y = db.Column(db.Float, nullable=False, default=0)
    dir = db.Column(db.SmallInteger, nullable=False, default=1)
    ang = db.Column(db.Float, nullable=False, default=0)
    barrio = db.Column(db.String(30), nullable=False, default="")
    en_auto = db.Column(db.Boolean, nullable=False, default=False)
    vehiculo = db.Column(db.String(20), nullable=False, default="")
    color = db.Column(db.String(9), nullable=False, default="")
    emote = db.Column(db.String(16), nullable=False, default="")
    emote_en = db.Column(db.DateTime(timezone=True), nullable=True)
    actualizado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, index=True)


class CiudadMensaje(db.Model):
    """Lo que se dice en el chat de la ciudad (queda para revisar reportes)."""
    __tablename__ = "ciudad_mensajes"

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id", ondelete="CASCADE", name="fk_ciudadmsj_usuario"), nullable=False, index=True)
    texto = db.Column(db.String(120), nullable=False)
    frase = db.Column(db.Boolean, nullable=False, default=False)
    creado_en = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, index=True)

