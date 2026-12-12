# Vigía · Contratos, emergencia y coordinación

## Lectura y migración
`db/migrations/001_canonical.sql` crea objetos v1 auxiliares, sin cambiar contratos actuales.
Ejecutar solo en la base elegida por el operador. Cada corte es una foto completa por fuente;
las correcciones de una misma llave deben tener ingested_at estrictamente creciente.
No acumular cortes ni fuentes espejo. El total contractual se calcula sin expandir ubicaciones.
v1_reconcile permite contrastar recuentos, montos informados y pagos por fecha, fuente y plataforma.
La cobertura debe medirse en v1_coverage antes de activar una lectura; si falta la fuente no hay cero.
Para revertir, leer de nuevo las tablas originales y conservar los objetos v1 aislados para auditoría.
No se activó una carga de producción. Las referencias raw deben ser opacas, sin nombres, documentos ni secretos.

Comprobar con `python3 tests/canonical_clickhouse.py` (opcional, chdb 4.5.1; motor embebido 26.11).
Ensayo sintético: DDL dos veces y dos inserciones del mismo lote de seis filas. Al corte 2/9,
SECOP I conservó dos contratos, uno con valor desconocido, total 120,10 y pago nulo;
SECOP II, uno por 0, pago 0. La corrección del contrato multiterritorial sustituye 100,10,
no se suma por sede, ubicación o proceso. Al corte 3/9, otro total independiente: 155,15.

