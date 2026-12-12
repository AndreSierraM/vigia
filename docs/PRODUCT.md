# Producto — Vigía

## Tesis

Cada peso, antes de girarlo. Herramienta de control previo para una entidad que administra recursos de emergencia de varios actores. En lugar de sumar contratos después del hecho, registra una intención de gasto, comprueba sus condiciones y solo habilita la autorización cuando cumple las reglas.

## Usuarios

Usuario primario: responsable financiero de una alcaldía o entidad ejecutora; necesita conocer el cupo disponible y aprobar compras rápidamente. Usuario operador: compras/logística registra necesidad y proveedor. Coordinador: confirma compromisos y ajusta topes. Revisor: comprueba factura y recibido. Organismo de control: consulta evidencia e historial. Ciudadanía/donantes: consulta agregados públicos. El primer piloto es Chocó, sin depender de adopción nacional ni de integración bancaria.

## Dirección vigente: potenciar el observatorio original

La entrada del producto es la página de Croma + ClickHouse. No se exige importar archivos, registrar actores ni configurar presupuesto para consultar los datos públicos. Se priorizan señales automáticas y referencias verificables a partir de los resultados ya disponibles. Una acción opcional permite simular el control previo con presupuesto, proveedores, facturas y recibidos sintéticos claramente separados del contrato SECOP seleccionado. La demo no bloquea giros reales ni valida DIAN/RUES. No añadir PostgreSQL, ERP, bandeja de documentos, mapas o módulos nuevos como prerrequisito de la experiencia pública.

La demostración de reglas por sí sola no completa el reto: el siguiente incremento debe conectar evidencia real del proveedor, comparables con unidades si están disponibles y un ciclo de registro/conciliación mínimo. El reto pide actores, topes, proveedor, asignación, factura y recibido; no confundir transparencia posterior con control previo. Mantener la configuración y el flujo sintético mínimos, con evidencias explícitas.

## Experiencia mínima

Observatorio con datos reales, filtros, indicadores de revisión y enlaces SECOP; evaluación preventiva opcional con escenarios reproducibles y resultados de reglas. No introducir una bandeja de compras como navegación principal. El público inicial incluye ciudadanos, periodistas, analistas de contratación y funcionarios; la operación preventiva está destinada a estos últimos.

## Diseño

Estilo cívico/editorial, no dashboard genérico: fondo hueso #F5F6F1, superficie blanca, tinta #192C27, verde profundo #174B40, bordes #DCE2D9, rojo reservado para bloqueos y ámbar para revisión. Reutilizar Geist y Tailwind 4. Jerarquía tipográfica clara, importes tabulares COP, etiquetas visibles, accesibilidad por teclado y estados que no dependan exclusivamente del color. Desktop con resumen lateral si cabe; móvil en una columna. Evitar gradientes, glassmorphism, exceso de tarjetas y gráficos sin decisión.

La página debe indicar qué patrones merecen revisión. El detalle responde si cumple, por qué, cuánto queda y qué falta.

## Alcance

MVP hackathon: observatorio automático y control previo opcional, datos operativos de ejemplo declarados, cupos, proveedor, factura, recibido, bloqueos, evidencia Croma y extracción IA verificable. No incluir banca real, ERP completo, chatbot, mapa sofisticado, apps móviles, microservicios o scoring opaco. Portal público avanzado y despliegue multiinstitucional después de validar el flujo.

## Métricas

Cobertura documental = importe autorizado con todos los soportes / importe autorizado (sin denominador: no aplica). Latencia de cuadre tras cambios. Operaciones inválidas rechazadas en escenarios controlados. Tiempo de completar el ciclo. Alertas de precio con comparación trazable. No convertir alertas en presuntos ahorros reales.

## Bien público

Licencia MIT, datos públicos agregados y sin login, evidencia enlazable, interoperabilidad, accesibilidad y despliegue institucional portable. Datos privados restringidos. El modelo de sostenibilidad posterior puede incluir infraestructura y soporte sin cobrar a ciudadanía por acceso público.
