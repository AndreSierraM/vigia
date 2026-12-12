# Demo ganadora — 60 a 90 segundos

Todos los importes, actores, proveedores y facturas siguientes son sintéticos. No usar nombres o documentos de personas reales. Las verificaciones DIAN/RUES se simulan de forma explícita; el comparador SECOP debe usar fuentes reales si está conectado.

## Escenario de referencia

Alcaldía piloto aporta $100.000.000 y ONG piloto $50.000.000. Total comprometido $150.000.000. Rubros: agua 40% ($60.000.000), albergues 35% ($52.500.000), salud 25% ($37.500.000).

- Usar el proveedor ficticio preconfigurado con límite de $60.000.000 y validación simulada. Intento con proveedor sin validar: bloqueado.
- Reservar $48.000.000 para agua. Saldo $12.000.000. Intento de $15.000.000: bloqueado por $3.000.000 de exceso.
- Incorporar un compromiso adicional de $25.000.000: nuevo total $175.000.000; agua $70.000.000; saldo $22.000.000. La solicitud de $15.000.000 cabe si satisface los demás límites. Usar un segundo proveedor validado o ampliar el límite mediante una decisión registrada.
- Reducir total a $150.000.000 después de asignar $63.000.000: agua excedido $3.000.000, congelar nuevas asignaciones, conservar el historial. Pulsar «Añadir aporte» otra vez para restituir $25 M antes de autorizar.
- Registrar factura de $48.000.000 con CUFE ficticio; intento de duplicarla: bloqueado. Intento de autorizar sin recibido: bloqueado. Validar factura/recibido y autorizar de forma simulada cuando no haya bloqueos.
- Mostrar resumen actualizado y la evidencia de cada decisión.

## Guion

0–15 s: abrir observatorio con datos reales y señalar contratos que merecen revisión.
15–30 s: seleccionar referencia SECOP y explicar que no implica fraude ni es precio unitario.
30–50 s: mostrar cupo, rechazo, nuevo aporte y congelación al disminuir recursos con escenarios sintéticos.
50–70 s: mostrar bloqueo por proveedor pendiente, factura duplicada y falta de recibido. Estos son escenarios, no verificaciones reales.
70–90 s: confirmar recibido, pulsar «Autorizar» y descargar el historial de la sesión. Para mostrar la lectura local, usar «Verificar una factura de prueba» con el XML sintético en lugar de «Registrar factura». Cerrar con alcance y límites.

## Antes de grabar

Comprobar flujo completo desde estado limpio y etiquetas de simulación. No narrar una función que no esté implementada. No confundir autorización con giro ni decir que se evitaron pérdidas reales. Si el comparador no tiene precios unitarios suficientes, mostrar honestamente la limitación.
