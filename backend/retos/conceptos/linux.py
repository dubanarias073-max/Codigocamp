"""Linux: el sistema operativo de los servidores, la nube, Android y los contenedores. 6 etapas.

Etapa 1 escrita a mano (conceptos completos); las demás en formato de tabla (retos/conceptos/tabla.py).
Se practica en la terminal de Trabajo (Bash) o en WSL / una máquina con Linux.
"""
from ..generador import K
from .tabla import filas

E1 = [
K("Qué es Linux", d="núcleo libre de sistema operativo sobre el que se arman sistemas completos", u="manejar servidores, la nube, contenedores y equipos sin pagar licencias",
  mas="Linux es el kernel (núcleo): la parte que habla con el hardware, reparte la memoria y el procesador entre los programas y maneja los archivos. Junto con las herramientas GNU, un gestor de paquetes y programas forma una distribución como Ubuntu o Fedora. La mayoría de servidores web, Android y casi todos los contenedores Docker usan Linux.",
  k=["El kernel de Linux reparte la memoria y el procesador entre los programas.", "Android usa el kernel de Linux por debajo.", "Linux es software libre: su código se puede leer y modificar."],
  sit="Vas a contratar un servidor en la nube para tu API y quieres el sistema operativo más usado en servidores, gratuito y sin licencias. ¿Qué eliges?",
  cod="""# ¿Qué kernel y qué sistema tengo?
uname -sr
cat /etc/os-release | head -2""", h="muestra la versión del kernel y el nombre de la distribución",
  pr=("La parte de Linux que habla directamente con el hardware se llama ___. (6 letras)", "kernel", "núcleo", "nucleo"),
  pr2=("La orden que muestra la versión del kernel es ___ -r. (5 letras)", "uname"),
  ec="creer que Linux es una sola aplicación o una sola distribución",
  out='Linux 6.8.0-45-generic\nPRETTY_NAME="Ubuntu 24.04.1 LTS"\nNAME="Ubuntu"'),
K("Distribuciones de Linux", d="sistemas completos armados sobre el kernel con sus paquetes y herramientas", u="elegir el Linux adecuado para un servidor, un portátil o un contenedor",
  mas="Una distribución (distro) junta el kernel, un gestor de paquetes, programas y una forma de configurarse. Las familias más comunes son Debian/Ubuntu (apt, archivos .deb), Red Hat/Fedora/Rocky (dnf, .rpm), Arch (pacman) y Alpine (apk, muy liviana para Docker). Las versiones LTS reciben soporte por varios años.",
  k=["Ubuntu y Debian instalan paquetes .deb con apt.", "Fedora y Rocky Linux usan dnf y paquetes .rpm.", "Alpine es una distribución muy liviana usada en imágenes de Docker."],
  sit="Tu imagen de Docker pesa 900 MB y quieres una distribución base mínima de apenas unos megas. ¿Cuál usas?",
  cod="""# Cada familia tiene su gestor de paquetes
apt --version     # Debian / Ubuntu
dnf --version     # Fedora / Rocky / RHEL
apk --version     # Alpine""", h="consulta el gestor de paquetes de cada familia de distribuciones",
  pr=("Las versiones de Ubuntu con soporte de 5 años se llaman ___. (3 letras)", "LTS"),
  pr2=("El gestor de paquetes de Alpine Linux es ___. (3 letras)", "apk"),
  ec="seguir instrucciones de apt en una distribución que usa dnf",
  out="apt 2.7.14 (amd64)\nbash: dnf: command not found\nbash: apk: command not found"),
K("Sistema de archivos de Linux", d="árbol único de carpetas que empieza en la raíz /", u="saber dónde están los programas, la configuración, los registros y tus archivos",
  mas="En Linux no hay C: ni D:; todo cuelga de / (la raíz). /home guarda las carpetas de cada persona, /etc la configuración, /var datos que cambian (registros en /var/log, sitios en /var/www), /usr los programas, /tmp archivos temporales y /dev los dispositivos. Los discos se «montan» dentro de ese mismo árbol.",
  k=["En Linux la configuración del sistema vive en /etc.", "Los registros del sistema se guardan en /var/log.", "Las carpetas personales están dentro de /home."],
  sit="Instalaste nginx y necesitas editar su archivo de configuración. ¿En qué carpeta del sistema lo buscas?",
  cod="""ls /                 # la raíz: bin etc home var usr...
ls /etc/nginx        # configuración de nginx
ls /var/log | head -3""", h="recorre la raíz, la configuración de nginx y los registros",
  pr=("En Linux, la carpeta que guarda la configuración del sistema es /___. (3 letras)", "etc"),
  pr2=("La carpeta raíz de todo el sistema de archivos se escribe ___. (1 carácter)", "/"),
  err=("""ls /
cd C:/etc/nginx
ls""", 2, "En Linux no existen letras de unidad como C:. Las rutas empiezan en la raíz: cd /etc/nginx."),
  ec="buscar archivos en C: o guardar datos importantes en /tmp, que se vacía al reiniciar",
  out="bin  boot  dev  etc  home  lib  opt  proc  root  run  srv  sys  tmp  usr  var\nconf.d  mime.types  nginx.conf  sites-available  sites-enabled\napt\nauth.log\nnginx"),
K("root y sudo", d="root es el administrador con todos los permisos; sudo ejecuta una orden como root", u="instalar programas o cambiar el sistema sin trabajar siempre como administrador",
  mas="root puede hacer cualquier cosa, incluso romper el sistema. Por eso se trabaja con un usuario normal y se antepone sudo solo a las órdenes que lo necesitan (te pide tu contraseña y queda registrado). Quién puede usar sudo se define en el grupo sudo (o wheel) y en /etc/sudoers, que se edita con visudo.",
  k=["sudo ejecuta una sola orden con permisos de root.", "Editar /etc/sudoers se hace con visudo para no dañarlo.", "El usuario root tiene el identificador 0."],
  sit="apt install te responde «Permission denied» porque instalar paquetes cambia el sistema. ¿Qué antepones a la orden?",
  cod="""whoami                 # tu usuario normal
sudo whoami            # la misma orden como administrador
sudo apt install htop""", h="muestra tu usuario, luego root, e instala htop con permisos de administrador",
  pr=("El identificador numérico (UID) del usuario root es ___. (1 número)", "0"),
  pr2=("El archivo /etc/sudoers se edita de forma segura con la orden ___. (6 letras)", "visudo"),
  ec="trabajar todo el día como root o poner sudo a cualquier orden sin entender qué hace",
  out="ana\nroot\nhtop ya está en su versión más reciente (3.3.0-4)."),
K("Usuarios y grupos", d="cuentas del sistema y conjuntos de cuentas que comparten permisos", u="dar acceso a una carpeta o a Docker solo a ciertas personas",
  mas="Cada usuario tiene un UID, una carpeta personal y un shell; se listan en /etc/passwd. Los grupos (/etc/group) juntan usuarios: por ejemplo, quien está en el grupo docker puede usar Docker sin sudo. useradd o adduser crea cuentas, usermod -aG agrega a un grupo y id muestra a cuáles perteneces.",
  k=["useradd o adduser crean cuentas nuevas en Linux.", "usermod -aG agrega un usuario a un grupo sin quitarle los demás.", "La orden id muestra el UID y los grupos de un usuario."],
  sit="Una compañera tiene que usar Docker en el servidor sin escribir sudo cada vez. ¿Qué haces con su cuenta?",
  cod="""sudo adduser laura              # crea la cuenta
sudo usermod -aG docker laura   # la agrega al grupo docker
id laura""", h="crea la cuenta laura, la suma al grupo docker y muestra sus grupos",
  pr=("La opción de usermod que AGREGA a un grupo sin borrar los anteriores es -___. (2 letras)", "aG"),
  pr2=("El archivo que lista las cuentas del sistema es /etc/___. (6 letras)", "passwd"),
  err=("""sudo adduser laura
sudo usermod -G docker laura
id laura""", 2, "Sin -a, usermod -G reemplaza todos los grupos de laura por docker y le quita los demás (por ejemplo sudo). Se usa usermod -aG docker laura."),
  ec="usar usermod -G sin -a y dejar a la persona fuera de sus otros grupos",
  out="uid=1001(laura) gid=1001(laura) grupos=1001(laura),999(docker)"),
K("Permisos rwx", d="lectura (r), escritura (w) y ejecución (x) para el dueño, el grupo y los demás", u="proteger archivos y permitir que un script se pueda ejecutar",
  mas="ls -l muestra algo como -rwxr-x---: el primer bloque es del dueño, el segundo del grupo y el tercero de los demás. En números r=4, w=2, x=1, así que 750 es rwx para el dueño, r-x para el grupo y nada para el resto. chmod cambia permisos y chown cambia el dueño. En una carpeta, x significa poder entrar.",
  k=["En permisos numéricos, 7 equivale a rwx.", "chown cambia el dueño de un archivo.", "En una carpeta, el permiso x permite entrar en ella."],
  sit="Escribiste respaldo.sh y al correr ./respaldo.sh aparece «Permission denied». ¿Qué cambias?",
  cod="""ls -l respaldo.sh        # -rw-r--r--
chmod 750 respaldo.sh    # rwx para ti, r-x para tu grupo
ls -l respaldo.sh""", h="da permiso de ejecución al script para el dueño y su grupo",
  pr=("En permisos numéricos, rw- (leer y escribir) vale ___. (1 número)", "6"),
  pr2=("La orden que cambia los permisos de un archivo es ___. (5 letras)", "chmod"),
  err=("""chmod 777 /var/www/tienda
echo "listo\"""", 1, "777 deja que CUALQUIER usuario del servidor modifique el sitio. Lo correcto es dar solo lo necesario, por ejemplo chmod 755 (o 750) y el dueño adecuado con chown."),
  ec="arreglar todo con chmod 777 y abrir los archivos a cualquier usuario",
  out="-rw-r--r-- 1 ana ana 210 dic  6 10:15 respaldo.sh\n-rwxr-x--- 1 ana ana 210 dic  6 10:15 respaldo.sh"),
K("Procesos y señales", d="programas en ejecución, cada uno con un PID, que reciben señales para pausar o terminar", u="encontrar y cerrar un programa que se colgó o consume toda la CPU",
  mas="Cada programa que corre es un proceso con un número (PID). ps aux los lista y top o htop los muestran en vivo con su uso de CPU y memoria. kill PID envía la señal TERM (pide cerrar bien); kill -9 envía KILL (lo corta sin dejarle guardar). Ctrl+C manda INT al programa de la terminal y Ctrl+Z lo pausa.",
  k=["Cada proceso tiene un número llamado PID.", "kill -9 corta un proceso sin dejarle cerrar bien.", "htop muestra en vivo la CPU y la memoria de cada proceso."],
  sit="Tu servidor de Node se quedó colgado y ocupa el 100 % de la CPU. Ya sabes su número. ¿Con qué orden le pides que se cierre?",
  cod="""pgrep -a node          # busca el proceso y su PID
kill 4821              # le pide cerrar (TERM)
kill -9 4821           # solo si no respondió""", h="busca el proceso de node y lo cierra, primero con amabilidad",
  pr=("El número que identifica a cada proceso se llama ___. (3 letras)", "PID"),
  pr2=("La señal que envía kill por defecto, para cerrar con calma, es ___. (4 letras)", "TERM", "SIGTERM"),
  ec="usar kill -9 de entrada y perder datos que el programa no alcanzó a guardar",
  out="4821 node server.js"),
K("Servicios con systemd", d="sistema que arranca y vigila los servicios de Linux como nginx o MySQL", u="encender, apagar y hacer que un servicio arranque solo al prender el servidor",
  mas="systemd es el primer proceso (PID 1) en la mayoría de distribuciones. Cada servicio es una unidad (.service) que se maneja con systemctl: start, stop, restart, status, y enable para que arranque al iniciar. Sus registros se leen con journalctl -u servicio.",
  k=["systemctl enable hace que un servicio arranque al prender el equipo.", "En la mayoría de distribuciones systemd es el proceso con PID 1.", "journalctl -u muestra los registros de un servicio."],
  sit="Instalaste nginx y quieres que vuelva a arrancar solo cada vez que se reinicie el servidor. ¿Qué orden usas?",
  cod="""sudo systemctl start nginx      # enciende ahora
sudo systemctl enable nginx     # y en cada arranque
systemctl status nginx --no-pager | head -3""", h="enciende nginx, lo deja activado al arrancar y muestra su estado",
  pr=("La orden que maneja los servicios de systemd es ___. (9 letras)", "systemctl"),
  pr2=("Para leer los registros de un servicio se usa ___ -u nginx. (10 letras)", "journalctl"),
  err=("""sudo systemctl start nginx
sudo systemctl status nginx
# reinicias el servidor... y nginx no arranca""", 1, "start lo enciende solo ahora. Para que arranque en cada reinicio falta sudo systemctl enable nginx (o enable --now)."),
  ec="usar solo start y descubrir tras un reinicio que el servicio no arrancó",
  out="● nginx.service - A high performance web server\n     Loaded: loaded (/usr/lib/systemd/system/nginx.service; enabled)\n     Active: active (running) since sáb 2026-12-06 10:20:11 -05"),
]

