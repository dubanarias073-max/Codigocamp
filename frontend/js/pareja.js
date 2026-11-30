// Las salas en vivo ahora se abren dentro de Trabajo (misma interfaz: archivos, editor, terminal y chat).
// Los enlaces viejos (/pages/pareja.html?sala=…) siguen funcionando: se redirigen.
location.replace(`/pages/trabajo.html${location.search}`);
