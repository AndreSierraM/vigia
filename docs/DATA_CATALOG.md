# Vigía · catálogo de datos, evidencia y límites

Revisión: **12 de diciembre de 2026**. Piloto: Chocó, Colombia. Las fechas de firma no son fechas de pago, actualización ni entrega. La sede de la entidad no determina dónde se ejecutó el contrato. La geometría nacional **no** implica cobertura nacional de contratación.

**Evidencia:** R = resultado observado, E = estructura publicada (no probada como suministro), P = pendiente de datos, acceso o licencia. El código MIT no concede derechos sobre datos. Para SECOP y DANE citar productor, fecha, enlace y edición; para distribuciones de Croma verificar sus condiciones antes de republicar. No incluir documentos personales, nombres de personas, credenciales ni archivos de ofertas en registros de operación o ejemplos. No transmitir identificadores personales en filtros del tablero compartido. Conservar identificadores de proveedores solo en tablas con control de acceso para uniones autorizadas; en público, agregados.

## Cortes observados y reproducibilidad

- **R · Croma**: 1.480 identificadores distintos al partir la ventana inclusiva 10 ago–12 dic de 2026 por firma: 815 + 665. La consulta sin partir se trunca. Última firma: 9 dic. Censo e IPM de DANE: cada respuesta con 30 filas, total exacto y una página, sin garantía de cobertura universal. No se interpreta una ausencia por municipio como cero.
- **R · [API pública del ejemplo](https://clickhouse.usecroma.com/api/stats)**, GET sin clave: 1.480 contratos, COP 201.512.766.531,67; fechas de firma 10 ago–9 dic; [filtro de emergencia](https://clickhouse.usecroma.com/api/stats?emergencia=1) 46 contratos por COP 5.330.975.374,65. Es una heurística textual, no una certificación. Devuelve agregados y listas recortadas (12 contratos y 10 proveedores observados), **no** todas las filas. Sin `as_of` verificable en esta respuesta. No reconstruir HHI ni historial a partir del top. La caché no es un SLA.
- **R · Colombia Compra Eficiente, respaldo separado**: [SECOP I](https://www.datos.gov.co/d/f789-7hwg) 436 UID, [SECOP II](https://www.datos.gov.co/d/jbjy-vk9h) 1.080 contratos. Dos consultas Socrata con sede Chocó y misma ventana: 1.526 filas menos 10 repeticiones idénticas = **1.516** únicas, con 1.516 enlaces. Huella local `18ac99389d237bde1bd753e2f6bba03655e5b6dcd4d2aa9924a1728b63f76f46`. La segunda escritura del mismo corte no cambió el total lógico. No sumar a Croma ni interpretar la diferencia como 36 contratos omitidos: primero cotejar ID por plataforma, estados, versiones y reloj de publicación. Entre las filas con fecha hay estados de proceso que no acreditan ejecución. La fuente directa no suministra la misma dimensión municipal.
- El detalle SECOP I de respaldo usa `uid,departamento_entidad,municipio_entidad,fecha_de_firma_del_contrato,cuantia_contrato,estado_del_proceso,ruta_proceso_en_secop_i`; II usa `id_contrato,departamento,ciudad,fecha_de_firma,valor_del_contrato,estado_contrato,urlproceso`. Reproducir con `pnpm exec tsx scripts/ingest-secop.ts --from 2026-08-10 --to 2026-12-12` (dos GET públicos, sin escritura; aborta por encima de 10.000 por plataforma). Solo `--write` en `vigia_secop` local. Consultar un único `batch` con `FINAL`. No promocionar a contratos analíticos sin resolver importes inicial/vigente, procedencia y DANE.

### Ejemplos mínimos

POST `/co/secop/contracts-search/v1` con cuerpo de búsqueda; cada fila posterior es una proyección de respuesta observada (no un JSON completo). Las dos últimas corresponden a particiones disjuntas; sustituir las fechas por los pares 10 ago–11 oct y 12 oct–12 dic.

```jsonl
{"department":"Chocó","from_date":"2026-08-10","to_date":"2026-12-12","page":1,"per_page":100,"sort":"recent"}
{"data":{"as_of":"2026-12-12T15:29:35.395Z","total":1000,"total_is_exact":false,"count":100}}
{"data":{"total":815,"total_is_exact":true,"count":100}}
{"data":{"total":665,"total_is_exact":true,"count":100}}
```

Campos observados de fila, contrato destacado y perfil histórico por contrato (no se publica el documento consultado):

```jsonl
{"portfolio_id":null,"entity_sector":null}
{"id":"secop_ii:CO1.PCCNTR.10216115","sign_date":"2026-11-25","value":32433527828,"kind":"Régimen especial"}
{"as_of":"2026-12-12T15:29:35.395Z","as_contractor":{"contracts":29,"first_contract_date":"2006-12-20","sanctions":0}}
```

GET de agregados, fila con contexto territorial faltante; GET con `?q=__no_matches_vigia_2211202678129`, HTTP 200 sin coincidencias. El segundo cero cuenta la selección vacía, **no** equivale a una consulta fallida.

```jsonl
{"name":"Sin municipio","contracts":158,"ipm":null,"amount_per_person":null}
{"summary":{"contracts":0,"amount":0,"first_date":null,"last_date":null}}
```

**429:** no se provocó ni se observó un 429 real. Fixture de transporte, no evidencia del proveedor: `{"status":429,"headers":{"Retry-After":"1"}}`. Verificar con un incidente autorizado si ocurre naturalmente; conservar solo código, espera y corte, no el cuerpo. No asumir que los reintentos son gratis.

## Matriz de viabilidad

Referencias: [catálogo Croma](https://api.croma.run/catalog) (versión observada 1.0.0), [OpenAPI](https://api.croma.run/openapi), guías [SECOP](https://docs.usecroma.com/guides/colombia/secop) y [DANE](https://docs.usecroma.com/guides/colombia/dane). En las tablas, rutas abreviadas para POST `https://api.croma.run/co/{familia}/{operación}/v1`, autenticación del lado del servidor. No todas las rutas se ingieren.

- **Búsquedas**: `data.results[]`, `page,per_page,count,total,total_pages,total_is_exact,as_of` según contrato del endpoint. SECOP: hasta 100 por página, horizonte truncable en 1.000; el cliente divide por firma. DANE: hasta 500. Detalles: una llamada por registro, `found:false` o nulo no prueba inexistencia. Informe de cuota observado en catálogo: 100 solicitudes/24 h para los servicios consultados. No es precio unitario, cuota contratada ni garantía de gratuidad. Verificar saldo antes de cada trabajo. No multiplicar límites por endpoint.
- **Tiempo**: cobertura colombiana potencial de SECOP I desde 2004 y II desde 2015 según guía/esquema; disponibilidad específica por conjunto, plataforma y fila. Guardar `as_of` cuando exista y fecha de consulta aparte; cadencia individual no garantizada. En contratos `updated_date` puede faltar y no se observó filtro para sincronizar por actualización. No garantizar que una fecha antigua esté reconciliada por actualizar solo la última semana.

|P0 SECOP · operación|Entrada mínima orientativa → grano y campos de salida|Utilidad / límites|
|---|---|---|
|R contracts-search|department, from_date, to_date, platform opcional → contrato `id` prefijado, `platform,process_id,entity_department,entity_city,sign_date,updated_date,status,modality,object,url`|Primero. `value` a firma según esquema, distinto de `additions_value,value_with_additions,invoiced_value,paid_value`. Sin precios de línea.|
|R contract-record|record_id → `found,contract.id,contract.provider_document`|Enriquecer un contrato identificado. No exponer documento. ID real II `secop_ii:CO1.PCCNTR.9851042`, ejemplo I `secop_i:26-13-14856220-13783971`.|
|E processes-search / process-record|department, from_date, to_date, awarded / record_id → proceso `id,notice_uid,base_price,awarded_value,modality,unique_responding_providers,published_date,url` / `found,process`|Convocatoria ≠ contrato; unir por proceso y plataforma, no por título.|
|R profile|document, per_section ≤25 → `found,supplier,as_contractor,as_entity`|Historial SECOP, no constitución legal. Secciones recortadas; priorizar solo para caso seleccionado.|
|E suppliers-search|document, active, department → proveedor `id,code,is_active,unspsc_code,registered_date`|Registro SECOP no sustituye RUES. No usar nombres como llave.|
|E bidders-search|process_id, platform → propuesta `id,process_id,score,awarded,published_date`|Verificar cobertura, lotes y oferentes únicos. No contar renglones como oferentes.|
|E awards-search|process_id, entity_nit, year → adjudicación `id,process_id,award_id,value,awarded_at,url`|Una adjudicación puede relacionarse con varios contratos.|
|E modifications-search|contract_id, platform → cambio `id,contract_id,kind,added_value,added_days,registered_date,url`|Separar adiciones de plazo de las de valor. No sumar dos veces el agregado del contrato.|
|E sanctions-search|provider_document, year → acto `id,resolution_number,published_date,final_date,url`|Validar identidad y vigencia, sin inferir inhabilidad.|
|E plans-search|year, department → plan `id,plan_id,version,total_budget,updated_date`|Presupuesto previsto; no acredita afectación ni desembolso.|

|Prioridad y fuente|Solicitud → grano / identificadores|Cobertura, frecuencia y condición de uso|
|---|---|---|
|P0 R/E dane/census-municipalities, dane/municipal-ipm|territory_code «27» → municipio `territory_code,department_code,year,population.total,households,dwellings.total,services.no_water,ipm,ipm_rural`|Contexto del año de medición, no padrón actual. Unir por código de 5 posiciones y contrastar edición. Nulos fuera de cobertura; no interpolar.|
|P0 [DANE DIVIPOLA MGN 2025](https://geoportal.dane.gov.co/mparcgis/rest/services/Divipola/Serv_DIVIPOLA_MGN_2025/FeatureServer)|GET capas 317/319 → `MPIO_CDPMP,DPTO_CCDGO` y polígonos|Edición geográfica, no serie de inversión; consulta reproducible en scripts/map-dane.py. Atribuir al DANE. Validar cambios respecto del directorio 2024 antes de cruzar nuevas unidades.|
|P1 E terridata/indicators-search, series, ranking|indicator_code + territory_code para serie → indicador, territorio, período, `series,as_of`|DNP, series según indicador. Solo contexto; comprobar unidad y año.|
|P1 E secop/process, contract, documents, document|notice_uid / contract_id / process_id y scope / document_id → expediente o documento individual|Bajo demanda; caché y acceso dependen de origen. Alto coste de inspección y riesgo de datos personales. No descargar en masa.|
|P1 E rues/entity-by-nit, entities-by-name; contraloria/fiscal-records|Búsqueda puntual por identificación válida; desambiguar con registro oficial|Requieren autorización, licencia y alcance verificados. En el control del reto **RUES y DIAN son simulados**, no conceptos oficiales.|
|P1 P UNGRD / planes de acción / SIIF / Fondo Milagro / SGR / SUI|Exigir convenio, proyecto y territorio; para ejecución, obligación, pago y período comparables|No se confirmó API, licencia, grano, cobertura o corte integrable de estos recursos. No consultar indiscriminadamente ni inferir que no existen. No califican.|

**Respaldo SECOP II, solo metadatos (E)**. Revisar ficha actual, cobertura, versión, identificadores y permisos antes de extraer filas. [Facturas](https://www.datos.gov.co/d/ibyt-yi2f): `id_contrato,id_pago,numero_de_factura,valor_total,estado,pago_confirmado`; [pagos](https://www.datos.gov.co/d/uymx-8p3j): `id_del_contrato,id_de_pago,fecha_real_de_pago`; [compromisos](https://www.datos.gov.co/d/skc9-met7): `id_contrato,identificador_item,valor_item`; [rubros](https://www.datos.gov.co/d/cwhv-7fnp): `id_contrato,identificador_unico,valor_actual`; [ubicaciones](https://www.datos.gov.co/d/gra4-pcp2): `id_contrato,ubicacion`. Verificar cardinalidad antes de unir: preagregar por contrato y evento o se multiplican los montos. Ni una programación ni un compromiso equivalen a un giro.

## Evidencia para cada señal

Referencia: `src/lib/risk.ts`. Las entradas pendientes van como **null**; con menos de 60 % del peso aplicable evaluado no hay puntaje. No confundir fórmula disponible con evidencia cargada.

|Señal|Evidencia necesaria|Uso hoy|
|---|---|---|
|priceDeviationBps|Renglón de oferta/estudio de mercado SECOP, orden TVEC o SIPSA DANE solo para producto, plaza y unidad aplicables. Exigir documento y página, UNSPSC, ficha, unidad, cantidad, precio explícito, tributos, flete, territorio y fecha. Al menos tres referencias independientes según pricing.ts.|P: sin fuente unitaria completa ni API TVEC/SIPSA verificada. Nunca dividir importe global.|
|recordedSanctions|profile.as_contractor.sanctions y verificación del acto con sanctions-search|R: solo perfil puntual al corte, no generalizable.|
|bids|process.modality, unique_responding_providers y bidders por proceso/lote|E: solo competitivo y con cobertura probada.|
|hhi|Contratos no duplicados por proveedor identificado, `value`, territorio y período homogéneos; suma de participaciones al cuadrado|P: no con un top o una ventana parcial.|
|amendmentBps|`additions_value/value` sobre inicial positivo, conciliar `kind,added_value` por modificación|E: falta conciliación por contrato.|
|overpaid|`paid_value,invoiced_value` y fechas de facturas/pagos con anticipos, anulaciones, notas y corte conciliados|P: no concluir a partir de un monto contractual.|

## Ingesta y conexión controlada

Conservar administración, carga y lectura como identidades distintas. Preparar las tablas de [ClickHouse](CLICKHOUSE.md) fuera de Vercel. Lectura con `pnpm exec tsx scripts/cloud-check.ts` solo después de comprobar el plan Cloud y permisos. El inventario no reemplaza la conciliación de las ventanas ni la prueba [Preview](VIGIA_CLOUD.md). Sin garantía de saldo, quedarse en modo público.

```sh
# Sin clave, sin escrituras, sin consultas
pnpm ingest --department Chocó --from 2026-08-10 --to 2026-12-12
node --import tsx --test tests/ingest.test.ts
# SOLO con autorización, cuota y destino privado ya verificados
pnpm ingest --department Chocó --from 2026-08-10 --to 2026-12-12 --execute --confirm-db vigia --max-requests 25
```

- Variables privadas `CLICKHOUSE_URL, CLICKHOUSE_DATABASE, CLICKHOUSE_USER, CLICKHOUSE_PASSWORD, CROMA_API_KEY`. No pasar claves por la CLI. Confirmar el nombre real de la base. El cargador rechaza demo, staging SECOP, departamentos mezclados y ejecución en Vercel. Un departamento por base del esquema actual para evitar cruces por homónimos. Empezar con Chocó y ampliar uno a uno solo tras validar alcance y cobertura.
- Presupuesto explícito: 1–100 intentos **por trabajo, incluidas reanudaciones**, no por clave ni por organización. Ejemplo teórico del corte observado: 2 DANE + 1 sondeo + 9 + 7 páginas SECOP = 19 solicitudes sin reintentos. No ejecutar trabajos concurrentes. Una solicitud activa, 15 s de espera, como máximo dos reintentos transitorios con jitter; se respeta Retry-After o se detiene si excede 15 s.
- Estado privado en `~/.config/vigia/ingest/`, por destino, departamento y fechas; se reserva el intento antes de llamar. Repetir el mismo comando reanuda, no renueva el cupo. Ampliar el tope solo con autorización. `--refresh` inicia otro trabajo y presupuesto; no usar para eludir cuotas. Por defecto siete días móviles de firma colombiana, máximo 366. Para correcciones tardías revisar rangos históricos explícitos. No detecta bajas por desaparición de filas.
- Revisar `state` y `windows` (total esperado, exactitud, leídas, aceptadas, página siguiente, asOf). `running` no es éxito. `partial` por tope de un día, presupuesto, deriva o cuarentena; `error` por escritura, transporte o esquema. Código 2 para trabajo no completo y 1 si no inicia. No publicar parciales. Fecha local `checked` no equivale a actualización de origen. Faltantes de firma, clave o valor quedan fuera; cuarentena con conteos por ventana/página, sin payload. En columnas Float64 no anulables del esquema legado se usa NaN para adiciones o coordenadas desconocidas: filtrar con `isFinite`, no sustituir por cero.
- La clave incluye plataforma; versionado por hash y fecha de modificación disponible en el checkpoint. Al reintentar un lote tras un corte puede haber filas físicas repetidas: consultar `contracts FINAL` y `municipalities FINAL` en ReplacingMergeTree. El esquema de tablero no es un historial de cambios. Medir `requests,bytes,rowsPerSecond,writes,duplicates,rejected`; bytes de respuesta decodificados y velocidad de escrituras de contratos sobre toda la ejecución. `allowanceRemaining` procede de la cabecera si existe; `costCOP:null` significa coste no acreditado, no gratuidad.


> Estado vigente y criterios de cierre: [ESTADO.md](ESTADO.md). Los resultados de pruebas anteriores corresponden a su corte histórico, no certifican cambios posteriores.

Captura nacional DANE: [NECESIDADES.md](NECESIDADES.md). SECOP II Facturas (`ibyt-yi2f`) y Plan de pagos (`uymx-8p3j`) son candidatos #39, aún no integrados como movimientos conciliados.
