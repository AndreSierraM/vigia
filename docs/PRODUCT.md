# Producto — Vigía

## Tesis

Cada peso, antes de girarlo. Herramienta de control previo para una entidad que administra recursos de emergencia de varios actores. En lugar de sumar contratos después del hecho, registra una intención de gasto, comprueba sus condiciones y solo habilita la autorización cuando cumple las reglas.

## Usuarios

Usuario primario: responsable financiero de una alcaldía o entidad ejecutora; necesita conocer el cupo disponible y aprobar compras rápidamente. Usuario operador: compras/logística registra necesidad y proveedor. Coordinador: confirma compromisos y ajusta topes. Revisor: comprueba factura y recibido. Organismo de control: consulta evidencia e historial. Ciudadanía/donantes: consulta agregados públicos. El primer piloto es Chocó, sin depender de adopción nacional ni de integración bancaria.

## Dirección de producto vigente (issues #14–#18)

**Vigía es una plataforma especializada en inteligencia territorial y control previo del gasto de emergencia.** Su misión es proteger la capacidad de respuesta de la población afectada, no clasificar gobiernos como corruptos. Alcance nacional, piloto verificable en Chocó; cobertura explícita por fuente y territorio.

- Explorar: mapa nacional como entrada, con necesidades, actores, contratación y señales; clic a expediente y evidencia. Sin login para datos públicos.
- Verificar: una acción contextual para evaluar proveedor, precio, rubro, cupo y coordinación; registrar asignación, factura y recibido, y bloquear o autorizar dentro de una sesión de demostración auditable. No es un giro real.
- Metodología: fuentes, fechas, cobertura, reglas, score desglosado, limitaciones y mecanismo de corrección. No inferir fraude de un score.

Usuario principal: coordinador de emergencia y responsable financiero. Ciudadanía, periodistas y organismos de control consultan una versión pública minimizada. La coordinación 4W permite descubrir solapamientos entre actores sin presumir duplicidad. Mapa interactivo MapLibre/DIVIPOLA y motores SQL/TypeScript reutilizan el núcleo existente. Nada de ERP, chatbot genérico ni herramientas aisladas. La IA ayuda a extraer y clasificar con evidencia; las reglas determinísticas deciden. DIAN/RUES simulados conforme al reto. No declarar cobertura nacional, transacciones, integración o alertas reales antes de verificar.

Orden de implementación: #2–#4 datos, #5–#8 inteligencia y evidencia, #9–#10 control e IA, #11–#12 mapa/producto, #14–#18 requisitos transversales desde el inicio, #13 validación/release. [Épica #1](https://github.com/AndreSierraM/vigia/issues/1).

## Experiencia mínima

Mapa con datos reales y cobertura explícita, filtros, indicadores de revisión y enlaces SECOP; evaluación preventiva con registro acumulado dentro de sesión demo. No introducir una bandeja administrativa como navegación principal. El público inicial incluye ciudadanos, periodistas, analistas de contratación y funcionarios; la operación preventiva está destinada a estos últimos.

## Diseño

Estilo cívico/editorial, no dashboard genérico: fondo hueso #F5F6F1, superficie blanca, tinta #192C27, verde profundo #174B40, bordes #DCE2D9, rojo reservado para bloqueos y ámbar para revisión. Reutilizar Geist y Tailwind 4. Jerarquía tipográfica clara, importes tabulares COP, etiquetas visibles, accesibilidad por teclado y estados que no dependan exclusivamente del color. Desktop mapa y panel de evidencia lateral; móvil mapa/lista y detalle accesible. Evitar gradientes, glassmorphism, exceso de tarjetas y gráficos sin decisión.

La página debe indicar qué patrones merecen revisión. El detalle responde si cumple, por qué, cuánto queda y qué falta.

## Alcance

MVP hackathon: observatorio automático y control previo opcional, datos operativos de ejemplo declarados, cupos, proveedor, factura, recibido, bloqueos, evidencia Croma y extracción IA verificable. No incluir banca real, ERP completo, chatbot, apps móviles, microservicios o scoring opaco. Mapa nacional con cobertura real y piloto Chocó; despliegue multiinstitucional después de validar el flujo.

## Métricas

Cobertura documental = importe autorizado con todos los soportes / importe autorizado (sin denominador: no aplica). Latencia de cuadre tras cambios. Operaciones inválidas rechazadas en escenarios controlados. Tiempo de completar el ciclo. Alertas de precio con comparación trazable. No convertir alertas en presuntos ahorros reales.

## Bien público

Licencia MIT, datos públicos agregados y sin login, evidencia enlazable, interoperabilidad, accesibilidad y despliegue institucional portable. Datos privados restringidos. El modelo de sostenibilidad posterior puede incluir infraestructura y soporte sin cobrar a ciudadanía por acceso público.


> Estado vigente y criterios de cierre: [ESTADO.md](ESTADO.md). Los resultados de pruebas anteriores corresponden a su corte histórico, no certifican cambios posteriores.
