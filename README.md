# Hidrantes

Registro y consulta de hidrantes: ubicación GPS y dirección, tiempo de abastecimiento, si funciona y si es público. Empieza en Popayán y sirve para cualquier ciudad.

- `docs/`: la aplicación. GitHub Pages la publica y se instala en el iPhone con Safari > Compartir > Agregar a inicio.
- `pc/`: programa de Windows. Incluye la misma aplicación y guarda en `%AppData%\Hidrantes\datos.json`.
- `sh construir.sh`: comprueba los cálculos y genera `salida/Hidrantes.exe` y su instalador, `salida/Instalar-Hidrantes.exe`.

Al publicar una mejora, cambie `VERSION` en `docs/sw.js`.

Los registros están en una base compartida de Firebase (`docs/config.js`). Cualquiera consulta; solo las cuentas que figuran en la colección `admins` (documento con el UID de la cuenta) pueden cambiar algo. Lo impone el servidor con `firebase/firestore.rules`: si cambia ese archivo, publíquelo también en la consola de Firebase.

Con `NUBE = null` en `docs/config.js`, cada equipo guarda sus propios registros y usa una contraseña local.

`ejemplo-prueba.json` contiene registros ficticios para las pruebas automáticas.

El tiempo de llenado es volumen ÷ caudal. Si no hay caudal medido se estima con presión pitot: Q (gpm) = 29,84 · c · d² · √P.

Mapa y direcciones: © colaboradores de OpenStreetMap. Mapa con Leaflet y Leaflet.markercluster.

## Emergencia (2.1.0)

`docs/direccion.js` ubica direcciones de Popayán con `docs/cruces.json` (cruces de calles de OpenStreetMap, licencia ODbL) y funciona sin conexión; si no conoce la dirección consulta Nominatim. `docs/salud.js` es la lista de hospitales y centros médicos con sus fuentes y fecha de revisión. Las emergencias consultadas quedan solo en cada equipo, nunca en la base compartida.
