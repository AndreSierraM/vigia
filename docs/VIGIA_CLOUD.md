# Vigía: conectar ClickHouse sin interrumpir el tablero

El [tablero público](https://vigia-seven-iota.vercel.app) puede funcionar con la API de Croma mientras se prepara una base propia. Vercel aloja la aplicación; ClickHouse ejecuta las consultas analíticas. Ninguno de estos pasos autoriza giros ni valida facturas ante DIAN o RUES.

## 1. Identificar la fuente

Consulta `/api/stats` y revisa la cabecera `X-Data-Source`, el estado HTTP y el contenido. La cabecera indica el origen **intentado**; por sí sola no prueba que la consulta haya funcionado.

| Fuente | Qué significa | Cuándo usarla |
|---|---|---|
| `croma-public` | Sin `CLICKHOUSE_URL`, Vigía consulta la [API pública del tablero de Croma](https://clickhouse.usecroma.com/api/stats). | Referencia pública, sin clave propia; depende de la disponibilidad de Croma. |
| `clickhouse-direct` | Con URL propia y base distinta de `vigia_demo`, la aplicación consulta sus tablas. | Solo después de comprobar procedencia, fecha de corte y cobertura. |
| `clickhouse-demo` | Con URL propia y base `vigia_demo`, los registros son sintéticos. | Pruebas aisladas; nunca presentarlos como contratación real. |

La API pública recibe los filtros, incluido el texto de búsqueda. No enviar datos privados. La caché solicitada de una hora y el tiempo máximo de espera de seis segundos no garantizan disponibilidad ni frescura. Si falla una conexión directa, no se deben reenviar datos a otro proveedor sin avisar. Un resultado vacío con filtros puede ser válido; una portada sin registros o con instrucciones de configuración no supera la prueba.

## 2. Preparar la base fuera de Vercel

1. En la organización correcta de [ClickHouse Cloud](https://console.clickhouse.cloud/), comprobar saldo, fecha de vencimiento y condición de facturación. Los créditos de Croma y ClickHouse son distintos. No añadir tarjeta, ampliar el plan ni activar consumos fuera de los créditos. Sin garantía de coste cero, conservar el modo público.
2. En **Connect → Node.js**, tomar el endpoint HTTPS y el puerto indicados por el servicio, sin credenciales en la URL. Crear una base dedicada a Vigía y separar tres funciones: administración del esquema, carga de datos y lectura de las tablas `contracts` y `municipalities`. Vercel solo necesita la última. No usar el administrador como usuario web.
3. En un entorno privado, configurar `CLICKHOUSE_URL`, `CLICKHOUSE_DATABASE`, `CLICKHOUSE_USER` y `CLICKHOUSE_PASSWORD`. Usar credenciales de administración para `pnpm db:setup` sobre la base ya creada y luego las de carga para la ingesta. No sobrescribir archivos locales existentes. No publicar secretos en Git, capturas, argumentos, registros ni variables con prefijo `NEXT_PUBLIC_`.
4. Para cargar desde Croma, usar `CROMA_API_KEY` **solo en el proceso privado de ingesta**. No ejecutar la ingesta durante la compilación de Next.js. Ejemplo de corte acotado:

```sh
# Plan local: no llama a Croma ni escribe datos.
pnpm ingest --department Chocó --from 2026-08-10 --to 2026-12-12
# Solo con autorización y si la base de carga verificada es vigia:
pnpm ingest --department Chocó --from 2026-08-10 --to 2026-12-12 --execute --confirm-db vigia --max-requests 40
```

El límite incluye DANE, SECOP, reintentos y reanudaciones de un mismo trabajo. No equivale a dinero ni a créditos garantizados. Exigir `state: complete` y conciliar los totales con el [catálogo y procedimiento de reanudación](DATA_CATALOG.md). No mezclar distintas regiones ni simulaciones en la misma base del tablero. Guardar fecha de corte y conteos.

Con la identidad de **solo lectura**, ejecutar `pnpm db:smoke` y contrastar estas consultas con el resultado HTTP posterior:

```sql
SELECT count(), countIf(is_emergency), min(sign_date), max(sign_date) FROM contracts FINAL;
SELECT count() FROM municipalities FINAL;
```

## 3. Validar Preview antes de tocar producción

Desde la raíz, confirmar con `vercel project inspect --scope cabalastechhub --non-interactive` que el destino sea **Tech Hub / vigia**, asociado a `AndreSierraM/vigia`. Verificar que el plan siga siendo Hobby. Conservar la URL del último despliegue de producción que funcionó.

En **Vercel → vigia → Settings → Environment Variables**, agregar las cuatro variables de lectura únicamente a **Preview**, limitadas a la rama de prueba de confianza. Guardar la contraseña como **Secret**. No copiar credenciales a todos los previews ni a ramas externas. Desplegar esa rama de nuevo: cambiar variables no modifica despliegues anteriores.

Para un Preview protegido, utilizar la CLI autenticada sin desactivar su protección. Sustituir `URL_PREVIEW` por el enlace exacto del despliegue:

```sh
vercel curl /api/stats --deployment "$URL_PREVIEW" --scope cabalastechhub -- --include
vercel curl '/api/stats?emergencia=1' --deployment "$URL_PREVIEW" --scope cabalastechhub -- --include
```

Exigir **200 + fuente directa + cifras conciliadas con SQL**. Abrir la portada y probar municipio, modalidad y búsqueda vacía. El total de emergencia debe coincidir con `summary.emergency_contracts` sin filtros. Si hay 503, comprobar endpoint, HTTPS, permisos de lectura, acceso de red y tablas. No abrir la base a todo internet para resolver un problema de red.

## 4. Publicar y volver atrás

Solo después de aceptar el Preview, configurar las cuatro variables en **Production** con credenciales de lectura separadas. Evitar pushes concurrentes a `main`. Desde la revisión aceptada, construir una versión de producción sin mover el dominio:

```sh
vercel deploy --prod --skip-domain --project vigia --scope cabalastechhub
```

Repetir las pruebas sobre la URL aislada resultante. Si pasan, asignar el dominio con `vercel promote "$URL_CANDIDATA" --scope cabalastechhub`. Verificar el enlace público sin sesión y comprobar de nuevo la cabecera, la fecha de corte y los totales.

Si falla antes de promover, mantener el dominio como está. Si falla después, usar **Instant Rollback** al despliegue de producción inmediatamente anterior. En Hobby solo se permite ese salto. El rollback no deshace cambios de la base ni de las variables del proyecto. Corregirlas antes del siguiente despliegue. Para recuperar la consulta pública de forma deliberada, retirar la configuración directa del entorno, desplegar de nuevo y verificar `croma-public`. No borrar las tablas.

**Documentación oficial:** [Vercel Hobby](https://vercel.com/docs/plans/hobby) · [Variables y despliegues](https://vercel.com/docs/environment-variables/managing-environment-variables) · [Promoción](https://vercel.com/docs/cli/promote) · [Rollback](https://vercel.com/docs/cli/rollback) · [Precios de ClickHouse](https://clickhouse.com/pricing).

### Comprobación privada de Cloud

Con las cuatro variables en el entorno privado de lectura, ejecutar `pnpm exec tsx scripts/cloud-check.ts`. El comando solo acepta un endpoint HTTPS de ClickHouse Cloud y consulta el inventario visible de esta base y los conteos de las tres tablas de Vigía que encuentre, sin descargar contratos. Puede consumir cómputo: comprobar antes las condiciones de los créditos. Código 0 indica que ambas tablas del tablero tienen filas, no que producción ya esté conectada. Código 2 indica datos incompletos, simulación o etapa de preparación. Código 1 indica que no se pudo verificar el servicio. La tabla `secop_public_contracts` en `vigia_secop` sirve para preparación y no reemplaza a `contracts` y `municipalities`. No enviar credenciales por el chat.


> Estado vigente y criterios de cierre: [ESTADO.md](ESTADO.md). Los resultados de pruebas anteriores corresponden a su corte histórico, no certifican cambios posteriores.
