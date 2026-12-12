# Qué acredita un pago en SECOP II · #39

**Resultado del 12 de diciembre de 2026, 22:44:02 UTC.** En las dos consultas públicas por ID de contrato, ninguno de los cinco expedientes de la muestra devolvió filas. No se concluye ausencia de pagos. Las cinco fichas de [Croma](../src/lib/public-investigation-capture.json) reportan facturado y pagado acumulados en 0,00 al corte **15:29:35 UTC**, sin adiciones observadas. Son datos de otro corte, no comprobantes ni conciliación. No se extiende el resultado al resto del piloto, a otros departamentos ni a SECOP I.

## Evidencia y límites

| Fuente | Clave y campos que se contrastaron | Qué puede afirmarse |
|---|---|---|
| [SECOP II · Facturas](https://www.datos.gov.co/d/ibyt-yi2f) · [esquema](https://www.datos.gov.co/api/views/ibyt-yi2f.json) | `id_contrato` + `id_pago`; `fecha_factura`, `valor_neto`, `valor_total`, `valor_a_pagar`, `estado`, `pago_confirmado` | Estado y montos declarados. No es un registro completo de solicitudes o facturas rechazadas. |
| [SECOP II · Plan de pagos](https://www.datos.gov.co/d/uymx-8p3j) · [esquema](https://www.datos.gov.co/api/views/uymx-8p3j.json) | `id_del_contrato` + `id_de_pago`; `fecha_de_emision`, `valor_total_de_la_factura`, `valor_neto_de_la_factura`, `valor_neto`, `valor_total`, `valor_a_pagar`, `estado`, `fecha_real_de_pago` | La referencia es local al contrato. La fecha informada por la entidad no acredita un giro bancario. El número de factura puede identificar un pago. |
| [CCE · Solicitud y aprobación](https://www.colombiacompra.gov.co/base-conocimiento/plan-de-pagos-y-aprobaciones-involuntarias-secopii) y [seguimiento](https://operaciones.colombiacompra.gov.co/secop-ii/3235/22987/Seguimiento%20a%20la%20ejecuci%C3%B3n%20contractual) | Solicitudes, rechazo, reenvío, aprobación y registro del pago son etapas distintas. | El soporte de pago puede adjuntarse. No se inspeccionaron anexos privados y no se obtuvo un comprobante. |

Los metadatos `rowsUpdatedAt` leídos indicaban 2026-12-12 06:33:30 UTC (Facturas) y 2026-12-11 22:18:36 UTC (Plan): aproximadamente 16 h y 24 h antes de consultar. No son marcas de actualización individual, garantías de completitud ni periodos conciliados. Fechas del hecho según calendario publicado, sin convertir horas flotantes a UTC.

**Muestra consultada:** `secop_ii:CO1.PCCNTR.` seguido de 10236930, 9851042, 10248403, 10216115 y 9778454. Por contrato: 0 filas de Facturas y 0 de Plan, estado `no-breakdown`. La identidad de la parte, si existe, permanece en la ficha del contrato; no se infiere una contraparte adicional. No hay evidencia individual de solicitud, aprobación, factura/cuenta de cobro, anticipo, nota, abono, subcontrato ni soporte de giro en esta proyección. Para una referencia no consultada se devuelve `null`, no ese estado.

**Controles externos verificados.** Solo la secuencia 3, no el total de cada contrato. No forman parte del piloto, el mapa, la puntuación ni los expedientes públicos. Las fechas y valores se reproducen con la consulta inferior.

| Contrato SECOP II | Fecha factura | Fecha real declarada | Total factura | A pagar | Estado en las dos vistas |
|---|---|---|---:|---:|---|
| CO1.PCCNTR.6232610 | 2024-06-28 | 2024-06-28 | 1.845.000 | 1.845.000 | Pagado; confirmado en Facturas |
| CO1.PCCNTR.6783653 | 2024-12-13 | 2024-12-17 | 2.500.000 | 2.500.000 | Pagado; confirmado en Facturas |

Son cuatro filas en dos fuentes, pero solo dos referencias con igual secuencia en contratos distintos. Sumar las vistas duplicaría los importes. No se afirma que esa clave sea siempre única: un duplicado, un cambio de cobertura o un conflicto exige revisión. El identificador opaco es un prefijo SHA-256 de la referencia pública canónica y la secuencia, **no** un hash de un documento personal. La coincidencia de nombre, importe o fecha no genera aristas. No hay vínculo de subcontratación probado.

Los textos monetarios conservan centésimas sin redondeos binarios. Las columnas no discriminan moneda por fila, base gravable, IVA, retención, nota débito/crédito, amortización o anticipo. No derivarlos por diferencia ni aplicar porcentajes supuestos. No se calcula saldo ni sobrepago desde esta muestra. `reported` significa coincidencia documental de campos publicados, no pago ejecutado. Sin soporte adicional `bankVerified` es siempre falso.

## Reproducir sin credenciales

```sh
node --import tsx --test tests/public-financial-capture.test.ts
python3 scripts/check-public-finance.py                  # sin red
python3 scripts/check-public-finance.py --verify-public  # análisis local: dos GET SODA
```

El contraste opcional se limita a los siete IDs anteriores, con proyección explícita y límite de 101 filas por fuente. No sigue redirecciones. Un fallo de red, truncamiento o dato ambiguo no equivale a una consulta vacía. El script falla sin volcar la respuesta y **no modifica la captura**. Si cambia el contenido, revisar fuentes, estados, llaves y fechas; versionar una nueva proyección minimizada y sus pruebas sin reemplazar en silencio la evidencia histórica. No se guarda CUFE, identidad personal, NIT, número de factura, radicado, notas, adjuntos, cuenta o información del aprobador. No hay ruta de red en el lector de la aplicación ni credenciales de Croma. El enriquecimiento privado de #24 sigue separado bajo sus límites de autorización y presupuesto.
