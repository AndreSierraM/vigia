# Vigía · checklist único de carga y operación del piloto Chocó

**Puerta de salida (#3, #19):** un HTTP 403 en SQL no acredita acceso. Mientras exista, mantener Croma público y no cambiar Preview ni Producción. No repetir intentos con otras cuentas ni ampliar permisos. Las pruebas locales de partición reproducen cantidades con filas sintéticas; no demuestran una carga en Cloud.

- [ ] **Confirmar el servicio existente.** El propietario registra saldo, vencimiento y condición de coste cero de ClickHouse y de Croma por separado. Sin crédito suficiente o si pide tarjeta, detener. No abrir otra instancia, crear claves administrativas ni incluir material privado en Git, bitácoras o chat.
- [ ] **Activar SQL (propietario).** En la consola del servicio correcto, revisar y ejecutar el bootstrap autorizado: base `vigia`, tablas según [schema.sql](../db/schema.sql), lector `vigia_vercel_reader` con SELECT sobre ambas y visibilidad de metadatos, cargador temporal `vigia_loader_<8hex>` con INSERT sobre ambas. Verificar permisos efectivos y caducidad con el dueño, no solo nombres de usuario. Nada de permisos generales ni DDL para estos roles. No ejecutar setup sobre datos existentes.
- [ ] **Aislar credenciales.** En una terminal limpia fuera de Vercel, definir `READER` y `LOADER` como rutas absolutas a los archivos privados separados `.env.vigia-cloud.local` y `.env.vigia-loader.local`, modo 600 y fuera de Git. Cada archivo contiene CLICKHOUSE_URL, CLICKHOUSE_DATABASE, CLICKHOUSE_USER y CLICKHOUSE_PASSWORD del mismo destino (HTTPS, puerto 8443 o 443). No combinar los dos archivos con dos flags `--env-file`. No guardar CROMA_API_KEY en Vercel. El lector se suministra explícitamente, no por fallback del proyecto.
- [ ] **Preflight.** Desde la raíz, Node 22+ y dependencias instaladas. Las dos primeras órdenes no usan red; la tercera sí consulta Cloud con SELECT y no debe ejecutarse sin el permiso y saldo previos.

```sh
node --import tsx --test tests/ingest*.test.ts
node --import tsx scripts/ingest.ts --department Chocó --from 2026-08-10 --to 2026-12-12
node --env-file="$READER" --import tsx scripts/cloud-check.ts
```

- [ ] **Resolver el inventario antes de escribir.** Código 1, HTTP 403, tablas ausentes, columnas incompatibles, mezcla o permisos insuficientes: parar y validar usuario SQL, concesiones, endpoint, red permitida y base con el propietario. Código 2 solo es esperable para la primera carga si `counts.contracts` y `counts.municipalities` son ambos `"0"` y el esquema pasó. Con filas existentes no cargar encima; comprobar el corte con el lector. Solo reanudar un trabajo identificable por su checkpoint, sin otros escritores.
- [ ] **Cargar una sola vez.** Si el corte real ya se preparó por otra vía, preferir la carga privada validada por el responsable y pasar directamente a conciliación; **no duplicar consultas a Croma**. El siguiente comando es la alternativa para una extracción nueva autorizada: necesita CROMA_API_KEY en el entorno privado de ingesta. El cupo de ejemplo (19) cubre dos consultas DANE, una detección de truncamiento y 9 + 7 páginas según [el corte observado](DATA_CATALOG.md); no garantiza que el origen siga igual. Se reserva cada intento antes de la solicitud, reintentos incluidos.

```sh
node --env-file="$READER" --import tsx scripts/ingest.ts --department Chocó \
  --from 2026-08-10 --to 2026-12-12 --confirm-db vigia --execute \
  --loader-env "$LOADER" --max-requests 19
```

- [ ] **Controles del trabajo.** Exigir `complete`, ventanas exactas, sin cuarentena, `progress.expected = progress.unique`. `through` es el horizonte continuo procesado; `lastSignDate` es la última firma; `lastKnownUpdate` solo considera actualizaciones conocidas. No usar ninguna como edad de la fuente: revisar `sourceCut`, `sourceAgeSeconds`, `censusAgeSeconds` e `ipmAgeSeconds` (nulo significa desconocido). `unspentRequests` indica margen del trabajo; `allowanceRemaining` es la última cuota observada, no un saldo en dinero. Registrar intentos, bytes y filas/s; coste nulo no equivale a coste cero.
- [ ] **Retomar sin duplicar.** SIGINT/SIGTERM detiene antes del próximo intento. Repetir el mismo comando en el mismo equipo: no reinicia el contador; aumentarlo solo con nueva autorización. Si la cuota reportada fue cero, añadir `--quota-renewed` solo después de comprobar renovación. No usar `--refresh` para reanudar. Un escritor por servicio/base en el equipo; no lanzar simultáneamente desde otros equipos. Tras un corte abrupto, el dueño verifica PID y ausencia de un escritor antes de retirar el bloqueo huérfano en `~/.config/vigia/ingest/`. Si el INSERT se confirmó antes de persistir el checkpoint y los conteos difieren, parar para conciliación manual. No borrar datos, forzar el checkpoint ni reintentar ciegamente.
- [ ] **Conciliar con el lector, no con el cargador.** Verificar conteos lógicos con FINAL, fechas, origen y filtros, sin extraer filas. Código 0 y `pilot.matches: true` exigen 1.480 IDs únicos, 815 hasta el 11 de octubre y 665 desde el 12, firmas extremas 10 de agosto y 9 de diciembre, 30 municipios y 46 menciones textuales. No acredita ejecución ni pago. `loadAgeSeconds` mide edad de inserción, no del origen. Un corte posterior distinto merece una revisión nueva; no modificar los datos para alcanzar estas cifras.

```sh
node --env-file="$READER" --import tsx scripts/cloud-check.ts --pilot-20261212
node --env-file="$READER" --import tsx scripts/smoke.ts
```

- [ ] **Retirar escritura.** Al terminar o abortar, el propietario confirma revocación o caducidad del cargador, retira los secretos temporales y registra el saldo y vencimiento. Rotar credenciales ante exposición. El CLI no otorga ni revoca accesos.
- [ ] **Preview y publicación, solo con autorización.** Seguir [VIGIA_CLOUD](VIGIA_CLOUD.md) con solo las cuatro variables del lector. Comparar HTTP 200 + fuente `clickhouse-direct` + cifras SQL y filtros (emergencia, municipio, búsqueda vacía). Verificar que no salgan datos personales. Conservar el despliegue anterior y la configuración pública de Croma para reversión. Sin evidencia del Preview y validación posterior de producción mantener #19 abierto.


> Estado vigente y criterios de cierre: [ESTADO.md](ESTADO.md). Los resultados de pruebas anteriores corresponden a su corte histórico, no certifican cambios posteriores.
