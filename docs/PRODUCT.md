# Producto — Vigía

## Tesis

Cada peso, antes de girarlo. Herramienta de control previo para una entidad que administra recursos de emergencia de varios actores. En lugar de sumar contratos después del hecho, registra una intención de gasto, comprueba sus condiciones y solo habilita la autorización cuando cumple las reglas.

## Usuarios

Usuario primario: responsable financiero de una alcaldía o entidad ejecutora; necesita conocer el cupo disponible y aprobar compras rápidamente. Usuario operador: compras/logística registra necesidad y proveedor. Coordinador: confirma compromisos y ajusta topes. Revisor: comprueba factura y recibido. Organismo de control: consulta evidencia e historial. Ciudadanía/donantes: consulta agregados públicos. El primer piloto es Chocó, sin depender de adopción nacional ni de integración bancaria.

## Experiencia mínima

- Resumen: total comprometido, asignado, facturado, autorizado, saldo por rubro y bloqueos. Distinguir cada estado de dinero.
- Paso 1 — Presupuesto: actor, compromiso, respaldo, rubros y porcentajes. Ver inmediatamente el efecto de cambios.
- Paso 2 — Nueva compra: necesidad, territorio de ejecución, actor, rubro, proveedor, cantidad, unidad, precio. Registrar/validar proveedor en el mismo flujo. Mostrar evidencia y causas de bloqueo. Reservar solo tras pasar controles.
- Paso 3 — Factura y recibido: seleccionar asignación, cargar factura/soporte, verificar datos extraídos, detectar duplicados, registrar recibido y autorizar en modo simulación.
- Observatorio: reutilizar datos Croma/SECOP/DANE y enlazar evidencia. Separar los datos externos de la operación simulada.

No crear pantallas independientes para cada subfunción si una vista contextual basta. Las operaciones comunes deben ser completables sin capacitación extensa.

## Diseño

Estilo cívico/editorial, no dashboard genérico: fondo hueso #F5F6F1, superficie blanca, tinta #192C27, verde profundo #174B40, bordes #DCE2D9, rojo reservado para bloqueos y ámbar para revisión. Reutilizar Geist y Tailwind 4. Jerarquía tipográfica clara, importes tabulares COP, etiquetas visibles, accesibilidad por teclado y estados que no dependan exclusivamente del color. Desktop con resumen lateral si cabe; móvil en una columna. Evitar gradientes, glassmorphism, exceso de tarjetas y gráficos sin decisión.

La pantalla de compra debe contestar: ¿puedo comprar?, ¿por qué?, ¿cuánto queda?, ¿qué debo corregir? La factura debe contestar: ¿cuadra?, ¿está soportada?, ¿puede autorizarse?

## Alcance

MVP hackathon: flujo vertical, datos operativos de ejemplo declarados, cupos, proveedor, factura, recibido, bloqueos, evidencia Croma y extracción IA verificable. No incluir banca real, ERP completo, chatbot, mapa sofisticado, apps móviles, microservicios o scoring opaco. Portal público avanzado y despliegue multiinstitucional después de validar el flujo.

## Métricas

Cobertura documental = importe autorizado con todos los soportes / importe autorizado (sin denominador: no aplica). Latencia de cuadre tras cambios. Operaciones inválidas rechazadas en escenarios controlados. Tiempo de completar el ciclo. Alertas de precio con comparación trazable. No convertir alertas en presuntos ahorros reales.

## Bien público

Licencia MIT, datos públicos agregados y sin login, evidencia enlazable, interoperabilidad, accesibilidad y despliegue institucional portable. Datos privados restringidos. El modelo de sostenibilidad posterior puede incluir infraestructura y soporte sin cobrar a ciudadanía por acceso público.
