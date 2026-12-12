# Piloto de adopción: Chocó

**Diseño propuesto, no piloto ejecutado.** Participantes: una entidad territorial y una ONG o actor privado que quiera comparar aportes y decisiones en una emergencia. Solo datos de simulación y fuentes públicas, sin solicitar acceso real de DIAN/RUES, SECOP transaccional, tesorería ni documentos privados.

## Incorporación y roles

1. Coordinación define evento, rubros y topes, enlaza una referencia por compromiso y explica qué fuente realmente cubre cada actor.
2. Compras presenta la solicitud sobre el formato que ya usa; no vuelve a capturar un expediente. Recibe un motivo y el dato mínimo faltante.
3. Recepción registra evidencia vinculada. Autorización, en rol separado, resuelve excepciones y comprueba factura y recibido. La consulta pública no pide login.
4. Se revisan resultados tras una sesión y se comparan con el procedimiento habitual en los mismos casos. Nada aquí envía pagos ni modifica SECOP.

Los cuatro roles no comparten credenciales. En prototipo la separación es simulada y el historial se limita a la sesión. En piloto real se requiere autenticación institucional, separación verificable de funciones, transacciones, control de concurrencia, límites, trazas de auditoría y responsable del tratamiento. Acceso: el rol de compras no autoriza su propia compra; recepción no cambia topes ni valida facturas; el público solo ve evidencia permitida. Retención: fuente pública según sus condiciones; en demo no retener archivos; un piloto real requiere política institucional aprobada antes de subir documentos. Una excepción urgente exige motivo, evidencia y revisión posterior; no permite saltarse duplicidad, soportes obligatorios, autorización humana ni registro.

## Contrato de interoperabilidad propuesto

- Entrada autenticada `POST /api/v1/verifications`: caso y clave de idempotencia, versión, actor/rubro/importe en COP exacto y referencias de evidencia. No reutilizar la API pública de filtros para documentos. Sin autenticación/persistencia implementadas, solo simulación.
- Salida de pasaporte JSON: `schema_version`, `case_id`, `mode`, `event_id`, `public_source_refs`, `data_as_of`, `rules_version`, `decision_status`, `reasons`, `evidence_refs`, `trace`, `issued_at`. Estados: pendiente, bloqueado, aprobado en simulación, revocado con motivo. Un hash opcional del contenido canónico verifica integridad, no es firma ni certificado oficial.
- Leer datos de origen y conservar sistema institucional como autoridad. ClickHouse sirve análisis y evidencia; un futuro sistema operacional con transacciones guarda la autorización. No usar ClickHouse como autorización concurrente de pagos. Visibilidad pública solo sobre DTO minimizado sin datos de contacto, documentos ni credenciales.

## Prueba de 90 segundos

| Tiempo | Mostrar | Criterio del jurado |
|---|---|---|
| 0–15 s | Abrir Chocó, distinguir sede/ejecución y abrir expediente con corte. | Impacto y viabilidad |
| 15–35 s | Entidad $100 M y ONG $50 M. Agua al 40%: tope $60 M, reservado $48 M; solicitar $15 M, bloquea por $3 M. | Técnica e innovación |
| 35–55 s | Aporte adicional $25 M: tope $70 M, cupo $22 M, aceptar con control de proveedor simulado; al retirar aporte, tope $60 M y exceso $3 M; conservar reservas y congelar. | Técnica, trazabilidad |
| 55–75 s | Sin recibido no autoriza. Asociar recibido, autorizar en demo e intentar mismo CUFE: debe rechazar sin duplicar. | Impacto y prevención |
| 75–90 s | Mostrar pasaporte, evidencia/alcance y qué integra con la entidad. | Pitch y viabilidad |

Es un guion de aceptación. Si falta alguno de esos pasos, no decir que el video o el MVP ya lo demuestra.

## Medición, costos y continuidad

| Criterio | Evidencia que debe quedar |
|---|---|
| Impacto 30% | % de importe autorizado con todos los soportes, duplicados y sobrecupos rechazados en casos controlados, paso exacto de intervención. |
| Técnica 25% | Mismas cifras desde fuente → ClickHouse → interfaz, reglas reproducibles, denominador de cobertura, pruebas de frontera. |
| Innovación 20% | Evidencia enlazada a decisión preventiva y coordinación de varios actores en el mismo caso. |
| Viabilidad 15% | Minutos para incorporar dos actores; pasos y cuotas con fuentes/presupuesto, protección de credenciales y procedimiento de reversión. |
| Pitch 10% | Cronometrar 90 s y registrar pasos pasados, pendientes o simulados. |

Medir mediana y p95 de tiempo de decisión contra el proceso manual con los mismos casos; cupo actualizado al cambiar compromisos; proporción de alertas revisadas y no concluyentes; cobertura real por corte y fuente. No afirmar ahorro de recursos sin validación observada. Bien público bajo licencia MIT para el código; licencias y atribución de datos por fuente. Croma, Vercel y ClickHouse tienen cuotas distintas. Mantener la referencia pública si no hay credencial de mínimo privilegio, no vincular una tarjeta solo para el prototipo y no presuponer créditos perpetuos. Soporte piloto: coordinación territorial como dueña de reglas, punto de datos responsable de cobertura/correcciones y mantenimiento técnico separado del autorizador.


> Estado vigente y criterios de cierre: [ESTADO.md](ESTADO.md). Los resultados de pruebas anteriores corresponden a su corte histórico, no certifican cambios posteriores.
