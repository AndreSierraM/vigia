# Producto — Vigía

## Tesis

Cada peso, antes de girarlo. Herramienta de control previo para una entidad que administra recursos de emergencia de varios actores. En lugar de sumar contratos después del hecho, registra una intención de gasto, comprueba sus condiciones y solo habilita la autorización cuando cumple las reglas.

## Usuarios

Usuario primario: responsable financiero de una alcaldía o entidad ejecutora; necesita conocer el cupo disponible y aprobar compras rápidamente. Usuario operador: compras/logística registra necesidad y proveedor. Coordinador: confirma compromisos y ajusta topes. Revisor: comprueba factura y recibido. Organismo de control: consulta evidencia e historial. Ciudadanía/donantes: consulta agregados públicos. El primer piloto es Chocó, sin depender de adopción nacional ni de integración bancaria.

## Experiencia mínima

## Decisión de producto vigente: automatización primero

Vigía es un auditor preventivo automático, no un sistema de administración paralelo. La única interfaz operativa principal es una bandeja de compras/documentos. El responsable financiero conecta una fuente o importa un archivo (CSV/Excel, cotización o factura); el sistema extrae campos, busca evidencia Croma, identifica al proveedor, aplica reglas de cupo y detecta duplicados. Devuelve tres estados: listo para revisión/aprobación, requiere revisión, bloqueado, con motivo y acción concreta. Los registros se crean a partir de datos importados, no por formularios repetidos. El recibido y la autorización institucional solo se confirman por evidencia y personas/sistemas autorizados.

Configuración inicial una sola vez por emergencia: compromisos verificables por actor, rubros, topes, política de proveedores y responsables. Actualización automática por importación de compromisos, con historial y validación. Si falta un dato obligatorio, pedir únicamente el dato faltante; no asumirlo. El observatorio ciudadano se alimenta automáticamente de datos permitidos y agregados, sin exponer documentación privada.

El control previo real requiere que la solicitud llegue a Vigía antes de la asignación/giro y que el sistema institucional respete el resultado; SECOP por sí solo no permite bloquear ni conocer pagos de otras entidades. Sin integración autorizada, demostrar una autorización simulada, no un bloqueo real del Estado. DIAN y RUES se simulan conforme al reto. No prometer automatización de fuentes sin acceso ni inventar resultados.

### Pantalla única

- Encabezado: emergencia activa, fecha de actualización y botón Importar compra/documento.
- Bandeja: todas las solicitudes con importe, proveedor, rubro sugerido, estado y causa de excepción. Filtrar por estado sin cambiar de módulo.
- Detalle contextual: documento original, campos extraídos, resultados de reglas, referencias de precio y cupo restante. Aprobar/rechazar según permisos y evidencia; corregir solo campos dudosos.
- Resumen discreto: comprometido, asignado, facturado, autorizado y saldo. Configuración de rubros y aportes accesible, no parte de la rutina.
- Observatorio público: datos agregados, fuente y alcance; no requiere registro.

## Diseño

Estilo cívico/editorial, no dashboard genérico: fondo hueso #F5F6F1, superficie blanca, tinta #192C27, verde profundo #174B40, bordes #DCE2D9, rojo reservado para bloqueos y ámbar para revisión. Reutilizar Geist y Tailwind 4. Jerarquía tipográfica clara, importes tabulares COP, etiquetas visibles, accesibilidad por teclado y estados que no dependan exclusivamente del color. Desktop con resumen lateral si cabe; móvil en una columna. Evitar gradientes, glassmorphism, exceso de tarjetas y gráficos sin decisión.

La bandeja debe contestar qué compras requieren atención. El detalle responde si cumple, por qué, cuánto queda y qué falta.

## Alcance

MVP hackathon: bandeja automática de importación y revisión, datos operativos de ejemplo declarados, cupos, proveedor, factura, recibido, bloqueos, evidencia Croma y extracción IA verificable. No incluir banca real, ERP completo, chatbot, mapa sofisticado, apps móviles, microservicios o scoring opaco. Portal público avanzado y despliegue multiinstitucional después de validar el flujo.

## Métricas

Cobertura documental = importe autorizado con todos los soportes / importe autorizado (sin denominador: no aplica). Latencia de cuadre tras cambios. Operaciones inválidas rechazadas en escenarios controlados. Tiempo de completar el ciclo. Alertas de precio con comparación trazable. No convertir alertas en presuntos ahorros reales.

## Bien público

Licencia MIT, datos públicos agregados y sin login, evidencia enlazable, interoperabilidad, accesibilidad y despliegue institucional portable. Datos privados restringidos. El modelo de sostenibilidad posterior puede incluir infraestructura y soporte sin cobrar a ciudadanía por acceso público.