E2 = filas(r"""
Comando apt update y upgrade ¦ apt update ¦ órdenes que actualizan la lista de paquetes y los paquetes instalados ¦ tener el servidor al día con parches de seguridad ¦ sudo apt update        # descarga la lista nueva⏎sudo apt upgrade -y    # instala las actualizaciones ¦ refresca la lista y actualiza el sistema ¦ instalar sin hacer antes apt update y recibir versiones viejas
Comando dnf ¦ dnf ¦ gestor de paquetes de Fedora, Rocky Linux y RHEL ¦ instalar programas en distribuciones de la familia Red Hat ¦ sudo dnf install -y git⏎dnf search nodejs⏎sudo dnf upgrade ¦ instala git, busca node y actualiza ¦ mezclar paquetes .deb en un sistema basado en .rpm
Comando dpkg y paquetes .deb ¦ dpkg ¦ herramienta de bajo nivel que instala archivos .deb ¦ instalar un programa descargado como .deb ¦ sudo dpkg -i programa.deb⏎sudo apt -f install      # arregla dependencias faltantes ¦ instala el .deb y completa sus dependencias ¦ olvidar que dpkg no descarga dependencias por sí solo
Snap y Flatpak ¦ snap ¦ formatos de paquetes que traen el programa con sus dependencias ¦ instalar apps de escritorio iguales en cualquier distribución ¦ sudo snap install postman⏎flatpak install flathub org.gimp.GIMP ¦ instala Postman y GIMP como paquetes universales ¦ sorprenderse de que ocupen más espacio que un paquete normal
Comando df y du ¦ df -h ¦ comandos que miden el espacio libre del disco y lo que ocupa cada carpeta ¦ descubrir qué llenó el disco del servidor ¦ df -h /                       # espacio libre⏎sudo du -sh /var/* | sort -h   # qué carpeta pesa más ¦ muestra el espacio libre y las carpetas más pesadas ¦ borrar archivos al azar sin medir primero
Comando lsblk ¦ lsblk ¦ comando que lista los discos y sus particiones ¦ ver qué disco nuevo conectaste y cómo se llama ¦ lsblk -f      # discos, particiones y formato ¦ muestra discos, particiones y sistemas de archivos ¦ formatear el disco equivocado por no revisar su nombre
Comando mount y umount ¦ mount ¦ comandos que conectan y desconectan un disco del árbol de carpetas ¦ usar un disco USB o un volumen nuevo ¦ sudo mount /dev/sdb1 /mnt/usb⏎ls /mnt/usb⏎sudo umount /mnt/usb ¦ monta el USB, lo lista y lo desmonta ¦ sacar el disco sin desmontarlo y perder datos
Archivo /etc/fstab ¦ fstab ¦ archivo que dice qué discos se montan solos al arrancar ¦ que un disco de datos esté disponible tras reiniciar ¦ UUID=3f2a...  /datos  ext4  defaults,nofail  0  2⏎sudo mount -a      # prueba el archivo sin reiniciar ¦ monta el disco de datos en cada arranque ¦ reiniciar sin probar con mount -a y quedar con un sistema que no arranca
Sistemas de archivos ext4 y xfs ¦ mkfs.ext4 ¦ formatos en que Linux organiza los datos de un disco ¦ preparar un disco nuevo para usarlo ¦ sudo mkfs.ext4 -L datos /dev/sdb1⏎lsblk -f ¦ formatea la partición en ext4 con la etiqueta datos ¦ formatear sin copia y borrar datos que sí servían
Memoria swap ¦ swapon ¦ espacio en disco que el sistema usa cuando se llena la RAM ¦ evitar que un servidor pequeño se quede sin memoria ¦ sudo fallocate -l 2G /swapfile⏎sudo chmod 600 /swapfile⏎sudo mkswap /swapfile && sudo swapon /swapfile⏎free -h ¦ crea y activa 2 GB de swap ¦ creer que la swap reemplaza a la RAM y es igual de rápida
Comando free y uptime ¦ free -h ¦ comandos que muestran la memoria y la carga del sistema ¦ saber si el servidor está saturado ¦ free -h⏎uptime      # carga de 1, 5 y 15 minutos ¦ muestra memoria libre, tiempo encendido y carga ¦ alarmarse porque la memoria «buff/cache» parece ocupada
Comando tar y gzip ¦ tar ¦ herramientas para empaquetar y comprimir carpetas ¦ hacer un respaldo de un sitio en un solo archivo ¦ tar -czf sitio-2026-12-06.tar.gz /var/www/sitio⏎tar -tzf sitio-2026-12-06.tar.gz | head -3⏎tar -xzf sitio-2026-12-06.tar.gz -C /tmp ¦ comprime, lista y extrae el respaldo ¦ confundir -c (crear) con -x (extraer) y sobrescribir archivos
""")

