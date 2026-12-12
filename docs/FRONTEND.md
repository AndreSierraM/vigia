# Interfaz de Vigía · piloto de Chocó

El flujo público no pide cuenta ni carga de archivos. El flujo de control es una demostración local con proveedores de prueba. No se aplica el veredicto sintético a un proveedor SECOP.

## Estructura

- **Escritorio:** cabecera con Vigía, Explorar, Metodología y Verificar compra. Solo hay un evento; «Ver corte» indica fecha de consulta y ausencia de fecha de actualización. Filtros, resumen, [mapa y lista lateral](MAPA.md), expedientes de mayor valor, tablas desplegables y metodología. La geografía es nacional; los datos analíticos son del piloto, por sede de la entidad.
- **Móvil:** cabecera en dos filas, filtros en varias líneas, mapa y lista en columna. El expediente es una sección enlazable. El verificador se abre desde abajo; solo las tablas anchas se desplazan lateralmente.
- **Accesibilidad:** fondo hueso #F5F6F1, texto #192C27, primario #174B40, ámbar para revisión y rojo para bloqueo. Foco visible, estados con texto, selección con Enter o Espacio, acceso directo a evidencia, diálogo shadcn/Base UI con retorno de foco y Escape. La tabla territorial ofrece una alternativa al mapa. Falta auditoría WCAG completa con lector de pantalla.
- **Estados:** carga con mensaje, fuente ausente con reintento sin sustituir cifras, filtros vacíos con enlace para despejarlos, cobertura insuficiente sin puntaje, fuente de demostración etiquetada. Los importes agregados no representan pagos.
- **URL:** `/?municipio=QUIBDO#hallazgos` conserva la consulta pública; `id` identifica un expediente dentro de sus destacados. No se reenvían identificadores o documentos al origen público. El texto de búsqueda solo se remite al confirmar y debe ser público: el filtro preventivo de contactos y números no detecta todas las formas de datos personales.
- **Exportación:** ficha pública imprimible y descargable con alcance, señales, cobertura y fuente. El historial de prueba se descarga por separado, excluye documentos, CUFE e identificadores de factura y se pierde al recargar. Los filtros no exportan ese historial.

- **Primitivos:** el verificador reutiliza Dialog, Button e Input. Los filtros usan Button, InputGroup, Popover con Command y Toggle. No se añadió otro sistema UI. La verificación 4W se calcula en servidor con datos sintéticos; no se serializa el catálogo nacional de códigos en el diálogo.

## Verificación local · 12 dic 2026

Recorrido automatizado con Next.js en modo producción, Croma público y Chromium sin interfaz gráfica. No es un estudio con personas ni una prueba de Vercel o de una instancia ClickHouse propia.

1. Teclado: Ver Chocó → Quibdó → Ver evidencia. Se abrió la lista filtrada en tres acciones; un paso adicional mostró el expediente del contrato seleccionado.
2. En el expediente: Verificar compra en una acción. Reserva de $48 M y solicitud adicional de $15 M: bloqueo por cupo. En 390 × 844 ni la página ni el diálogo presentaron desbordamiento horizontal.
3. Carga local de `public/factura-simulada.xml`, conciliación, bloqueo de la autorización antes del recibido, posterior autorización de prueba y Escape con retorno de foco. Sin errores de página registrados en esta ejecución.

### Rendimiento observado, no SLA

Servidor local recién arrancado sobre una compilación ya preparada. El origen compartido podía estar en caché incluso en la primera llamada. Filtro `emergencia=1`; ficha del primer contrato destacado. Tras una primera lectura HTTP por ruta, 20 solicitudes secuenciales por ruta con lectura completa del JSON y percentil por rango más cercano.

| Ruta | Primera lectura (ms) | p50 (ms) | p95 (ms) |
| --- | ---: | ---: | ---: |
| /api/stats | 53,68 | 2,95 | 7,07 |
| /api/v1/stats | 4,21 | 2,30 | 3,87 |
| /api/v1/passport | 17,04 | 2,09 | 4,37 |

El agregado almacenado reportó 10.390 filas leídas y 19 ms de motor, no por cada acierto de caché. Antes de migrar el diálogo y añadir MapLibre, el SVG inicial apareció a los 457 ms en una navegación local; no es un percentil. JavaScript inicial de / según Next: 726.308 bytes sin comprimir y 227.596 bytes gzip por suma de fragmentos. Cartografía: Colombia 63.517 bytes (23.250 gzip), Chocó 40.178 bytes (15.487 gzip). Las cifras corresponden a esta compilación, no a una garantía de red.

Quedan por medir la caché realmente fría, el servicio remoto, el costo de créditos e ingestión, los bytes de consulta y la memoria de servidor. No se justifican proyecciones SQL ni vistas materializadas sin medir el costo y reconciliar actualizaciones.

## Evolución aprobada

## Dirección de producto vigente (issues #14–#18)

**Vigía es una plataforma especializada en inteligencia territorial y control previo del gasto de emergencia.** Su misión es proteger la capacidad de respuesta de la población afectada, no clasificar gobiernos como corruptos. Alcance nacional, piloto verificable en Chocó; cobertura explícita por fuente y territorio.

- Explorar: mapa nacional como entrada, con necesidades, actores, contratación y señales; clic a expediente y evidencia. Sin login para datos públicos.
- Verificar: una acción contextual para evaluar proveedor, precio, rubro, cupo y coordinación; registrar asignación, factura y recibido, y bloquear o autorizar dentro de una sesión de demostración auditable. No es un giro real.
- Metodología: fuentes, fechas, cobertura, reglas, score desglosado, limitaciones y mecanismo de corrección. No inferir fraude de un score.

Usuario principal: coordinador de emergencia y responsable financiero. Ciudadanía, periodistas y organismos de control consultan una versión pública minimizada. La coordinación 4W permite descubrir solapamientos entre actores sin presumir duplicidad. Mapa interactivo MapLibre/DIVIPOLA y motores SQL/TypeScript reutilizan el núcleo existente. Nada de ERP, chatbot genérico ni herramientas aisladas. La IA ayuda a extraer y clasificar con evidencia; las reglas determinísticas deciden. DIAN/RUES simulados conforme al reto. No declarar cobertura nacional, transacciones, integración o alertas reales antes de verificar.

Orden de implementación: #2–#4 datos, #5–#8 inteligencia y evidencia, #9–#10 control e IA, #11–#12 mapa/producto, #14–#18 requisitos transversales desde el inicio, #13 validación/release. [Épica #1](https://github.com/AndreSierraM/vigia/issues/1).

La página actual es una base visual y no el diseño final. #15 define mapa-first y #11 implementa la geografía; #12 integra la navegación. No añadir landing promocional como requisito de acceso. Ver [PLATFORM.md](PLATFORM.md).


## Verificador de compra editable
El flujo ya no se limita a botones demoStep: cantidad, precio, actor, rubro y proveedor alimentan el mismo ledger. El escenario 4W de agua calcula el saldo de necesidad, permite ajustar cantidad y cuenta reservas previas; el comparador usa únicamente tres referencias sintéticas, con límites de comparabilidad existentes. Las reservas tienen ID propio y la factura XML o introducida se concilia con la reserva seleccionada; recibido y autorización se registran por factura. Los aportes y topes se pueden modificar con el motor existente. La operación sigue aislada en memoria y no verifica DIAN/RUES reales. El expediente SECOP sigue siendo contexto, no se mezcla con el escenario. Persistencia y evidencia Croma real permanecen en #24/#28; no afirmar integración o build/deploy sin prueba.
