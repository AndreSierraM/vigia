# Interfaz de Vigía · piloto de Chocó

La consulta se abre sin cuenta ni documentos. **Mapa** muestra contratación por sede de la entidad. **Expedientes** permite comprobar objeto, firma, entidad y valor. **Método** identifica fuentes, fechas, alcance y límites. «Verificar compra» es una acción aparte, local y voluntaria: ni el mapa público ni una ficha de SECOP muestran propuestas ficticias.

## Cómo explorar

Mapa, Expedientes y Método son vistas separadas: solo Mapa monta la cartografía y solo Expedientes muestra resultados o una ficha. Método explica el corte y las fuentes sin consultar Croma para renderizar. La navegación conserva el estado válido del mapa, pero descarta el ID al cambiar de vista. Los enlaces antiguos con `vista=expedientes`, `#hallazgos` y `#metodologia` conducen a su vista equivalente.

- En escritorio, el mapa ocupa la zona principal; el panel contiguo muestra el territorio, la medida y sus acciones. En móvil, «Lista y detalle» abre un diálogo desde abajo. La tabla territorial sigue disponible en «Series semanales, modalidades y municipios».
- La búsqueda pública sugiere términos permitidos, incluso cuando se escriben sin tilde. Escribir o usar las flechas no dispara peticiones; Enter o tocar la sugerencia aplica el tema en la vista actual. Escape cierra las sugerencias. La consulta directa de base propia admite texto de objeto o entidad. No escribas nombres personales, direcciones ni documentos: la validación preventiva no identifica todos los datos privados.
- **ID** cambia a un campo para referencias canónicas, por ejemplo `secop_ii:CO1.PCCNTR.9851042`. No se envía el código como texto al origen. Se busca en la muestra filtrada; si la referencia no aparece, eso no prueba que el contrato no exista. Solo la base de prueba local puede localizar una referencia sintética fuera de esa muestra.
- **Filtros** reúne municipio de Chocó, modalidad y mención de emergencia. Los cambios se aplican al confirmar. Puedes retirar cada selección o limpiar todas. No se simulan filtros por fecha, rubro, actor, rango de valor ni estado. La fuente compartida ofrece hasta 12 contratos de mayor valor, sin cursor; filtrar vuelve a consultar el agregado, no recorta esas doce filas.
- La URL conserva `panel` (vista), `municipio`, `modalidad`, `emergencia`, `q`, `id`, `mapa`, `divipola`, `capa`, `comparar`, `encuadre` y `vista` cuando corresponden. Cambiar la sede por selector descarta el encuadre y las selecciones territoriales incompatibles, no la capa. Las respuestas públicas no reciben la cámara ni el identificador en los filtros enviados a Croma.
- El aviso de fuente distingue captura, consulta y fecha de firma. Una captura de contingencia se indica en pantalla. Si caduca y no responde el origen, hay un mensaje de error, no un resultado vacío. Consulta [límites y respaldo](AGGREGATE_CACHE.md).
- La ficha pública es imprimible y tiene su propia descarga JSON. El historial de compra de prueba está separado. No se mezclan los datos del proveedor, una factura ni un veredicto con datos SECOP.

## Diseño y accesibilidad

Los estados de carga se anuncian por vista sin inventar datos. El movimiento al bajar por una lista es progresivo: no requiere JavaScript, no altera el foco y se desactiva con movimiento reducido. El detalle del contrato se puede imprimir sin la navegación lateral.

Se reutilizan shadcn/ui y Base UI: Button, Toggle, InputGroup, Dialog, Popover y Command. El mapa ofrece alternativa SVG y controles de teclado. El panel móvil y los filtros usan diálogo con cierre por Escape. Las señales se explican con texto; gris no significa cero. No se ha certificado conformidad WCAG. Ver [revisión visual](VISUAL_REVIEW.md) y [criterios de producto](PLATFORM.md).

## Verificación histórica de la interfaz anterior · 12 dic 2026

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

## Verificador de compra editable
El flujo ya no se limita a botones demoStep: cantidad, precio, actor, rubro y proveedor alimentan el mismo ledger. El escenario 4W de agua calcula el saldo de necesidad, permite ajustar cantidad y cuenta reservas previas; el comparador usa únicamente tres referencias sintéticas, con límites de comparabilidad existentes. Las reservas tienen ID propio y la factura XML o introducida se concilia con la reserva seleccionada; recibido y autorización se registran por factura. Los aportes y topes se pueden modificar con el motor existente. La operación sigue aislada en memoria y no verifica DIAN/RUES reales. El expediente SECOP sigue siendo contexto, no se mezcla con el escenario. Persistencia y evidencia Croma real permanecen en #24/#28; no afirmar integración o build/deploy sin prueba.


> Estado vigente y criterios de cierre: [ESTADO.md](ESTADO.md). Los resultados de pruebas anteriores corresponden a su corte histórico, no certifican cambios posteriores.

Atlas, expedientes y método son vistas separadas. El contexto DANE se carga por departamento con caché de cinco minutos, error y reintento; el grafo se abre bajo demanda. Ver [NECESIDADES.md](NECESIDADES.md).