E3 = filas(r"""
Comando journalctl ¦ journalctl ¦ visor de los registros guardados por systemd ¦ averiguar por qué un servicio falló ¦ journalctl -u nginx --since "1 hour ago"⏎journalctl -p err -b      # errores desde el último arranque⏎journalctl -f             # en vivo ¦ muestra los registros recientes y los errores ¦ leer todos los registros sin filtrar por servicio ni fecha
Archivos en /var/log ¦ /var/log ¦ carpeta con los registros de texto del sistema y los programas ¦ revisar intentos de acceso o errores del servidor web ¦ sudo tail -f /var/log/nginx/error.log⏎sudo grep "Failed password" /var/log/auth.log | tail -3 ¦ sigue los errores de nginx y busca accesos fallidos ¦ dejar crecer los registros hasta llenar el disco
logrotate ¦ logrotate ¦ herramienta que rota, comprime y borra registros viejos ¦ que los registros no llenen el disco ¦ /var/log/miapp/*.log {⏎  daily⏎  rotate 14⏎  compress⏎} ¦ guarda 14 días de registros comprimidos ¦ escribir registros propios sin configurar su rotación
Unidades .service propias ¦ ExecStart ¦ archivo que convierte tu programa en un servicio de systemd ¦ que tu API arranque sola y se reinicie si se cae ¦ [Service]⏎ExecStart=/usr/bin/node /srv/api/server.js⏎Restart=always⏎User=api ¦ define el servicio de la API con reinicio automático ¦ olvidar systemctl daemon-reload después de editar la unidad
Temporizadores de systemd ¦ OnCalendar ¦ unidades .timer que ejecutan un servicio en horarios fijos ¦ reemplazar cron con registros y control de systemd ¦ [Timer]⏎OnCalendar=*-*-* 03:00⏎Persistent=true ¦ ejecuta el respaldo todos los días a las 3 de la mañana ¦ crear el .timer sin el .service del mismo nombre
crontab ¦ crontab -e ¦ tabla de tareas programadas de cada usuario ¦ correr un script cada noche sin estar conectado ¦ # min hora día mes díasemana  orden⏎30 2 * * * /home/ana/respaldo.sh >> /home/ana/respaldo.log 2>&1 ¦ ejecuta el respaldo a las 2:30 cada día y guarda la salida ¦ usar rutas relativas en cron, donde el directorio y las variables son otros
Variables de entorno ¦ export ¦ valores con nombre que heredan los programas, como PATH o HOME ¦ pasar claves y configuración a una aplicación ¦ export PUERTO=8080⏎echo $PATH | tr ':' '\n' | head -3⏎printenv HOME ¦ crea una variable y muestra PATH y HOME ¦ escribir claves secretas directamente en el código del proyecto
Archivo .bashrc ¦ .bashrc ¦ archivo que Bash ejecuta al abrir cada terminal ¦ guardar alias, variables y un prompt a tu gusto ¦ echo 'alias ll="ls -la"' >> ~/.bashrc⏎source ~/.bashrc⏎ll ¦ agrega un alias y lo carga sin cerrar la terminal ¦ editar .bashrc y no recargarlo con source
Comando which y type ¦ which ¦ comandos que dicen qué programa se ejecuta con un nombre ¦ saber qué versión de python estás usando de verdad ¦ which python3⏎type ll⏎python3 --version ¦ muestra la ruta del programa y si un nombre es alias ¦ instalar otra versión y seguir usando la vieja sin darte cuenta
Comando nice y renice ¦ nice ¦ comandos que cambian la prioridad de un proceso ¦ que una tarea pesada no frene al servidor web ¦ nice -n 10 tar -czf respaldo.tar.gz /srv⏎sudo renice -n 5 -p 4821 ¦ comprime con baja prioridad y cambia la de otro proceso ¦ poner prioridades negativas sin necesidad y dejar al sistema sin CPU
Comando nohup y procesos en segundo plano ¦ nohup ¦ formas de dejar un programa corriendo al cerrar la terminal ¦ que un script largo siga aunque te desconectes ¦ nohup python3 entrenar.py > salida.log 2>&1 &⏎jobs⏎disown ¦ deja el script corriendo en segundo plano con su registro ¦ usar nohup para servicios permanentes en vez de systemd
Comando dmesg ¦ dmesg ¦ comando que muestra los mensajes del kernel ¦ ver si el sistema reconoció un USB o tuvo errores de hardware ¦ sudo dmesg -T | tail -5⏎sudo dmesg -T --level=err ¦ muestra los últimos mensajes y errores del kernel ¦ ignorar errores de disco que avisan una falla próxima
""")

