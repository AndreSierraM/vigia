# Qué mide Vigía y cuándo prefiere no puntuar

Modelo **vigia-1.0.0**, corte de referencia **12 de diciembre de 2026**. El puntaje de 0 a 100 prioriza expedientes para revisión humana. No es probabilidad de fraude, indicio penal, calificación de un municipio ni permiso de pago. Ninguna señal estadística anula las reglas de cupo, autorización, factura o recibido.

## Reproducir un caso de SECOP

1. Abrir [el proceso en SECOP II](https://community.secop.gov.co/Public/Tendering/OpportunityDetail/Index?noticeUID=CO1.NTC.10761898&isFromPublicArea=True&isModal=true&asPopupView=true) y distinguirlo del contrato `secop_ii:CO1.PCCNTR.9851042`, firmado el 26 de agosto de 2026. No inferir un pago por la sola existencia del contrato.
2. Consulta privada autorizada, efectuada una vez mediante [Croma](https://docs.usecroma.com/guides/colombia/secop): `contract-record/v1` con ese ID; pasar exclusivamente el identificador del proveedor de la respuesta a `profile/v1`. No publicar dicho identificador, dirección, representantes ni respuestas crudas. Ambos cortes: 2026-12-12T15:29:35.395Z. Una consulta futura podría devolver otra versión.
3. En el perfil, 29 contratos SECOP, primera firma 2006-12-20 y 0 sanciones registradas. La primera firma no acredita constitución legal y el cero no es certificado de antecedentes. En el contrato, facturado y pagado informados por la fuente en $0, sin anticipo registrado. Estos ceros reportados no prueban conciliación documental y no evalúan la señal. Modalidad directa por urgencia manifiesta: la señal de oferta única no aplica. No hay evidencia de precio unitario, cohorte de concentración ni monto de adiciones confirmado.
4. La ficha pública evalúa sanciones verificadas: cobertura 10/90 = 11,1%, sin puntaje. Solo si existe conciliación documental del mismo período sin anticipos pendientes se podría evaluar la señal financiera. La captura minimizada contiene cinco expedientes y cuatro perfiles identificados; no se extrapolan.

### Perfil privado por lote

El portal público no llama a endpoints con clave, aun cuando el servidor tenga credenciales. Para repetir la lectura sin red en un entorno privado con Node y dependencias instaladas:

```sh
node --import tsx scripts/supplier-profile.ts secop_ii:CO1.PCCNTR.9851042
```

El resultado indica `mode: offline`, `calls: 0` y `status: snapshot`. En otros expedientes no hay copia: `unavailable`. Ni la referencia ni un fallo de Croma sustituyen el control de proveedor del simulador.

Para **consultar otros contratos con autorización y presupuesto de créditos**, el operador privado habilita `--live` antes de uno a diez IDs de contrato `secop_ii:CO1.PCCNTR.<número>`. El adaptador Node no expone ruta HTTP. Requiere:

- `CROMA_API_KEY` propia del servidor. Sin ella se ejecuta el modo sin red, nunca se simula una respuesta actualizada.
- `VIGIA_PROFILE_TOKEN` independiente, aleatorio de 32–256 caracteres alfanuméricos o `._~-`. Proporcionar el valor de comparación por entrada estándar desde el gestor de secretos, no en argumentos ni desde una terminal interactiva. Este control protege el disparo accidental del lote; no reemplaza los permisos del sistema operativo ni autentica personas en la web.
- `VIGIA_PROFILE_ALLOWLIST`: IDs de contrato permitidos separados por coma, nunca nombres o documentos; toda la selección se valida antes de consultar.
- `VIGIA_PROFILE_MAX_CALLS`: entero de 2 a 20 por ejecución. Cada petición consume cupo incluso si falla. Hasta dos por contrato, sin reintentos; 401, 402, 403 o 429 detienen las llamadas siguientes. Caché en memoria del lote, hasta una hora por contrato y por combinación de identificador canónico y corte. No es cuota global ni persistencia entre ejecuciones.

La salida se limita a contrato público, conteos, primera fecha, corte, estado, alcance y llamadas. Verificar que `mode` sea `private` y `status` sea `observed` para usar la señal. En modo solicitado en vivo, código de salida 2 indica cobertura incompleta y 1 entrada o configuración rechazada. No imprimir las respuestas originales. Si no coinciden contrato, identificador o corte, no se puntúan sanciones. `no_history`, `partial`, `limited` y `unavailable` son estados distintos, ninguno acredita inhabilidad. El lote no actualiza la copia pública automáticamente. No hay conexión con registros empresariales, beneficiarios finales, DIAN o RUES.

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

**Reconstrucción por campo.** Todos los registros siguientes usan la versión y el corte declarados en el reporte. El catálogo se aplica antes de normalizar los pesos. No todas las fuentes están conectadas al portal: declarar una fórmula no crea los datos necesarios.

| Campo del motor | Cálculo o dato mínimo | Cuándo se excluye del cálculo |
|---|---|---|
| `priceDeviationBps` | Redondear `10.000 × (precio / mediana − 1)` al entero más cercano, mitades hacia arriba. | Sin ítem sustentado, sin muestra o resultado mayor al máximo entero seguro. Este último aún activa revisión si supera el umbral. |
| `recordedSanctions` | `profile.as_contractor.sanctions`, conteo entero no negativo, misma identidad y corte. | Sin historial confirmado, perfil incompleto o consultas fallidas. |
| `bids` | Conteo positivo de ofertas distintas, con `competitive=true`. | Si la modalidad no es competitiva se elimina también del denominador aplicable. |
| `hhi` | Participación = valor del proveedor / valor de la cohorte; sumar sus cuadrados para todo el universo. | Muestra parcial, corte no comparable, valor fuera de (0, 1] o denominador desconocido. |
| `amendmentBps` | `riskFacts` usa centavos exactos: parte entera de `10.000 × adiciones / inicial`. | Sin monto inicial positivo, adiciones negativas o desconocidas. No inferir con el valor vigente. |
| `overpaid` | `riskFacts` compara `paid > invoiced` solo tras conciliar el período y excluir anticipos. | Sin conciliación explícita o alguno de los dos montos. |

La señal de sanciones no mide antigüedad. No se puntúan condición de proveedor nuevo, pobreza, localización, pertenencia al programa de emergencia ni modalidad directa por sí solas. Si no se sabe si aplica competencia, se cuenta en la cobertura como desconocida; si consta que no aplica, se excluye del denominador.

### Cómo se pondera

- Cobertura = peso evaluado / peso aplicable. Con menos de 60%, la prioridad es nula. El umbral es configurable; guardar versión, política y corte con el resultado.
- Prioridad = redondeo de 100 × suma de pesos marcados / peso evaluado. Ejemplo con los seis datos: precio atípico (30) y una oferta (10) dan 40/100. En un expediente con datos parciales, el denominador cambia: comparar solo coberturas y contextos semejantes.
- En conjunto, informar universo, evaluados, insuficientes y distribución entre 0–29, 30–59 y 60–100. No clasificar territorios por promedios de una muestra sesgada. La cobertura mide disponibilidad ponderada, no veracidad.
- Se privilegian precio y conciliación porque tienen contraste financiero directo. Los umbrales son hipótesis del prototipo, no fueron entrenados ni validados con expedientes adjudicados. Antes de un piloto, comparar alertas y no alertas con una muestra revisada por dos analistas, estratificar por municipio, modalidad y mercado, registrar desacuerdos y examinar falsos positivos. Versionar todo ajuste, congelar una muestra de validación y publicar cobertura antes y después.

**Prueba de sensibilidad reproducible, no calibración de mercado.** Con los seis campos observados y solo precio +25% y una oferta marcados, la prioridad es 40. Si el umbral del precio sube de +20% a +25%, queda en 10 porque el límite es estricto. Si se confirma modalidad directa, la oferta deja de aplicar y la misma desviación bajo la política inicial produce 33 (30/90). Con solo un precio y un pago conciliado hay 55/100 de cobertura: no emitir puntaje aun si ambas señales se activan. No elegir un umbral para conseguir un color. En un piloto se deben revisar también expedientes sin alerta, registrar por separado errores de fuentes y excepciones justificadas y contrastar tasas por territorio con el tamaño de cada grupo. No se ha medido precisión sobre casos reales etiquetados.

### Qué admite el comparador

`compareUnitPrices` usa centavos COP explícitos y referencias con localizador de página o celda. No obtiene precios dividiendo totales. Se exige igualdad de UNSPSC incluido prefijo cuando exista, especificación, unidad, base de IVA, tasa y transporte; cantidades entre la mitad y el doble, un ID de referencia por observación y fecha dentro de ventana. Origen real y simulado se mantienen separados. La ampliación geográfica o de plazo se declara, sin corrección automática por inflación ni conversión de unidades. Mediana, IQR y MAD se calculan en TypeScript con cuantiles por interpolación lineal sobre la muestra ordenada; no se presentan como cuantiles exactos de ClickHouse. Precio atípico requiere aclaración documentada; un registro sin comparables no produce dictamen de sobreprecio. La simulación de agua usa una comparación identificada como sintética. El motor de reglas, no el puntaje, decide si puede avanzar una asignación.

Para entradas de SECOP, TVEC o SIPSA se exige, además de `evidence`, un `locator.document` estable y una página positiva o celda A1. El localizador permite la revisión, no garantiza autenticidad: el analista debe cotejar con el original. No usar datos personales como identificadores. El documento objetivo no puede ser su propio comparable. Una sola observación por documento independiente: copias no aumentan la muestra y precios contradictorios del mismo documento se excluyen. No se permite resolver falta de referencias mediante una nota en `pendingPriceReview`: obtener nuevos soportes y volver a calcular. Conservar el resultado previo para auditoría. Si una corrección del precio queda dentro del umbral, no equivale a cupo disponible ni autorización.

La prueba sintética de agua usa precios en COP $9.000, $10.000, $11.000 y $999.000 por caja; la mediana $10.500 frente a $14.000 da +33,33%. La muestra de prueba no es precio de mercado. No existe carga continua de expedientes, TVEC o SIPSA ni evidencia suficiente para afirmar un sobreprecio en el contrato citado.

## Corrección y auditoría

Un revisor institucional contrasta el documento, registra motivo, fecha y rol. Estados: detectado → en revisión → aclarado / inconsistencia confirmada / no concluyente. Se puede reabrir con un evento nuevo. `appendReview` devuelve un historial nuevo, sin modificar el anterior; `publicEvidence` exporta solo métricas y fechas/estados, no notas privadas. Es una interfaz de dominio en memoria: no hay buzón público, autorización de revisores ni persistencia de correcciones. Para operación real se requieren esas garantías y publicar una rectificación vinculada al expediente sin difundir datos personales.

## Fuentes y glosario

- [Open Contracting Partnership: catálogo de 73 indicadores](https://www.open-contracting.org/es/resources/red-flags-in-public-procurement-a-guide-to-using-data-to-detect-and-mitigate-risks/). Referencia conceptual, no certificación de este modelo.
- [Cardinal](https://cardinal.readthedocs.io/en/latest/cli/indicators/): oferta única se inspira en R018, no se afirma equivalencia de población ni exclusiones. R003 requiere plazos de licitación y R024 precios de ofertas comparables al ganador; no se calculan sin esos datos.
- [Evaluación de calidad OCDS](https://standard.open-contracting.org/latest/es/guidance/publish/quality/): revisar consistencia, oportunidad y cobertura. [Esquemas públicos Croma](https://api.croma.run/openapi).
- Un punto básico es 0,01 puntos porcentuales. HHI es un índice de concentración entre 0 y 1. IQR es la diferencia entre los percentiles 75 y 25; MAD, la mediana de las desviaciones absolutas frente a la mediana.
- Pruebas: `node --import tsx --test tests/risk.test.ts tests/pricing.test.ts tests/supplier.test.ts tests/supplier-server.test.ts`. Los ensayos de adaptador usan respuestas controladas sin consumir créditos.


## Expansión 2026-12-12: red y evidencias parciales

El portal incorpora capturas verificadas de cinco expedientes SECOP II al corte 2026-12-12T15:29:35.395Z: CO1.PCCNTR.10236930 (44 contratos del proveedor), CO1.PCCNTR.9851042 (29) y CO1.PCCNTR.10248403 (250). Los primeros tres tienen pagos y facturación explícitos en cero y cero sanciones registradas. El modelo cuenta 10 puntos evaluables de 90 si hay sanciones verificadas y modalidad directa, o de 100 cuando sigue aplicando la señal de ofertas. Sin conciliación de soportes, los totales reportados no aportan cobertura financiera. No calcula adiciones si el campo no fue publicado ni transforma el valor global en precio unitario.

La red muestra el comprador identificado por su NIT institucional (no se publica el identificador), contratos principales y hasta cinco referencias del perfil del proveedor. Dos expedientes comparten comprador porque los registros del mismo corte contienen el mismo identificador, no por similitud de nombres. Los vínculos de perfil son contratos adicionales, no subcontratos. Subcontratos requieren documento de ejecución y las partes acreditadas; actualmente sin evidencia.

Con ClickHouse directo y VIGIA_INVESTIGATIONS=1, contract-network-server.ts obtiene el corte del contrato y hasta 24 vecinos de v1_facts por entidad/proveedor; claves internas se reemplazan por alias. Limita lecturas/tiempo; el portal no consulta Croma de pago. El worker guarda finanzas aunque el proveedor esté incompleto, conserva nulos y reintenta enriquecimiento en ejecución autorizada. No se ha comprobado Cloud ni el plan de ejecución. Issues #30–#33 definen las ampliaciones, preagregados y conectores documentales. 

También se incorporaron CO1.PCCNTR.10216115 y CO1.PCCNTR.9778454, vinculados por el identificador institucional de su comprador; el primero tiene un consorcio sin documento de proveedor publicado, por lo que conserva las finanzas y un nodo de identidad no resuelta. No se infieren miembros ni subcontratistas.


Consulta comparables: Croma SECOP, UNSPSC exacto V1.72141119, Chocó, 2025-01-01 a 2026-12-12, corte 2026-12-12T15:29:35.395Z: 7 resultados exactos, sin cantidad ni precio por unidad estructurados. Resultado insuficiente; no afirmar ausencia de mercado ni sobreprecio. Extracción pendiente #33.
