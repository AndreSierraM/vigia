# Estado verificable de Vigía · 12 de diciembre de 2026

Corte auditado: `070fed81ec0ed707df377409358b768e87ebf003` y correcciones de esta entrega. Este documento prevalece sobre descripciones históricas de implementación; los informes de pruebas conservan sus fechas y no certifican nuevos commits.

## Qué está en main
- Producto: atlas, expedientes y método en vistas separadas; simulación voluntaria de control previo en la sesión. No hay giro real ni persistencia transaccional multiusuario.
- Contratación: origen compartido Croma, piloto Chocó; corte histórico de 1.480 contratos documentado en CANONICAL. El alcance geográfico es sede de entidad, no ejecución. Otros departamentos requieren ingesta y reconciliación.
- DANE: captura de 1.122 unidades censales 2018, 57 observaciones por unidad (63.954 filas previstas en v1_indicators, incluyendo nulos); cortes CNPV 2026-10-10 e IPM 2026-12-04. Cinco capas y panel de necesidades, API /api/v1/necesidades por departamento, carga SQL explícita. No son daños de 2026. No promediar IPM municipal para departamento. Crosswalk pendiente de certificar.
- Expedientes: cinco capturas, cuatro perfiles identificados y un consorcio no resuelto. Grafo de relaciones documentadas por entidad/proveedor, carga visual diferida, lista y evidencia. No se han acreditado subcontratos, facturas individuales ni pagos ejecutados. Los totales de SECOP no equivalen a movimientos conciliados.
- Score: 60% mínimo de cobertura. Incluso 0/0 reportado sin conciliación documental no evalúa la señal de sobrepago; el caso directo con sanciones verificadas conserva 10/90 (11,1%) y sin puntaje. No reducir umbral ni imputar nulos.
- ClickHouse: esquemas canónicos y snapshots, lectura acotada, ingesta DANE y worker privado implementados; carga Cloud, credenciales de mínimo privilegio y reconciliación real pendientes (#19). Capturas del repositorio no son persistencia Cloud.
- Fuentes del terremoto: PAE/EDANPRI y SGC por integrar con documento, versión, territorio, sector y unidad (#35). DANE no acredita causalidad ni habilita arista contrato-necesidad.

## Backlog auditado
42 issues a inicio de auditoría: 14 cerrados y 28 abiertos. Se cerraron #7 y #8 con alcance explícito; resultado: 16 cerrados, 26 abiertos. Prioridad: #19 (conexión), #3/#4/#23/#24/#34 (datos), #35/#33/#39/#40 (evidencia), #5/#6/#17/#30/#32 (motores), #26/#31/#36–38/#41/#42 (exploración y grafos), #13/#18/#29 (validación/adopción). #7/#8 cerrados: capacidades de comparación y perfil implementadas; extracción y operación completa permanecen en #24/#30/#33. Ver [estado vivo de issues](https://github.com/AndreSierraM/vigia/issues).

## Validación de esta entrega
Revisión de código y commits por GitHub. Búsqueda Croma UNSPSC V1.72141119, Chocó, 2025-01-01 a 2026-12-12: 7 contratos exactos, sin campos de cantidad o precio unitario; no se declara sobrecosto. El entorno de auditoría no pudo clonar el repo por DNS; no se certifica pnpm build, lint, suite integral ni despliegue. Ver [RELEASE_CHECKS](RELEASE_CHECKS.md). Ningún secreto ni operación real se escribió.


## Resultado por issue abierto

| Issue | Estado auditado | Condición de cierre |
|---|---|---|
| #1 | Épica parcial | Gates y ciclo integral verificados |
| #3 | Ingesta incremental implementada parcialmente | Carga real, cobertura, cuotas y reconciliación |
| #4 | Modelo canónico y pruebas históricas | Backfill real y crosswalk, conciliación de fuente |
| #5 | Clasificación asistida y DANE | Revisión anotada y evidencia PAE/EDAN |
| #6 | Motor explicable | Features reales suficientes y calibración |
| #13 | Checks históricos | Build y benchmark del nuevo HEAD + Cloud |
| #17 | Método y revisión en dominio | Corrección persistente y revisión humana |
| #18 | Plan de adopción | Piloto y aceptación de roles y demo |
| #19 | Bloqueo de acceso | Cloud existente, roles mínimos y prueba HTTPS |
| #23 | Contexto DANE nacional; SECOP Chocó | Segundo departamento real reconciliado |
| #24 | Worker y snapshots | Persistencia real, cuotas y reintentos completos |
| #26 | Filtros básicos | Búsqueda/paginación fuera de destacados |
| #29 | Gate histórico | Validar nuevo flujo y medir demo actual |
| #30 | Señales parciales | Completar features y snapshot de score |
| #31 | Grafo básico | Expansión, tipos y subcontratos documentados |
| #32 | Diseño y agregados iniciales | Cohorte completa, HHI, plan SQL y benchmark |
| #33 | Ausencia de comparables documentada | Extraer documentos con evidencia |
| #34 | Captura nacional y API | Carga SQL real y correspondencia territorial |
| #35 | Fuentes identificadas | Extracción EDAN/PAE/SGC verificable |
| #36 | Diseño del grafo territorial | Aristas evento-necesidad-proyecto verificadas |
| #37 | Lectura acotada inicial | Índices adyacencia, dedup, EXPLAIN y rendimiento |
| #38 | UX parcial | Tres tareas y revisión móvil/teclado |
| #39 | Fuentes candidatas | Facturas/pagos con linaje y cobertura |
| #40 | Guardia de scoring corregida | Conciliación completa por movimiento y corte |
| #41 | Grafo contractual navegable | Inspector financiero y expansión con soportes |
| #42 | Gate pendiente | Seguridad, exactitud, benchmark y E2E del grafo |

Validación focal: TypeScript estricto y ocho aserciones del módulo financiero con blob verificado aprobadas; detalle en RELEASE_CHECKS. Suite global y despliegue no comprobados en este entorno.
