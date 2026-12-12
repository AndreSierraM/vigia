# Implementación — alcance y criterios de aceptación

Estado inicial: fork heredado; las tareas aquí son pendientes hasta que se comprueben en código y pruebas. Priorizar una sola sección vertical.

## Arquitectura KISS

Next.js/React/TypeScript/Tailwind existentes. Reusar componentes, cliente Croma y consultas ClickHouse. Motor puro de reglas financieras con una sola implementación compartida; interfaz fina. Prototipo local con estado controlado y datos sintéticos explícitos. Si se implementa persistencia, preferir PostgreSQL para operaciones transaccionales; ClickHouse solo analítica. No agregar servicios o dependencias antes de necesitarlos. Para operación real: autorización backend, aislamiento por emergencia/actor, transacciones y auditoría persistente son imprescindibles.

## Dirección vigente: potenciar el observatorio original

La entrada del producto es la página de Croma + ClickHouse. No se exige importar archivos, registrar actores ni configurar presupuesto para consultar los datos públicos. Se priorizan señales automáticas y referencias verificables a partir de los resultados ya disponibles. Una acción opcional permite simular el control previo con presupuesto, proveedores, facturas y recibidos sintéticos claramente separados del contrato SECOP seleccionado. La demo no bloquea giros reales ni valida DIAN/RUES. No añadir PostgreSQL, ERP, bandeja de documentos, mapas o módulos nuevos como prerrequisito de la experiencia pública.

La demostración de reglas por sí sola no completa el reto: el siguiente incremento debe conectar evidencia real del proveedor, comparables con unidades si están disponibles y un ciclo de registro/conciliación mínimo. El reto pide actores, topes, proveedor, asignación, factura y recibido; no confundir transparencia posterior con control previo. Mantener la configuración y el flujo sintético mínimos, con evidencias explícitas.

## Incremento actual

src/components/preventive.tsx deriva tres señales de Stats sin consultas adicionales y ofrece siete escenarios sintéticos. src/lib/preventive.ts evalúa cupo, proveedor y factura con importes enteros y puntos básicos. No persiste asignaciones, no compara precios unitarios y no realiza búsquedas Croma adicionales. Las pruebas del dominio están en tests/preventive.test.ts. Siguiente: evidencia contextual de Croma, duplicidad comprobada por registro y un ciclo mínimo de autorización.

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
| 2 | Observatorio + control previo | Las señales usan Stats; la evaluación se abre bajo demanda. Implementar registro mínimo de operaciones antes de afirmar control completo. |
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
