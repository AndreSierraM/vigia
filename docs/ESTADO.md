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
42 issues a inicio de auditoría: 14 cerrados y 28 abiertos. Prioridad: #19 (conexión), #3/#4/#23/#24/#34 (datos), #35/#33/#39/#40 (evidencia), #5/#6/#17/#30/#32 (motores), #26/#31/#36–38/#41/#42 (exploración y grafos), #13/#18/#29 (validación/adopción). #7/#8: capacidades de comparación y perfil implementadas; extracción y operación completa permanecen en #24/#30/#33. Ver [estado vivo de issues](https://github.com/AndreSierraM/vigia/issues).

## Validación de esta entrega
Revisión de código y commits por GitHub. Búsqueda Croma UNSPSC V1.72141119, Chocó, 2025-01-01 a 2026-12-12: 7 contratos exactos, sin campos de cantidad o precio unitario; no se declara sobrecosto. El entorno de auditoría no pudo clonar el repo por DNS; no se certifica pnpm build, lint, suite integral ni despliegue. Ver [RELEASE_CHECKS](RELEASE_CHECKS.md). Ningún secreto ni operación real se escribió.
