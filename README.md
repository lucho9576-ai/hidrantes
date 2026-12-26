# Hidrantes

Registro y consulta de hidrantes: ubicación GPS y dirección, tiempo de abastecimiento, si funciona y si es público. Empieza en Popayán y sirve para cualquier ciudad.

- `docs/`: la aplicación. GitHub Pages la publica y se instala en el iPhone con Safari > Compartir > Agregar a inicio.
- `pc/`: programa de Windows. Incluye la misma aplicación y guarda en `%AppData%\Hidrantes\datos.json`.
- `sh construir.sh`: comprueba los cálculos y genera `salida/Hidrantes.exe`.

Al publicar una mejora, cambie `VERSION` en `docs/sw.js`.

Sin la contraseña de administrador el programa queda en modo de consulta. La contraseña es propia de cada equipo y protege el uso del programa, no el archivo de datos.

Los hidrantes registrados quedan en cada equipo; no se suben a este repositorio. Para pasarlos de un equipo a otro use la pestaña Datos.

`ejemplo-prueba.json` contiene registros ficticios para las pruebas automáticas.

El tiempo de llenado es volumen ÷ caudal. Si no hay caudal medido se estima con presión pitot: Q (gpm) = 29,84 · c · d² · √P.

Mapa y direcciones: © colaboradores de OpenStreetMap. Mapa con Leaflet y Leaflet.markercluster.
