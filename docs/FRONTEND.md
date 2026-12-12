# Dirección visual y experiencia de Vigía

La interfaz es un bien público cívico, no un ERP. La página inicial presenta la propuesta de valor, un control previo opcional y el observatorio conectado a Croma/ClickHouse. Una identidad tipográfica, fondo hueso, verde profundo y superficies blancas; sin gradientes, gráficos decorativos ni navegación administrativa. Las cifras siempre proceden de Stats; no se presentan indicadores de corrupción. Los filtros comparten URL y se aplican mediante una única consulta explícita, para no disparar peticiones por pulsación.

El pasaporte de gasto del frontend es una demostración interactiva que usa evaluate() y permite editar compromiso, importe solicitado y factura, ver congelación y saldo, y alternar comprobaciones simuladas. No es todavía un expediente transaccional ni una certificación oficial. Un contrato SECOP opcional aporta contexto, no se atribuyen las comprobaciones sintéticas a su proveedor.

Siguiente incremento: completar registro de actores y compromisos, reserva real dentro de una sesión de demo, lectura de documentos, detección de duplicidad desde el registro, referencias Croma verificables y exportación de expediente minimizado. No confundir esta entrega visual con cumplimiento total del reto. Sin nueva infraestructura ni librerías para la capa visual.


## Evolución aprobada

## Dirección de producto vigente (issues #14–#18)

**Vigía es una plataforma especializada en inteligencia territorial y control previo del gasto de emergencia.** Su misión es proteger la capacidad de respuesta de la población afectada, no clasificar gobiernos como corruptos. Alcance nacional, piloto verificable en Chocó; cobertura explícita por fuente y territorio.

- Explorar: mapa nacional como entrada, con necesidades, actores, contratación y señales; clic a expediente y evidencia. Sin login para datos públicos.
- Verificar: una acción contextual para evaluar proveedor, precio, rubro, cupo y coordinación; registrar asignación, factura y recibido, y bloquear o autorizar dentro de una sesión de demostración auditable. No es un giro real.
- Metodología: fuentes, fechas, cobertura, reglas, score desglosado, limitaciones y mecanismo de corrección. No inferir fraude de un score.

Usuario principal: coordinador de emergencia y responsable financiero. Ciudadanía, periodistas y organismos de control consultan una versión pública minimizada. La coordinación 4W permite descubrir solapamientos entre actores sin presumir duplicidad. Mapa interactivo MapLibre/DIVIPOLA y motores SQL/TypeScript reutilizan el núcleo existente. Nada de ERP, chatbot genérico ni herramientas aisladas. La IA ayuda a extraer y clasificar con evidencia; las reglas determinísticas deciden. DIAN/RUES simulados conforme al reto. No declarar cobertura nacional, transacciones, integración o alertas reales antes de verificar.

Orden de implementación: #2–#4 datos, #5–#8 inteligencia y evidencia, #9–#10 control e IA, #11–#12 mapa/producto, #14–#18 requisitos transversales desde el inicio, #13 validación/release. [Épica #1](https://github.com/AndreSierraM/vigia/issues/1).

La página actual es una base visual y no el diseño final. #15 define mapa-first y #11 implementa la geografía; #12 integra la navegación. No añadir landing promocional como requisito de acceso. Ver [PLATFORM.md](PLATFORM.md).
