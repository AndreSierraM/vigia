# Especialización y diseño de plataforma — decisiones de producto

## Dirección de producto vigente (issues #14–#18)

**Vigía es una plataforma especializada en inteligencia territorial y control previo del gasto de emergencia.** Su misión es proteger la capacidad de respuesta de la población afectada, no clasificar gobiernos como corruptos. Alcance nacional, piloto verificable en Chocó; cobertura explícita por fuente y territorio.

- Explorar: mapa nacional como entrada, con necesidades, actores, contratación y señales; clic a expediente y evidencia. Sin login para datos públicos.
- Verificar: una acción contextual para evaluar proveedor, precio, rubro, cupo y coordinación; registrar asignación, factura y recibido, y bloquear o autorizar dentro de una sesión de demostración auditable. No es un giro real.
- Metodología: fuentes, fechas, cobertura, reglas, score desglosado, limitaciones y mecanismo de corrección. No inferir fraude de un score.

Usuario principal: coordinador de emergencia y responsable financiero. Ciudadanía, periodistas y organismos de control consultan una versión pública minimizada. La coordinación 4W permite descubrir solapamientos entre actores sin presumir duplicidad. Mapa interactivo MapLibre/DIVIPOLA y motores SQL/TypeScript reutilizan el núcleo existente. Nada de ERP, chatbot genérico ni herramientas aisladas. La IA ayuda a extraer y clasificar con evidencia; las reglas determinísticas deciden. DIAN/RUES simulados conforme al reto. No declarar cobertura nacional, transacciones, integración o alertas reales antes de verificar.

Orden de implementación: #2–#4 datos, #5–#8 inteligencia y evidencia, #9–#10 control e IA, #11–#12 mapa/producto, #14–#18 requisitos transversales desde el inicio, #13 validación/release. [Épica #1](https://github.com/AndreSierraM/vigia/issues/1).

## Benchmark verificado, 12 de diciembre de 2026

- [SECOP II](https://www.colombiacompra.gov.co/secop/secop-ii): contratación transaccional; Vigía complementa, no reemplaza.
- [MapaInversiones DNP](https://mapainversiones.dnp.gov.co/Home/AcercaDeMapaInversiones) y [BID](https://www.iadb.org/es/temas/modernizacion-del-estado/mapainversiones): mapa, seguimiento y control social ya existen; el mapa no es por sí solo innovación.
- [Transparencia Reconstruye](https://transparenciacolombia.org.co/transparencia-reconstruye/): seguimiento a los recursos del sismo; fuente de contraste, no asumir identificadores comunes.
- [OCP red flags](https://www.open-contracting.org/es/resources/red-flags-in-public-procurement-a-guide-to-using-data-to-detect-and-mitigate-risks/) y [Cardinal](https://cardinal.readthedocs.io/en/latest/cli/indicators/): referencia de indicadores y condiciones de elegibilidad. No portar toda la biblioteca ni calcular señales sin datos.
- [OCHA 3W/4W](https://knowledge.base.unocha.org/wiki/spaces/imtoolbox/pages/214499412): coordinación por organización, actividad y lugar/periodo; presencia no equivale a entrega.
- [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/): motor WebGL; evaluar GeoJSON simplificado antes de PMTiles.
- [OCDS calidad](https://standard.open-contracting.org/latest/es/guidance/publish/quality/): cobertura y calidad como parte visible del producto.

La hipótesis diferencial es unir estas capacidades en una decisión preventiva auditable para una emergencia multiactor. No se afirma novedad mundial ni que los servicios existentes carezcan de controles.

## Jobs y arquitectura de información

| Usuario | Necesidad | Resultado |
|---|---|---|
| Coordinador | Priorizar necesidades y evitar solapamientos | Mapa 4W y cobertura |
| Financiero | Saber si puede asignar o autorizar | Pasaporte y reglas con motivo |
| Receptor | Acreditar entrega | Soporte asociado a la asignación |
| Ciudadano/veedor | Entender dónde va el dinero y cómo comprobarlo | Expediente público con fuentes |

Desktop: header compacto (Vigía, emergencia/corte, búsqueda, Verificar compra), mapa central con leyenda, panel territorial lateral, detalle contextual enlazable. Móvil: mapa/lista y página de detalle; teclado y contraste AA. Navegación Explorar / Verificar / Metodología. Hueso #F5F6F1, tinta #192C27, verde #174B40, ámbar revisión, rojo bloqueo, gris no datos. Reusar Geist, Tailwind 4. No hero gigante, métricas decorativas, dashboards redundantes ni mapas de riesgo sin cobertura.

## Definition of value

En <=3 acciones encontrar municipio y evidencia; en <=2 abrir verificación desde contexto. Medir tiempo de decisión, importe autorizado con soportes, rechazos correctos, cobertura y frescura. Medir en pruebas, no prometer resultados. El producto debe demostrar proveedor, cupo dinámico, asignación, factura duplicada, recibido y bloqueo/resolución en 90s. No afirmar ahorro fiscal real. Usar datos de prueba para operación y datos reales para evidencia claramente separados.

## Trabajo pendiente

Issues #14 especialización, #15 diseño, #16 4W, #17 metodología y revisión, #18 adopción. Los issues no son implementación. La interfaz actual aún no tiene mapa nacional ni flujo persistente, y no hay verificación de build/deploy en esta entrega.


> Estado vigente y criterios de cierre: [ESTADO.md](ESTADO.md). Los resultados de pruebas anteriores corresponden a su corte histórico, no certifican cambios posteriores.

La evolución de grafos #31/#36/#37/#41/#42 complementa el atlas; no implica nueva base de grafos ni vínculo probado con recuperación.
