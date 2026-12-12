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