## Territorio y contexto
Catálogos sin geometría extraídos de DANE: [2018](https://geoportal.dane.gov.co/mparcgis/rest/services/Divipola/Serv_DeptosMpiosANM_2018/MapServer/1) y [2025](https://geoportal.dane.gov.co/mparcgis/rest/services/Divipola/Serv_DIVIPOLA_MGN_2025/FeatureServer/317).
1.122 códigos únicos por corte; 1.058 coincidencias de código y nombre normalizado, 64 pendientes.
94663 solo en el primero y 27493 solo en el segundo: **no** se homologan entre sí.
Ninguna coincidencia demuestra igualdad de límites. to2025 exige evidencia y cardinalidad 1:1.
DANE (IPM, población, agua) y TerriData son contexto estructural con año, unidad, fuente,
cobertura y versión territorial en v1_indicators, no daño constatado. No se precargaron series.
La sede no se usa como ejecución. Exigir monto documentado por ubicación o conservarlo sin asignar.

## Emergencia
[Presidencia](https://www.presidencia.gov.co/prensa/Paginas/Gobierno-Nacional-declaro-oficialmente-la-emergencia-economica-social-260820.aspx) y [reto](https://hack.usecroma.com/retos/gasto-de-la-emergencia).
Ventana de revisión 10/08 a 12/12/2026, no plazo de vigencia legal. Piloto Chocó, no lista nacional.
Una mención no certifica destinación ni demuestra pago. Solo una revisión documental explícita
con localizador y fuente permite confirmar. El clasificador conserva la señal previa.
`node --import tsx --test tests/{emergency,canonical,coordination}.test.ts` (Bash).
Matriz de regresión **sintética**, filas reales del fixture, columnas predichas en el mismo orden:

|Etiqueta|Confirmado|Probable|Sin determinar|Ajeno|
|---|---:|---:|---:|---:|
|Confirmado|1|0|0|0|
|Probable|0|4|0|0|
|Sin determinar|0|0|5|0|
|Ajeno|0|0|0|5|

Confirmado + probable: precisión y sensibilidad 5/5 en ejemplos diseñados para probar reglas.
No es una estimación de rendimiento real. Falta un conjunto independiente revisado por personas.

## Coordinación 4W
[Marco OCHA](https://www.ochaopt.org/page/who-does-what-where-and-when). El motor compara actividades
por actor, necesidad, ejecución DIVIPOLA, intervalo inclusivo y unidad. El solicitante aporta la meta
documentada del mismo ámbito y la cobertura del corte. Las entregas no incluyen presencia ni promesas;
no se suman beneficiarios. Un cruce sugiere revisión o reorientación, nunca bloqueo ni acusación.
Solo se infiere déficit con datos completos y cantidades atribuibles al período. El ensayo usa actores
ficticios; no hay capa de operaciones humanitarias reales ni fuentes PAE/UNGRD importadas.

## Ensayo SECOP · Chocó · corte de ensayo 12/12/2026

Copia local de 1.480 contratos públicos ya obtenidos por el proyecto (firmas 10/08–09/12/2026).
Sin llamadas Croma, escrituras Cloud ni información privada versionada. El archivo JSONL debe
estar fuera del repositorio. La fecha del ensayo no certifica la de actualización del proveedor.

```bash
python3 tests/canonical_backfill.py "$SNAPSHOT" 2026-12-12
node --import tsx tests/emergency-eval.ts assisted "$SNAPSHOT"
```

Backfill **temporal**, 162 grupos por plataforma y fecha reconciliados tras cada una de dos cargas:
383 SECOP I por $52.239.395.540,00 y 1.097 SECOP II por $149.273.370.991,67. Total reportado
$201.512.766.531,67, cinco valores cero del archivo; no acredita pagos ni que los ceros sean reales.
Se importan solo clave pública, fecha, valor reportado y referencia de la proyección. No se infieren
adiciones (el exportador inicial rellenaba ausencias con cero), ubicación de ejecución, pagos o giros.
Huella de la proyección ordenada como el archivo: `55fbe87ed6b26fd73b5710bc788a483d7771221b4d2d053750c29ab1428f23d6`.
Antes de conmutar en Cloud falta validación allí, incluidos permisos, cobertura y conciliación del lote.

### Clasificador: resultado de desarrollo, no validación externa

El manifiesto `tests/fixtures/emergency-assisted.json` fija las 60 referencias y su preanotación
**asistida por modelo**, sin nombres, NIT ni texto íntegro. Se buscó en objeto y justificación la
lista de términos heredada de db/schema.sql, más «sismic» y «programa de alimentación escolar»
(con/sin tilde en la o): 50 candidatos y 10 controles del resto ordenados por SHA-256 del ID.
Solo objeto y firma sin adjuntos alimentan las reglas (antes del saneamiento de interfaz). No se usa
la etiqueta de referencia como entrada. La selección favorece menciones; no mide prevalencia.
Filas de referencia y columnas de salida de reglas 1.1:

|Etiqueta|Confirmado|Probable|Sin determinar|Ajeno|
|---|---:|---:|---:|---:|
|Confirmado|0|0|0|0|
|Probable|0|20|5|0|
|Sin determinar|0|0|14|0|
|Ajeno|0|0|13|8|

Para **proponer revisión** (confirmado o probable), se excluyen 14 referencias indeterminadas.
En las otras 46, 20/20 candidatos concordaron con la preanotación (precisión aparente);
se recuperaron 20/25 (80%) frente a 16/25 (64%) en reglas 1.0. Cinco probables sin ancla
suficiente no se priorizaron. No confundir «no priorizado» con «ajeno»: solo 8/21 ajenos fueron
clasificados así. Los 60 ejemplos sirvieron para ajustar las reglas, no son una prueba ciega
independiente. Ningún documento confirmado evaluado. **Precisión y sensibilidad humanas pendientes.**

### Revisión humana reproducible

```bash
node --import tsx tests/emergency-eval.ts blind "$SNAPSHOT" > "$REVIEW"
# Después de revisión individual fuera del repositorio:
node --import tsx tests/emergency-eval.ts reviewed "$SNAPSHOT" "$REVIEW"
```

Usar un archivo nuevo fuera del repositorio. Un revisor sin ver resultados abre cada referencia
SECOP, coteja **el contrato** dentro del proceso, no el proveedor, y diligencia `label` y `reason`
(localizador del soporte y motivo, sin datos personales). Etiquetas: `confirmed` solo con soporte
documental del contrato y evento, `probable` si el objeto describe una respuesta específica,
`unrelated` si existe evidencia de otro fin, `undetermined` cuando sea insuficiente o contradictoria.
Completar `kind: "human-reviewed"`, `reviewer` con código como RV-01 y `reviewedOn` AAAA-MM-DD.
El programa comprueba formato, cobertura y huella, no la identidad del revisor ni la autenticidad
del soporte. Contrastar desacuerdos con un segundo revisor y usar otro corte independiente antes
de publicar resultados de generalización. Si el denominador es cero la métrica queda nula.


> Estado vigente y criterios de cierre: [ESTADO.md](ESTADO.md). Los resultados de pruebas anteriores corresponden a su corte histórico, no certifican cambios posteriores.
