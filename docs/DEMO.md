# Demo ganadora — 60 a 90 segundos

Todos los importes, actores, proveedores y facturas siguientes son sintéticos. No usar nombres o documentos de personas reales. Las verificaciones DIAN/RUES se simulan de forma explícita; el comparador SECOP debe usar fuentes reales si está conectado.

## Escenario de referencia

Alcaldía piloto aporta $100.000.000 y ONG piloto $50.000.000. Total comprometido $150.000.000. Rubros: agua 40% ($60.000.000), albergues 35% ($52.500.000), salud 25% ($37.500.000).

- Registrar proveedor ficticio con límite de $60.000.000 y validación simulada. Intento con proveedor sin validar: bloqueado.
- Reservar $48.000.000 para agua. Saldo $12.000.000. Intento de $15.000.000: bloqueado por $3.000.000 de exceso.
- Incorporar un compromiso adicional de $25.000.000: nuevo total $175.000.000; agua $70.000.000; saldo $22.000.000. La solicitud de $15.000.000 cabe si satisface los demás límites. Usar un segundo proveedor validado o ampliar el límite mediante una decisión registrada.
- Reducir total a $150.000.000 después de asignar $63.000.000: agua excedido $3.000.000, congelar nuevas asignaciones, conservar el historial. Restituir aporte o ajustar porcentajes con motivo antes de continuar.
- Registrar factura de $48.000.000 con CUFE ficticio; intento de duplicarla: bloqueado. Intento de autorizar sin recibido: bloqueado. Validar factura/recibido y autorizar de forma simulada cuando no haya bloqueos.
- Mostrar resumen actualizado y la evidencia de cada decisión.

## Guion

0–12 s: problema — hoy el control suele ocurrir después del giro; Vigía lo lleva al punto de decisión.
12–30 s: registrar proveedor y asignar agua; mostrar saldo y rechazar solicitud que excede el rubro.
30–48 s: compromiso adicional recalcula cupo al instante; mencionar congelación cuando disminuye.
48–70 s: factura con extracción revisable, referencia de precio si disponible y bloqueo de duplicado; recibido y autorización simulada.
70–90 s: cuadre, auditoría y fuente SECOP. Cierre: cada peso, antes de girarlo.

## Antes de grabar

Comprobar flujo completo desde estado limpio y etiquetas de simulación. No narrar una función que no esté implementada. No confundir autorización con giro ni decir que se evitaron pérdidas reales. Si el comparador no tiene precios unitarios suficientes, mostrar honestamente la limitación.
