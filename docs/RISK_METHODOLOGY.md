# Qué mide Vigía y cuándo prefiere no puntuar

Modelo **vigia-1.0.0**, corte de referencia **12 de diciembre de 2026**. El puntaje de 0 a 100 prioriza expedientes para revisión humana. No es probabilidad de fraude, indicio penal, calificación de un municipio ni permiso de pago. Ninguna señal estadística anula las reglas de cupo, autorización, factura o recibido.

## Reproducir un caso de SECOP

1. Abrir [el proceso en SECOP II](https://community.secop.gov.co/Public/Tendering/OpportunityDetail/Index?noticeUID=CO1.NTC.10761898&isFromPublicArea=True&isModal=true&asPopupView=true) y distinguirlo del contrato `secop_ii:CO1.PCCNTR.9851042`, firmado el 26 de agosto de 2026. No inferir un pago por la sola existencia del contrato.
2. Consulta privada autorizada, efectuada una vez mediante [Croma](https://docs.usecroma.com/guides/colombia/secop): `contract-record/v1` con ese ID; pasar exclusivamente el identificador del proveedor de la respuesta a `profile/v1`. No publicar dicho identificador, dirección, representantes ni respuestas crudas. Ambos cortes: 2026-12-12T15:29:35.395Z. Una consulta futura podría devolver otra versión.
3. En el perfil, 29 contratos SECOP, primera firma 2006-12-20 y 0 sanciones registradas. La primera firma no acredita constitución legal y el cero no es certificado de antecedentes. En el contrato, facturado y pagado informados por la fuente en $0, sin anticipo registrado. La señal de conciliación es 0 porque 0 no supera 0. Modalidad directa por urgencia manifiesta: la señal de oferta única no aplica. No hay evidencia de precio unitario, cohorte de concentración ni monto de adiciones confirmado.
4. La ficha pública solo transporta el conteo de sanciones verificado para esta señal: cobertura 10/90 = 11,1%, sin puntaje. En el ejercicio manual adicional `evaluateRisk({asOf:"2026-12-12", competitive:false, overpaid:false, recordedSanctions:0})` los pesos evaluables suman 35 de 90 (38,9%). Resultado **sin puntaje**: no alcanza el mínimo de 60%. El archivo `supplier.ts` contiene solo la ficha pública fechada. En los demás contratos no se extrapola esta información.

La consulta en línea de perfiles está separada de la ficha pública: el servidor puede crear un lote privado mediante `createSupplierResolver`, con lista de contratos permitidos, máximo explícito de solicitudes y caché de una hora por defecto. No sondeos por fila, búsquedas por nombres ni consumos de credenciales al abrir el portal. El caché y el límite pertenecen a una instancia del lote, no son cuota global. Un perfil sin coincidencias, una respuesta incompleta y un fallo del servicio son estados distintos. Ni un 404 ni un 429 equivalen a inhabilidad. No se han conectado consultas independientes a registros empresariales, beneficiarios finales, DIAN o RUES.

## Señales y limitaciones

Cada señal conserva el valor observado, su severidad binaria (1 si cumple la condición, 0 si no, nulo si no se puede calcular) y su contribución. Las fuentes deben corresponder al mismo corte, universo y moneda. Una casilla vacía no equivale a cero. Los ejemplos sintéticos no alimentan el análisis real.

| Grano y señal | Fuente, ventana y condición para marcar | Peso | Qué revisar |
|---|---|---:|---|
| Ítem, precio unitario | Referencias documentadas anteriores o simultáneas, 180 días. Desviación sobre la mediana mayor de 2.000 puntos básicos, mínimo 3 referencias. | 30 | Leer especificación, flete, impuestos y documento original. No comparar totales de contratos. |
| Proveedor, sanciones | Perfil SECOP a la fecha de corte: al menos una sanción registrada. | 10 | Ver el acto, vigencia y alcance. No implica inhabilidad. |
| Proceso, competencia | Exactamente una oferta recibida en proceso competitivo con conteo confirmado. No usar adjudicatarios como sustituto. | 10 | Confirmar cobertura de ofertas y procedimiento. Contratación directa no activa esta señal. |
| Entidad y rubro, concentración | HHI = suma de los cuadrados de las participaciones de cada proveedor por monto en la ventana elegida. Marcar por encima de 0,25. Requiere universo completo, denominador positivo y proveedores identificados. | 10 | No estimar con los mayores contratos del tablero. Mercado pequeño o especializado puede justificarlo. |
| Contrato, adiciones | Suma de adiciones sobre monto inicial positivo al corte, mayor de 2.500 puntos básicos. | 15 | Validar alcance nuevo, no confundir monto vigente con monto inicial. No es un límite legal. |
| Contrato, conciliación | Pagado mayor que facturado, ambos observados al mismo corte. | 25 | Revisar anticipos, amortizaciones y desfases antes de emitir un hallazgo. |

La señal de sanciones no mide antigüedad. No se puntúan condición de proveedor nuevo, pobreza, localización, pertenencia al programa de emergencia ni modalidad directa por sí solas. Si no se sabe si aplica competencia, se cuenta en la cobertura como desconocida; si consta que no aplica, se excluye del denominador.

### Cómo se pondera

- Cobertura = peso evaluado / peso aplicable. Con menos de 60%, la prioridad es nula. El umbral es configurable; guardar versión, política y corte con el resultado.
- Prioridad = redondeo de 100 × suma de pesos marcados / peso evaluado. Ejemplo con los seis datos: precio atípico (30) y una oferta (10) dan 40/100. En un expediente con datos parciales, el denominador cambia: comparar solo coberturas y contextos semejantes.
- En conjunto, informar universo, evaluados, insuficientes y distribución entre 0–29, 30–59 y 60–100. No clasificar territorios por promedios de una muestra sesgada. La cobertura mide disponibilidad ponderada, no veracidad.
- Se privilegian precio y conciliación porque tienen contraste financiero directo. Los umbrales son hipótesis del prototipo, no fueron entrenados ni validados con expedientes adjudicados. Antes de un piloto, comparar alertas y no alertas con una muestra revisada por dos analistas, estratificar por municipio, modalidad y mercado, registrar desacuerdos y examinar falsos positivos. Versionar todo ajuste, congelar una muestra de validación y publicar cobertura antes y después.

### Qué admite el comparador

`compareUnitPrices` usa centavos COP explícitos y referencias con localizador de página o celda. No obtiene precios dividiendo totales. Se exige igualdad de UNSPSC incluido prefijo cuando exista, especificación, unidad, base de IVA, tasa y transporte; cantidades entre la mitad y el doble, un ID de referencia por observación y fecha dentro de ventana. Origen real y simulado se mantienen separados. La ampliación geográfica o de plazo se declara, sin corrección automática por inflación ni conversión de unidades. Mediana, IQR y MAD se calculan en TypeScript con cuantiles por interpolación lineal sobre la muestra ordenada; no se presentan como cuantiles exactos de ClickHouse. Precio atípico requiere aclaración documentada; un registro sin comparables no produce dictamen de sobreprecio. La simulación de agua usa una comparación identificada como sintética. El motor de reglas, no el puntaje, decide si puede avanzar una asignación.

La prueba sintética de agua usa precios en COP $9.000, $10.000, $11.000 y $999.000 por caja; la mediana $10.500 frente a $14.000 da +33,33%. La muestra de prueba no es precio de mercado. No existe carga continua de expedientes, TVEC o SIPSA ni evidencia suficiente para afirmar un sobreprecio en el contrato citado.

## Corrección y auditoría

Un revisor institucional contrasta el documento, registra motivo, fecha y rol. Estados: detectado → en revisión → aclarado / inconsistencia confirmada / no concluyente. Se puede reabrir con un evento nuevo. `appendReview` devuelve un historial nuevo, sin modificar el anterior; `publicEvidence` exporta solo métricas y fechas/estados, no notas privadas. Es una interfaz de dominio en memoria: no hay buzón público, autorización de revisores ni persistencia de correcciones. Para operación real se requieren esas garantías y publicar una rectificación vinculada al expediente sin difundir datos personales.

## Fuentes y glosario

- [Open Contracting Partnership: catálogo de 73 indicadores](https://www.open-contracting.org/es/resources/red-flags-in-public-procurement-a-guide-to-using-data-to-detect-and-mitigate-risks/). Referencia conceptual, no certificación de este modelo.
- [Cardinal](https://cardinal.readthedocs.io/en/latest/cli/indicators/): oferta única se inspira en R018, no se afirma equivalencia de población ni exclusiones. R003 requiere plazos de licitación y R024 precios de ofertas comparables al ganador; no se calculan sin esos datos.
- [Evaluación de calidad OCDS](https://standard.open-contracting.org/latest/es/guidance/publish/quality/): revisar consistencia, oportunidad y cobertura. [Esquemas públicos Croma](https://api.croma.run/openapi).
- Un punto básico es 0,01 puntos porcentuales. HHI es un índice de concentración entre 0 y 1. IQR es la diferencia entre los percentiles 75 y 25; MAD, la mediana de las desviaciones absolutas frente a la mediana.
- Pruebas: `node --import tsx --test tests/risk.test.ts tests/pricing.test.ts tests/supplier.test.ts`.