E4 = filas(r"""
Comando ip ¦ ip a ¦ herramienta para ver y configurar interfaces y rutas de red ¦ saber la IP del servidor y por dónde sale a internet ¦ ip -br a        # interfaces e IP⏎ip route        # puerta de enlace ¦ muestra las IP y la ruta por defecto ¦ confundir la IP privada del servidor con su IP pública
Comando ss ¦ ss -tulpn ¦ comando que muestra los puertos abiertos y qué programa escucha ¦ saber si tu API de verdad escucha en el puerto 3000 ¦ sudo ss -tulpn | grep 3000 ¦ muestra qué programa escucha en el 3000 ¦ abrir el firewall cuando el problema era que el programa no escuchaba
Comandos ping y traceroute ¦ ping ¦ herramientas para probar si un equipo responde y por dónde pasan los paquetes ¦ saber si el problema es tu red o el servidor ¦ ping -c 3 8.8.8.8⏎traceroute codigocamp.app ¦ prueba la conexión y muestra los saltos ¦ concluir que un servidor está caído porque bloquea ping
Comandos dig y nslookup ¦ dig ¦ herramientas que consultan el DNS ¦ revisar si tu dominio ya apunta a la IP del servidor ¦ dig +short codigocamp.app⏎dig codigocamp.app MX +short ¦ muestra la IP y los servidores de correo del dominio ¦ cambiar el DNS y esperar que se vea al instante en todo el mundo
Archivo /etc/hosts ¦ /etc/hosts ¦ archivo que asigna nombres a direcciones IP en tu equipo ¦ probar un dominio en local antes de cambiar el DNS ¦ 127.0.0.1   mitienda.local⏎192.168.1.20 servidor-bd ¦ hace que esos nombres apunten a esas IP solo en tu equipo ¦ olvidar la línea en /etc/hosts y no entender por qué el sitio no cambia
Comando curl para APIs ¦ curl ¦ herramienta que hace peticiones HTTP desde la terminal ¦ probar tu API en el servidor sin navegador ¦ curl -i http://localhost:3000/salud⏎curl -X POST -H "Content-Type: application/json" -d '{"n":1}' localhost:3000/api ¦ consulta la salud de la API y le envía un JSON ¦ olvidar la cabecera Content-Type al enviar JSON
Claves SSH ¦ ssh-keygen ¦ par de llaves (privada y pública) para entrar a un servidor sin contraseña ¦ conectarte de forma segura a tu servidor ¦ ssh-keygen -t ed25519 -C "ana@portatil"⏎ssh-copy-id ana@203.0.113.10⏎ssh ana@203.0.113.10 ¦ crea la llave, copia la pública y entra al servidor ¦ compartir la llave privada en lugar de la pública
Archivo sshd_config ¦ sshd_config ¦ configuración del servidor SSH ¦ cerrar el acceso de root y las contraseñas ¦ PermitRootLogin no⏎PasswordAuthentication no⏎# luego: sudo systemctl restart ssh ¦ obliga a entrar con llaves y sin root ¦ desactivar contraseñas antes de comprobar que tu llave funciona y quedarte afuera
Firewall ufw ¦ ufw ¦ firewall sencillo de Ubuntu ¦ dejar abiertos solo SSH y la web ¦ sudo ufw allow OpenSSH⏎sudo ufw allow 80,443/tcp⏎sudo ufw enable⏎sudo ufw status ¦ permite SSH y la web y activa el firewall ¦ activar ufw sin permitir antes SSH y perder la conexión
fail2ban ¦ fail2ban ¦ servicio que bloquea las IP que fallan muchas veces la contraseña ¦ frenar ataques de fuerza bruta contra SSH ¦ sudo apt install fail2ban⏎sudo fail2ban-client status sshd ¦ instala fail2ban y muestra las IP bloqueadas de SSH ¦ creer que fail2ban reemplaza usar llaves SSH
Comandos scp y rsync ¦ rsync ¦ herramientas para copiar archivos entre equipos por SSH ¦ subir tu sitio al servidor copiando solo lo que cambió ¦ rsync -avz --delete dist/ ana@203.0.113.10:/var/www/sitio/⏎scp respaldo.tar.gz ana@203.0.113.10:~ ¦ sincroniza el sitio y sube un respaldo ¦ usar --delete con la carpeta de destino equivocada
nginx como servidor web ¦ nginx ¦ servidor web y proxy inverso muy usado en Linux ¦ publicar un sitio y pasar las peticiones a tu API ¦ server {⏎  listen 80;⏎  server_name mitienda.com;⏎  location / { proxy_pass http://127.0.0.1:3000; }⏎} ¦ recibe las visitas y las pasa a la API del puerto 3000 ¦ recargar nginx sin probar antes la configuración con nginx -t
Certificados con certbot ¦ certbot ¦ herramienta que obtiene certificados HTTPS gratis de Let's Encrypt ¦ poner el candado HTTPS en tu sitio ¦ sudo certbot --nginx -d mitienda.com -d www.mitienda.com⏎sudo certbot renew --dry-run ¦ obtiene el certificado y prueba la renovación ¦ olvidar que los certificados vencen cada 90 días si no se renuevan
""")

