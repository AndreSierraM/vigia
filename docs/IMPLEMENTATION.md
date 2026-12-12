# Implementación — alcance y criterios de aceptación

Estado inicial: fork heredado; las tareas aquí son pendientes hasta que se comprueben en código y pruebas. Priorizar una sola sección vertical.

## Arquitectura KISS

Next.js/React/TypeScript/Tailwind existentes. Reusar componentes, cliente Croma y consultas ClickHouse. Motor puro de reglas financieras con una sola implementación compartida; interfaz fina. Prototipo local con estado controlado y datos sintéticos explícitos. Si se implementa persistencia, preferir PostgreSQL para operaciones transaccionales; ClickHouse solo analítica. No agregar servicios o dependencias antes de necesitarlos. Para operación real: autorización backend, aislamiento por emergencia/actor, transacciones y auditoría persistente son imprescindibles.

## Flujo de automatización

## Decisión de producto vigente: automatización primero

Vigía es un auditor preventivo automático, no un sistema de administración paralelo. La única interfaz operativa principal es una bandeja de compras/documentos. El responsable financiero conecta una fuente o importa un archivo (CSV/Excel, cotización o factura); el sistema extrae campos, busca evidencia Croma, identifica al proveedor, aplica reglas de cupo y detecta duplicados. Devuelve tres estados: listo para revisión/aprobación, requiere revisión, bloqueado, con motivo y acción concreta. Los registros se crean a partir de datos importados, no por formularios repetidos. El recibido y la autorización institucional solo se confirman por evidencia y personas/sistemas autorizados.

Configuración inicial una sola vez por emergencia: compromisos verificables por actor, rubros, topes, política de proveedores y responsables. Actualización automática por importación de compromisos, con historial y validación. Si falta un dato obligatorio, pedir únicamente el dato faltante; no asumirlo. El observatorio ciudadano se alimenta automáticamente de datos permitidos y agregados, sin exponer documentación privada.

El control previo real requiere que la solicitud llegue a Vigía antes de la asignación/giro y que el sistema institucional respete el resultado; SECOP por sí solo no permite bloquear ni conocer pagos de otras entidades. Sin integración autorizada, demostrar una autorización simulada, no un bloqueo real del Estado. DIAN y RUES se simulan conforme al reto. No prometer automatización de fuentes sin acceso ni inventar resultados.

Entrada inicial MVP: CSV de solicitudes/compromisos y un documento de factura o XML UBL. Reutilizar un mismo modelo normalizado para todos los canales. Extracción asistida por IA para PDF/imagen cuando haya servicio disponible; XML y CSV se procesan de forma determinística. Validar esquema y consistencia, detectar reimportaciones idempotentes, asociar emergencia/actor, resolver proveedor y rubro por evidencia, consultar referencias Croma solo si hacen falta, ejecutar reglas y mostrar resultado. Solo reservar cupo cuando la asignación se acepta; una cotización analizada no es una asignación. No procesar archivos ejecutables, ni enviar datos sensibles a servicios no autorizados. Guardar evidencia y distinguir error, falta de datos y bloqueo. No incorporar correo o ERP en el MVP hasta que el importador funcione.

## Invariantes

- COP exacto: enteros en pesos para demo o decimal exacto para centavos; nunca Float64 como fuente del saldo operativo. Porcentajes enteros en puntos básicos (10.000 = 100%).
- Total T = suma de compromisos vigentes y respaldados, no pagos ni fondos duplicados. Tope_r = floor(T × bps_r / 10.000). Suma de topes ≤ 100%. Remanente no asignado explícito.
- Saldo_r = max(0, tope_r − asignado_r). Nueva asignación positiva ≤ saldo del rubro, saldo del actor y límite del proveedor validado. También validar moneda y pertenencia a la emergencia.
- Si baja T o el porcentaje: no borrar asignaciones ni autorizaciones históricas. Exceso = max(0, asignado − tope). Congelar nuevas asignaciones del rubro y someter giros afectados a revisión según política. Reasignación/corrección registrada, sin bypass silencioso. Una obligación jurídica previa no desaparece por un bloqueo informático.
- Facturas acumuladas ≤ asignación vigente. CUFE normalizado único y control alternativo proveedor+número; hash documental como señal adicional. Cualquier diferencia bloquea autorización. Factura verificada y recibido comprobado obligatorios; autorización no significa pago.
- Cambios de proveedor, presupuesto y topes con antes/después, responsable, fecha y motivo. En modo multiusuario, reservar cupo y verificar duplicados en transacción; no confiar en estado frontend. Una solicitud repetida no duplica la asignación.
- Separar operador/revisor para producción; no simular identidad real. Evidencia documental privada, acceso mínimo y registro de acciones.

## Datos e IA

Usar extracción multimodal o XML UBL estructurado cuando esté disponible; resultado con campos, unidad, evidencia, confianza y revisión humana. No enviar datos sensibles sin autorización. El modelo no decide cupos ni giros. Si no hay clave o evidencia, mostrar pendiente o simulación declarada.

SECOP vía Croma: comparar UNSPSC, descripción, unidad, cantidad, vigencia y territorio. Mediana/rango de precios unitarios comparables con número de observaciones y enlaces. Si no hay unidad/cantidad, no dividir arbitrariamente el monto del contrato: mostrar evidencia insuficiente. Umbral de alerta configurable; sobrecostos potenciales van a revisión, no son acusaciones. Proveedor nuevo no equivale a fraude; aplicar regla transparente de monto tardío y ruta de validación.

## Backlog ordenado

| Orden | Entrega | Aceptación |
|---:|---|---|
| 1 | Motor puro + pruebas de reglas | Límite exacto, exceso, reducción, proveedor no validado, límite por actor, duplicado y soportes. |
| 2 | Bandeja de importación + dictamen | Una importación crea solicitudes y muestra resultados automáticos; el usuario solo corrige excepciones o aprueba. Error conserva estado, saldo actualizado. |
| 3 | Evidencia documental y validación simulada | Archivo o dato extraído revisable; DIAN/RUES claramente simulados. |
| 4 | Referencias Croma/SECOP y riesgo | Evidencia real enlazada, cobertura y limitaciones visibles; comparación homogénea o insuficiencia. |
| 5 | Auditoría y coordinación | Historial verificable de cambios; actor/necesidad/municipio identificables. |
| 6 | Calidad y pitch | typecheck, lint, build y pruebas reales; guion de 60–90s; repo actualizado. |
| 7 | Post-hackathon | PostgreSQL, RBAC, concurrencia, almacenamiento, integración autorizada y piloto institucional. |

## Riesgos heredados

- db/schema.sql guarda montos analíticos Float64: no usar para libro operativo exacto.
- joins municipales por nombre pueden mezclar homónimos; migrar a DIVIPOLA/clave departamental antes de ampliar cobertura.
- is_emergency es una heurística textual, no identificación oficial del evento.
- Ingesta limitada a 1.000 resultados por búsqueda y presupuesto de créditos; persistir cobertura y no confundir incompleto con cero.
- stats + facets ejecutan ocho consultas; medir antes de cachear o introducir agregados.
- Entidad contratante no equivale a lugar de ejecución. Conservar nulos de facturado/pagado como desconocidos.

## Verificación

Ejecutar pnpm typecheck, pnpm lint y pnpm build; añadir pruebas de comportamiento al motor, no pruebas de implementación trivial. Documentar fallos y límites. No introducir CI pesado ni reportar benchmarks no medidos.