E5 = filas(r"""
Actualizaciones automáticas ¦ unattended-upgrades ¦ paquete que instala solo los parches de seguridad ¦ que el servidor no quede con fallas conocidas ¦ sudo apt install unattended-upgrades⏎sudo dpkg-reconfigure -plow unattended-upgrades ¦ activa las actualizaciones de seguridad automáticas ¦ dejar un servidor meses sin actualizar
SELinux y AppArmor ¦ getenforce ¦ capas de seguridad que limitan lo que cada programa puede tocar ¦ que un programa atacado no pueda leer todo el sistema ¦ getenforce              # Fedora / Rocky⏎sudo aa-status          # Ubuntu ¦ muestra el estado de SELinux y de AppArmor ¦ desactivar SELinux a la primera en vez de entender el error
Comando find a fondo ¦ find ¦ buscador de archivos por nombre, tamaño, fecha o permisos ¦ encontrar archivos enormes o viejos en el servidor ¦ sudo find /var -type f -size +500M⏎find /tmp -mtime +7 -name "*.log" -delete ¦ busca archivos de más de 500 MB y borra registros viejos ¦ probar -delete sin ver antes la lista de resultados
grep con expresiones regulares ¦ grep -E ¦ búsqueda de texto con patrones ¦ sacar todas las IP que dieron error 500 ¦ grep -E '" 500 ' /var/log/nginx/access.log | cut -d' ' -f1 | sort | uniq -c | sort -rn | head -3 ¦ cuenta las IP con más errores 500 ¦ olvidar las comillas y que el shell interprete el patrón
Comando sed ¦ sed ¦ editor de texto por flujo para reemplazar en archivos ¦ cambiar un valor de configuración en muchos archivos ¦ sed -i 's/puerto=80/puerto=8080/' app.conf⏎sed -n '10,20p' app.conf ¦ reemplaza el puerto y muestra las líneas 10 a 20 ¦ usar -i sin copia de seguridad en un archivo importante
Comando awk ¦ awk ¦ lenguaje para procesar texto por columnas ¦ sumar o filtrar columnas de un registro ¦ awk '{print $1}' access.log | sort -u | wc -l⏎df -h | awk 'NR>1 && $5+0 > 80 {print $6, $5}' ¦ cuenta visitantes únicos y avisa discos llenos ¦ olvidar que awk separa por espacios si no se indica -F
Script de monitoreo ¦ monitor.sh ¦ script que revisa disco, memoria y servicios y avisa ¦ enterarte de un problema antes que los usuarios ¦ #!/usr/bin/env bash⏎set -euo pipefail⏎uso=$(df / --output=pcent | tail -1 | tr -dc '0-9')⏎[ "$uso" -gt 85 ] && echo "Disco al $uso %"⏎systemctl is-active --quiet nginx || echo "nginx caído" ¦ avisa si el disco pasa del 85 % o nginx se cayó ¦ escribir scripts sin set -e que siguen aunque algo falle
Contenedores en Linux ¦ namespaces ¦ funciones del kernel (namespaces y cgroups) que aíslan procesos ¦ entender qué hace Docker por debajo ¦ docker run --rm --memory 256m alpine cat /etc/os-release⏎ps aux | grep containerd ¦ corre Alpine con límite de memoria dentro de tu Linux ¦ creer que un contenedor es una máquina virtual completa
WSL en Windows ¦ wsl ¦ forma de usar Linux de verdad dentro de Windows ¦ practicar Linux sin dejar Windows ¦ wsl --install -d Ubuntu⏎wsl -l -v⏎# dentro de Ubuntu: sudo apt update ¦ instala Ubuntu en WSL y lista las distribuciones ¦ trabajar los proyectos en /mnt/c, que es mucho más lento
Proyecto final: servidor web en Linux ¦ despliegue ¦ pasos para publicar una app en un servidor Linux ¦ poner tu proyecto en internet de forma segura ¦ sudo apt update && sudo apt install -y nginx⏎sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable⏎rsync -avz dist/ ana@servidor:/var/www/sitio/⏎sudo certbot --nginx -d misitio.com ¦ instala nginx, abre el firewall, sube el sitio y activa HTTPS ¦ publicar sin firewall, sin HTTPS y con acceso de root por contraseña
""")

ETAPAS_CONCEPTOS = [
    ("Bienvenido a Linux", "Kernel, distribuciones, carpetas, root, usuarios, permisos, procesos y servicios", E1),
    ("Paquetes y discos", "apt, dnf, snap, espacio en disco, montar discos, swap y respaldos", E2),
    ("Administrar el sistema", "Registros, servicios propios, tareas programadas, variables y procesos", E3),
    ("Redes y servidores", "IP, puertos, DNS, SSH, firewall, nginx y HTTPS", E4),
    ("Linux profesional", "Seguridad, find, grep, sed, awk, monitoreo, contenedores y un proyecto final", E5),
]
